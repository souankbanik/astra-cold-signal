import {clamp,damp} from './math.js'
import {rayBox} from './collision.js'

// Continuous sprint earns one brief extra stride. Time spent pushing into
// a wall, swapping, firing or sliding cannot build a second burst.
const windup=.75, duration=1.25, recovery=2.65
export const vaultTime=.4
export function sprintPace(p,running,speed,dt){
  p.sprintRest=Math.max(0,p.sprintRest-dt)
  const driving=running&&speed>4.8&&!p.reload&&!p.draw&&!p.stun
  if(!driving){
    if(p.runTime>windup)p.sprintRest=recovery
    p.runTime=0
  }else if(!p.sprintRest&&(p.grounded||p.runTime>windup)){
    p.runTime+=dt
    if(p.runTime>=windup+duration){p.runTime=0;p.sprintRest=recovery}
  }
  const extra=clamp((p.runTime-windup)*8)*clamp((duration+windup-p.runTime)*5)
  p.rush=damp(p.rush,extra,extra>p.rush?22:17,dt)
  return 6.65+1.48*p.rush
}

// Look for the first solid face along the actual approach, including the
// player's radius. A tall crate in front of a rail must still block it.
export function lowCover(world,p,x,z){
  const origin={x:p.x,y:p.y+.25,z:p.z}
  const direction={x,y:0,z}
  let nearest=1.25,cover
  for(const box of world.boxes){
    const distance=rayBox(origin,direction,box,nearest,.30)
    if(distance<nearest){nearest=distance;cover=box}
  }
  if(!cover)return false
  const rise=cover.maxY-p.y
  return rise>.46&&rise<=1.13
}

// Feet and the upper body follow different arcs. Collision still runs for
// every step. The leg drive only lasts until the lip is reached.
export function beginJump(world,p,dx,dz,forward){
  const length=Math.hypot(dx,dz)
  const vault=p.grounded&&forward>.42&&length>.52&&!p.strike&&!p.stun&&
    lowCover(world,p,dx/length,dz/length)
  p.vault=vault?vaultTime:0
  p.vy=vault?10.6:7.85
  p.grounded=false
  p.grace=p.jumpBuffer=p.slideBuffer=p.sliding=0
}

// An analytic, critically damped change of stance avoids moving the eye
// almost 20 cm in a single frame. Keep the velocity on the player so a
// cancel, a rapid reversal and online replay all follow the same curve.
export function changeStance(p,low,dt){
  const target=low?1:p.vault?.62*vaultPose(p):0
  const w=p.vault?39:26
  const delta=p.crouch-target
  const v=p.stanceSpeed+w*delta
  const k=Math.exp(-w*dt)
  p.crouch=clamp(target+(delta+v*dt)*k)
  p.stanceSpeed=(p.stanceSpeed-w*v*dt)*k
}

export function vaultPose(p){
  const t=clamp(1-p.vault/vaultTime)
  return Math.sin(Math.PI*t)
}
