import {clamp,damp,angle,forward,PI2} from './math.js'
import {resolve} from './collision.js'
import {beginJump,changeStance,sprintPace} from './traversal.js'

import {gun,kit,SIDEARM,reloadBeats} from './weapons.js'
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
    bob:0,grounded:true,grace:0,jumpBuffer:0,slideBuffer:0,jump:0,
    runTime:0,sprintRest:0,rush:0,vault:0,stanceSpeed:0,
    landing:0,move:0,ads:0,sprint:0,crouch:0,slide:0,sliding:0,slideWait:0,
    ...kit(primary),reload:0,shot:99,delay:0,holsteredDelay:0,equip:0,bloom:0,pulse:0,
    health:100,hurt:99,hit:99,deal:0,critical:false,frag:false,impactDir:0,impactPower:0,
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
  // The sniper's illuminated point is authoritative as soon as it settles.
  // Keep a hip-fire penalty, then close the cone fully through the sight.
  const scope=p.weapon===2
  const cone=scope?Math.max(0,1-p.ads/.84):1-p.ads*.97
  const spread=w.spread*cone*((scope?.011:.001)+.013*p.move+.0026*p.bloom+.021*(!p.grounded))*(1-p.crouch*.26)
  const radius=spread*Math.sqrt(random()), theta=random()*PI2
  const d=forward(p.yaw+p.kickYaw+radius*Math.cos(theta),p.pitch+p.kick+radius*Math.sin(theta))
  // A controlled first round, followed by a progressive, learnable climb.
  // The same decaying heat drives hip spread, so taps regain control quickly.
  const heat=clamp(p.bloom*.44)
  const rise=p.weapon===0?.88+.54*heat:p.weapon===1?.84+.32*heat:1
  const brace=(1-.29*p.ads)*(1-.16*p.crouch*(1-p.slide))
  p.bloom=Math.min(p.bloom+1,5)
  p.kick=Math.min(.064,p.kick+w.kick*rise*brace)
  const lateral=w.drift[(w.mag-p.ammo-1)%w.drift.length]+(random()-.5)*.0014*(1-p.ads)
  p.kickYaw=clamp(p.kickYaw+lateral*brace*(.64+.45*heat),-.018,.018)
  sim.fire(p,origin,d)
}

export function look(p,dx,dy) {
  const multiplier=1-(gun(p).zoom+.045)*p.ads
  p.yaw=angle(p.yaw-dx*multiplier)
  p.pitch=clamp(p.pitch-dy*multiplier,-1.51,1.49)
  p.yawSpeed=clamp(p.yawSpeed+dx*6,-1,1)
  p.pitchSpeed=clamp(p.pitchSpeed-dy*6,-1,1)
}
// Finite, reversible ease-out. No hidden clock to reset on a quick tap or
// to reconstruct during online replay. Zoom, spread and look all use p.ads.
function aimProgress(previous,aiming,time,dt){
  const remaining=aiming?1-previous:previous
  const distance=Math.max(0,Math.sqrt(remaining)-dt/(time*(aiming?1:.75)))
  return aiming?1-distance*distance:distance*distance
}

// Movement and animation are shared by human input, bots, and the online
// client's prediction. Only the authority supplies fire and overload results.
export function updatePlayer(sim,p,input,dt) {
  p.shield=Math.max(0,p.shield-dt)
  p.stun=Math.max(0,p.stun-dt)
  if(p.stun>0){
    input={x:(input.x||0)*.24,forward:(input.forward||0)*.24,crouch:input.crouch}
    p.fireWait=p.slideBuffer=p.jumpBuffer=0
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
    // The pistol is available as soon as it clears the holster. Swapping
    // back cannot bypass the sniper's remaining chamber time.
    const remaining=p.delay
    p.delay=p.holsteredDelay
    p.holsteredDelay=remaining
    p.draw=gun(p).draw
    p.reload=p.fireWait=p.bloom=p.ads=0
    p.shot=99
    sim.emit('swap')
  }
  p.holsteredDelay=Math.max(0,p.holsteredDelay-dt)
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
  // A short, readable climb during sustained fire, then a faster reset
  // between bursts. Look input always applies to the underlying aim.
  const recovering=p.shot>Math.min(.18,w.interval*1.25)
  // Hold the rifle impulse through the first few frames, even at 30 fps.
  // The aim settles well before the next chambered shot.
  const hold=p.weapon===2?.05:p.weapon===SIDEARM?.017:0
  const returnRate=p.weapon===0?5.6:p.weapon===1?7.2:8
  p.kick=damp(p.kick,0,recovering?13.8:returnRate,clamp(p.shot-hold,0,dt))
  p.kickYaw=damp(p.kickYaw,0,recovering?16:9.4,dt)
  p.comboTime=Math.max(0,p.comboTime-dt)
  if(!p.comboTime)p.combo=0
  if(p.hurt>sim.rules.healDelay)p.health=Math.min(100,p.health+dt*36)
  p.swayX=damp(p.swayX,p.yawSpeed,14,dt)
  p.swayY=damp(p.swayY,p.pitchSpeed,14,dt)
  p.yawSpeed=damp(p.yawSpeed,0,15,dt)
  p.pitchSpeed=damp(p.pitchSpeed,0,15,dt)
  const ax=input.x||0, az=input.forward||0
  const length=Math.hypot(ax,az), norm=1/Math.max(1,length)
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw)
  const dx=(ax*cy-az*sy)*norm, dz=(-ax*sy-az*cy)*norm
  const speed=Math.hypot(p.vx,p.vz)
  p.vault=Math.max(0,p.vault-dt)
  p.slideWait=Math.max(0,p.slideWait-dt)
  // A press just before landing survives the contact frame. A second
  // press cancels the slide without granting another speed impulse.
  p.slideBuffer=Math.max(0,p.slideBuffer-dt)
  if(input.duckPressed){
    if(p.sliding>0)p.sliding=0
    else if(!p.slideWait)p.slideBuffer=.12
  }
  if(p.slideBuffer&&p.grounded&&speed>4.65&&!p.slideWait&&!p.strike){
    p.sliding=.65
    p.slideWait=1.04
    p.slideBuffer=0
    p.vx*=9.65/speed;p.vz*=9.65/speed
    sim.emit('slide')
  }
  p.sliding=Math.max(0,p.sliding-dt)
  p.slide=damp(p.slide,+(p.sliding>0),p.sliding?17:20,dt)
  const low=!!input.crouch || p.sliding>0
  changeStance(p,low,dt)
  const firing=!!(input.fire||input.pressed)
  p.fireWait=Math.max(0,p.fireWait-dt)
  if(input.pressed){
    // A tactical reload can be aborted until the magazine is released.
    if(p.ammo&&p.reload<reloadBeats.out)p.reload=0
    p.fireWait=p.reload>=reloadBeats.rack?(1-p.reload)*w.reload+.05:.15
  }
  const running=input.run && length>.15 && !low && !input.aim && !firing && !p.fireWait && !p.strike && p.shot>.16
  const lowerSprint=Math.max(0,p.sprint-dt/w.readyTime)
  p.sprint=running?damp(p.sprint,1,13,dt):lowerSprint
  const aiming=input.aim && !p.reload && !p.draw && !p.strike && p.equip>.59
  p.ads=aimProgress(p.ads,aiming,w.aimTime,dt)
  const pace=sprintPace(p,running,speed,dt)
  const max=w.speed*(running?pace:low?2.68:4.32)*(1-(p.weapon===1?.26:.37)*p.ads)*(az<0&&!running?.88:1)
  const braking=p.vx*dx+p.vz*dz<0
  const force = !p.grounded ? (p.vault&&length?19:4.15) : !length ? 26 : braking ? 29 : running ? 14.5 : 20.5
  if(p.sliding>0){
    const drag=Math.exp(-1.86*dt)
    p.vx=p.vx*drag+4.2*dt*dx
    p.vz=p.vz*drag+4.2*dt*dz
  }else{
    p.vx=damp(p.vx,dx*max,force,dt)
    p.vz=damp(p.vz,dz*max,force,dt)
  }
  p.grace=p.grounded?.095:Math.max(0,p.grace-dt)
  p.jumpBuffer=input.jump?.12:Math.max(0,p.jumpBuffer-dt)
  if(p.jumpBuffer>0 && p.grace>0){
    beginJump(sim.world,p,dx,dz,az)
    sim.emit('jump')
  }
  const oldX=p.x,oldZ=p.z
  p.x+=p.vx*dt;p.z+=p.vz*dt
  // Move in small collision-checked steps before the single contact frame.
  if(p.strike>.24){
    p.x-=sy*dt*7.5;p.z-=cy*dt*7.5
  }
  const floor=resolve(sim.world,p,.327,p.y)
  p.vy-=(p.vault?43:24.4)*dt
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
  // A hard stop should free the weapon immediately, even with Shift held.
  if(p.grounded&&travel<dt*.9){
    if(speed>3.5)p.sliding=0
    if(running)p.sprint=lowerSprint
  }
  p.phase=(p.phase||0)+travel*PI2/2.28
  p.move=damp(p.move,(p.grounded?1:.15)*clamp(travel/(dt*4.25)),12,dt)
  if(p.grounded&&!p.sliding){
    const stride=1.12+.31*p.sprint-.16*p.crouch
    const steps=travel/stride
    p.bob=(p.bob+steps*Math.PI)%PI2
    p.stepTime+=steps
    if(p.stepTime>=1) {
      p.stepTime-=1
      sim.emit('footstep',{speed,power:1.-p.crouch*.52})
    }
  }
  if(p.strike>0){
    if(p.strike<=.24&&p.strike+dt>.24)sim.melee(p)
    return
  }
  if(input.pulse && !p.pulse) sim.overload(p)
  if(p.draw)return
  if(input.reload&&!input.pressed) charge(sim,p)
  if(p.reload>0){
    const prior=p.reload
    p.reload+=dt*(p.boost>0?1.4:1)/w.reload
    if(prior<reloadBeats.out&&p.reload>=reloadBeats.out)sim.emit('cellOut')
    if(prior<reloadBeats.seat&&p.reload>=reloadBeats.seat)sim.emit('cellIn')
    if(prior<reloadBeats.rack&&p.reload>=reloadBeats.rack)sim.emit('rack')
    if(p.reload>=1){
      p.reload=0;p.ammo=w.mag
      sim.emit('charged')
    }
  }
  p.firing=firing
  if((firing||p.fireWait>0) && p.ammo>0 && p.delay<=1e-7 && p.sprint<=.09 && !p.reload && p.equip>.51) {
    shoot(sim,p)
    p.fireWait=0
  }
  if(!p.ammo && !p.reload && p.shot>.12)charge(sim,p)
}
