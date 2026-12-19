import test from 'node:test'
import assert from 'node:assert/strict'
import {createLayout} from '../src/outpost/layout.js'
import {Simulation} from '../src/game/simulation.js'
import {sites,stormStrength,objective,HOLD,DURATION,SCAN} from '../src/game/signal.js'
import {TICK,COUNTDOWN} from '../src/game/rules.js'
import {freeAt} from '../src/game/collision.js'
import {gun,weapons,damageAt,SIDEARM} from '../src/game/weapons.js'
import {encodeControl,decodeControl,snapshot,stringify} from '../src/net/protocol.js'
import {RemoteMatch} from '../src/net/remote.js'

const map=createLayout()
function match(options={}){
  const humans=Array.from({length:8},(_,id)=>({id,name:'P'+id,primary:id%3}))
  const sim=new Simulation(map,{seed:57,humans,...options})
  for(let i=0;i<=COUNTDOWN/TICK;i++)sim.tick()
  sim.events.length=0
  sim.stream.length=0
  return sim
}
function ticks(sim,n,input={}){
  for(let i=0;i<n;i++)sim.tick(input)
}
function storm(sim){
  sim.score[0]=12
  sim.tick()
  return objective(sim)
}
function stand(p,s){
  Object.assign(p,{x:s.x,z:s.z,y:0,vx:0,vz:0})
}

test('all three relay centers are walkable and reachable from both spawns',()=>{
  const sim=match()
  for(const s of sites){
    assert.ok(freeAt(map,s.x,s.z,.55))
    for(const p of [sim.player,sim.players[4]])assert.ok(sim.nav.route(p,s).length)
  }
})

test('two full whiteouts at either score threshold, including a queued threshold',()=>{
  const sim=match()
  sim.score=[11,11]
  sim.tick()
  assert.equal(sim.signal.wave,0)
  sim.score[1]++
  sim.tick()
  const first=objective(sim)
  assert.equal(sim.signal.wave,1)
  assert.equal(stormStrength(sim),0)
  sim.score[0]=26
  ticks(sim,180)
  assert.equal(stormStrength(sim),1)
  ticks(sim,DURATION/TICK-181)
  assert.equal(sim.signal.wave,1)
  assert.equal(objective(sim),first)
  sim.tick()
  assert.equal(sim.signal.wave,2)
  assert.notEqual(objective(sim),first)
  assert.ok(objective(sim).z*first.z<0)
  sim.score[0]=35
  ticks(sim,DURATION/TICK+5)
  assert.equal(objective(sim),null)
  assert.equal(stormStrength(sim),0)
  assert.equal(sim.events.filter(e=>e.type==='whiteout').length,2)
})

test('contest or leaving resets a hold, two allies do not stack speed, team gains one boost',()=>{
  const sim=match(),s=storm(sim)
  const [p,q,r,,foe]=sim.players
  stand(p,s);stand(q,s)
  ticks(sim,95)
  assert.ok(sim.signal.progress>1.5&&sim.signal.progress<1.6)
  stand(foe,s)
  sim.tick()
  assert.equal(sim.signal.contested,true)
  assert.equal(sim.signal.progress,0)
  stand(foe,{x:0,z:-24})
  ticks(sim,75)
  stand(p,{x:0,z:26});stand(q,{x:0,z:23})
  sim.tick()
  assert.equal(sim.signal.progress,0)
  stand(p,s);stand(q,s)
  r.pulse=15
  ticks(sim,HOLD/TICK-1)
  assert.equal(sim.signal.owner,-1)
  sim.tick()
  assert.equal(sim.signal.owner,p.team)
  assert.equal(sim.score[0],15)
  assert.equal(p.stats.signals,1)
  assert.equal(q.stats.signals,1)
  assert.equal(r.stats.signals,0)
  assert.equal(r.boost,10)
  assert.equal(r.pulse,0)
  assert.equal(foe.boost,0)
  assert.equal(objective(sim),null)
  ticks(sim,599)
  assert.ok(p.boost>0)
  sim.tick()
  assert.equal(p.boost,0)
  assert.equal(sim.events.filter(e=>e.type==='signal').length,1)
  assert.equal(sim.score[0],15)
})

test('relay caps score at the goal, ends play and sends one finish',()=>{
  const sim=match(),s=storm(sim)
  sim.score[1]=39
  stand(sim.players[4],s)
  ticks(sim,HOLD/TICK+45)
  assert.deepEqual(sim.score,[12,40])
  assert.equal(sim.winner,1)
  assert.equal(sim.events.filter(e=>e.type==='finish').length,1)
})

test('Pulse scan lasts 4.5s, disrupts nearby enemies only, and cannot be spammed',()=>{
  const sim=match()
  const p=sim.player,near=sim.players[4],far=sim.players[5]
  stand(near,{x:0,z:21})
  storm(sim)
  sim.tick({pulse:true})
  assert.equal(p.thermal,SCAN)
  assert.equal(p.scanStorm,1)
  assert.ok(near.stun>1.4)
  assert.equal(far.stun,0)
  assert.equal(sim.players[1].stun,0)
  ticks(sim,SCAN/TICK-1,{pulse:true})
  assert.ok(p.thermal>0)
  sim.tick({pulse:true})
  assert.equal(p.thermal,0)
  assert.equal(sim.events.filter(e=>e.type==='pulse').length,1)
})

test('unloaded primary can cancel reload, fire a sidearm and return without free ammunition',()=>{
  const sim=match(),p=sim.player
  p.ammo=0
  sim.tick()
  assert.ok(p.reload)
  sim.tick({secondary:true,fire:true})
  assert.equal(gun(p),weapons[SIDEARM])
  assert.equal(p.ammo,12)
  assert.equal(p.reload,0)
  ticks(sim,9,{fire:true})
  assert.equal(p.ammo,11)
  sim.tick({swap:true})
  assert.equal(p.weapon,p.primary)
  assert.equal(p.ammo,0)
  assert.equal(p.reserve,11)
  ticks(sim,125)
  assert.equal(p.ammo,30)
  assert.deepEqual(sim.events.filter(e=>['cellOut','cellIn','rack','charged'].includes(e.type)).map(e=>e.type),['cellOut','cellIn','rack','charged'])
})

test('melee interrupts an empty reload and makes a single forward contact',()=>{
  const sim=match(),p=sim.player,foe=sim.players[4],other=sim.players[5]
  p.ammo=0
  sim.tick()
  stand(foe,{x:0,z:23.51})
  stand(other,{x:0,z:23.34})
  const z=p.z
  sim.tick({melee:true})
  assert.equal(p.reload,0)
  assert.equal(foe.health,100)
  ticks(sim,13,{melee:true})
  assert.ok(z-p.z>.6&&z-p.z<1)
  assert.equal(p.stats.kills,1)
  assert.equal(other.health,100)
  assert.equal(p.stats.shots,0)
  assert.equal(sim.events.filter(e=>e.type==='swing').length,1)
})

test('melee rejects rear, protected, friendly, out-of-range and occluded targets',()=>{
  const sim=match(),p=sim.player
  stand(sim.players[1],{x:0,z:25})
  stand(sim.players[4],{x:0,z:27})
  stand(sim.players[5],{x:0,z:25})
  sim.players[5].shield=1
  stand(sim.players[6],{x:0,z:21})
  sim.melee(p)
  assert.ok(sim.players.every(q=>q.health===100))
  stand(sim.players[7],{x:0,z:24.25})
  sim.world={...map,boxes:[...map.boxes,{minX:-2,maxX:2,minZ:25,maxZ:25.1,minY:0,maxY:3}]}
  sim.melee(p)
  assert.equal(sim.players[7].health,100)
  sim.world=map
  sim.melee(p)
  assert.equal(sim.players[7].health,0)
})

test('equipment, scan and relay state survive snapshot and prediction',()=>{
  const sim=match({online:true}),s=storm(sim)
  stand(sim.players[3],s)
  sim.tick({pulse:true,secondary:true})
  const room={seats:sim.players.map(({id,name,team,bot})=>({id,name,team,bot})),size:4,difficulty:1,round:3,goal:40,me:0}
  const client=new RemoteMatch(map,room,{ping:15,send(){}})
  const packet=JSON.parse(stringify(snapshot(sim,3)))
  client.apply(packet)
  assert.deepEqual(client.signal,sim.signal)
  assert.equal(client.player.weapon,3)
  assert.equal(client.player.thermal,4.5)
  assert.ok(client.events.find(e=>e.type==='whiteout'))
  assert.ok(client.events.find(e=>e.type==='pulse'))
  for(const key of ['primary','secondary','melee','swap','load1','load2','load3']){
    const input=encodeControl(client.player,{[key]:true},1)
    assert.equal(decodeControl(input)[key],true)
  }
  client.tick({melee:true})
  assert.ok(client.player.strike>0)
})

test('a respawn re-equips the chosen primary while stale input is ignored',()=>{
  const sim=match(),p=sim.player,old=p.life
  sim.eliminate(sim.players[4],p,false)
  sim.tick({load2:true,life:old-1})
  assert.equal(p.primary,0)
  sim.tick({load3:true,life:old})
  ticks(sim,181)
  assert.equal(p.weapon,2)
  assert.equal(p.ammo,weapons[2].mag)
  assert.equal(p.reserve,weapons[3].mag)
  sim.tick({secondary:true,life:old})
  assert.equal(p.weapon,2)
})

test('weapon niches and overclock change actual fire cadence and reload duration',()=>{
  assert.ok(weapons[1].speed>weapons[0].speed&&weapons[1].interval<weapons[0].interval)
  assert.ok(damageAt(weapons[2],true,49)>=100)
  assert.ok(damageAt(weapons[1],false,30)<damageAt(weapons[0],false,30))
  assert.ok(weapons[3].draw<weapons[0].draw)
  const trial=boost=>{
    const sim=match(),p=sim.player
    p.boost=boost
    ticks(sim,120,{fire:true})
    let frames=0
    do{sim.tick({reload:true});frames++}while(p.reload&&frames<180)
    return [p.stats.shots,frames]
  }
  const [base,normal]=trial(0),[extra,fast]=trial(10)
  assert.ok(Math.abs(extra/base-1.2)<.05)
  assert.ok(Math.abs(normal/fast-1.4)<.03)
})

test('every occupant loses spawn protection even after the relay becomes contested',()=>{
  const sim=match(),s=storm(sim)
  const squad=[sim.players[0],sim.players[4],sim.players[6]]
  for(const p of squad){
    stand(p,s)
    p.shield=1.65
  }
  sim.tick()
  assert.equal(sim.signal.contested,true)
  for(const p of squad)assert.equal(p.shield,0)
})

test('headshots count nonlethal and lethal hits exactly once',()=>{
  const sim=match(),p=sim.player,q=sim.players[4]
  sim.damage(p,q,p,q,44,true)
  assert.equal(p.stats.critical,1)
  assert.equal(p.stats.kills,0)
  sim.damage(p,q,p,q,25,false)
  assert.equal(p.stats.critical,1)
  sim.damage(p,q,p,q,44,true)
  assert.equal(p.stats.critical,2)
  assert.equal(p.stats.kills,1)
  assert.equal(p.stats.damage,100)
  assert.deepEqual(sim.events.filter(e=>e.type==='hit').map(e=>[e.critical,e.kill]),[[true,false],[false,false],[true,true]])
})

test('every match gets a north and a south approach with either end first',()=>{
  const orders=new Set()
  for(const seed of [123,4581,31845,163347,13377331,7884,87437,33053,35761,98999,8675309,33285,458932]){
    const sim=match({seed})
    const first=storm(sim)
    sim.frame=Math.round(sim.signal.end/TICK)-1
    sim.score[1]=26
    sim.tick()
    const second=objective(sim)
    assert.ok(first.z*second.z<0)
    orders.add(sites.indexOf(first)+'-'+sites.indexOf(second))
  }
  assert.deepEqual([...orders].sort(),['0-1','1-0','1-2','2-1'])
})
