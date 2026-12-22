import * as T from 'three'
import {packedBytes} from '../world/packed.js'
import {textureFile} from '../world/textures.js'

const root = import.meta.env.BASE_URL + 'viewmodel/'
const srgb = Float32Array.from({ length: 256 }, (_, i) => {
  const x = i / 255
  return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4
})

// Retain Three's standard direct and image-based lighting. Per-vertex finish
// parameters keep all the painted, bare and polymer pieces in one draw call.
async function material(kind, exposure) {
  const file = kind === 'cerakote' ? 'alloy' : kind
  const [surface, normalMap] = await Promise.all([
    textureFile(root + file + '.webp'),
    textureFile(root + file + '-n.webp'),
  ])
  for (const t of [surface, normalMap]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
  }
  const normal = kind === 'cerakote' ? .84 : kind === 'twill' ? .68 : .73
  const m = new T.MeshStandardMaterial({
    name: 'ARC / ' + kind,
    vertexColors: true,
    normalMap,
    normalScale: new T.Vector2(normal, normal),
  })
  m.userData.surface = surface
  m.onBeforeCompile = shader => {
    shader.uniforms.arcSurface = { value: surface }
    shader.uniforms.arcExposure = exposure
    shader.uniforms.arcRetention = { value: kind === 'cerakote' ? .21 : kind === 'twill' ? .48 : .29 }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', [
        '#include <common>',
        'attribute vec4 arcFinish;',
        'attribute float arcVisibility;',
        'attribute float arcBevel;',
        'varying vec4 vFinish;',
        'varying vec2 vWeather;',
        'varying vec3 vAtmosphere;',
      ].join('\n'))
      .replace('#include <color_vertex>', [
        '#include <color_vertex>',
        'vFinish = arcFinish;',
        'vWeather = vec2(arcVisibility, arcBevel);',
        'vAtmosphere = vec3(position.xz + position.y * vec2(-.66,.543), normal.y);',
      ].join('\n'))
    if (kind === 'cerakote') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
        T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1. - vFinish.a);'))
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'uniform sampler2D arcSurface;',
        'uniform sampler2D arcExposure;',
        'uniform float arcRetention;',
        'varying vec4 vFinish;',
        'varying vec2 vWeather;',
        'varying vec3 vAtmosphere;',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec3 grain = texture2D(arcSurface, vNormalMapUv).rgb;',
        'vec3 weather = texture2D(arcExposure, vAtmosphere.xy * .0573).rgb;',
        // The fourth finish channel damps grain and ice on sealed surfaces.
        'grain = mix(grain, vec3(.5), vFinish.a);',
        'float settle = smoothstep(-.14,.82,vAtmosphere.z) * min(1.,vWeather.x*1.66);',
        'float rime = smoothstep(.16,.545,weather.r) * settle * arcRetention * (1. - vFinish.a);',
        'float wet = smoothstep(.356,.723,weather.b) * settle;',
        'float wear = vFinish.b;',
        'float cleanEdge = smoothstep(.17,.72,weather.g + grain.b*.3) * vWeather.y * wear;',
        'float scrape = max(smoothstep(.65,.956,grain.b),smoothstep(.872,.994,weather.g)) * wear;',
        'float patina = clamp(cleanEdge*1.07 + scrape*.58, 0., 1.);',
        'diffuseColor.rgb *= max(.09, 1. + (grain.r-.5)*1.49 - .157*wet);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.53,.54,.55), patina);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.712,.794,.834), rime*.94);',
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(vFinish.r + (grain.g-.5)*.68 - patina*.117 - .21*wet + .3*rime, .15, .98);')
      .replace('#include <metalnessmap_fragment>',
        'float metalnessFactor = mix(vFinish.g, .814, patina)*(1.-rime);')
      .replace('#include <aomap_fragment>', [
        'float visibility = mix(.075, 1., vWeather.x);',
        'reflectedLight.indirectDiffuse *= visibility;',
        'reflectedLight.indirectSpecular *= visibility;',
        'reflectedLight.directDiffuse *= sqrt(visibility);',
        'reflectedLight.directSpecular *= sqrt(visibility);',
      ].join('\n'))
  }
  return m
}

const packages=new Map()
function packageBytes(file){
  if(!packages.has(file))packages.set(file,packedBytes(root+file+'.mesh').catch(error=>{packages.delete(file);throw error}))
  return packages.get(file)
}

export async function loadModel(parts) {
  const exposure = { value: null }
  const [bytes, cerakote, twill, leather, rime, arsenal] = await Promise.all([
    packageBytes('arc7'), material('cerakote', exposure), material('twill', exposure), material('leather', exposure),
    textureFile(root + 'rime.webp'), packageBytes('arsenal'),
  ])
  rime.wrapS = rime.wrapT = T.RepeatWrapping
  rime.anisotropy = 4
  exposure.value = rime
  const materials = {
    cerakote, twill, leather,
    led: new T.MeshBasicMaterial({ name: 'ARC / lights', vertexColors: true }),
  }
  const decals=unpack(bytes,parts,materials).concat(unpack(arsenal,parts,materials))
  return { decals, materials, rime }
}

function unpack(bytes,parts,materials){
  const headerLength = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  const { groups, decals, firstPersonIndices } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, headerLength + 4)))
  let offset = 4 + headerLength
  function read(Type, length) {
    const start = bytes.byteOffset + offset
    offset += Type.BYTES_PER_ELEMENT * length
    if (start % Type.BYTES_PER_ELEMENT === 0) return new Type(bytes.buffer, start, length)
    return new Type(bytes.buffer.slice(start, bytes.byteOffset + offset))
  }
  for (const [part, kind, n, indexCount] of groups) {
    const g = new T.BufferGeometry()
    const attr = (name, values, size, normalize = false) => {
      g.setAttribute(name, new T.BufferAttribute(values, size, normalize))
    }
    attr('position', Float32Array.from(read(Int16Array, n * 3), x => x / 360), 3)
    attr('normal', read(Int8Array, n * 3), 3, true)
    attr('uv', Float32Array.from(read(Int16Array, n * 2), x => x / 2048), 2)
    const colors = Float32Array.from(read(Uint8Array, n * 3), x => srgb[x])
    const finish = read(Uint8Array, n * 4)
    if (kind === 'led') {
      for (let i = 0; i < n; i++) {
        const intensity = finish[4 * i + 3] / 32
        for (let j = 0; j < 3; j++) colors[3 * i + j] *= intensity
      }
    }
    attr('color', colors, 3)
    attr('arcFinish', finish, 4, true)
    attr('arcBevel', read(Uint8Array, n), 1, true)
    attr('arcVisibility', read(Uint8Array, n), 1, true)
    g.setIndex(new T.BufferAttribute(read(n <= 65535 ? Uint16Array : Uint32Array, indexCount), 1))
    if (firstPersonIndices?.[part]) g.setDrawRange(0,firstPersonIndices[part])
    const mesh = new T.Mesh(g, materials[kind])
    mesh.name = part + ' / ' + kind
    parts[part].add(mesh)
  }
  return decals
}
