import * as T from 'three'
import {asset} from '../assets.js'
import {pending,prefetchFile} from '../loading.js'
import {prepareOutpost} from '../outpost/index.js'
import {createSentinel} from '../opposition/index.js'
import {createViewmodel} from '../viewmodel/index.js'
import {createAirlift} from '../airlift/index.js'
import {createReactive} from '../reactive/index.js'
import {makeGround,loadTerrain} from './terrain.js'
import {addSun,createSky,bakeReflections,snowField,sunDirection} from './sky.js'
import {loadReflection} from './reflections.js'
import {SignalField,thermalLayer} from './signal.js'
import {gun} from '../game/weapons.js'
import {Effects} from './effects.js'
import {Grade} from './post.js'
import {initialLevel,pixelBudget,adjustQuality,rendererId,integratedGraphics} from './quality.js'
import {clamp,damp,mix} from '../game/math.js'
import {playerHeight} from '../game/player.js'
import {vaultPose} from '../game/traversal.js'
import {sight} from '../game/collision.js'

const sunRay=new T.Vector3(), shadowRay=new T.Vector3()
function sunlit(world,origin) {
  shadowRay.copy(origin).addScaledVector(sunDirection,58)
  return sight(world,origin,shadowRay)
}
export {rendererId}

export function prefetchArena(){
  if(globalThis.ASTRA_ASSETS)return
  const data=import.meta.env.PROD?'.webp':'.png'
  const groups={
    terrain:['slab.webp','snow.webp','slab-nrh'+data,'snow-nrh'+data,'weather'+data,'north.webp','south.webp','ridge.bin'],
    outpost:['concrete_wall_009_diff_1k.jpg','concrete_wall_009_nor_gl_1k.jpg','concrete_wall_009_arm_1k.jpg',
      'snow_02_diff_1k.jpg','snow_02_nor_gl_1k.jpg','patina.webp'],
    opposition:['korva-base.webp','korva-detail.webp','korva-surface.webp','korva-lod.bin','korva-occlusion.bin'],
  }
  for(const [folder,names] of Object.entries(groups)){
    for(const file of names)prefetchFile(asset('/'+folder+'/'+file))
  }
}

// Yield between CPU-heavy batches without imposing a frame of delay on
// every batch. The browser can paint, process a cancel or accept a turn.
const yieldTask=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))

async function uploadSurfaces(renderer,terrain,scene,weapon,progress){
  const textures=new Set(Object.values(terrain))
  const scan=object=>{
    const m=object.material
    if(!m)return
    for(const t of [m.map,m.normalMap,m.roughnessMap,m.emissiveMap,m.userData?.surface]){
      if(t?.image&&!t.isRenderTargetTexture)textures.add(t)
    }
  }
  scene.traverse(scan)
  weapon.traverse(scan)
  let i=0,start=performance.now()
  for(const t of textures){
    renderer.initTexture(t)
    i++
    if(performance.now()-start>9){
      progress(.73+.09*i/textures.size)
      await yieldTask()
      start=performance.now()
    }
  }
}

export class Graphics {
  constructor(canvas,settings) {
    this.canvas=canvas
    this.weaponState={}
    this.eye=new T.Vector3()
    this.lightProbe=new T.Vector3()
    this.viewVolume=new T.Frustum()
    this.viewProjection=new T.Matrix4()
    this.settings=settings
    const renderer=this.renderer=new T.WebGLRenderer({
      canvas,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false
    })
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.02
    renderer.info.autoReset=false
    this.gpu=rendererId(renderer)
    this.slow=integratedGraphics(this.gpu)
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(66,16/9,.044,350)
    this.camera.rotation.order='YXZ'
    this.fx={time:0,grain:1,sun:new T.Vector2(),glare:0,damage:0,stress:0,pulse:0}
    this.level=initialLevel(this.settings.quality,this.slow)
    this.quality=this.settings.quality
    this.scale=1
    this.units=new Map()
    this.pools=[[],[]]
    this.shade=0
    this.frame=0
    this.elapsed=0
  }
  async init(progress=()=>{}){
    T.DefaultLoadingManager.setURLModifier(asset)
    const {renderer,scene,level}=this
    progress(.1)
    const assets=pending(loadTerrain())
    const probe=loadReflection().catch(()=>null)
    const vm=this.vm=createViewmodel()
    pending(vm.ready)
    await yieldTask()
    progress(.15)
    this.airlift=createAirlift(scene)
    await yieldTask()
    for(let i=0;i<8;i++){
      this.pools[i%2].push(this.createUnit(i%2))
      if(i===0||i===1||i===4){
        progress(.18+i*.02)
        await yieldTask()
      }
    }
    let sections=0
    const world=this.world=await prepareOutpost(scene,()=>{
      progress(.27+.17*(1-Math.exp(-(++sections)*.18)))
      return yieldTask()
    })
    this.sun=addSun(scene,renderer,level)
    this.outpostChunks=world.group.children.filter(o=>o.isMesh&&o.name.startsWith('Outpost / '))
    for(const mesh of this.outpostChunks){
      mesh.geometry.computeBoundingBox()
      mesh.matrixAutoUpdate=false // station vertices are built in world space
    }
    progress(.45)
    const terrain=await assets
    this.terrain=terrain
    // Limit oblique texture taps on the automatic integrated-GPU path.
    // Retain the authored textures. Only the sampling cost changes.
    this.worldTextures=new Set(Object.values(terrain))
    for(const {material} of this.outpostChunks){
      for(const tex of [material.map,material.normalMap,material.roughnessMap]){
        if(tex?.anisotropy>2)this.worldTextures.add(tex)
      }
    }
    await yieldTask()
    const sky=createSky(scene,terrain)
    makeGround(scene,terrain)
    progress(.46)
    const [cached]=await Promise.all([probe,world.ready,vm.ready,this.airlift.ready,this.pools[0][0].ready])
    vm.scene.traverse(o=>{
      const m=o.material
      if(!m)return
      for(const tex of [m.normalMap,m.userData?.surface]){
        if(tex?.anisotropy>2)this.worldTextures.add(tex)
      }
    })
    this.configureFiltering()
    progress(.6)
    await yieldTask()
    this.reflections=cached??bakeReflections(renderer,scene,new T.Vector3(.2,2.25,15.8),level)
    if(cached)scene.environment=cached.texture
    vm.scene.environment=scene.environment
    this.snow=snowField(scene,level)
    this.signal=new SignalField(scene,sky)
    this.effects=new Effects(scene)
    this.reactive=createReactive(scene,world)
    this.grade=new Grade(renderer,level,terrain)
    this.resize()
    progress(.68)
    await yieldTask()
    this.camera.position.set(world.start.x,1.635,world.start.z)
    this.camera.rotation.x=.042
    this.camera.updateMatrixWorld()
    this.effects.light.visible=level>1
    renderer.setRenderTarget(this.grade.world)
    const worldPrograms=pending(renderer.compileAsync(scene,this.camera))
    renderer.setRenderTarget(this.grade.layer)
    const closePrograms=pending(renderer.compileAsync(vm.scene,vm.camera))
    const postPrograms=pending(this.grade.compile())
    progress(.73)
    await uploadSurfaces(renderer,terrain,scene,vm.scene,progress)
    progress(.82)
    await Promise.all([worldPrograms,closePrograms,postPrograms])
    progress(.92)
    return world
  }
  async warmUp(sim,progress=()=>{}){
    // CompileAsync links programs, but some drivers wait until first draw
    // to specialize them. Exercise the rare passes behind the loading screen.
    if(this.warmed)return
    const {signal,renderer,effects,vm}=this
    const sample=this.units.values().next().value
    if(!sample)return
    const p=sim.player
    signal.wave.visible=signal.beacon.visible=effects.pulse.visible=sample.thermal.visible=true
    // The nearest ally spawns just outside the camera frustum.
    // Place the sample on the center ray to force an actual skinned draw.
    sample.root.visible=true
    sample.root.position.set(0,0,12)
    sample.thermal.frustumCulled=false
    sample.thermal.material.uniforms.power.value=1
    signal.beacon.position.set(0,0,6)
    signal.wave.position.set(0,0,2)
    effects.pulse.position.set(0,1,2)
    effects.marks.count=effects.trails.count=effects.cases.count=1
    const target=this.grade.world
    renderer.setRenderTarget(target)
    renderer.setScissorTest(true)
    renderer.setScissor(0,0,8,8)
    renderer.render(this.scene,this.camera)
    progress(.955)
    await yieldTask()
    for(const weapon of [1,2,3,0]){
      vm.update(0,{weapon,ads:1,shot:.01,ammo:p.ammo})
      renderer.render(vm.scene,vm.camera)
    }
    renderer.setScissorTest(false)
    renderer.setRenderTarget(null)
    progress(.978)
    await yieldTask()
    effects.reset()
    sample.thermal.frustumCulled=true
    sample.thermal.visible=signal.wave.visible=signal.beacon.visible=false
    this.sync(sim,0)
    this.warmed=true
  }
  createUnit(variant){
    const unit=createSentinel(variant)
    unit.thermal=thermalLayer(unit)
    unit.motion={}
    this.scene.add(unit.root)
    unit.root.visible=false
    unit.pose={muzzle:new T.Vector3(),chest:new T.Vector3(),head:new T.Vector3()}
    return unit
  }
  recycle(e,unit) {
    unit.root.visible=false
    e.pose=undefined
    this.pools[e.variant].push(unit)
    this.units.delete(e)
  }
  reset(){
    for(const [e,actor] of this.units)this.recycle(e,actor)
    this.shade=0
    this.effects.reset()
    this.reactive.reset()
    this.fx.glare=0
    this.frame=0
    this.elapsed=0
  }
  configure(){
    if(this.quality===this.settings.quality)return
    this.quality=this.settings.quality
    const target=initialLevel(this.quality,this.slow)
    this.elapsed=0;this.frame=0
    this.scale=1
    this.setLevel(target)
  }
  configureFiltering(){
    const light=this.slow&&this.quality<0
    for(const tex of this.worldTextures){
      tex.userData.authoredAnisotropy??=tex.anisotropy
      const target=Math.min(light?2:4,tex.userData.authoredAnisotropy)
      if(tex.anisotropy!==target){tex.anisotropy=target;tex.needsUpdate=true}
    }
  }
  setLevel(level){
    this.configureFiltering()
    if(level!==this.level){
      this.level=level
      this.grade.dispose()
      this.grade=new Grade(this.renderer,level,this.terrain)
      const s=this.sun.shadow
      const size=[1536,2048,3072,4096][level]
      s.mapSize.set(size,size)
      s.map?.dispose()
      s.map=null
      s.needsUpdate=true
      s.radius=level>1?2.15:1.5
    }
    this.resize()
  }
  resize(){
    if(!this.grade)return
    const width=Math.max(1,window.innerWidth),height=Math.max(1,window.innerHeight)
    const ratio=width/height
    const pixels=pixelBudget(this.level,this.slow,this.quality<0)
    const scale=Math.min(Math.min(window.devicePixelRatio,1.5),Math.sqrt(pixels/(width*height)))
    const w=Math.max(2,2*Math.round(width*scale*.5)),h=Math.max(2,2*Math.round(height*scale*.5))
    if(this.canvas.width!==w||this.canvas.height!==h)this.renderer.setSize(w,h,false)
    this.camera.aspect=ratio
    this.camera.updateProjectionMatrix()
    this.vm.resize(ratio)
    this.grade.resize(w,h,this.scale)
    this.canvas.dataset.sceneWidth=this.grade.width
  }
  adaptive(dt){
    if(this.settings.quality>=0)return
    if(dt<=0||document.hidden)return
    this.elapsed+=Math.min(dt,.12)
    this.frame++
    if(this.elapsed<1.15)return
    const rate=this.frame/this.elapsed
    if(rate>58&&this.scale<1&&this.elapsed<4)return
    this.elapsed=0;this.frame=0
    const [level,scale]=adjustQuality(this.level,this.scale,rate,this.slow)
    if(level===this.level&&scale===this.scale)return
    this.scale=scale
    if(level!==this.level)this.setLevel(level)
    else{
      this.grade.setScale(scale)
      this.canvas.dataset.sceneWidth=this.grade.width
    }
  }
  cullFog(storm){
    // Three's exp2 fog uses projected depth, not radial distance. Only drop
    // complete batches when even their nearest corner receives >99.8% fog.
    const hiddenAt=storm>.2?2.55/this.scene.fog.density:Infinity
    const m=this.camera.matrixWorldInverse.elements
    const x=-m[2],y=-m[6],z=-m[10],d=-m[14]
    this.fogDepth=hiddenAt
    // Bounding spheres of long walls overlap the frustum well after the
    // buildings go off screen. Check tighter world-space bounds as well.
    const volume=this.viewVolume.setFromProjectionMatrix(
      this.viewProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse))
    const all=this.sun.shadow.needsUpdate
    for(const mesh of this.outpostChunks){
      const b=mesh.geometry.boundingBox
      const nearest=x*(x>0?b.min.x:b.max.x)+y*(y>0?b.min.y:b.max.y)+z*(z>0?b.min.z:b.max.z)+d
      mesh.visible=all||nearest<hiddenAt&&volume.intersectsBox(b)
    }
  }
  sync(sim,dt){
    const {camera,vm,world,settings,fx}=this, p=sim.player
    const t=sim.time, motion=settings.motion, storm=this.signal.update(sim)
    const fall=p.death>=0?clamp(p.death*1.65):0
    const head=this.eye.set(p.x,p.y+playerHeight(p),p.z)
    const hip=1-p.ads
    const walk=p.move*hip*(1-p.slide)*motion
    const damage=Math.exp(-p.hurt*4.1)*(.42+.58*p.impactPower)
    // Footstep weight drops in midair. Let the carry and FOV instead
    // follow the continuous sprint pose, including the landing frame.
    const rush=p.sprint*(1-.24*Math.abs(p.jump))
    const vault=p.vault?vaultPose(p):0
    const lateral=clamp((Math.cos(p.yaw)*p.vx-Math.sin(p.yaw)*p.vz)/5,-1,1)
    const roll=Math.cos(p.bob)*walk*.004
    const lean=lateral*.014*motion*hip
    camera.position.copy(head)
    camera.position.y+=Math.sin(p.bob*2)*walk*(.012+.011*rush)-p.landing*.041*motion*hip
    if(fall)camera.position.y=mix(camera.position.y,p.y+.33,fall)
    // Flinch around the sight line so an impact cannot drag a shot off target.
    const trauma=motion*damage*damage*(.012+.016*hip)*Math.sin(p.hurt*39+1.15)
    camera.rotation.set(p.pitch+p.kick+fall*.23,p.yaw+p.kickYaw,
      roll-lean+(p.slide*(.024+.025*lateral)+.016*vault)*motion*hip-fall*.62+trauma*Math.cos(p.impactDir+p.yaw),'YXZ')
    const fov=2*Math.atan(Math.tan(T.MathUtils.degToRad(settings.fov*.5))*(16/9)/Math.min(16/9,Math.max(1.1,camera.aspect)))
    const pace=Math.max((5.5+3.65*p.rush)*rush,7.5*p.slide*p.move)
    camera.fov=T.MathUtils.radToDeg(fov)*(1-p.ads*gun(p).zoom)+pace*motion*hip
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.cullFog(storm)
    this.shade=damp(this.shade,sunlit(world,head)?0:1,14,dt)
    sunRay.copy(camera.position).addScaledVector(sunDirection,87).project(camera)
    fx.sun.set(sunRay.x*.5+.5,sunRay.y*.5+.5)
    fx.glare=damp(fx.glare,sunRay.z<1&&Math.abs(sunRay.x)<1.24&&Math.abs(sunRay.y)<1.35?(1-this.shade)*(1-storm):0,12,dt)
    fx.time=t; fx.damage=damage; fx.stress=clamp(1-p.health/45)
    fx.scope=p.weapon===2?T.MathUtils.smoothstep(p.ads,.56,1)*(1-fall):0
    fx.pulse=Math.exp(-Math.max(0,t-sim.pulseTime)*6)+.54*clamp(p.stun*2.8)
    fx.grain=settings.grain?1:0
    const view=this.weaponState
    view.motion=motion;view.move=p.move;view.shade=this.shade
    view.lateral=lateral;view.landing=p.landing
    view.equip=Math.max(0,p.equip-fall*1.35)
    view.swayX=p.swayX*motion;view.swayY=p.swayY*motion
    view.ads=p.ads;view.sprint=rush;view.rush=p.rush;view.vault=vault;view.crouch=p.crouch;view.reload=p.reload
    view.shot=sim.localShotAge??p.shot;view.bob=p.bob;view.jump=p.jump;view.ammo=p.ammo
    view.yaw=p.yaw;view.pitch=p.pitch;view.slide=p.slide
    view.weapon=p.weapon;view.draw=p.draw;view.strike=p.strike
    vm.update(dt,view)
    this.snow(t,this.grade.height,storm)
    this.airlift.update(dt,sim)
    this.world.update?.(dt,t)
    for(const [e,actor] of this.units)if(!sim.enemies.includes(e))this.recycle(e,actor)
    const viewMatrix=camera.matrixWorldInverse.elements,projection=camera.projectionMatrix.elements
    const scaleX=projection[0],scaleY=projection[5]
    const padX=1.9*Math.sqrt(1+scaleX*scaleX),padY=1.9*Math.sqrt(1+scaleY*scaleY)
    const pixels=this.grade.height*scaleY*.95
    for(const e of sim.enemies) {
      let actor=this.units.get(e)
      if(!actor){
        actor=this.pools[e.variant].pop()??this.createUnit(e.variant)
        this.units.set(e,actor)
        actor.root.visible=true
        e.pose=actor.pose
        e.shade=0
      }
      const sink=e.death>2.32?clamp((e.death-2.32)/.65)*.81:0
      const cx=viewMatrix[0]*e.x+viewMatrix[4]*(e.y+.88)+viewMatrix[8]*e.z+viewMatrix[12]
      const cy=viewMatrix[1]*e.x+viewMatrix[5]*(e.y+.88)+viewMatrix[9]*e.z+viewMatrix[13]
      const depth=-(viewMatrix[2]*e.x+viewMatrix[6]*(e.y+.88)+viewMatrix[10]*e.z+viewMatrix[14])
      const thermal=p.thermal>0&&p.death<0&&e.death<0&&e.team!==p.team
      const occluded=depth>this.fogDepth+1.55
      actor.root.visible=depth> -2&&(!occluded||thermal)
        &&Math.abs(cx*scaleX)<depth+padX&&Math.abs(cy*scaleY)<depth+padY
      if(!actor.root.visible){
        actor.pose.head.set(e.x,e.y+playerHeight(e),e.z)
        actor.pose.muzzle.set(e.x-.42*Math.sin(e.yaw),e.y+playerHeight(e)-.23,e.z-.42*Math.cos(e.yaw))
        actor.pose.chest.set(e.x,e.y+1.13,e.z)
        continue
      }
      actor.thermal.geometry=actor.detail(pixels/Math.max(.01,depth))
      actor.mesh.visible=!occluded
      if(actor.friendly!==(e.team===p.team))actor.setFriendly(e.team===p.team)
      actor.thermal.visible=thermal
      if(actor.thermal.visible)actor.thermal.material.uniforms.power.value=clamp(p.thermal*4)
      actor.root.position.set(e.x,e.y-sink,e.z)
      const yaw=actor.root.rotation.y=e.yaw+Math.PI
      const speed=Math.max(.1,Math.hypot(e.vx,e.vz))
      e.time=t
      e.shade=damp(e.shade,sunlit(world,this.lightProbe.set(e.x,e.y+1.05,e.z))?0:1,18,dt)
      const pose=actor.motion
      pose.hiddenInFog=occluded;pose.small=depth*51>pixels
      pose.time=t;pose.shade=e.shade;pose.alert=1;pose.aim=e.pitch;pose.hit=e.hitReact
      pose.strafe=(e.vx*Math.cos(yaw)-e.vz*Math.sin(yaw))/speed
      pose.forward=(e.vx*Math.sin(yaw)+e.vz*Math.cos(yaw))/speed
      pose.y=e.y;pose.phase=e.phase;pose.move=e.move;pose.slide=e.slide;pose.bot=e.bot
      pose.shot=e.shot;pose.ads=e.ads;pose.reload=e.reload;pose.death=e.death
      pose.sprint=e.sprint;pose.crouch=e.crouch;pose.stun=e.stun;pose.jump=e.jump
      pose.shield=e.shield;pose.grounded=e.grounded;pose.landing=e.landing
      actor.update(dt,pose)
      actor.root.updateMatrixWorld(true)
      for(const key of ['head','chest','muzzle'])actor.pose[key].setFromMatrixPosition(actor[key].matrixWorld)
    }
    for(const event of sim.events){
      this.effects.event(event,vm,camera,sim)
      if(!event.predicted)this.reactive.event(event.type==='remoteFire'?{...event,type:'fire'}:event)
    }
    this.reactive.update(dt,sim)
    this.effects.update(sim,dt,this.grade.height,this.level)
  }
  draw(vm=true){
    this.grade.render(this.scene,this.camera,vm?this.vm:null,this.fx)
  }
}
