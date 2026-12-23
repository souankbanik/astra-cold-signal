import test from 'node:test'
import assert from 'node:assert/strict'
import {createLayout} from '../src/outpost/layout.js'
import {Simulation,TICK} from '../src/game/simulation.js'
import {eye} from '../src/game/player.js'
import {precisionGain} from '../src/game/precision.js'
import {Input} from '../src/game/input.js'
import {lowCover} from '../src/game/traversal.js'
import {radarContact,updateRecon} from '../src/game/recon.js'
import {snapshot,stringify,packFighter,unpackFighter,decodeControl,EDGES} from '../src/net/protocol.js'
import {RemoteMatch} from '../src/net/remote.js'

const map=createLayout()
function setup(weapon=1,online=false){
  const humans=Array.from({length:8},(_,id)=>({id,primary:weapon,name:'R'+id}))
  const sim=new Simulation(map,{humans,seed:143,online})
  sim.frame=180
  sim.countdown=0
  sim.time=3
  for(const p of sim.players)p.equip=1
  return sim
}
function link(sim,send=()=>{}){
  const room={seats:sim.players,me:0,size:4,difficulty:1,round:1,goal:40}
  const client=new RemoteMatch(map,room,{ping:85,send})
  client.apply(JSON.parse(stringify(snapshot(sim,1))))
  return client
}
const dash={forward:1,run:true}
function drive(sim,cmd,n){
  for(let i=0;i<n;i++)sim.tick(cmd)
}
test('tactical sprint rises once, cancels into a four-tick shot and needs time to recharge',()=>{
  const sim=setup(),p=sim.player
  drive(sim,dash,40)
  const base=-p.vz
  drive(sim,dash,36)
  assert.ok(p.rush>.98&&-p.vz>1.2*base)
  const clone=unpackFighter(packFighter(p))
  assert.ok(Math.abs(p.runTime-clone.runTime)<.001)
  drive(sim,{...dash,pressed:true},1)
  assert.ok(p.sprintRest>2&&p.rush<.85)
  drive(sim,dash,3)
  assert.equal(p.stats.shots,1)
  assert.equal(p.ammo,35)
  drive(sim,dash,80)
  assert.ok(p.sprintRest>0&&p.rush<.01)
})

test('a vault clears real waist-high cover without crossing a tall stack or trapping the camera',()=>{
  for(const weapon of [0,1,2]){
    const sim=setup(weapon),p=sim.player
    p.z=10.45
    p.vz=-6
    assert.ok(lowCover(map,p,0,-1))
    drive(sim,{...dash,jump:true},1)
    assert.ok(p.vault>0)
    let previous=eye(p)
    const heights=[]
    for(let i=0;i<56;i++){
      drive(sim,dash,1)
      const now=eye(p)
      assert.ok(Math.hypot(now.y-previous.y,now.z-previous.z)<.25)
      heights.push(p.y)
      previous=now
    }
    assert.ok(Math.max(...heights)>1.09)
    assert.ok(p.z<8&&p.grounded&&p.y===0)
    Object.assign(p,{x:4.5,z:16.48,vz:-6,y:0})
    assert.equal(lowCover(map,p,0,-1),false)
    drive(sim,{...dash,jump:true},1)
    assert.equal(p.vault,0)
    drive(sim,dash,52)
    assert.ok(p.z>=15.1+.68+.326&&p.grounded)
    assert.equal(p.sprint,0)
  }
})

test('a touch or stick can slow down on an exposed torso but never track through cover',()=>{
  const sim=setup(),p=sim.player,target=sim.players[4]
  for(const q of sim.players.slice(5))q.shield=2
  Object.assign(p,{x:0,z:26,yaw:0,ads:1,pitch:Math.atan2(-1.635*.24,10)})
  Object.assign(target,{x:0,z:16})
  const gain=precisionGain(sim,p)
  assert.ok(gain>.53&&gain<.56)
  target.shield=1
  assert.equal(precisionGain(sim,p),1)
  target.shield=0
  target.death=0
  assert.equal(precisionGain(sim,p),1)
  target.death=-1
  const input=Object.assign(Object.create(Input.prototype),{
    keys:new Set(),touchMode:false,settings:{sensitivity:1,aimSlowdown:true},
    cb:{match:()=>sim},pad:{lookX:0,lookY:0},dx:20,dy:0,
  })
  input.applyLook(p,TICK)
  const mouse=p.yaw
  p.yaw=0
  input.dx=20
  input.touchMode=true
  input.applyLook(p,TICK)
  assert.ok(Math.abs(p.yaw-gain*mouse)<1e-7)
  const before=p.yaw
  input.applyLook(p,TICK)
  assert.equal(p.yaw,before)
  Object.assign(p,{x:-14.5,z:22,yaw:0})
  Object.assign(target,{x:-14.5,z:12})
  assert.equal(precisionGain(sim,p),1)
  input.settings.aimSlowdown=false
  input.dx=20
  input.applyLook(p,TICK)
  assert.equal(p.yaw,mouse)
})

test('a three-kill streak grants the squad three stationary, life-scoped radar fixes',()=>{
  const sim=setup(1,true),p=sim.player
  const enemy=sim.players[7]
  sim.eliminate(p,sim.players[4],false)
  sim.eliminate(p,sim.players[5],false)
  assert.deepEqual(sim.recon,[null,null])
  sim.eliminate(p,sim.players[6],false)
  assert.equal(sim.recon[1],null)
  const scan=sim.recon[0]
  assert.deepEqual(scan.contacts.map(c=>c.id),[7])
  const first=radarContact(scan,enemy).x
  const client=link(sim)
  assert.deepEqual(client.recon,sim.recon)
  enemy.x+=4
  sim.time+=2.98
  updateRecon(sim)
  assert.equal(radarContact(sim.recon[0],enemy).x,first)
  sim.time+=.02
  updateRecon(sim)
  assert.equal(radarContact(sim.recon[0],enemy).x,first+4)
  assert.equal(radarContact(client.recon[0],enemy).x,first)
  sim.startLife(enemy,{x:0,z:0})
  assert.equal(radarContact(sim.recon[0],enemy),undefined)
  sim.time+=3
  updateRecon(sim)
  assert.equal(sim.recon[0].contacts.length,0)
  sim.time+=3
  updateRecon(sim)
  assert.equal(sim.recon[0],null)
})

test('local fire feedback is immediate while damage, points and hit confirmation wait for the host',()=>{
  const sim=setup(1,true),p=sim.player
  p.pitch=-.063
  Object.assign(sim.players[4],{z:20,x:0})
  const client=link(sim)
  client.events.length=0
  const input={pressed:true,fire:true}
  client.tick(input)
  assert.equal(client.player.ammo,35)
  assert.equal(client.localShotAge,0)
  assert.equal(client.events.filter(e=>e.predicted).length,1)
  assert.equal(client.stats.hits,0)
  assert.equal(client.events.find(e=>e.type==='hit'),undefined)
  sim.tick([{...input,seq:1}])
  client.apply(JSON.parse(stringify(snapshot(sim,1))))
  assert.equal(client.stats.hits,1)
  assert.equal(client.events.filter(e=>e.type==='fire'&&!e.confirmed).length,1)
  assert.equal(client.events.filter(e=>e.type==='hit').length,1)
  assert.equal(client.events.filter(e=>e.confirmed).length,1)
  assert.equal(client.triggers.size,0)
})

test('20 Hz snapshots and delayed inputs do not double the local shot during replay',()=>{
  for(const weapon of [0,1,2]){
    const sim=setup(weapon,true)
    const uplink=[],downlink=[]
    const client=link(sim,packet=>uplink.push([frame+3,packet]))
    let held=null,frame=0
    for(;frame<112;frame++){
      while(downlink[0]?.[0]===frame)client.apply(downlink.shift()[1])
      client.tick({pressed:frame===0,fire:frame<86,aim:true})
      while(uplink[0]?.[0]===frame)held=decodeControl(uplink.shift()[1],held)
      sim.tick([held||{}])
      if(held)for(const k of EDGES)held[k]=false
      if(frame%3===2)downlink.push([frame+3,JSON.parse(stringify(snapshot(sim,1)))])
    }
    const feedback=client.events.filter(e=>e.type==='fire'&&!e.confirmed)
    assert.equal(feedback.length,sim.stats.shots)
    assert.equal(client.player.ammo,sim.player.ammo)
    assert.equal(client.stats.shots,sim.stats.shots)
    assert.equal(client.triggers.size,0)
  }
})
