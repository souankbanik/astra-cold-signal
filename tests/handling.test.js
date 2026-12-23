import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,updatePlayer,look} from '../src/game/player.js'
import {TICK,emptyStats} from '../src/game/rules.js'
import {weapons,reloadBeats} from '../src/game/weapons.js'
import {packFighter,unpackFighter} from '../src/net/protocol.js'
import {Input} from '../src/game/input.js'

function lane(id=1){
  const p=createPlayer({x:0,z:0},id)
  Object.assign(p,{equip:1,shield:0,boost:0,stun:0,stats:emptyStats()})
  const events=[],shots=[]
  let frame=0
  const sim={
    world:{bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100},boxes:[]},
    rules:{healDelay:4},random:()=>.5,
    emit:name=>events.push([name,frame]),fire:()=>shots.push(frame),
  }
  function tick(input={},count=1){
    for(let i=0;i<count;i++){
      frame++
      updatePlayer(sim,p,input,TICK)
    }
  }
  return {p,tick,events,shots}
}
const speed=p=>Math.hypot(p.vx,p.vz)

test('aimed shots kick distinctly and the sniper settles before rechambering',()=>{
  const peaks=[]
  for(const id of [0,1,2,3]){
    const {p,tick}=lane(id===3?0:id)
    if(id===3)tick({secondary:true},20)
    tick({aim:true},24)
    tick({aim:true,pressed:true})
    peaks.push(p.kick)
    if(id===2){
      tick({aim:true},3)
      assert.ok(p.kick>.035)
      tick({aim:true},41)
      assert.ok(p.kick<.00002)
    }
  }
  const [rifle,smg,sniper,pistol]=peaks
  assert.ok(sniper>pistol&&pistol>rifle&&rifle>smg&&smg>.006)
})

test('SMG fires at a steady 900 rpm and recentres on the new look direction',()=>{
  const {p,tick,shots}=lane()
  tick({fire:true,aim:true},60)
  assert.deepEqual(shots,Array.from({length:15},(_,i)=>1+4*i))
  assert.equal(p.ammo,21)
  assert.ok(p.kick>.002&&p.kick<.02)
  look(p,.035,.025)
  const {yaw,pitch}=p
  tick({aim:true},30)
  assert.equal(p.yaw,yaw)
  assert.equal(p.pitch,pitch)
  assert.ok(Math.abs(p.kickYaw)+p.kick<.00004)
})

test('a rifle burst climbs predictably and bracing reduces recoil',()=>{
  for(const id of [0,1]){
    const standing=lane(id),low=lane(id)
    standing.tick({aim:true},24)
    low.tick({aim:true,crouch:true},24)
    standing.tick({aim:true,pressed:true})
    low.tick({aim:true,crouch:true,pressed:true})
    const first=standing.p.kick
    assert.ok(low.p.kick<first*.9)
    standing.tick({aim:true,fire:true},Math.round(weapons[id].interval*5/TICK))
    assert.ok(standing.p.kick>first*1.5)
    standing.tick({aim:true},36)
    assert.ok(standing.p.kick<.00008)
  }
})

test('swapping to a ready sidearm does not erase the independent Kestrel cooldown',()=>{
  const {p,tick,shots}=lane(2)
  tick({pressed:true})
  tick({secondary:true,fire:true},10)
  assert.equal(shots.length,2)
  assert.equal(p.weapon,3)
  const restored=unpackFighter(packFighter(p))
  assert.equal(restored.holsteredDelay,p.holsteredDelay)
  tick({primary:true,fire:true},34)
  assert.equal(p.weapon,2)
  assert.equal(shots.length,2)
  tick({fire:true})
  assert.equal(shots[2],46)
})

test('every weapon raises on the first frame, reverses mid-raise and settles completely',()=>{
  for(const [id,w] of weapons.entries()){
    const {p,tick}=lane(id===3?0:id)
    p.weapon=id
    tick({aim:true})
    assert.ok(p.ads>0&&p.ads<.5)
    const first=p.ads
    tick()
    assert.ok(p.ads<first)
    tick({aim:true},Math.ceil(w.aimTime/TICK)+1)
    assert.equal(p.ads,1)
    tick({},Math.ceil(w.aimTime*.75/TICK)+1)
    assert.equal(p.ads,0)
  }
})

test('all sprint directions have equal speed and preserve one tapped shot during the raise',()=>{
  for(const axis of [{x:1},{x:-1},{forward:-1},{forward:1},{x:1,forward:1}]){
    const {p,tick,shots}=lane()
    const sprint={...axis,run:true}
    tick(sprint,42)
    assert.ok(p.sprint>.99)
    assert.ok(Math.abs(speed(p)-weapons[1].speed*6.65)<.001)
    tick({...sprint,pressed:true})
    assert.equal(p.ammo,36)
    tick(sprint,10)
    assert.deepEqual(shots,[46])
  }
})

test('early slide survives landing, cancels on a second press and cannot chain boosts',()=>{
  const {p,tick,events}=lane()
  const dash={x:-1,run:true}
  tick(dash,26)
  Object.assign(p,{y:.07,vy:-3,grounded:false})
  tick({...dash,duckPressed:true})
  assert.ok(p.slideBuffer>0)
  const copy=unpackFighter(packFighter(p))
  assert.ok(copy.slideBuffer>0)
  tick(dash,3)
  assert.ok(p.sliding>0&&p.vx< -8)
  tick({...dash,duckPressed:true})
  assert.equal(p.sliding,0)
  tick({...dash,duckPressed:true})
  assert.equal(p.sliding,0)
  assert.equal(events.filter(([name])=>name==='slide').length,1)
})

test('reload interruption is limited to a charged, seated magazine',()=>{
  const {p,tick,events}=lane()
  p.ammo=12
  tick({reload:true})
  tick({},5)
  tick({pressed:true})
  assert.equal(p.ammo,11)
  assert.equal(p.reload,0)
  tick({reload:true})
  tick({},20)
  assert.ok(p.reload>reloadBeats.out)
  tick({pressed:true})
  assert.equal(p.ammo,11)
  assert.ok(p.reload>0)
  tick({},50)
  assert.ok(p.reload>=reloadBeats.rack)
  tick({pressed:true})
  tick({},17)
  assert.equal(p.ammo,35)
  assert.deepEqual(events.map(([name])=>name),['reload','reload','cellOut','cellIn','rack','charged'])
})

test('footsteps stay on the same bob phase when the stride changes',()=>{
  const {p,tick,events}=lane()
  let steps=0
  for(let frame=0;frame<300;frame++){
    tick({forward:1,run:frame%75<32,crouch:frame%75>65})
    if(events.length===steps)continue
    steps++
    assert.equal(events.at(-1)[0],'footstep')
    assert.ok(Math.abs(Math.sin(p.bob))<.37)
  }
  assert.ok(steps>=15)
})

test('render-only mouse input is consumed once without losing movement or a fire tap',()=>{
  const {p}=lane()
  const input=Object.assign(Object.create(Input.prototype),{
    keys:new Set(['KeyA','KeyW','ShiftLeft']),touchMode:false,settings:{sensitivity:1},
    dx:32,dy:3,edge:{pressed:true},touchPos:{x:0,y:0},
    pad:{x:0,forward:0,lookX:0,lookY:0},
  })
  input.applyLook(p,0)
  const yaw=p.yaw
  assert.ok(Math.abs(yaw+32*.00205)<1e-6)
  const held=input.read(p,TICK)
  assert.equal(p.yaw,yaw)
  assert.equal(held.forward,1)
  assert.equal(held.x,-1)
  assert.equal(held.run,true)
  assert.equal(held.pressed,true)
  assert.equal(input.read(p,TICK).pressed,undefined)
})
