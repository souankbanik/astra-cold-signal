import * as T from 'three'
import {textureFile} from './textures.js'

// Load each immutable texture once, including across restarts.
async function texture(name, color = false, repeat = true) {
  const t = await textureFile('/terrain/' + name)
  if (color) t.colorSpace = T.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = repeat ? 4 : 2
  return t
}

export async function loadTerrain() {
  const data=import.meta.env.PROD?'.webp':'.png'
  const [slab, snow, stoneNRH, snowNRH, weather, north, south] = await Promise.all([
    texture('slab.webp', true), texture('snow.webp', true), texture('slab-nrh'+data),
    texture('snow-nrh'+data), texture('weather'+data, false, false),
    texture('north.webp', true, false), texture('south.webp', true, false),
  ])
  return { slab, snow, stoneNRH, snowNRH, weather, north, south }
}

// The same shader runs on all quality levels. All large-scale variation is
// precomputed, while the last few centimetres are resolved in the fragment.
export function makeGround(scene, textures) {
  const { slab, snow, stoneNRH, snowNRH, weather } = textures
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, map: slab, roughness: .85 })
  mat.onBeforeCompile = shader => {
    for(const [key,value] of Object.entries({snow,stoneNRH,snowNRH,weather})) shader.uniforms[key] = {value}
    shader.fragmentShader = /* glsl */`
      uniform sampler2D snow, stoneNRH, snowNRH, weather;
    `+shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      vec2 pos = (vMapUv - 0.5) * vec2(49.0,61.2);
      vec2 aUV = pos*.239;
      vec2 bUV = pos*.328;
      vec4 field = texture2D(weather,pos/64.0+.5);
      vec3 plate = texture2D(map,aUV).rgb;
      vec3 ice = texture2D(snow,bUV).rgb;
      vec4 aNorm = texture2D(stoneNRH,aUV);
      vec4 bNorm = texture2D(snowNRH,bUV);
      // Small, irregular ledge where the powder meets the melted concrete.
      float ridge = field.r + (bNorm.w-.56)*.67 + (aNorm.w-.79)*1.1;
      float snowCover = smoothstep(.22,.66,ridge);
      float meltMask = smoothstep(.42,.914,field.g + .76*(aNorm.a-.78));
      float wet = (field.g*.32+meltMask*.68)*(1.-snowCover);
      vec2 edgeDistance = abs(fract(pos/3.6)-.5)*3.6;
      float seam = min(edgeDistance.x,edgeDistance.y);
      float joint = 1. - smoothstep(.005,.011+fwidth(seam)*.45,seam);
      float paint = field.b * smoothstep(.024,.129,plate.r);
      plate = mix(plate * vec3(.96,.99,1.08), vec3(.72,.356,.056), paint*.91);
      plate *= (1.-joint*.53)*(1.-wet*.43);
      float salt = smoothstep(.3,.67,field.r)*(1.-smoothstep(.56,.84,field.r));
      ice *= mix(vec3(1.13,1.21,1.24),vec3(.76,.71,.68),salt*.48)*mix(.58,1.04,field.r);
      ice *= .96 + texture2D(snow,vec2(pos.y,-pos.x)*.124).g*.13;
      float pebbles = smoothstep(.18,.38,abs(.55-ridge));
      diffuseColor.rgb = mix(plate,ice,snowCover) * field.a;
      diffuseColor.rgb *= mix(.81,1.,pebbles);
    `).replace('#include <roughnessmap_fragment>', /* glsl */`
      float roughnessFactor = mix(mix(aNorm.b*.92, .086, wet), bNorm.b*.96, snowCover);
    `).replace('#include <normal_fragment_maps>', /* glsl */`
      vec2 n1=(aNorm.xy-.5)*1.96;
      vec2 n2=(bNorm.xy-.576)*1.20;
      vec2 slopes=mix(n1,n2,snowCover)*(1.-wet*.92);
      vec3 tangent = normalize(viewMatrix[0].xyz);
      vec3 co = -normalize(viewMatrix[2].xyz);
      vec3 relief = normal + tangent * slopes.x + co * slopes.y;
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 r1 = cross(dy,normal), r2 = cross(normal,dx);
      float det = dot(dx,r1);
      float h = snowCover*.013 - joint*(1.-snowCover)*.003;
      relief -= sign(det)*clamp((r1*dFdx(h)+r2*dFdy(h))/max(.000001,abs(det)),vec3(-.32),vec3(.32));
      normal = normalize(relief);
    `)
  }
  const ground = new T.Mesh(new T.PlaneGeometry(49,61.2),mat)
  ground.rotation.x = -Math.PI/2
  ground.receiveShadow = true
  ground.name = 'Kestrel • frozen concrete apron'
  scene.add(ground)
  return ground
}
