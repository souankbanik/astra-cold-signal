import {
  DoubleSide, LoadingManager, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping,
  SRGBColorSpace, TextureLoader, Vector2
} from 'three'
import { signsAtlas } from './signs.js'
import { asset } from '../assets.js'

function panelLayer(shader) {
  shader.vertexShader = 'attribute vec4 panelCoord; varying vec4 vPanel;\n'+
    shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPanel = panelCoord * .001;
    `)
  shader.fragmentShader = 'varying vec4 vPanel;\n' + shader.fragmentShader
}

// One packed local texture carries paint grain, exposed metal and runoff.
// Use metre UVs so an instrument panel and a warehouse share texel density.
function paintedAlloy(patina) {
  const material = new MeshStandardMaterial({
    vertexColors: true, roughness: .61, metalness: .23, map: patina
  })
  material.onBeforeCompile = shader => {
    panelLayer(shader)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 wear = texture2D(map, vMapUv).rgb;
        vec2 sides = min(vPanel.xy, vPanel.zw - vPanel.xy);
        float edge = min(sides.x,sides.y);
        float panel = smoothstep(.04,.28,min(vPanel.z,vPanel.w));
        float signWear = 1. - smoothstep(.001,.026,edge);
        float nick = smoothstep(.5,.74,wear.r - wear.b*.29+wear.g);
        float scratch = smoothstep(.20,.61,wear.g) + signWear*nick*panel;
        float runoff = (.95-smoothstep(.16,.68,wear.b)) * (1.-smoothstep(.03,.26,edge));
        float paint = (.18 + .83 * wear.r + .23 * wear.b) * (1.-runoff*panel*.59);
      `)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb * paint, vec3(.28,.27,.24), clamp(scratch,0.,1.) * .73);
      `)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = clamp(roughness + (.7-wear.r) * .81 - scratch * .18, .21, .95);
      `)
      .replace('#include <normal_fragment_maps>', `
        vec2 ripple = vec2(dFdx(wear.r), dFdy(wear.r));
        normal = normalize(normal + vec3(ripple * .19, 0.0));
      `)
  }
  material.customProgramCacheKey = () => 'kestrel-paint-2'
  return material
}

function cladding(concrete, patina) {
  const material = new MeshStandardMaterial({
    vertexColors: true, map: concrete.color,
    normalMap: concrete.normal, normalScale: new Vector2(1.95,1.95),
    roughnessMap: concrete.arm, aoMap: concrete.arm, roughness: .94
  })
  material.onBeforeCompile = shader => {
    panelLayer(shader)
    shader.uniforms.uStain = { value: patina }
    shader.fragmentShader = 'uniform sampler2D uStain;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 dirt = texture2D(uStain, vMapUv * vec2(1.13,.66)).rgb;
        float run = smoothstep(.21,.85,dirt.b);
        vec2 gaps = min(vPanel.xy, vPanel.zw - vPanel.xy);
        float edge = min(gaps.x,gaps.y);
        float grime = (1. - smoothstep(.04,.7,edge)) * (.2 + .8*(1.-run));
        diffuseColor.rgb *= vec3(.93, .98, 1.04) * (.46 + .49*dirt.r + .30*run);
        diffuseColor.rgb *= mix(vec3(1.),vec3(.53,.452,.374),grime);
      `)
  }
  material.customProgramCacheKey = () => 'kestrel-concrete-2'
  return material
}

function glass(patina) {
  const material = new MeshStandardMaterial({
    map: patina, roughness: .19, metalness: .36, vertexColors: true
  })
  material.onBeforeCompile = shader => {
    panelLayer(shader)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 droplets = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= .74 + droplets.b * .13;
    `).replace('#include <emissivemap_fragment>', `
      vec3 ray = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float peak = sin(ray.x*23.)*.024 + cos(ray.z*43.)*.016 + .085;
      float sky = smoothstep(peak-.018, peak+.012, ray.y);
      vec2 rim = min(vPanel.xy, vPanel.zw-vPanel.xy);
      float border = smoothstep(.025,.122,min(rim.x,rim.y));
      float frost = (1.-border)*smoothstep(.39,.802,droplets.r);
      vec3 blue = mix(vec3(.006,.012,.021),vec3(.038,.069,.104),sky);
      totalEmissiveRadiance += blue*(.59+.14*droplets.b) + frost*vec3(.172,.193,.24);
    `)
  }
  material.customProgramCacheKey = () => 'kestrel-glass-2'
  return material
}

function paintedSign(texture, patina) {
  const material = new MeshStandardMaterial({
    map: texture, vertexColors: true, roughness: .68, metalness: .08,
    alphaTest: .41, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.uStain = { value: patina }
    shader.vertexShader = 'varying vec3 vStationPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vStationPosition = position;
    `)
    shader.fragmentShader = 'uniform sampler2D uStain; varying vec3 vStationPosition;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 enamel = texture2D(uStain, vec2(vStationPosition.x + vStationPosition.z, vStationPosition.y) * .68).rgb;
        diffuseColor.rgb *= .30 + .64 * enamel.r + .21 * enamel.b;
        diffuseColor.a *= 1. - smoothstep(.48,.86,enamel.g);
      `)
  }
  material.customProgramCacheKey = () => 'kestrel-stencil-1'
  return material
}

export function createMaterials() {
  const manager = new LoadingManager().setURLModifier(asset)
  const ready = new Promise((resolve, reject) => {
    manager.onLoad = resolve
    manager.onError = path => reject(new Error('Unable to load station texture ' + path))
  })
  const loader = new TextureLoader(manager)
  function tile(file, repeat, color = false) {
    const t = loader.load(import.meta.env.BASE_URL + 'outpost/' + file)
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(repeat,repeat)
    t.anisotropy = 4
    if (color) t.colorSpace = SRGBColorSpace
    t.name = file
    return t
  }
  const concrete = {
    color: tile('concrete_wall_009_diff_1k.jpg', .345, true),
    normal: tile('concrete_wall_009_nor_gl_1k.jpg', .345),
    arm: tile('concrete_wall_009_arm_1k.jpg', .345)
  }
  const patina = tile('patina.webp', .52)
  const { signs, texture } = signsAtlas()
  const alloy = paintedAlloy(patina)
  const cloth = new MeshStandardMaterial({
    map: texture, vertexColors: true, roughness: .82, side: DoubleSide
  })
  const materials = {
    alloy, detail: alloy,
    concrete: cladding(concrete, patina),
    snow: new MeshStandardMaterial({
      map: tile('snow_02_diff_1k.jpg', .45, true),
      normalMap: tile('snow_02_nor_gl_1k.jpg', .45),
      vertexColors: true, roughness: .90, normalScale: new Vector2(.53,.53)
    }),
    glass: glass(patina),
    light: new MeshBasicMaterial({ vertexColors: true }),
    beacon: new MeshBasicMaterial({ vertexColors: true }),
    label: paintedSign(texture, patina),
    cloth,
    shadow: new MeshBasicMaterial({
      transparent: true, vertexColors: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
      polygonOffset: true, polygonOffsetUnits: -1, polygonOffsetFactor: -2
    })
  }
  return { materials, signs, ready }
}
