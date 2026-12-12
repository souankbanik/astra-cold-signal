import { Simulation } from '../../src/game/simulation.js'
import { createLayout } from '../../src/outpost/layout.js'
import { TICK, COUNTDOWN } from '../../src/game/rules.js'
import { range } from '../../src/game/math.js'
import { pathToFileURL } from 'node:url'

const world=createLayout()

// Exercise the real local (or server) clock, respawn picker and player
// controllers. Only the first seat changes, to let a full AI match run.
export function arena(seed=1,difficulty=1,goal=40,{online=false,human=null}={}){
  const sim=new Simulation(world,{seed,difficulty,goal,online})
  sim.player.bot=human===null
  const ids=sim.players.map(p=>({life:p.life,x:p.x,z:p.z,aliveSince:0,stationary:0}))
  let last=COUNTDOWN,maxGap=0,maxStill=0,first=0,spawnLoss=0,clashes=0,pulses=0,slides=0
  let opponents=0,near=0,distance=0,steps=0
  const areas=new Set()
  const start=performance.now()
  while(!sim.status || sim.status==='playing') {
    sim.tick(human?.(sim)??{})
    steps++
    if(steps>30000)throw Error('TDM exceeded eight minutes')
    if(sim.countdown>0)continue
    for(const p of sim.players) {
      const pos=ids[p.id]
      if(p.death>=0){
        if(!pos.wasDown){
          pos.wasDown=true
          first=first||sim.time-COUNTDOWN
          maxGap=Math.max(maxGap,sim.time-last)
          last=sim.time
          if(sim.time-pos.aliveSince<3)spawnLoss++
          clashes++
        }
        continue
      }
      if(p.life!==pos.life){
        pos.wasDown=false
        pos.life=p.life
        pos.aliveSince=sim.time;pos.stationary=0
      }else if(p.bot){
        const delta=range(p,pos)
        if(delta<.006 && !p.stun && p.shot>1.2 && !p.reload)pos.stationary+=TICK
        else pos.stationary=0
        if(p.pulse===16)pulses++
        if(p.sliding>.7&&pos.slide<.1)slides++
        maxStill=Math.max(pos.stationary,maxStill)
        distance+=delta
        if(sim.frame%18===0){
          areas.add(Math.floor((p.x+24)/6)+'/'+Math.floor((p.z+30)/6))
          const closest=Math.min(...sim.players.filter(o=>o.team!==p.team&&o.death<0).map(o=>range(o,p)))
          opponents++
          if(closest<=15)near++
        }
      }
      pos.x=p.x;pos.z=p.z;pos.slide=p.sliding
    }
    sim.events.length=0
    sim.stream.length=0
  }
  const ms=performance.now()-start
  const sum=key=>sim.players.reduce((s,p)=>s+p.stats[key],0)
  const seconds=sim.time-COUNTDOWN
  return {seed,winner:sim.winner,seconds,min:Math.min(...sim.score),max:Math.max(...sim.score),
    first,maxGap,maxStill,spawnLoss,clashes,slides,pulses,coverage:areas.size,
    nearby:near/opponents,dist:distance/8,shots:sum('shots'),hit:sum('hits')/sum('shots'),
    critical:sum('critical')/sum('kills'),ms,msTick:ms/steps}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const count=Number(process.argv[2]||4)
  const difficulties=process.argv[3]?[Number(process.argv[3])]:[0,1,2]
  for(const d of difficulties){
    const rows=Array.from({length:count},(_,i)=>arena(i+1,d,Number(process.argv[4]||40)))
    const average=k=>rows.reduce((s,r)=>s+r[k],0)/count
    const fmt=n=>Number(n.toFixed(3))
    const fields=['seconds','min','max','first','maxGap','maxStill','spawnLoss','clashes','slides','pulses','coverage','nearby','dist','shots','hit','critical','msTick']
    const summary=Object.fromEntries(fields.map(k=>[k,fmt(average(k))]))
    summary.maxWait=fmt(Math.max(...rows.map(r=>r.maxStill)))
    summary.maxTime=fmt(Math.max(...rows.map(r=>r.seconds)))
    summary.minTime=fmt(Math.min(...rows.map(r=>r.seconds)))
    summary.wins=rows.filter(r=>r.winner===0).length
    console.log('Difficulty',d,summary)
    if(process.argv.includes('--verbose'))console.table(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,fmt(v)]))))
  }
}
