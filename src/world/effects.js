import * as T from 'three'
import { clamp, PI2 } from '../game/math.js'

const up=new T.Vector3(0,1,0), m=new T.Matrix4(), quat=new T.Quaternion()
const a=new T.Vector3(), b=new T.Vector3(), delta=new T.Vector3()
const white=new T.Color(), scale=new T.Vector3()
const tmp=new T.Object3D()
const rad=(s)=>s*(Math.random()*2-1)
const rand=(s)=>s*Math.random()
const glowVert=/* glsl */`
attribute float diameter;
attribute vec4 tint;
uniform float height;
varying vec4 opacity;
void main(){
  vec4 vp=modelViewMatrix*vec4(position,1.);
  gl_PointSize=clamp(height*diameter/max(.2,-vp.z),1.1,190.);
  gl_Position=projectionMatrix*vp;
  opacity=tint;
}`
const glowFrag=/* glsl */`
varying vec4 opacity;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float a=pow(max(0.,1.-r),2.);
  gl_FragColor=vec4(opacity.rgb,opacity.a*a);
}`

function marksTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.translate(64,64)
  const radial=ctx.createRadialGradient(0,0,0,0,0,64)
  radial.addColorStop(0,'rgba(0,0,0,.88)')
  radial.addColorStop(.22,'rgba(17,13,11,.96)')
  radial.addColorStop(.35,'rgba(64,48,36,.56)')
  radial.addColorStop(1,'rgba(20,19,18,0)')
  ctx.fillStyle=radial;ctx.fillRect(-64,-64,128,128)
  for(let i=0;i<110;i++){
    ctx.rotate(Math.random()*PI2)
    ctx.fillStyle=i%3?'rgba(6,4,3,.49)':'rgba(225,220,203,.28)'
    ctx.fillRect(8+rand(37),0,rand(9),rand(4))
  }
  return new T.CanvasTexture(canvas)
}
export class Effects {
  constructor(scene) {

    this.bits=Array.from({length:384},()=>({p:new T.Vector3(),vel:new T.Vector3(),time:0,life:0,tint:0,dust:false,flash:false,size:0}))
    this.lines=Array.from({length:48},()=>({start:new T.Vector3(),end:new T.Vector3(),t:0,tint:0}))
    this.arcStart=new T.Vector3()
    // Spent ferrules tumble away from the ejection port. All transforms and
    // ballistic state stay resident, including at overclocked SMG cadence.
    this.shells=Array.from({length:18},()=>({pos:new T.Vector3(),v:new T.Vector3(),spin:0,age:1,scale:1}))
    this.cases=new T.InstancedMesh(new T.CylinderGeometry(.007,.008,.035,8),
      new T.MeshStandardMaterial({color:0xe3ad5b,metalness:.73,roughness:.28}),this.shells.length)
    this.cases.frustumCulled=false
    this.cases.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.cases)
    this.time=0
    const hazy=new T.BufferGeometry()
    this.coords=new T.BufferAttribute(new Float32Array(512*3),3).setUsage(T.DynamicDrawUsage)
    this.colors=new T.BufferAttribute(new Float32Array(512*4),4).setUsage(T.DynamicDrawUsage)
    this.sizes=new T.BufferAttribute(new Float32Array(512),1).setUsage(T.DynamicDrawUsage)
    hazy.setAttribute('position',this.coords)
    hazy.setAttribute('diameter',this.sizes)
    hazy.setAttribute('tint',this.colors)
    const pointMat=new T.ShaderMaterial({uniforms:{height:{value:800}},vertexShader:glowVert,
      fragmentShader:glowFrag,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
    this.spots=new T.Points(hazy,pointMat)
    this.spots.frustumCulled=false
    const tip=new T.CylinderGeometry(.87,.08,1,4,1,false)
    const fire=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending, fog:false})
    this.trails=new T.InstancedMesh(tip,fire,512)
    this.trails.setColorAt(0,white.setHex(0xffffff))
    this.trails.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.trails.frustumCulled=false
    const decals=new T.MeshBasicMaterial({map:marksTexture(),transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
    this.marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),decals,90)
    this.marks.frustumCulled=false
    this.marks.count=0
    this.trails.count=0
    scene.add(this.trails,this.spots,this.marks)
    this.light=new T.PointLight(0x80dfff,0,4.7,1.65)
    this.light.visible=false
    scene.add(this.light)
    this.cursor=0
    this.pulse=new T.Mesh(new T.SphereGeometry(1,44,24),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
      uniforms:{fade:{value:0}},
      vertexShader:/* glsl */`
        varying vec3 v,n;
        void main(){
          vec4 pos=modelViewMatrix*vec4(position,1.);
          v=pos.xyz;n=normalMatrix*normal;
          gl_Position=projectionMatrix*pos;
        }`,
      fragmentShader:/* glsl */`
        uniform float fade;
        varying vec3 v,n;
        void main(){
          float r=1.-abs(dot(normalize(v),normalize(n)));
          gl_FragColor=vec4(.08,.66,1.,fade*(pow(r,3.)+.035+.024*cos(length(v)*23.)));
        }`,
    }))
    this.pulse.visible=false
    scene.add(this.pulse)
    this.reset()
  }
  reset(){
    this.nextBit=this.nextLine=this.nextShell=0
    this.cases.count=0
    for(const shell of this.shells)shell.age=1
    for(const bit of this.bits)bit.life=0
    for(const line of this.lines)line.t=1
    this.marks.count=0;this.cursor=0
    this.trails.count=0
    this.spots.geometry.setDrawRange(0,0)
    this.pulse.visible=false
  }
  cast(start,end,tint,radius,power=1){
    const index=this.trails.count
    if(index>=512)return
    delta.subVectors(end,start)
    const length=delta.length()
    if(length<.001)return
    delta.divideScalar(length)
    quat.setFromUnitVectors(up,delta)
    a.addVectors(start,end).multiplyScalar(.5)
    scale.set(radius,length,radius)
    this.trails.setMatrixAt(index,m.compose(a,quat,scale))
    this.trails.setColorAt(index,white.setHex(tint).multiplyScalar(power))
    this.trails.count++
  }
  glow(p,size,tint,power=1){
    if(this.count>=512)return
    const i=this.count++
    white.setHex(tint)
    this.coords.setXYZ(i,p.x,p.y,p.z)
    this.sizes.setX(i,size)
    this.colors.setXYZW(i,white.r,white.g,white.b,power)
  }
  mark(e){
    if(!e.normal)return
    tmp.position.copy(e.point).addScaledVector(e.normal,e.kind==='metal'?.046:.018)
    a.copy(e.normal)
    tmp.quaternion.setFromUnitVectors(b.set(0,0,1),a)
    tmp.rotateZ(rand(PI2))
    tmp.scale.setScalar(.107+rand(.098))
    tmp.updateMatrix()
    this.marks.setMatrixAt(this.cursor,tmp.matrix)
    this.cursor=(this.cursor+1)%90
    this.marks.count=Math.min(90,this.marks.count+1)
    this.marks.instanceMatrix.needsUpdate=true
  }
  line(start,end,tint=0){
    const line=this.lines[this.nextLine++%this.lines.length]
    line.start.copy(start);line.end.copy(end);line.t=0;line.tint=tint
  }
  particle(point,tint,life,size,dust=false,flash=false){
    const bit=this.bits[this.nextBit++%this.bits.length]
    bit.p.copy(point);bit.time=0;bit.life=life;bit.tint=tint;bit.size=size
    bit.dust=dust;bit.flash=flash
    return bit.vel
  }
  impact(e,camera) {
    const unit=e.kind==='unit', soft=e.kind==='snow'
    const tint=unit?0xff6426:soft?0xe9f7ff:0xffb153
    const point=e.point
    // Cap the apparent flash size by distance and zoom. Close bursts
    // should read as sparks around the strike, leaving the sight clear.
    const span=camera.position.distanceTo(point)*Math.tan(camera.fov*Math.PI/360)
    const size=Math.min(1,span*.34)
    const count=unit?(e.kill?15:e.critical?10:6):soft?7:12
    if(!unit)this.mark(e)
    for(let i=0;i<count;i++){
      const width=soft?.19+rand(.15):unit?.038+rand(.035):.045+rand(.062)
      const vel=this.particle(point,tint,unit?.08+rand(.18):.14+rand(.35),width*size,soft||(!unit&&i%4===0))
      vel.set(rad(3.7),rad(3.2)+2.4,rad(3.7))
      if(soft)vel.multiplyScalar(.43)
      if(unit)vel.multiplyScalar(e.kill?.94:.61)
      if(e.normal)vel.addScaledVector(e.normal,2)
    }
    const flash=unit?(e.kill?.55:e.critical?.41:.31):.74
    this.particle(point,tint,unit?.078:.128,Math.min(flash,span*(unit?.12:.22)),false,true)
  }
  event(e,vm,camera,sim){
    if(e.type==='remoteFire'){
      const origin=sim.players[e.actor]?.pose?.muzzle||e.origin
      this.line(origin,e.point,e.friendly?0x46caff:0xff4627)
    }
    if(e.type==='pulse')this.pulse.position.copy(e.point)
    if(e.type==='impact')this.impact(e,camera)
    if(e.type==='fire'){
      if(!e.predicted){
        vm.camera.updateMatrixWorld()
        vm.muzzle.getWorldPosition(a).project(vm.camera)
        const start=b.set(a.x,a.y,0).unproject(camera).sub(camera.position).normalize()
          .multiplyScalar(.84).add(camera.position)
        this.line(start,e.point)
      }
      if(e.confirmed)return
      const shell=this.shells[this.nextShell++%this.shells.length]
      shell.age=0;shell.spin=rad(26)+28
      shell.scale=(e.weapon===1||e.weapon===3?.72:1)*Math.min(1,camera.fov/59)
      shell.pos.set(.16-sim.player.ads*.1,-.114,-.44).applyQuaternion(camera.quaternion).add(camera.position)
      shell.v.set(1.72+rad(.28),1.65+rad(.43),-.25+rad(.34)).applyQuaternion(camera.quaternion)
    }
  }
  update(sim,dt,height,level) {
    this.count=0
    this.trails.count=0

    const delay=sim.time-sim.pulseTime
    this.light.visible=level>1
    const p=sim.player
    const pulse=Math.exp(-delay*6.5)
    this.light.position.set(p.x-Math.sin(p.yaw)*.83,p.y+1.37,p.z-Math.cos(p.yaw)*.83)
    this.light.intensity=Math.exp(-(sim.localShotAge??p.shot)*25)*5.6+pulse*37
    this.pulse.visible=delay<.73
    if(this.pulse.visible){
      this.pulse.scale.setScalar(.23+delay*23)
      this.pulse.material.uniforms.fade.value=1-clamp(delay/.73)
    }
    for(let i=this.bits.length-1;i>=0;i--){
      const bit=this.bits[i],{p,vel,tint}=bit
      if(bit.time>=bit.life)continue
      const f=1-bit.time/bit.life
      if(!bit.flash){
        vel.y-=dt*12.6
        vel.multiplyScalar(1-dt*1.08)
        p.addScaledVector(vel,dt)
        if(p.y<.03){p.y=.033;vel.y=Math.abs(vel.y)*.45}
        if(!bit.dust){
          b.copy(p).addScaledVector(vel,-.036*f)
          this.cast(b,p,tint,.012*f,3.6*f)
        }
      }
      this.glow(p,bit.size*(bit.dust?1.7-f:1),tint,(bit.flash?3.5:bit.dust?.44:2)*f*f)
      bit.time+=dt
    }
    for(let i=this.lines.length-1;i>=0;i--){
      const line=this.lines[i]
      const f=1-line.t/.064
      if(f<=0)continue
      b.lerpVectors(line.start,line.end,(1-f)*.96)
      this.cast(b,line.end,line.tint||0x94e8ff,line.tint?.022:.014,1.55*f)
      line.t+=dt
    }
    for(const e of sim.enemies)if(e.death<0 && e.pose){
      if(e.stun>0){
        const start=this.arcStart.set(e.x+.35,1.2,e.z)
        for(let k=0;k<10;k++){
          const t=k*PI2/9+sim.time*3.1
          b.set(e.x+Math.cos(t)*.37,.5+e.stun*.19+rad(.25),e.z+Math.sin(t)*.37)
          this.cast(start,b,0x44d8ff,.014,2)
          start.copy(b)
        }
        this.glow(e.pose.head,.8,0x15baff,1+Math.sin(sim.time*36)*.37)
      }else if(e.telegraph){
        this.glow(e.pose.muzzle,.35,0xff5421,1.6)
      }else if(e.shot<.116){
        this.glow(e.pose.muzzle,.68,e.team===p.team?0x52cdff:0xff673a,3.3*(1-e.shot/.116))
      }
    }
    this.cases.count=0
    for(const shell of this.shells){
      if(shell.age>.76)continue
      shell.age+=dt
      shell.v.y-=9.81*dt
      shell.pos.addScaledVector(shell.v,dt)
      if(shell.pos.y<.025){shell.pos.y=.025;shell.v.y=Math.abs(shell.v.y)*.28;shell.spin*=.66}
      tmp.position.copy(shell.pos)
      tmp.rotation.set(shell.age*shell.spin,.7,shell.age*34)
      tmp.scale.setScalar(shell.scale*clamp((.76-shell.age)*12))
      tmp.updateMatrix()
      this.cases.setMatrixAt(this.cases.count++,tmp.matrix)
    }
    if(this.cases.count)this.cases.instanceMatrix.needsUpdate=true
    if(this.trails.count){
      this.trails.instanceMatrix.needsUpdate=true
      this.trails.instanceColor.needsUpdate=true
    }
    this.spots.geometry.setDrawRange(0,this.count)
    if(this.count)this.coords.needsUpdate=this.colors.needsUpdate=this.sizes.needsUpdate=true
    this.spots.material.uniforms.height.value=height
  }
}
