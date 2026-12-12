import {
  CanvasTexture, DoubleSide, MeshBasicMaterial, MeshStandardMaterial,
  RepeatWrapping, SRGBColorSpace, TextureLoader
} from 'three'

const umber='#130d0a', snow='#f5f2df', ink='#111a23', orange='#ff6a17'
function markings() {
  const atlas=document.createElement('canvas')
  atlas.width=1024;atlas.height=512
  const c=atlas.getContext('2d')
  const signs={}
  function patch(key,x,y,w,h,draw){
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(1,1,w-2,h-2)
    c.clip()
    draw(w,h)
    c.restore()
    const u=(x+1)/1024,v=1-(y+h-1)/512,r=(x+w-1)/1024,t=1-(y+1)/512
    signs[key]=[[u,v],[r,v],[r,t],[u,t]]
  }
  function text(str,x,y,h,w,color=snow) {
    c.save()
    c.font='900 100px Arial'
    const n=c.measureText(str)
    c.translate(x,y+h)
    c.scale(w/n.width,h/72)
    c.fillStyle=color
    c.fillText(str,0,0)
    c.restore()
  }
  const sym=(x,y,w,h,paint)=>{
    c.save();c.translate(x,y);c.scale(w/108,h/72)
    c.fillStyle=paint
    c.fill(new Path2D('M0 72L48 0H60L108 72H91L54 16L17 72Z M25 72L54 29L83 72H66L54 54L42 72Z M48 72L54 63L60 72Z'))
    c.restore()
  }
  patch('brand',0,0,512,128,()=>{
    sym(3,7,135,92,orange)
    text('ASTRA',149,10,71,345)
    text('M O U N T A I N    R E S C U E',150,93,21,345)
    c.fillStyle=snow;c.fillRect(6,108,128,5)
  })
  patch('belly',0,128,512,128,()=>{
    text('RESCUE',3,4,87,416)
    text('K E S T R E L     •     R E S P O N S E    U N I T',4,99,21,415)
    c.fillStyle=orange
    for(const x of [423,467]) c.fill(new Path2D('M'+x+' 4l27 0l25 58l-25 58l-27 0l25 -58Z'))
  })
  patch('serial',512,0,256,256,()=>{
    text('07',4,7,184,248)
    text('M I S T R A L',7,209,35,238)
    c.globalCompositeOperation='destination-out'
    for(const x of [65,203]) c.fillRect(x,0,6,202)
    c.fillRect(0,116,255,5)
  })
  patch('caution',0,256,512,64,(w,h)=>{
    c.fillStyle=ink;c.fillRect(0,0,w,h)
    c.fillStyle='#ffb326'
    for(let i=-32;i<580;i+=55) {c.beginPath();c.moveTo(i,0);c.lineTo(i+24,0);c.lineTo(i-13,h);c.lineTo(i-37,h);c.fill()}
  })
  patch('maintenance',0,320,512,128,(w,h)=>{
    c.fillStyle=snow;c.fillRect(0,0,w,h)
    c.fillStyle=orange;c.fillRect(0,0,132,h)
    c.fillStyle=umber
    c.fill(new Path2D('M66 11L125 114H9Z'))
    text('!',57,50,53,18,orange)
    text('DANGER',150,13,60,345,ink)
    text('KEEP CLEAR OF INTAKE',151,91,22,342,ink)
  })
  patch('id',0,448,512,64,()=>{
    text('A S - 0 7  /  K R',6,6,49,499,ink)
  })
  patch('hoist',768,256,256,128,()=>{
    text('HOIST',14,12,63,229,ink)
    text('SAFE LOAD',15,90,23,227,ink)
  })
  patch('access',768,384,256,128,()=>{
    text('LIFT',8,8,52,231,ink)
    c.fillStyle=ink
    for(let x=8;x<242;x+=6+(x%5))c.fillRect(x,73,2+(x%4),43)
  })
  const texture=new CanvasTexture(atlas)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  return {signs,texture}
}

function paint(patina) {
  const material=new MeshStandardMaterial({map:patina,roughness:.485,metalness:.315,vertexColors:true,side:DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 panelCoord; varying vec4 vTrim;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vTrim=panelCoord*.001;'
    )
    shader.fragmentShader='varying vec4 vTrim;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 grain=texture2D(map,vMapUv).rgb;
        vec2 dp=min(vTrim.xy,vTrim.zw-vTrim.xy);
        float d=min(dp.x,dp.y);
        float seam=(1.-smoothstep(.001,.022,d))*smoothstep(.04,.13,min(vTrim.z,vTrim.w));
        float scar=clamp(smoothstep(.074,.36,grain.g)+seam*smoothstep(.56,.87,grain.r+grain.g),0.,1.);
        float runoff=(1.-smoothstep(.22,.74,grain.b))*(1.-smoothstep(.018,.117,d));
        float ao=(.19+grain.r*.88+grain.b*.10)*(1.-runoff*.39);
      `)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb*ao*(1.-seam*.44),vec3(.37,.4,.42),scar*.61);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(roughness+(.73-grain.r)*.83-scar*.26,.155,.95);
      `)
  }
  material.customProgramCacheKey=()=> 'mistral-hull'
  return material
}

export function materialsForAirlift() {
  const {signs,texture}=markings()
  let onLoad,onError
  const ready=new Promise((ok,err)=>{onLoad=ok;onError=err})
  const patina=new TextureLoader().load(import.meta.env.BASE_URL+'outpost/patina.webp',onLoad,undefined,onError)
  patina.wrapS=patina.wrapT=RepeatWrapping
  patina.repeat.set(.753,.753)
  const alloy=paint(patina)
  const glass=new MeshStandardMaterial({map:patina,vertexColors:true,metalness:.72,roughness:.126,
    envMapIntensity:1.75,side:DoubleSide,transparent:true,opacity:.735,depthWrite:false})
  glass.forceSinglePass=true
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 panelCoord; varying vec4 vGasket;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vGasket=panelCoord*.001;'
    )
    shader.fragmentShader='varying vec4 vGasket;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 grime=texture2D(map,vMapUv).rgb;
      vec2 gaps=min(vGasket.xy,vGasket.zw-vGasket.xy);
      float seal=1.-smoothstep(.006,.086,min(gaps.x,gaps.y));
      diffuseColor.rgb*=.64+.25*grime.r;
    `).replace('#include <emissivemap_fragment>',`
      vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float skyline=sin(ray.z*35.)*.015+sin(ray.x*19.+ray.z*7.)*.051+sin(ray.x*79.)*.011;
      float horizon=smoothstep(.037,.076,ray.y+skyline);
      float soft=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      float ice=seal*smoothstep(.63,.84,grime.r);
      float sparkle=smoothstep(.21,.51,grime.g)+.46*ice;
      vec3 blue=mix(vec3(.001,.006,.012),vec3(.013,.037,.064),horizon);
      blue*=.77+.31*sin(ray.y*7.32);
      totalEmissiveRadiance+=blue*(1.+soft)+vec3(.16,.20,.25)*sparkle;
    `)
  }
  glass.customProgramCacheKey=()=> 'mistral-canopy'
  const label=new MeshStandardMaterial({map:texture,roughness:.53,metalness:.12,vertexColors:true,
    alphaTest:.41,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:DoubleSide})
  const light=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
  const rotor = new MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.57,side:DoubleSide,
    transparent:true,opacity:.51,depthWrite:false})
  rotor.forceSinglePass=true
  return {signs,ready,patina,materials:{alloy,detail:alloy,label,light,glass,rotor}}
}
