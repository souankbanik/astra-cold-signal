import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {weapons} from '../game/weapons.js'
import {asset} from '../assets.js'
import {integratedGraphics,rendererId} from '../world/quality.js'
import {loadReflection} from '../world/reflections.js'
import {loadFile,withDeadline} from '../loading.js'
import {loadModel} from '../viewmodel/finish.js'
import {applyTransfers,createReadout,createVexGauge} from '../viewmodel/marking.js'
import {fittings} from './fittings.js'
import {rig} from './rig.js'
import {outfit} from './outfit.js'
import * as gestures from './gestures.js'

const V=T.Vector3,{clamp,lerp,damp,smoothstep:smooth}=T.MathUtils
const names=[['body','cassette','leafL','leafR'],['vex','vexCell'],['rail','railCell'],['auto','slide'],['left','right']]
function addGesture(gun,take,frame,gain){
  if(frame<=0||frame>=take.length-1||gain===0)return
  const i=Math.floor(frame),a=take[i],b=take[i+1]
  const delta=k=>gain*lerp(a[k],b[k],frame-i)
  gun.position.x+=delta(0);gun.position.y+=delta(1);gun.position.z+=delta(2)
  gun.rotation.set(gun.rotation.x+delta(3),gun.rotation.y+delta(4),gun.rotation.z+delta(5),'ZYX')
}
export function environment(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d')
  c.fillStyle='#202728';c.fillRect(0,0,1024,512)
  for(let i=0;i<16;i++){
    c.fillStyle=i%4?'#6d8388':'#e9c493';c.fillRect(64*i,110,46,21)
    c.fillStyle='#536066';c.fillRect(64*i,164,8,190)
  }
  for(const x of [0,365,640,883]){
    c.fillStyle='#ebf7ff';c.fillRect(x,174,112,111)
    c.fillStyle='#293436';c.fillRect(x+23,174,5,111)
    c.fillRect(x,233,112,7)
  }
  const env=new T.CanvasTexture(canvas)
  env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace
  return env
}
function mist(scene){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d')
  for(let i=0;i<120;i++){
    const x=26+Math.random()*76,y=35+Math.random()*56
    const g=ctx.createRadialGradient(x,y,0,x,y,14+Math.random()*12)
    g.addColorStop(0,'#daedff32');g.addColorStop(1,'#daedff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  }
  const map=new T.CanvasTexture(c)
  const steam=Array.from({length:4},()=>{
    const puff=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
    scene.add(puff)
    return puff
  })
  return (mouth,phase,opacity)=>{
    steam.forEach((p,i)=>{
      const age=clamp((phase-i*.056)*2.65,0,1)
      p.visible=age>0&&age<1&&opacity>0
      if(!p.visible)return
      p.material.opacity=.125*Math.sin(age*Math.PI)*opacity
      p.material.rotation=age*.5+i*2
      p.scale.setScalar(.046+age*.24)
      p.position.copy(mouth).add(new V(age*(.12+i*.036),age*age*.09-.031*age+.006*i,.12*age))
    })
  }
}

export async function createStage(settings,foley,needed=()=>true,progress=()=>{}){
  const canvas=document.getElementById('operator-view')
  if(!needed())return null
  const camera=new T.PerspectiveCamera(26,1,.03,10)
  const scene=new T.Scene(),actor=new T.Group(),gun=new T.Group(),parts={}
  const lighting=loadReflection('hangar').catch(()=>null)
  scene.environmentIntensity=.64
  const groups=names.map(list=>{
    const group=new T.Group()
    for(const name of list)group.add(parts[name]=new T.Group())
    gun.add(group);return group
  })
  // Parallel downloads can finish in either order. Credit each only once.
  let transfer=0,decoded=false,armed=false,lit=false
  function update(){
    progress(8+Math.floor(transfer*29)+15*decoded+18*armed+4*lit,
      !decoded?'Loading operator':!armed?'Fitting weapons':'Lighting hangar')
  }
  update()
  const character=loadFile(asset('/art/rook.glb'),9000,n=>{
    transfer=Math.max(transfer,n)
    update()
  }).then(async file=>{
    transfer=1
    update()
    const model=await new GLTFLoader().parseAsync(await file.arrayBuffer(),'')
    decoded=true
    update()
    return model
  })
  const [{scene:model},arsenal,probe]=await Promise.all([
    character,loadModel(parts).then(value=>{armed=true;update();return value}),
    lighting.then(value=>{lit=true;update();return value})
  ])
  progress(76,'Equipping operator')
  scene.environment=probe?.texture??environment()
  await new Promise(resolve=>requestAnimationFrame(resolve))
  if(!needed())return null
  const body=rig(model),details=outfit(model,body.bones,arsenal.materials)
  createReadout(parts.body)(weapons[0].mag,0)
  createVexGauge(parts.vex,weapons[1].mag)(weapons[1].mag)
  // Markings on the camera-facing receiver side. Keep the type readable.
  const reverse=arsenal.decals.filter(d=>['arcLogo','unitCode','danger','vex','rail'].includes(d.id)).map(d=>{
    const matrix=d.matrix.slice()
    matrix[12]*=-1
    matrix[8]*=-1
    matrix[2]*=-1
    return {...d,matrix}
  })
  applyTransfers(parts,arsenal.decals.concat(reverse))
  fittings(parts)
  // Hold both guns in the same grip for a brief, depth-writing dissolve
  // at the low point. The carrier stays opaque and keeps its shadows.
  const exchange={value:new T.Vector3()}
  const shared=new Set()
  groups.slice(0,3).forEach((group,i)=>group.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry
    g.setAttribute('slot',new T.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count).fill(i),1))
    const m=o.material
    if(shared.has(m))return
    shared.add(m)
    const original=m.onBeforeCompile.bind(m),cache=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>cache+'/exchange'
    m.onBeforeCompile=(shader,r)=>{
      original(shader,r)
      shader.uniforms.exchange=exchange
      shader.vertexShader='attribute float slot; varying float share; uniform vec3 exchange;\n'+shader.vertexShader
        .replace('#include <project_vertex>','#include <project_vertex>\nshare=exchange[int(slot)];')
      shader.fragmentShader='varying float share;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if (abs(share)<1.0) {
          float noise=fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if ((share>=0.0 && noise>=share) || (share<0.0 && noise<1.0+share)) discard;
        }
      `)
    }
  }))
  gun.scale.setScalar(.0096)
  gun.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  scene.add(actor)
  actor.add(model,gun)
  const steam=mist(actor)
  const key=new T.DirectionalLight(0xffecd4,2.28)
  key.position.set(-1.5,3.5,2.4);key.target.position.y=1.39
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-.78,right:.78,top:.78,bottom:-.78,near:1,far:6})
  key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.0025;key.shadow.bias=-.00025;key.shadow.radius=2
  const edge=new T.DirectionalLight(0xc4deff,5)
  edge.position.set(1.15,1.9,-2.3)
  const fill=new T.DirectionalLight(0xa9d9ff,2.1)
  fill.position.set(-1,.75,-1)
  const warm=new T.PointLight(0xff8437,.54,2)
  warm.position.set(-.68,2,.24)
  const bounce=new T.DirectionalLight(0xb3c8d2,.94)
  bounce.position.set(2.5,-.1,1.8)
  scene.add(bounce,key,key.target,edge,fill,warm,new T.HemisphereLight(0xcddeee,0xa0a6ad,1.03))
  // Fade the carrier as the camera racks focus onto the receiver. Use the
  // same screen-space coverage on every layer so rear faces stay hidden.
  const coverage={value:1}
  const surfaces=new Set()
  model.traverse(o=>{if(o.isMesh&&o.visible)surfaces.add(o.material)})
  for(const material of surfaces){
    const patch=material.onBeforeCompile.bind(material)
    const key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+'/carrier'
    material.onBeforeCompile=(shader,r)=>{
      patch(shader,r)
      shader.uniforms.coverage=coverage
      shader.fragmentShader='uniform float coverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(coverage < 1.0 && fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))) > coverage) discard;
      `)
    }
  }
  // Keep a stable light layout across quality changes. Removing the light's
  // shadow flag forces all the character and weapon shaders to recompile.
  const receivers=[]
  scene.traverse(o=>{if(o.isMesh&&o.receiveShadow)receivers.push(o)})
  const turntable=new T.Group()
  scene.add(turntable)
  let frameSize=0,rifleHold=0
  let offset=0,mass=0,optic=1,gripShift=0
  let check=0,reach=0,gestureFrame=0,inspectionGain=0
  let previous=-1,current=-1,next=-1,swap=0,focus=0,inspect=false,isolated=false,deployTime=-1
  let wantedYaw=0,wantedPitch=0,wantedZoom=0,yaw=0,pitch=0,zoom=0
  let still='',shadow=true,elapsed=0,departure=0
  let last=0,lastTick=0,time=0,breathing=.4,glance=0,until=4,down=false,section=0,panel=0
  let pointer,quality=1,tally=0,count=0,headroom=0,slow=0,shadowTime=-Infinity
  function change(id){
    previous=current
    current=id
    groups.forEach((g,i)=>g.visible=i===id)
    body.select(id)
  }
  function select(id,immediate=false){
    next=id
    if(immediate||current<0){
      change(id);swap=0
      rifleHold=Number(id===2)
      mass=[0,.022,-.011][id]
      offset=[.032,.055,-.004][id]
      optic=[1.18,1.12,1.46][id]
    }
  }
  function reset(){wantedYaw=wantedPitch=wantedZoom=0}
  function turn(dx,dy){wantedYaw+=dx;wantedPitch=clamp(wantedPitch+dy,inspect?-1.36:-.22,inspect?1.36:.22)}
  function zoomBy(d){wantedZoom=clamp(wantedZoom+d,-.32,inspect?1.65:.43)}
  canvas.onpointerdown=e=>{
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(pointer?.id!==e.pointerId)return
    turn((e.clientX-pointer.x)*.009,(e.clientY-pointer.y)*.006)
    pointer.x=e.clientX;pointer.y=e.clientY
  }
  canvas.onlostpointercapture=()=>pointer=null
  canvas.onwheel=e=>{e.preventDefault();zoomBy(-Math.sign(e.deltaY)*.1)}
  function draw(now,active,state,drawer){
    const interval=lastTick?(now-lastTick)/1000:.016
    lastTick=now
    // Idle breathing needs half the draws on a 60 Hz display. Wake on
    // the first interaction, keeping inspections and deployment at full rate.
    const idle=last&&!pointer&&!inspect&&!focus&&!swap&&current===next&&deployTime<0
      &&Math.abs(wantedYaw-yaw)+Math.abs(wantedPitch-pitch)+Math.abs(wantedZoom-zoom)<.002
      &&Math.abs(section-Number(active))<.002&&Math.abs(panel-Number(drawer||state==='network'))<.002
    if(idle&&now-last<32.5)return
    const dt=last?clamp((now-last)/1000,0,.095):.016
    last=now
    const motion=settings.motion,quiet=motion<.01
    const ease=(v,to,speed=7)=>quiet?to:damp(v,to,speed,dt)
    const w=innerWidth,h=innerHeight,aspect=w/h,portrait=aspect<=1
    elapsed+=dt
    // Downshift on sustained missed refreshes. A single import, resize or
    // tab switch must not pull the stage down an entire quality tier.
    if(settings.quality===-1&&elapsed>.45&&!quiet&&!document.hidden&&state!=='loading'){
      tally+=Math.min(.04,interval);count++
      if(interval>.021)slow++
      if(count>=24){
        const average=tally/count
        if(slow>=4&&average>.0186){
          quality=Math.max(.63,quality-(average>.024 ? .16 : .07))
          headroom=0
        }else if(average<.01692&&slow===0){
          // Require four clean windows before allocating a larger MSAA buffer.
          if(++headroom>=4){
            quality=Math.min(1,quality+.035)
            headroom=0
          }
        }else headroom=0
        tally=count=slow=0
      }
    }else tally=count=slow=headroom=0
    const scale=settings.quality===-1?quality:[.65,.83,1,1.2][settings.quality]
    const ratio=Math.min(devicePixelRatio,1.5,1920/w,1200/h)*scale
    // With the portrait camera, the empty sides of a wide viewport can
    // otherwise account for most of a full-screen multisampled buffer.
    const width=inspect||focus>0||zoom>.06||wantedZoom>.06||portrait?w:Math.min(w,Math.ceil(1.26*h))
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(width*ratio,h*ratio,false)
    const full=settings.quality===-1 ? scale>(shadow ? .81 : .92) : settings.quality>0
    if(full!==shadow){
      shadow=full
      for(const mesh of receivers)mesh.receiveShadow=full
      shadowTime=-Infinity
    }
    const signature=[w,h,scale,active,drawer,current,next,inspect,wantedPitch,wantedYaw,wantedZoom,state].join('/')
    if(quiet&&signature===still)return
    still=quiet?signature:''
    for(const o of details)o.visible=full||h>680
    time+=dt*motion
    section=ease(section,active?1:0)
    panel=ease(panel,drawer||state==='network'?1:0)
    yaw=ease(yaw,wantedYaw,16);pitch=ease(pitch,wantedPitch,16);zoom=ease(zoom,wantedZoom,12)
    breathing=(breathing+dt*motion*(.268+.016*Math.sin(.37*time)))%1
    const breath=Math.cos(breathing*2*Math.PI)
    if(time>until){
      down=!down
      until=time+(down?1.8+2*Math.random():3+4*Math.random())
      if(down)foley('kitCloth',.075,-.17)
    }
    const deploying=deployTime>=0
    if(deploying){
      if(deployTime<.56&&deployTime+dt>=.56)foley('kitLatch',.23,.08)
      const progress=parseFloat(document.querySelector('#loading-line b').style.width)/100||0
      deployTime+=dt
      departure=ease(departure,Math.min(1,deployTime*.41+progress*.4),8)
    }
    const depart=quiet?0:smooth(departure,0,1)
    const brace=quiet?0:smooth(deployTime,.24,.67)*(1-smooth(deployTime,.72,1.15))
    edge.intensity=5+depart*4;warm.intensity=.54+.7*brace
    const prev=focus
    focus=quiet?(inspect?2.4:0):clamp(focus+dt*(inspect?1:-2.55),0,2.4)
    if(inspect)gestureFrame=focus*24
    inspectionGain=ease(inspectionGain,inspect?1:0,14)
    if(!quiet&&focus>prev){
      if(prev<.74&&focus>=.74)foley('kitSling',.14,.09)
      if(prev<1.21&&focus>=1.21)foley('kitLatch',.21,.11)
      if(prev<1.54&&focus>=1.54)foley('kitTick',.1,.04)
    }
    // Returning from the turntable must not replay the mechanical check.
    // On an interruption, seat the magazine before releasing the grip.
    const study=smooth(focus,0,.72)
    if(inspect){
      check=smooth(focus,.72,1.05)*(1-smooth(focus,1.1,1.26))
      reach=smooth(focus,.23,.72)*(1-smooth(focus,1.28,1.64))
    }else{
      check=quiet?0:Math.max(0,check-dt*7)
      if(!check)reach=quiet?0:Math.max(0,reach-dt*3.6)
    }
    const isolate=smooth(focus,1.52,2.29)
    frameSize=ease(frameSize,[.38,0,1][current],8)
    const speed=[1.04,.82,1.23][next]
    swap=quiet?Number(next!==current):clamp(swap+(next===current?-1:1)*2*dt/speed,0,1)
    if(swap===1&&next!==current){
      change(next)
      foley(['kitArc','kitVex','kitRail'][current],.23,.06)
    }
    const dip=smooth(swap,.14,.96)
    const nod=smooth(swap,0,.42)
    glance=ease(glance,deploying?0:down||study>.01?.92:.43,4.8)
    // Solve hands before applying the orbit. All targets share one weapon transform.
    actor.rotation.set(0,0,0)
    actor.scale.x=1
    body.pose(dt*motion,breath,glance,nod,.085*Math.sin(time*.73)+.51*depart,.022*Math.sin(time*.51))
    const weight=mass=ease(mass,[0,.022,-.011][current],13)
    offset=ease(offset,[.032,.055,-.004][current],13)
    optic=ease(optic,[1.18,1.12,1.46][current],11)
    gripShift=ease(gripShift,[0,2,-3][current],16)
    // A short change of focus masks the weapon handoff at the low point.
    const handoff=smooth(swap,.68,1)
    const other=next===current?previous:next
    const amount=other<0?0:handoff*.5
    exchange.value.set(0,0,0).setComponent(current,1-amount)
    if(amount)exchange.value.setComponent(other,-amount)
    groups.forEach((g,i)=>g.visible=i===current||(i===other&&amount>0))
    const blur=Math.sin(isolate*Math.PI)*1.6+handoff*1.25
    const filter=blur>.1?'blur('+blur.toFixed(1)+'px)':''
    if(canvas.style.filter!==filter)canvas.style.filter=filter
    const tilt=-.55+weight*1.1+.25*dip-.045*frameSize+.34*study+.12*brace+.021*Math.sin(time*1.28)*motion
    // The compact stock can tuck inboard. Move the whole hold forward
    // with the cant so the butt stays clear of the shoulder harness.
    const tuck=clamp(mass/.022,0,1)*(1-study)*(1-dip)
    // The deep Frostline magazine needs clearance in front of the chest rig.
    // Move the shared hand target with the rifle and preserve the inspection pivot.
    rifleHold=ease(rifleHold,Number(current===2),12)
    const carry=rifleHold*(1-study)
    const center=offset+.029*frameSize+.01*dip-.037*tuck-.056*carry
    gun.position.set(center+.008*Math.sin(time*.53),1.354+weight*.7+breath*.007-.126*dip+.105*study+.045*brace,.205+.015*breath+.035*study+.123*tuck+.115*carry)
    gun.rotation.set(.08+.29*study-.21*check,-1.32+.078*Math.sin(time*.46)+.23*study+.235*tuck+.20*carry,tilt-.049*tuck,'ZYX')
    if(!quiet){
      const gain=[1,1.08,.78][current]*motion
      addGesture(gun,gestures.inspect,gestureFrame,gain*inspectionGain)
      addGesture(gun,gestures.brace,deployTime*24,gain)
      addGesture(gun,gestures.lower,next===current?24-12*swap:12*swap,gain)
    }
    for(const g of [parts.cassette,parts.vexCell,parts.railCell])g.position.set(0,0,0)
    const cell=parts[names[current][1]]
    if(current===0)cell.position.x=-2.8*check
    else cell.position.y=-3.1*check
    if(isolated&&isolate<=.5){actor.add(gun);isolated=false}
    if(!isolated)body.hold(gun,current,2.25*nod+1.25*brace+.35*Math.sin(time*1.7)+gripShift-[0,2,-3][current],reach,check)
    const mouth=body.bones.Head.localToWorld(new V(0,.043,.114))
    steam(mouth,breathing,motion*(1-study))
    coverage.value=1-smooth(isolate,0,.48)
    model.visible=coverage.value>0
    if(isolate>.5&&!isolated){isolated=true;turntable.add(gun)}
    if(isolated){
      const blend=smooth(isolate,.5,1)
      gun.position.lerp(new V(-[.09,.075,.14][current],1.478,0),blend)
      gun.rotation.set(lerp(gun.rotation.x,.05,blend),lerp(gun.rotation.y,-1.26,blend),gun.rotation.z*(1-blend),'ZYX')
      turntable.position.set(0,1.45,0)
      gun.position.y-=1.45
      turntable.rotation.set(pitch*blend,yaw*blend,0,'YXZ')
    }
    actor.scale.x=1+.055*(1-study)
    actor.rotation.y=(yaw+.075-.21*section)*(1-study)
    // Follow the forward carry during rotation so the stock clears the rack.
    const orbitOffset=.06*(carry+tuck)*Math.sin(yaw)
    const pos=portrait?.5:lerp(.665,.514-orbitOffset,section)+.055*panel+.044*depart
    let height=1.39+(portrait?(active?-.175:-.21):0)+.026*section+.06*depart+.055*panel
    // Leave both ends inside the gap between the rack and stats at rest.
    const compact=w<=950||h<=600
    const rifleSpace=carry*clamp((compact?7.74:7.28)/Math.max(aspect,1.64)-2.9,.34,1.72)
    const smgSpace=tuck*clamp((compact?4.6:4.33)/Math.max(aspect,1.64)-2.19,.055,.61)
    const clearance=portrait?0:section*(rifleSpace+smgSpace)
    const depth=2.31+clearance+.21*(1-section)-.62*depart-.18*panel+.29*frameSize-.105*dip
    height+=.074*dip-.06*frameSize
    const framing=portrait?Math.max(1,.83/aspect,active?1.72:1.58):Math.max(h<=410?1.055:1,1.64/aspect)
    const inspection=optic*Math.max(1,1.75/aspect)
    const z=lerp(depth*framing,inspection,isolate)*Math.exp(-zoom*.57)
    height=lerp(height,1.45,study*.68+.32*isolate)
    camera.position.set(0,height+pitch*(1-study),z)
    camera.lookAt(0,height,0)
    const left=Math.round(clamp(pos*w-width*.5,0,w-width))
    if(canvas.style.left!==left+'px')canvas.style.left=left+'px'
    if(canvas.style.width!==width+'px')canvas.style.width=width+'px'
    camera.setViewOffset(w,h,left+(.5-pos)*w*(1-isolate),portrait?(active?.025:.046)*h*(1-isolate):0,width,h)
    if(shadow&&(quiet||swap||focus||deploying||pointer||Math.abs(wantedYaw-yaw)>.002||now-shadowTime>31)){
      renderer.shadowMap.needsUpdate=true
      shadowTime=now
    }
    renderer.render(scene,camera)
    if(!canvas.classList.contains('ready')&&canvas.width>1&&canvas.height>1){
      if(renderer.getContext().isContextLost())throw Error('WebGL context lost')
      if(!renderer.info.render.calls)throw Error('Operator did not render')
      canvas.classList.add('ready')
    }
  }
  await new Promise(resolve=>requestAnimationFrame(resolve))
  if(!needed())return null
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  select(settings.primary,true)
  camera.position.set(0,1.33,2.8)
  progress(86,'Preparing shaders')
  await withDeadline(renderer.compileAsync(scene,camera),22000,'Operator preview')
  progress(96,'Rendering operator')
  function dispose(){
    const resources=new Set([scene.environment,key.shadow,arsenal.rime])
    scene.traverse(o=>{
      if(o.skeleton)resources.add(o.skeleton)
      if(!o.material)return
      resources.add(o.geometry);resources.add(o.material)
      for(const value of Object.values(o.material))if(value?.isTexture)resources.add(value)
      if(o.material.userData.surface)resources.add(o.material.userData.surface)
    })
    for(const item of resources){
      if(item?.isTexture)item.image?.close?.()
      item?.dispose()
    }
    renderer.dispose()
    // Drop multisampled renderbuffers too. The next visit creates a
    // fresh context on this canvas with the original camera settings.
    canvas.width=canvas.height=1
    canvas.style.filter=canvas.style.left=canvas.style.width=''
    canvas.classList.remove('ready')
    canvas.onpointermove=canvas.onpointerdown=canvas.onlostpointercapture=canvas.onwheel=null
  }
  return {draw,select,turn,reset,dispose,zoom:zoomBy,integrated:integratedGraphics(rendererId(renderer)),
    deploy(){deployTime=departure=0;reset()},
    cancel(){deployTime=-1;departure=0},
    inspect(value){inspect=value;reset()}
  }
}
