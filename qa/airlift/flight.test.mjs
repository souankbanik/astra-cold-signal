import test from 'node:test'
import {strict as assert} from 'node:assert'
import {flightPose} from '../../src/airlift/index.js'

function pose(t,stage,progress=0,status='playing',endTime=0){
  return flightPose({time:stage===2?t+42:t,stage,stageTime:t,mode:'mission',progress,status,endTime},{})
}

test('The opening flight clears the tower, cables, mountaintop support, and roofline',()=>{
  let nearest=Infinity
  for(let i=0;i<9*120;i++){
    const p=pose(i/120,0)
    const d=Math.hypot(p.x+26.941,p.z+14.324)
    nearest=Math.min(d,nearest)
    assert.ok(p.y-2.35>8.35)
    if(p.x< -12 && p.x> -20)assert.ok(p.y-2.35>9.12)
    assert.ok(Number.isFinite(p.roll+p.pitch+p.yaw+p.speed))
    assert.equal(p.visible,true)
    assert.equal(p.hoist,0)
  }
  assert.ok(nearest>7.35)
  assert.equal(pose(9,0).visible,false)
})

test('Arrival from the west and descent remain centred over the extraction apron',()=>{
  const start=pose(0,2)
  assert.ok(start.x< -60)
  assert.ok(start.y>14)
  for(let i=0;i<20*120;i++){
    const t=i/120
    const p=pose(t,2,Math.min(1,Math.max(0,t-7)/6.5))
    assert.ok(Number.isFinite(p.y+p.z+p.x+p.roll+p.pitch+p.yaw))
    if(t<5.5)assert.ok(p.y>14)
    if(t>5.8){
      assert.ok(Math.hypot(p.x,p.z-26)<.55)
      assert.ok(p.y>9.75)
    }
    assert.ok(p.force>=0&&p.force<=1)
    assert.ok(p.hoist>=0&&p.hoist<=1)
    if(t>14)assert.ok(p.hoist===1)
  }
  const won=pose(13.5,2,1,'won',1.9)
  assert.ok(won.y>14)
  assert.equal(won.hoist,0)
  assert.equal(won.force,0)
})

test('Air support is absent in survival, paused in mid-mission, and deterministic on replay',()=>{
  assert.equal(flightPose({time:0,stage:0,mode:'survival'},{}).visible,false)
  assert.equal(pose(28,1).visible,false)
  const fly=pose(.6,0)
  const hold=pose(9.42,2,.29)
  assert.deepEqual(pose(.6,0),fly)
  assert.deepEqual(pose(9.42,2,.29),hold)
})
