import {Vector3,Quaternion} from 'three'
import {clamp,PI2} from '../game/math.js'
import {sphere} from '../game/collision.js'

// A body uses small contact rings at the rims and corners to support its
// actual silhouette on the ground. A chain of spheres catches short lateral
// contacts. Static objects sleep until approached or struck.
const vec=(x,y,z)=>new Vector3(x,y,z)
const up=vec(0,1,0),q=new Quaternion()
const r=vec(),tmp=vec(),imp=vec(),omega=vec(),tangent=vec(),n=vec()
const offset=vec(),other=vec(),pv=vec(),axis=vec()
const fixedStep=1/120

function profile(kind) {
  const cone=kind==='cone', samples=[]
  if(cone){
    for(const i of [-1,1])for(const j of [-1,1]){
      for(const y of [-.169,-.116]) samples.push(vec(i*.194,y,j*.15),vec(i*.15,y,j*.194))
    }
    for(let j=0;j<6;j++)samples.push(vec(.034*Math.sin(j*PI2/6),.526,.034*Math.cos(j*PI2/6)))
  }else{
    for(const y of [-.159,.159])for(let j=0;j<14;j++){
      samples.push(vec(.138*Math.sin(j*PI2/14),y,.138*Math.cos(j*PI2/14)))
    }
  }
  const balls=cone?[[-.08,.197],[.11,.121],[.29,.085],[.453,.063]]:[[-.064,.138],[.064,.138]]
  return {samples,balls,center:cone?.174:.16,reach:cone?.59:.237,invInertia:cone?18:54}
}
const coneProfile=profile('cone'),canProfile=profile('can')

function addImpulse(body,arm,delta){
  body.v.add(delta)
  body.w.addScaledVector(omega.crossVectors(arm,delta),body.invInertia)
  body.w.clampLength(0,29)
  body.idle=0
  body.awake=true
}
function impulseFactor(body,arm,normal){
  return 1/(1+body.invInertia*omega.crossVectors(arm,normal).lengthSq())
}
function bounce(body,arm,normal,restitution,friction) {
  // Compute point velocity including angular velocity, then resolve normal
  // impact and tangential friction separately. Small bounces settle in snow.
  tmp.crossVectors(body.w,arm).add(body.v)
  const speed=-tmp.dot(normal)
  if(speed<=0)return 0
  const scale=speed*impulseFactor(body,arm,normal)*(speed>.62?1+restitution:1)
  imp.copy(normal).multiplyScalar(scale)
  tangent.copy(tmp).addScaledVector(normal,speed)
  const slide=tangent.length()
  if(slide>.00001){
    tangent.divideScalar(slide)
    imp.addScaledVector(tangent,-Math.min(friction*scale,slide*impulseFactor(body,arm,tangent)))
  }
  body.v.add(imp)
  body.w.addScaledVector(omega.crossVectors(arm,imp),body.invInertia)
  return speed
}
function sound(body,force,audio) {
  if(force<1.28||body.cool>0)return
  body.cool=.145
  audio?.({point:body.p.clone(),kind:body.kind,power:clamp(force*.18,.14,.84)})
}

function ground(body,audio){
  let deepest=Infinity
  for(const local of body.samples){
    tmp.copy(local).applyQuaternion(body.q)
    if(tmp.y<deepest){
      deepest=tmp.y
      r.copy(tmp)
    }
  }
  const penetration=-(deepest+body.p.y)
  if(penetration<0)return false
  body.p.y+=penetration
  sound(body,bounce(body,r,up,body.kind==='can'?.254:.174,.53),audio)
  return true
}
function boxHit(body,box,audio) {
  for(const [dy,radius] of body.balls){
    r.set(0,dy,0).applyQuaternion(body.q)
    offset.copy(body.p).add(r)
    n.set(offset.x-clamp(offset.x,box.minX,box.maxX),
      offset.y-clamp(offset.y,box.minY,box.maxY),offset.z-clamp(offset.z,box.minZ,box.maxZ))
    const d=n.length()
    if(d>=radius||d<.00001)continue
    n.divideScalar(d)
    r.addScaledVector(n,-radius)
    body.p.addScaledVector(n,radius-d+.0001)
    sound(body,bounce(body,r,n,.183,.34),audio)
  }
}
function walls(body,world,audio) {
  const p=body.p,m=body.reach
  for(const box of world.boxes) {
    if(p.y-m>box.maxY||p.x+m<box.minX||p.x-m>box.maxX||p.z+m<box.minZ||p.z-m>box.maxZ)continue
    boxHit(body,box,audio)
  }
  const b=world.bounds
  for(const [dx,radius] of body.balls){
    r.set(0,dx,0).applyQuaternion(body.q)
    offset.copy(body.p).add(r)
    n.set(clamp(offset.x,b.minX+radius,b.maxX-radius)-offset.x,0,clamp(offset.z,b.minZ+radius,b.maxZ-radius)-offset.z)
    if(n.lengthSq()>.00000001){
      body.p.add(n)
      n.normalize()
      sound(body,bounce(body,r.addScaledVector(n,-radius),n,.174,.4),audio)
    }
  }
}

function playerContact(body,actor,audio){
  const dx=body.p.x-actor.x,dz=body.p.z-actor.z
  if(dx*dx+dz*dz>1.22 || body.p.y+body.reach<actor.y||body.p.y-body.reach>actor.y+1.64)return
  for(const [dy,radius] of body.balls){
    r.set(0,dy,0).applyQuaternion(body.q)
    const y=body.p.y+r.y
    if(y+radius<=actor.y || y-radius>=actor.y+1.64)continue
    n.set(dx+r.x,y-clamp(y,actor.y,actor.y+1.64),dz+r.z)
    const d=n.length(),gap=radius+.285
    if(d>=gap)continue
    if(d<.0001)n.set(1,0,0)
    else n.divideScalar(d)
    body.p.addScaledVector(n,Math.min(.12,gap-d+.001))
    const approach=Math.max(0,((actor.vx||0)-body.v.x)*n.x+((actor.vz||0)-body.v.z)*n.z)
    if(approach<.15) {
      body.awake=true
      continue
    }
    const strength=clamp(approach*1.04,.15,7.8)
    pv.copy(n).multiplyScalar(strength)
    pv.y+=Math.min(strength*.32,1.53)
    // A boot pushes higher up the cone than its weighted rubber foot.
    r.addScaledVector(n,-radius)
    r.y+=body.kind==='cone'?.29:.056
    addImpulse(body,r,pv)
    sound(body,strength*.78,audio)
    break
  }
}

function propContact(a,b,audio) {
  if(a.p.distanceToSquared(b.p)>(a.reach+b.reach)**2)return
  for(const [ay,ar]of a.balls)for(const [by,br]of b.balls){
    r.set(0,ay,0).applyQuaternion(a.q)
    other.set(0,by,0).applyQuaternion(b.q)
    n.copy(a.p).add(r).sub(b.p).sub(other)
    const dist=n.length()
    if(dist>ar+br||dist<.00001)continue
    n.divideScalar(dist)
    a.p.addScaledVector(n,(ar+br-dist)*.51)
    b.p.addScaledVector(n,(dist-ar-br)*.51)
    r.addScaledVector(n,-ar)
    other.addScaledVector(n,br)
    const speed=-tmp.crossVectors(a.w,r).add(a.v).sub(pv.crossVectors(b.w,other).add(b.v)).dot(n)
    if(speed>.07){
      const f=1/impulseFactor(a,r,n)+1/impulseFactor(b,other,n)
      imp.copy(n).multiplyScalar(speed*1.15/f)
      addImpulse(a,r,imp)
      addImpulse(b,other,imp.negate())
      sound(b,speed,audio)
    }
    if(!b.awake)b.awake=true
    if(!a.awake)a.awake=true
    return
  }
}

function integrate(body,world,dt,audio) {
  body.v.y-=9.81*dt
  body.v.multiplyScalar(1-.14*dt)
  body.p.addScaledVector(body.v,dt)
  body.w.multiplyScalar(1-.35*dt)
  const speed=body.w.length()
  if(speed>1e-5){
    axis.copy(body.w).divideScalar(speed)
    body.q.premultiply(q.setFromAxisAngle(axis,speed*dt)).normalize()
  }
  walls(body,world,audio)
  let contact=false
  for(let pass=0;pass<3;pass++){
    if(!ground(body,audio))break
    contact=true
  }
  if(contact){
    body.v.multiplyScalar(1-1.44*dt)
    body.w.multiplyScalar(1-2.32*dt)
  }
  if(contact&&body.v.lengthSq()<.024 && body.w.lengthSq()<.42){
    body.idle+=dt
    if(body.idle>.2){
      body.v.set(0,0,0)
      body.w.set(0,0,0)
      body.awake=false
    }
  }else body.idle=0
}

export function createMotion(world,placements) {
  const bodies=placements.map(([kind,x,z,yaw])=>({
    kind,p:vec(),v:vec(),w:vec(),q:new Quaternion(),x,z,yaw,
    ...(kind==='cone'?coneProfile:canProfile)
  }))
  let carry=0
  function reset(){
    carry=0
    for(const body of bodies){
      body.p.set(body.x,body.center,body.z)
      body.q.setFromAxisAngle(up,body.yaw)
      body.v.set(0,0,0)
      body.w.set(0,0,0)
      body.awake=false;body.cool=0;body.idle=0;body.dirty=true
    }
  }
  reset()
  function event(e,audio){
    if(e.type==='fire'){
      let nearest=Math.hypot(e.point.x-e.origin.x,e.point.y-e.origin.y,e.point.z-e.origin.z)
      let target
      for(const b of bodies)for(const [dy,radius] of b.balls){
        offset.set(0,dy,0).applyQuaternion(b.q).add(b.p)
        const t=sphere(e.origin,e.d,offset.x,offset.y,offset.z,radius)
        if(t<nearest) {nearest=t;target=b}
      }
      if(target) {
        imp.copy(e.d).multiplyScalar(target.kind==='cone'?6.8:8.16)
        imp.y=Math.max(1.28,imp.y+1.15)
        r.copy(e.origin).addScaledVector(e.d,nearest).sub(target.p)
        addImpulse(target,r,imp)
        sound(target,3.8,audio)
      }
    }
    if(e.type==='pulse'){
      for(const b of bodies){
        n.copy(b.p).sub(e.point);n.y=0
        const dist=n.length()
        if(dist>5.35||dist<.001)continue
        const force=(1.-dist/5.35)*5.8
        n.divideScalar(dist);imp.copy(n).multiplyScalar(force)
        imp.y=force*.42
        r.set(0,b.kind==='cone'?.18:.063,0)
        addImpulse(b,r,imp)
      }
    }
  }
  function update(dt,sim,audio) {
    carry+=Math.min(dt,.10)
    while(carry>=fixedStep){
      carry-=fixedStep
      for(const b of bodies){
        b.cool-=fixedStep
        playerContact(b,sim.player,audio)
        if(b.awake){
          integrate(b,world,fixedStep,audio)
          b.dirty=true
        }
      }
      for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
        const a=bodies[i],b=bodies[j]
        if(a.awake||b.awake)propContact(a,b,audio)
      }
    }
  }
  return {bodies,event,update,reset}
}
