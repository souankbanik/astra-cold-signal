import test from 'node:test'
import assert from 'node:assert/strict'
import { createLayout } from '../src/outpost/layout.js'
import { createPlayer, updatePlayer } from '../src/game/player.js'
import { botControls } from '../src/game/team-ai.js'
import {sites,newSignal} from '../src/game/signal.js'
import { Navigation } from '../src/game/navigation.js'
import { angle, seededRandom, range } from '../src/game/math.js'
import { freeAt } from '../src/game/collision.js'

const world=createLayout(), nav=new Navigation(world),dt=1/60
function actor(id,team,x,z) {
  return {...createPlayer({x,z}),id,team,bot:true,life:1,death:-1,shield:0,stun:0}
}
function setup(players,difficulty=1,seed=49) {
  return {world,nav,players,time:0,random:seededRandom(seed),difficulty,rules:{healDelay:3.65},emit(){}}
}
function advance(sim,p){
  const cmd=botControls(sim,p,dt)
  updatePlayer(sim,p,cmd,dt)
  return cmd
}
function firstShot(difficulty,seed){
  const a=actor(1,0,0,26),b=actor(2,1,0,15)
  const sim=setup([a,b],difficulty,seed)
  for(let i=0;i<120;i++){
    const input=botControls(sim,a,dt)
    if(input.fire)return sim.time
    sim.time+=dt
  }
  return Infinity
}
test('Team AI reacts after a delay. Higher difficulty shortens acquisition',()=>{
  const times=[0,1,2].map(d=>Array.from({length:12},(_,i)=>firstShot(d,i+1)))
  for(let i=0;i<12;i++){
    assert.ok(times[0][i]<1.2&&times[0][i]>times[1][i])
    assert.ok(times[1][i]>times[2][i]&&times[2][i]>.15)
  }
})
test('Team AI never targets teammates, protected players, or a player behind a wall',()=>{
  const a=actor(1,0,0,26), b=actor(2,0,0,15)
  const sim=setup([a,b])
  const silent=()=>{
    for(let i=0;i<120;i++){
      const cmd=botControls(sim,a,dt)
      assert.equal(cmd.fire,false)
      assert.equal(cmd.pulse,false)
      sim.time+=dt
    }
  }
  silent()
  b.team=1;b.shield=2;a.yaw=0
  silent()
  b.shield=0;a.x=-14.5;a.z=22;a.yaw=0
  b.x=-14.5;b.z=11;b.shot=.01
  silent()
})
test('Team AI cannot track an unseen opponent through a solid wall',()=>{
  function trace(x){
    const a=actor(0,0,-14,22),b=actor(7,1,-14,21)
    const sim=setup([a,b])
    const history=[]
    for(let i=0;i<145;i++){
      if(i===12){b.x=x;b.z=11}
      const input=botControls(sim,a,dt)
      history.push([a.yaw,a.pitch,input])
      sim.time+=dt
    }
    return history
  }
  assert.deepEqual(trace(-12.1),trace(-16.8))
})
test('A stunned bot gives no input and a respawn clears the previous target',()=>{
  const a=actor(1,0,0,26),b=actor(2,1,0,15)
  const sim=setup([a,b])
  const idle=()=>{
    const input=botControls(sim,a,dt)
    assert.ok(Object.values(input).every(v=>!v))
  }
  let fired=false
  for(let i=0;i<45;i++){
    if(botControls(sim,a,dt).fire)fired=true
    sim.time+=dt
  }
  assert.ok(fired)
  a.stun=.5
  idle()
  a.stun=0;a.death=.01
  idle()
  a.death=-1;a.life++
  for(let i=0;i<13;i++){
    assert.equal(botControls(sim,a,dt).fire,false)
    sim.time+=dt
  }
})
test('Patrol controls stay normalized and use multiple lanes deterministically',()=>{
  function sample(){
    const starts=[[-14.8,24],[-3,26],[2.2,26],[19.5,25.5]]
    const players=starts.map(([x,z],i)=>actor(i,0,x,z))
    const sim=setup(players)
    const distances=players.map(()=>0), lanes=new Set()
    for(let i=0;i<60*19;i++) {
      for(const p of players){
        const old={x:p.x,z:p.z,yaw:p.yaw}
        const cmd=advance(sim,p)
        assert.ok(Math.abs(angle(old.yaw-p.yaw))<dt*5.21)
        assert.ok(Math.hypot(cmd.x,cmd.forward)<=1.00001)
        if(!p.y)assert.ok(freeAt(world,p.x,p.z,.326))
        assert.equal(cmd.fire,false)
        distances[p.id]+=range(old,p)
        if(Math.abs(p.z)<9)lanes.add(p.x< -6?-1:p.x>6?1:0)
      }
      sim.time+=dt
    }
    assert.ok(distances.every(d=>d>35),distances.join(','))
    assert.equal(lanes.size,3)
    return players
  }
  assert.deepEqual(sample(),sample())
})

test('uninterrupted target acquisition uses measured bursts and tactical rests',()=>{
  for(const level of [0,1,2]){
    const p=actor(0,0,0,26),foe=actor(1,1,0,15),sim=setup([p,foe],level)
    const periods=[]
    let start=0,prior=false
    for(let i=0;i<720;i++){
      sim.time=i*dt
      const {fire}=botControls(sim,p,dt)
      if(prior!==fire){
        if(start)periods.push({fire:prior,duration:(i-start)*dt})
        start=i;prior=fire
      }
    }
    assert.ok(periods.length>=9)
    for(const {fire,duration} of periods){
      const [lo,hi]=fire?[.5,1.1]:[.4,.9]
      assert.ok(duration>=lo-1e-6&&duration<=hi+dt+1e-6,JSON.stringify({level,fire,duration}))
    }
  }
})

test('a bot holding an empty relay does not try to escape a stationary position',()=>{
  for(const [site,{x,z}] of sites.entries()){
    const runner=actor(0,0,x,z)
    const sim=setup([runner],1,571)
    sim.signal={...newSignal(),wave:1,end:25,site}
    for(let i=0;i<240;i++){
      sim.time=i*dt
      const cmd=botControls(sim,runner,dt)
      assert.equal(cmd.jump,false)
      assert.equal(Math.hypot(cmd.x,cmd.forward),0)
    }
  }
})
