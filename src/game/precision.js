import {angle,clamp} from './math.js'
import {eye,playerHeight} from './player.js'
import {sight} from './collision.js'
import {stormStrength} from './signal.js'

// Sensitivity friction only. Never generate angles, snap between bodies,
// change spread or modify the ray used by the authority to score a shot.
export function precisionGain(sim,p){
  if(!sim||p.death>=0||p.stun>0||p.reload||p.draw||p.strike||sim.countdown)return 1
  const from=eye(p)
  const yaw=p.yaw+p.kickYaw,pitch=p.pitch+p.kick
  const limit=28-15*stormStrength(sim)
  let weight=0
  for(const q of sim.players){
    if(q.team===p.team||q.death>=0||q.shield>0)continue
    const x=from.x-q.x,z=from.z-q.z
    const distance=Math.hypot(x,z)
    if(distance<.8||distance>limit)continue
    // Compare angular error to the projected torso. Clamp at arm's length
    // so a fast turn past a nearby target never feels trapped.
    const dx=angle(Math.atan2(x,z)-yaw)/Math.min(.112,.32/distance+.013)
    if(Math.abs(dx)>=1)continue
    const height=playerHeight(q)
    const center=q.y+height*.76
    const dy=(Math.atan2(center-from.y,distance)-pitch)/Math.min(.19,height*.32/distance+.012)
    const amount=clamp(1-dx*dx-dy*dy)
    if(amount<=weight)continue
    const target={x:q.x,y:center,z:q.z}
    if(!sight(sim.world,from,target))continue
    weight=amount
  }
  return 1-weight*(.17+.29*p.ads)
}
