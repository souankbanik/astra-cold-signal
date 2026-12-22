import {clamp} from './math.js'
import {TICK} from './rules.js'

export const sites=[
  {name:'Alpha Yard',x:-7,z:6},
  {name:'Relay Bravo',x:6,z:-18},
  {name:'Generator',x:-7.4,z:14.2}
]
export const RADIUS=3.1, DURATION=25, HOLD=4, SCAN=4.5
// Scale the two Whiteouts down for short rounds, keeping the original
// 12/26 timing for full-length games. The host can override team defaults.
export function whiteoutScores(goal){
  const limit=Math.min(goal,40)
  return [Math.round(limit*.30),Math.round(limit*.65)]
}
export function newSignal(){
  return {wave:0,site:-1,end:0,owner:-1,holding:-1,progress:0,contested:false,overclock:0}
}
export function stormStrength(sim){
  const left=(sim.signal?.end??0)-sim.time
  const t=clamp(Math.min(left,DURATION-left)/2.35)
  return t*t*(3-2*t)
}
export function objective(sim){
  const s=sim.signal
  return s&&s.owner<0&&sim.time<s.end?sites[s.site]:null
}
export function inZone(p,site){
  return p.death<0&&p.y<2.4&&(site.x-p.x)**2+(site.z-p.z)**2<=RADIUS*RADIUS
}
// One shared simulation clock. Queue a second threshold crossed during a storm
// so the first fight gets its full 25 seconds and each relay pays out once.
export function tickSignal(sim){
  const s=sim.signal
  const thresholds=sim.whiteoutScores
  if(s.wave<thresholds.length&&sim.time+1e-7>=s.end&&Math.max(sim.score[0],sim.score[1])>=thresholds[s.wave]){
    // The two southern sites share an approach. Switch ends on the second
    // storm so neither squad has its own side of the ridge twice.
    const south=sim.random()<.5?0:2
    const useNorth=s.wave?s.site!==1:sim.random()<.5
    const site=useNorth?1:south
    Object.assign(s,newSignal(),{site,wave:s.wave+1,end:sim.time+DURATION})
    sim.emit('whiteout',{site},null)
  }
  const site=objective(sim)
  if(!site)return
  let team=-1
  s.contested=false
  for(const p of sim.players){
    if(!inZone(p,site))continue
    p.shield=0
    if(team!==-1&&team!==p.team)s.contested=true
    team=p.team
  }
  if(s.contested||s.holding!==team||team<0){
    s.holding=s.contested?-1:team
    s.progress=0
    if(s.holding<0)return
  }
  s.progress=Math.min(HOLD,s.progress+TICK)
  if(s.progress<HOLD-1e-7)return
  s.progress=HOLD
  s.owner=team
  s.overclock=sim.time+10
  sim.score[team]=Math.min(sim.goal,sim.score[team]+3)
  for(const p of sim.players){
    if(p.team!==team)continue
    p.pulse=0
    p.boost=10
    if(inZone(p,site)){
      p.stats.signals++
      sim.reward(p,150,'Signal captured')
    }
  }
  sim.emit('signal',{team,site:s.site},null)
  if(sim.score[team]>=sim.goal)sim.finish(team)
  else if(sim.score[team]===sim.goal-1)sim.announce('last',team)
}
