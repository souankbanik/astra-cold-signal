import {clamp,damp,angle,forward,PI2} from './math.js'
import {resolve} from './collision.js'

import {gun,kit,SIDEARM} from './weapons.js'
export const COOLDOWN=16
export const playerHeight = p => 1.635-p.crouch*.738-p.slide*.174
export function displayedCharge(ammo,reload,capacity=30) {
  const t=clamp((reload-.29)/.57)
  return Math.round(ammo+(capacity-ammo)*t*t*(3-2*t))
}
export const eye = p => ({x:p.x,y:p.y+playerHeight(p),z:p.z})
export const direction = p => forward(p.yaw+p.kickYaw,p.pitch+p.kick)

export function createPlayer(start,primary=0) {
  return {
    x:start.x,y:0,z:start.z,vx:0,vy:0,vz:0,yaw:0,pitch:.042,
    yawSpeed:0,pitchSpeed:0, swayX:0,swayY:0, kick:0,kickYaw:0,
    bob:0,grounded:true,grace:0,jumpBuffer:0,jump:0,
    landing:0,move:0,ads:0,sprint:0,crouch:0,slide:0,sliding:0,slideWait:0,
    ...kit(primary),reload:0,shot:99,delay:0,equip:0,bloom:0,pulse:0,
    health:100,hurt:99,hit:99,deal:0,critical:false,frag:false,impactDir:0,
    stepTime:0,firing:false,fireWait:0,combo:0,comboTime:0,
  }
}

function charge(sim,p) {
  if(p.reload>0 || p.ammo===gun(p).mag)return
  p.reload=.0001
  sim.emit('reload')
}

function shoot(sim,p) {
  const random=sim.random
  const w=gun(p), interval=w.interval/(p.boost>0?1.2:1)
  const chained=p.shot<=interval+.02
  p.shot=0
  p.ammo--
  p.shield=0
  p.delay=(chained?p.delay:0)+interval
  const origin=eye(p)
  const spread=w.spread*(1-p.ads*(p.weapon===2?.999:.97))*(.001+.013*p.move+.0026*p.bloom+.021*(!p.grounded))*(1-p.crouch*.26)
  const radius=spread*Math.sqrt(random()), theta=random()*PI2
  const d=forward(p.yaw+p.kickYaw+radius*Math.cos(theta),p.pitch+p.kick+radius*Math.sin(theta))
  p.bloom=Math.min(p.bloom+1,5)
  p.kick=Math.min(.044,p.kick+w.kick*(1-.29*p.ads))
  p.kickYaw=clamp(p.kickYaw+w.drift[(w.mag-p.ammo-1)%w.drift.length]+(random()-.5)*.002,-.018,.018)
  sim.fire(p,origin,d)
}

export function look(p,dx,dy) {
  const multiplier=1-(gun(p).zoom+.045)*p.ads
  p.yaw=angle(p.yaw-dx*multiplier)
  p.pitch=clamp(p.pitch-dy*multiplier,-1.51,1.49)
  p.yawSpeed=clamp(p.yawSpeed+dx*6,-1,1)
  p.pitchSpeed=clamp(p.pitchSpeed-dy*6,-1,1)
}
// Movement and animation are shared by human input, bots, and the online
// client's prediction. Only the authority supplies fire and overload results.
export function updatePlayer(sim,p,input,dt) {
  p.shield=Math.max(0,p.shield-dt)
  p.stun=Math.max(0,p.stun-dt)
  if(p.stun>0){
    input={x:(input.x||0)*.24,forward:(input.forward||0)*.24,crouch:input.crouch}
    p.fireWait=0
  }
  p.draw=Math.max(0,p.draw-dt)
  p.strike=Math.max(0,p.strike-dt)
  p.meleeWait=Math.max(0,p.meleeWait-dt)
  // Discard floating point residue on the final 60 Hz tick.
  p.thermal=p.thermal>dt+1e-7?p.thermal-dt:0
  p.boost=p.boost>dt+1e-7?p.boost-dt:0
  const want=input.secondary?SIDEARM:input.primary?p.primary:input.swap?(p.weapon===SIDEARM?p.primary:SIDEARM):p.weapon
  if(want!==p.weapon&&!p.draw&&!p.strike){
    const previous=p.ammo
    p.ammo=p.reserve;p.reserve=previous;p.weapon=want
    p.draw=gun(p).draw
    p.reload=p.fireWait=p.bloom=p.ads=0
    p.delay=Math.min(p.delay,p.draw)
    p.shot=99
    sim.emit('swap')
  }
  if(input.melee&&!p.meleeWait&&p.equip>.5){
    p.meleeWait=.64;p.strike=.34
    p.shield=p.reload=p.fireWait=p.sliding=0
    sim.emit('swing')
  }
  const w=gun(p)
  p.equip=Math.min(1,p.equip+dt/.62)
  p.shot+=dt;p.hurt+=dt;p.hit+=dt
  p.pulse=Math.max(0,p.pulse-dt)
  p.delay=Math.max(-dt+.000001,p.delay-dt)
  p.bloom=damp(p.bloom,0,3.4,dt)
  p.kick=damp(p.kick,0,7.2,dt)
  p.kickYaw=damp(p.kickYaw,0,8.2,dt)
  p.comboTime=Math.max(0,p.comboTime-dt)
  if(!p.comboTime)p.combo=0
  if(p.hurt>sim.rules.healDelay)p.health=Math.min(100,p.health+dt*24)
  p.swayX=damp(p.swayX,p.yawSpeed,14,dt)
  p.swayY=damp(p.swayY,p.pitchSpeed,14,dt)
  p.yawSpeed=damp(p.yawSpeed,0,15,dt)
  p.pitchSpeed=damp(p.pitchSpeed,0,15,dt)
  const ax=input.x||0, az=input.forward||0
  const length=Math.hypot(ax,az), norm=1/Math.max(1,length)
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw)
  const dx=(ax*cy-az*sy)*norm, dz=(-ax*sy-az*cy)*norm
  const speed=Math.hypot(p.vx,p.vz)
  p.slideWait=Math.max(0,p.slideWait-dt)
  if(input.duckPressed&&p.grounded&&speed>4.65&&p.slideWait===0){
    p.sliding=.72
    p.slideWait=1.2
    p.vx*=9.6/speed;p.vz*=9.6/speed
    sim.emit('slide')
  }
  if(p.sliding>0)p.sliding=Math.max(0,p.sliding-dt)
  p.slide=damp(p.slide,+(p.sliding>0),13,dt)
  const low=!!input.crouch || p.sliding>0
  p.crouch=damp(p.crouch,+low,14,dt)
  const firing=!!(input.fire||input.pressed)
  if(input.pressed)p.fireWait=.15
  p.fireWait=Math.max(0,p.fireWait-dt)
  const running=input.run && az>.1 && !low && !input.aim && !firing && p.fireWait<=0 && p.shot>.24
  p.sprint=damp(p.sprint,running?1:0,11,dt)
  p.ads=damp(p.ads,+(!!input.aim && !p.reload && !p.draw && !p.strike && p.equip>.59),w.ads,dt)
  const max=w.speed*(running?6.65:low?2.68:4.32)*(1.-.37*p.ads)*(az<0?.88:1)
  const force = !p.grounded ? 3.2 : length>0 ? 15.4:19.3
  if(p.sliding>0){
    p.vx*=Math.exp(-1.81*dt);p.vz*=Math.exp(-1.81*dt)
    p.vx+=2.5*dt*dx;p.vz+=2.5*dt*dz
  }else{
    p.vx=damp(p.vx,dx*max,force,dt)
    p.vz=damp(p.vz,dz*max,force,dt)
  }
  p.grace=p.grounded?.095:Math.max(0,p.grace-dt)
  p.jumpBuffer=input.jump?.12:Math.max(0,p.jumpBuffer-dt)
  if(p.jumpBuffer>0 && p.grace>0){
    p.grounded=false
    p.vy=6.56
    p.grace=p.jumpBuffer=0;p.sliding=0
    sim.emit('jump')
  }
  const oldX=p.x,oldZ=p.z
  p.x+=p.vx*dt;p.z+=p.vz*dt
  // Move in small collision-checked steps before the single contact frame.
  if(p.strike>.24){
    p.x-=sy*dt*7.5;p.z-=cy*dt*7.5
  }
  const floor=resolve(sim.world,p,.327,p.y)
  p.vy-=16.9*dt
  p.y+=p.vy*dt
  p.landing=damp(p.landing,0,10,dt)
  if(p.y<=floor){
    if(!p.grounded&&p.vy< -3.1){
      p.landing=clamp(-p.vy/7)
      sim.emit('land',{power:p.landing})
    }
    p.y=floor;p.vy=0;p.grounded=true
  }else p.grounded=false
  p.jump=damp(p.jump,clamp(p.vy/6.6-p.landing,-1,1),16,dt)
  const travel=Math.hypot(p.x-oldX,p.z-oldZ)
  p.phase=(p.phase||0)+travel*PI2/2.28
  p.move=damp(p.move,(p.grounded?1:.15)*clamp(travel/(dt*4.25)),12,dt)
  if(p.grounded&&!p.sliding){
    p.bob+=travel*PI2/(2.33+.68*p.sprint-.21*p.crouch)
    p.stepTime+=travel
    if(p.stepTime>1.06+.27*p.sprint-.16*p.crouch) {
      p.stepTime=0
      sim.emit('footstep',{speed,power:1.-p.crouch*.52})
    }
  }
  if(p.strike>0){
    if(p.strike<=.24&&p.strike+dt>.24)sim.melee(p)
    return
  }
  if(input.pulse && !p.pulse) sim.overload(p)
  if(p.draw)return
  if(input.reload) charge(sim,p)
  if(p.reload>0){
    const prior=p.reload
    p.reload+=dt*(p.boost>0?1.4:1)/w.reload
    if(prior<.18&&p.reload>=.18)sim.emit('cellOut')
    if(prior<.62&&p.reload>=.62)sim.emit('cellIn')
    if(prior<.84&&p.reload>=.84)sim.emit('rack')
    if(p.reload>=1){
      p.reload=0;p.ammo=w.mag
      sim.emit('charged')
    }
  }
  p.firing=firing
  if((firing||p.fireWait>0) && p.ammo>0 && p.delay<=0 && !p.reload && p.equip>.51) {
    shoot(sim,p)
    p.fireWait=0
  }
  if(!p.ammo && !p.reload && p.shot>.12)charge(sim,p)
}
