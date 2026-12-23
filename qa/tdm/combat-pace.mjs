// Seeded 4v4 skirmishes on the shipped map. No GPU or networking.
import {Simulation} from '../../src/game/simulation.js'
import {createLayout} from '../../src/outpost/layout.js'
import {range} from '../../src/game/math.js'
import {TICK,COUNTDOWN} from '../../src/game/rules.js'
import assert from 'node:assert/strict'

const map=createLayout()
const results=[]
const roles=['ARC-7','VEX-9','KESTREL-M4'].map(name=>({name,players:0,kills:0,shots:0,hits:0}))
const rounds=Number(process.argv[2]||5)
const mean=arr=>+(arr.reduce((s,v)=>s+v,0)/arr.length).toFixed(2)
for(let seed=1;seed<=rounds;seed++){
  const s=new Simulation(map,{seed,goal:20})
  s.player.bot=true
  const kills=[],born=s.players.map(()=>COUNTDOWN),crossings=[]
  const previousLife=s.players.map(p=>p.life)
  let firstHit=null
  const lives=[],distance=[],spawns=[]
  let slides=0,vaults=0
  for(let i=0;i<30000&&s.status==='playing';i++){
    s.tick()
    if(s.countdown){s.events.length=0;continue}
    for(const p of s.players){
      if(p.life!==previousLife[p.id]){
        born[p.id]=s.time
        previousLife[p.id]=p.life
      }
      if(p.vault>.39)vaults++
      if(p.sliding>.63)slides++
      if(p.hurt<=TICK)firstHit??=s.time-COUNTDOWN
    }
    for(const e of s.events){
      if(e.type==='kill'){
        const q=s.players[e.victim],k=s.players[e.killer]
        kills.push(s.time-COUNTDOWN)
        distance.push(range(k,q))
        const age=s.time-born[q.id]
        lives.push(age)
        if(q.life>1)spawns.push(age)
        if(k.streak>=3)crossings.push(k.streak)
      }
    }
    s.events.length=0
  }
  const shots=s.players.reduce((sum,p)=>sum+p.stats.shots,0)
  assert.ok(kills.length&&shots)
  for(const p of s.players){
    const r=roles[p.primary]
    r.players++
    for(const k of ['kills','shots','hits'])r[k]+=p.stats[k]
  }
  const hits=s.players.reduce((sum,p)=>sum+p.stats.hits,0)
  results.push({seed,firstHit,firstKill:kills[0],duration:s.time-COUNTDOWN,kills:kills.length,
    accuracy:100*hits/shots,distance:mean(distance),life:mean(lives),under4s:spawns.filter(t=>t<4).length,
    slides,vaults,streaks:crossings.filter(n=>n===3).length})
}
console.table(Object.fromEntries(Object.keys(results[0]).slice(1).map(k=>[k,mean(results.map(r=>r[k]))])))
console.table(roles.map(r=>({name:r.name,killsPerPlayer:+(r.kills/r.players).toFixed(2),accuracy:+(100*r.hits/r.shots).toFixed(2)})))
