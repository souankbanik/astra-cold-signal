import assert from 'node:assert/strict'
import test from 'node:test'
import {Simulation,TICK} from '../src/game/simulation.js'
import {eye,direction,playerHeight} from '../src/game/player.js'
import {weapons,damageAt} from '../src/game/weapons.js'
import {forward} from '../src/game/math.js'
import {present} from '../src/game/events.js'
import {Mixer} from '../src/audio/mixer.js'

function lane(z=18,online=false){
  const world={bounds:{minX:-120,maxX:120,minZ:-120,maxZ:120},boxes:[],spawns:[]}
  const humans=[{id:0,primary:2},{id:1,primary:1}]
  const sim=new Simulation(world,{humans,size:1,seed:53,nav:{},online})
  const [p,q]=sim.players
  Object.assign(sim,{frame:180,countdown:0,time:3})
  Object.assign(p,{x:0,z:0,equip:1,pitch:0})
  Object.assign(q,{x:0,z:-z,equip:1})
  return {sim,p,q}
}

function fireAt({sim,p,q},height,x=0){
  const o=eye(p)
  p.yaw=Math.atan2(o.x-x,o.z-q.z)
  p.pitch=Math.atan2(q.y+height-o.y,Math.hypot(o.x-x,o.z-q.z))
  sim.fire(p,o,direction(p))
}

function recordCues(){
  const mixer=new Mixer({muted:false}),clips=[]
  mixer.ctx={currentTime:2}
  mixer.play=(name,gain,rate,pan,bus,delay)=>{clips.push({name,rate,delay})}
  return {mixer,clips}
}

test('Kestrel: a miss, spawn protection and a wound never trigger the kill cue',()=>{
  for(const kind of ['miss','shield','leg','body','head']){
    const shot=lane(),{sim,p,q}=shot,{mixer,clips}=recordCues()
    sim.events.length=0
    if(kind==='shield')q.shield=1
    fireAt(shot,kind==='leg'?.24:kind==='head'?playerHeight(q):1.24,kind==='miss'?1:0)
    for(const e of sim.events)mixer.event(e,p)
    const lethal=kind==='body'||kind==='head'
    const feedback=clips.filter(c=>['lance','tag','crit','resolve'].includes(c.name))
    assert.deepEqual(feedback.map(c=>c.name),lethal?['lance','resolve']:kind==='leg'?['lance','tag']:['lance'],kind)
    if(lethal){
      assert.equal(feedback[1].delay,.092)
      assert.equal(feedback[1].rate>1,kind==='head')
    }
  }
})

test('Kestrel: only the shooter hears a confirmed kill and network time counts toward the gap',()=>{
  const setup=lane(22,true),{sim,p,q}=setup
  sim.stream.length=0
  fireAt(setup,1.23)
  for(const player of [p,q])for(const latency of [.035,.15]){
    const view={player,events:[]}
    const {mixer,clips}=recordCues()
    if(player===p)mixer.event({type:'fire',weapon:2,predicted:true},p)
    assert.equal(clips.some(c=>c.name==='resolve'),false)
    mixer.ctx.currentTime+=latency
    // Switch to the sidearm while the shot is in flight.
    player.weapon=3
    for(const e of sim.stream)if(e.type!=='fire')present(view,e)
    for(const e of view.events)mixer.event(e,player)
    const confirmed=clips.filter(c=>c.name==='resolve')
    assert.equal(confirmed.length,Number(player===p))
    if(player===p)assert.ok(Math.abs(confirmed[0].delay-Math.max(0,.092-latency))<1e-6)
  }
})

test('Kestrel: a torso hit is lethal from point blank to the end of the ray',()=>{
  for(const z of [1,12,48,61,75,105]){
    for(const [crouch,slide,y] of [[0,0,0],[1,0,0],[1,1,0],[.65,.52,.7],[0,0,1.1]]){
      const setup=lane(z),{q,p}=setup
      Object.assign(q,{crouch,slide,y})
      fireAt(setup,playerHeight(q)*.74)
      assert.equal(q.health,0,JSON.stringify({z,crouch,slide,y}))
      assert.equal(p.stats.damage,100)
      assert.equal(p.stats.kills,1)
      // From directly above a crouched head can intercept the torso ray.
      if(z>=12)assert.equal(p.stats.critical,0,JSON.stringify({z,crouch,slide,y}))
    }
  }
  assert.equal(damageAt(weapons[2],false,100),100)
})

test('Kestrel: headshots stay distinct, lower legs require a second hit',()=>{
  for(const z of [8,65,99]){
    const head=lane(z)
    fireAt(head,playerHeight(head.q))
    assert.equal(head.p.stats.critical,1)
    assert.equal(head.p.stats.kills,1)
    const leg=lane(z)
    fireAt(leg,.24)
    assert.equal(leg.q.health,100-damageAt(weapons[2],false,z,true))
    assert.ok(leg.q.health>0)
    fireAt(leg,.24)
    assert.equal(leg.p.stats.kills,1)
    assert.equal(leg.p.stats.critical,0)
    assert.equal(leg.p.stats.damage,100)
  }
})

test('Kestrel: an aimed shot follows the reticle exactly even while strafing and recovering',()=>{
  const {sim,p}=lane(55)
  for(let i=0;i<15;i++)sim.tick({aim:true,x:1})
  assert.equal(p.ads,1)
  p.kick=.002
  p.kickYaw=-.001
  p.bloom=4
  sim.tick({aim:true,x:1,pressed:true})
  const shot=sim.events.find(e=>e.type==='fire')
  assert.deepEqual(shot.d,forward(-.001*Math.exp(-16*TICK),.002*Math.exp(-13.8*TICK)))
  assert.equal(p.ammo,9)
  for(let i=0;i<44;i++)sim.tick({aim:true,fire:true})
  assert.equal(p.ammo,9)
  sim.tick({aim:true,fire:true})
  assert.equal(p.ammo,8)
})

test('Kestrel: cover, a clear miss, a teammate and spawn protection never award damage',()=>{
  for(const reason of ['wall','miss','team','shield']){
    const setup=lane(),{sim,p,q}=setup
    if(reason==='wall')sim.world.boxes.push({minX:-2,maxX:2,minZ:-6,maxZ:-4,minY:0,maxY:2})
    if(reason==='team')q.team=p.team
    if(reason==='shield')q.shield=1.3
    fireAt(setup,1.24,reason==='miss'?.4:0)
    assert.equal(q.health,100)
    assert.equal(p.stats.hits,0)
    assert.equal(sim.events.some(e=>e.type==='protected'),reason==='shield')
  }
})

test('Kestrel: online hits use the visible stance at shot time, and never a previous life',()=>{
  for(const sameLife of [true,false]){
    const setup=lane(22,true),{sim,p,q}=setup
    sim.lag[p.id]=.1
    for(let i=0;i<6;i++)sim.tick([{}, {x:1}])
    const visible=sim.history[0][q.id]
    Object.assign(q,{x:2,crouch:1,life:sameLife?q.life:q.life+1})
    fireAt(setup,1.23,visible.x)
    assert.equal(p.stats.kills,Number(sameLife))
    assert.equal(sim.stream.some(e=>e.type==='hit'&&e.kill),sameLife)
  }
})
