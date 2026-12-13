import * as T from 'three'
import {asset} from '../assets.js'
import {createOutpost} from '../outpost/index.js'
import {createSentinel} from '../opposition/index.js'
import {createViewmodel} from '../viewmodel/index.js'
import {createAirlift} from '../airlift/index.js'
import {createReactive} from '../reactive/index.js'
import {makeGround,loadTerrain} from './terrain.js'
import {addSun,createSky,bakeReflections,snowField,sunDirection} from './sky.js'
import {Effects} from './effects.js'
import {Grade} from './post.js'
import {initialLevel,pixelBudget,adjustQuality} from './quality.js'
import {clamp,damp,mix} from '../game/math.js'
import {eye} from '../game/player.js'
import {sight} from '../game/collision.js'

const sunRay=new T.Vector3(), shadowRay=new T.Vector3()
function sunlit(world,origin) {
  shadowRay.copy(origin).addScaledVector(sunDirection,58)
  return sight(world,origin,shadowRay)
}
export function rendererId(renderer) {
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
}

export class Graphics {
  constructor(canvas,settings) {
    this.canvas=canvas
    this.settings=settings
    const renderer=this.renderer=new T.WebGLRenderer({
      canvas,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false
    })
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.02
    renderer.info.autoReset=false
    this.gpu=rendererId(renderer)
    this.slow=/(?:U?HD) Graphics|swiftshader|llvmpipe|Mali|Adreno|PowerVR/i.test(this.gpu)
      ||matchMedia('(pointer: coarse)').matches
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
    const assets=loadTerrain()
    const vm=this.vm=createViewmodel()
    const world=this.world=createOutpost(scene)
    this.sun=addSun(scene,renderer,level)
    const terrain=await assets
    this.terrain=terrain
    createSky(scene,terrain)
    makeGround(scene,terrain)
    progress(.46)
    await Promise.all([world.ready,vm.ready])
    progress(.6)
    await new Promise(resolve=>requestAnimationFrame(resolve))
    this.reflections=bakeReflections(renderer,scene,new T.Vector3(.2,2.25,15.8),level)
    vm.scene.environment=scene.environment
    this.airlift=createAirlift(scene)
    await this.airlift.ready
    this.snow=snowField(scene,level)
    this.effects=new Effects(scene)
    this.reactive=createReactive(scene,world)
    this.grade=new Grade(renderer,level,terrain)
    for(let i=0;i<4;i++)this.pools[i%2].push(this.createUnit(i%2))
    this.resize()
    progress(.78)
    this.camera.position.set(world.start.x,1.635,world.start.z)
    this.camera.rotation.x=.042
    this.camera.updateMatrixWorld()
    this.effects.light.visible=level>1
    renderer.setRenderTarget(this.grade.world)
    const worldPrograms=renderer.compileAsync(scene,this.camera)
    renderer.setRenderTarget(this.grade.layer)
    const closePrograms=renderer.compileAsync(vm.scene,vm.camera)
    renderer.setRenderTarget(null)
    await Promise.all([worldPrograms,closePrograms])
    progress(.92)
    return world
  }
  createUnit(variant){
    const unit=createSentinel(variant)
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
  setLevel(level){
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
    const scale=Math.min(Math.max(1,devicePixelRatio),Math.sqrt(pixels/(width*height)))*this.scale
    const w=Math.max(2,2*Math.round(width*scale*.5)),h=Math.max(2,2*Math.round(height*scale*.5))
    this.renderer.setSize(w,h,false)
    this.camera.aspect=ratio
    this.camera.updateProjectionMatrix()
    this.vm.resize(ratio)
    this.grade.resize(w,h)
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
    this.setLevel(level)
  }
  sync(sim,dt){
    const {camera,vm,world,settings,fx}=this, p=sim.player
    const t=sim.time, motion=settings.motion
    const fall=p.death>=0?clamp(p.death*1.65):0
    const head=eye(p)
    const walk=p.move*(1.-p.ads*.79)*(1.-p.slide)*motion
    const damage=Math.exp(-p.hurt*3.6), rush=p.sprint
    const roll=Math.cos(p.bob)*walk*.005
    const lean=(Math.cos(p.yaw)*p.vx-Math.sin(p.yaw)*p.vz)*.0022*motion
    camera.position.copy(head)
    camera.position.y+=Math.sin(p.bob*2)*walk*(.017+.014*rush)-p.landing*.064*motion
    if(fall)camera.position.y=mix(camera.position.y,p.y+.33,fall)
    const trauma=motion*damage*.012
    camera.rotation.set(p.pitch+p.kick+Math.sin(t*69)*trauma+fall*.23,
      p.yaw+p.kickYaw+Math.cos(t*58)*trauma,roll-lean+p.slide*.04*motion-fall*.62,'YXZ')
    const fov=2*Math.atan(Math.tan(T.MathUtils.degToRad(settings.fov*.5))*(16/9)/Math.min(16/9,Math.max(1.1,camera.aspect)))
    camera.fov=T.MathUtils.radToDeg(fov)*(1.-p.ads*.385)+rush*5.2*motion+p.slide*3.5*motion
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.shade=damp(this.shade,sunlit(world,head)?0:1,14,dt)
    sunRay.copy(camera.position).addScaledVector(sunDirection,87).project(camera)
    fx.sun.set(sunRay.x*.5+.5,sunRay.y*.5+.5)
    fx.glare=damp(fx.glare,sunRay.z<1&&Math.abs(sunRay.x)<1.24&&Math.abs(sunRay.y)<1.35?1-this.shade:0,12,dt)
    fx.time=t; fx.damage=damage; fx.stress=clamp(1-p.health/45)
    fx.pulse=Math.exp(-Math.max(0,t-sim.pulseTime)*6)+.54*clamp(p.stun*2.8)
    fx.grain=settings.grain?1:0
    vm.update(dt,{...p,time:t,move:p.move*mix(.4,1,motion),shade:this.shade,
      equip:Math.max(0,p.equip-fall*1.35),swayX:p.swayX*motion,swayY:p.swayY*motion})
    this.snow(t,this.canvas.height)
    this.airlift.update(dt,sim)
    this.world.update?.(dt,t)
    for(const [e,actor] of this.units)if(!sim.enemies.includes(e))this.recycle(e,actor)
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
      if(actor.friendly!==(e.team===p.team))actor.setFriendly(e.team===p.team)
      actor.root.position.set(e.x,e.y-sink,e.z)
      const yaw=actor.root.rotation.y=e.yaw+Math.PI
      const speed=Math.max(.1,Math.hypot(e.vx,e.vz))
      e.time=t
      e.shade=damp(e.shade,sunlit(world,{x:e.x,y:1.05,z:e.z})?0:1,18,dt)
      actor.update(dt,{...e,alert:1,aim:e.pitch,hit:e.hitReact,
        strafe:(e.vx*Math.cos(yaw)-e.vz*Math.sin(yaw))/speed,
        forward:(e.vx*Math.sin(yaw)+e.vz*Math.cos(yaw))/speed})
      actor.root.updateMatrixWorld(true)
      for(const key of ['head','chest','muzzle'])actor.pose[key].setFromMatrixPosition(actor[key].matrixWorld)
    }
    for(const event of sim.events){
      this.effects.event(event,vm,camera,sim)
      this.reactive.event(event.type==='remoteFire'?{...event,type:'fire'}:event)
    }
    this.reactive.update(dt,sim)
    this.effects.update(sim,dt,this.canvas.height,this.level)
  }
  draw(vm=true){
    this.grade.render(this.scene,this.camera,vm?this.vm:null,this.fx)
  }
}
