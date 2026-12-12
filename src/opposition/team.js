import { Vector3 } from 'three'
import {surface,grid} from './surfaces.js'

// The field suits are manufactured by ASTRA. Use a neutral supplier mark on
// both teams so the same athlete can be friendly or hostile to the viewer.
export function markAtlas(texture) {
  const image=texture.image
  const board=document.createElement('canvas')
  board.width=image.width
  board.height=image.height
  const c=board.getContext('2d')
  if(!c)return
  c.drawImage(image,0,0)
  const size=board.width/grid
  function stamp(cell,x,y,w,h,paper,ink,font,word){
    c.save()
    c.translate(cell%grid*size,Math.floor(cell/grid)*size)
    c.scale(size/320,size/320)
    c.fillStyle=paper
    c.fillRect(x,y,w,h)
    c.fillStyle=ink
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='900 '+font+'px Arial, sans-serif'
    c.fillText(word,x+w/2,y+h*.54,w*.96)
    c.restore()
  }
  const black='#2e343a',white='#d8d8ce'
  stamp(surface.serial,165,67,117,31,white,black,24,'A S T R A')
  stamp(surface.heavySerial,165,67,117,31,black,white,24,'A S T R A')
  stamp(surface.insignia,56,225,210,48,'#272f32',white,35,'A S T R A')
  stamp(surface.brow,68,231,204,43,'#393f43',white,33,'A S T R A')
  texture.image=board
  texture.needsUpdate=true
}

const vertex=/* glsl */`
attribute vec4 kit;
varying vec4 vKit;
varying vec3 vSuitLocal;
`
const fragment=/* glsl */`
varying vec4 vKit;
varying vec3 vSuitLocal;
uniform vec3 suitState; // friendly, bot, protection strength
`
const paint=/* glsl */`
  vec3 cloth=diffuseColor.rgb;
  float luminance=dot(cloth,vec3(.24,.66,.10));
  float warm=smoothstep(.024,.167,cloth.r-max(cloth.g,cloth.b));
  float ice=suitState.x;
  vec3 enamel=mix(vec3(.49,.033,.019),vec3(.009,.51,.625),ice);
  vec3 tape=mix(vec3(.82,.043,.016),vec3(.013,.734,.927),ice);
  vec3 edge=mix(vec3(.4,.009,.017),vec3(.002,.426,.536),ice);
  float grain=clamp(luminance/max(.025,.64*vKit.g*vKit.g),.55,1.22);
  float flake=smoothstep(.493,.715,cloth.b);
  vec3 teamPigment=enamel*grain;
  // Helmets have two painted longitudinal ribbons. The rear power pack
  // and upper arms have a contrast bar for identification in silhouette.
  float crown=smoothstep(.51,.627,vKit.w)*(1.-step(.82,vKit.w));
  float stripe=1.-smoothstep(.015,.019,abs(abs(vSuitLocal.x)-.053));
  float wrap=step(.9,vKit.w);
  float rank=wrap*(1.-smoothstep(.006,.008,abs(vSuitLocal.y-1.265)));
  float weight=vKit.r*(.85+.15*ice);
  weight*=mix(1.,.19+1.62*stripe,crown);
  weight*=mix(.79,.88,ice);
  teamPigment=mix(teamPigment,tape*grain,wrap);
  teamPigment=mix(teamPigment,vec3(.64,.79,.78),rank*(1.-suitState.y));
  float wear=1.-.65*flake;
  // Pigment on a pale panel is a coat of paint, not a wash of pink.
  float ivory=smoothstep(.72,.96,vKit.g);
  float blend=clamp(weight*wear,0.,1.);
  cloth=mix(mix(cloth,cloth*.33,ivory*(1.-ice)*blend),teamPigment,blend);
  // Neutralize factory red wherever it was printed into the source atlas.
  cloth=mix(cloth,edge*(.48+1.19*diffuseColor.r),ice*warm);
  cloth=mix(cloth,tape*clamp(.49+diffuseColor.r,.52,1.14),step(.95,vKit.b));
  diffuseColor.rgb=cloth;
`
const glow=/* glsl */`
  // Retroreflective weave on the armband, plus a short rim shimmer during
  // initial protection. Both effects use existing skinned surface normals.
  totalEmissiveRadiance+=tape*(.019*vKit.r+.074*wrap);
  float edgeAngle=clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.);
  totalEmissiveRadiance+=(tape+.23)*suitState.z*(.015+.33*edgeAngle*edgeAngle);
`

export function teamFinish(material,halo,friendly) {
  const state=new Vector3(+friendly,1,0)
  material.customProgramCacheKey=()=> 'astra-suit-tdm-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.suitState={value:state}
    shader.vertexShader=vertex+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit=kit; vSuitLocal=position;')
    shader.fragmentShader=fragment+shader.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n'+paint)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'+glow)
  }
  function setFriendly(active) {
    state.x=Number(!!active)
    material.emissive.setHex(active?0x09ceff:0xff0212)
    halo.material.color.setHex(active?0x2edfff:0xff0010)
  }
  setFriendly(friendly)
  return {state,setFriendly}
}
