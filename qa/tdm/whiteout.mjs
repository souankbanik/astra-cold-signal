// Full matches without score or clock overrides. Bot input goes through
// the normal player controller, exactly as in a standard Solo round.
import assert from 'node:assert/strict'
import {createLayout} from '../../src/outpost/layout.js'
import {Simulation} from '../../src/game/simulation.js'
import {range} from '../../src/game/math.js'
import {sites} from '../../src/game/signal.js'
import {COUNTDOWN,TICK,TIME_LIMIT} from '../../src/game/rules.js'

const board=createLayout()
const rounds=Math.max(1,Math.min(300,Math.floor(Number(process.argv[2])||12)))
const first=Number(process.argv[3])||1
const wins=[0,0],timings=[],locations=sites.map(s=>({site:s.name,storms:0,captures:[0,0]}))
let duration=0,clump=0,spacing=0,close=0,pairs=0,shots=0,scans=0,reloads=0,storms=0,contested=0
for(let i=0;i<rounds;i++){
  const seed=first+i,sim=new Simulation(board,{humans:[],seed,difficulty:i%3})
  const reloading=new Uint8Array(sim.players.length)
  let last=-1,site=-1,bonus=[0,0],claimed=false
  while(sim.winner===null){
    sim.tick()
    assert.ok(sim.time<=TIME_LIMIT+COUNTDOWN+TICK)
    for(const e of sim.events){
      if(e.type==='whiteout'){
        assert.notEqual(site,e.site)
        assert.ok(last<0||sim.time-last>=25-TICK)
        site=e.site;last=sim.time;claimed=false
        locations[site].storms++;storms++
      }
      if(e.type==='signal'){
        assert.equal(claimed,false)
        assert.equal(e.site,site)
        const elapsed=sim.time-last
        assert.ok(elapsed>=4-TICK-1e-6&&elapsed<=25)
        timings.push(elapsed)
        locations[site].captures[e.team]++
        bonus[e.team]+=3
        claimed=true
      }
      if(e.type==='fire'||e.type==='remoteFire')shots++
      if(e.type==='pulse'||e.type==='remotePulse')scans++
    }
    sim.events.length=0
    if(sim.countdown)continue
    if(sim.signal.contested&&sim.signal.end>sim.time)contested+=TICK
    for(const p of sim.players){
      if(p.death>=0){reloading[p.id]=0;continue}
      if(p.reload>0&&!reloading[p.id])reloads++
      reloading[p.id]=+(p.reload>0)
      if(sim.frame%15)continue
      let ally=Infinity,foe=Infinity
      for(const other of sim.players){
        if(p===other||other.death>=0)continue
        if(p.team===other.team)ally=Math.min(ally,range(p,other))
        else foe=Math.min(foe,range(p,other))
      }
      if(Number.isFinite(ally)){pairs++;spacing+=ally;if(ally<1.4)clump++}
      if(foe<2)close++
    }
  }
  for(let team=0;team<2;team++){
    const kills=sim.players.filter(p=>p.team===team).reduce((sum,p)=>sum+p.stats.kills,0)
    assert.equal(sim.score[team],Math.min(sim.goal,kills+bonus[team]))
  }
  assert.equal(sim.signal.wave,2)
  duration+=sim.time-COUNTDOWN
  if(sim.winner>=0)wins[sim.winner]++
}
const rounded=n=>+n.toFixed(3)
console.log(JSON.stringify({rounds,first,wins,storms,locations,captures:timings.length,
  meanCaptureSeconds:rounded(timings.reduce((s,t)=>s+t,0)/Math.max(1,timings.length)),
  meanDurationSeconds:rounded(duration/rounds),contestedSeconds:rounded(contested),shots,scans,reloads,
  distanceSamples:pairs,meanAllyMetres:rounded(spacing/pairs),allyUnder1_4Percent:rounded(clump*100/pairs),
  samplesWithin2mOfEnemy:close},null,2))