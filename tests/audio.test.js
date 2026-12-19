import test from 'node:test'
import assert from 'node:assert/strict'
import {VoicePool,battleGain,cutoff,earRange,panFor} from '../src/audio/voices.js'

function setup(){
  const active=new Set()
  let high=0,stages=0
  const stage=()=>{
    stages++
    return {connect(){},gain:{},frequency:{},Q:{},pan:{}}
  }
  const ctx={currentTime:0,sampleRate:44100,createGain:stage,createStereoPanner:stage,createBiquadFilter:stage,
    createBufferSource(){
      return {connect(){},disconnect(){},playbackRate:{},
        start(){active.add(this);high=Math.max(high,active.size)},
        stop(){active.delete(this)}}
    }}
  const bank=new VoicePool(ctx,{},3,true)
  const shot=(actor,d,friend=false)=>{
    const gain=battleGain(d)*(friend?.22:.42)
    return bank.trigger({duration:.54},gain,1,0,0,gain,actor,cutoff(d))
  }
  return {ctx,bank,shot,active,get high(){return high},get stages(){return stages}}
}

test('distant shots lose highs and roll off with 3D ear distance past 18 m',()=>{
  const p={x:0,y:0,z:0,yaw:0,crouch:0,slide:0}
  const point={x:3,y:5.635,z:0}
  assert.ok(Math.abs(earRange(point,p)-5)<1e-6)
  assert.equal(panFor(point,p,5),.6)
  p.yaw=Math.PI
  assert.equal(panFor(point,p,5),-.6)
  for(let i=2;i<64;i++){
    assert.ok(cutoff(i)<cutoff(i-1))
    assert.ok(battleGain(i)<battleGain(i-1))
  }
  assert.ok(battleGain(36)<battleGain(18)*.12)
  assert.ok(cutoff(28)<1000&&cutoff(2)>13000)
})

test('three gun channels prioritize real threats, reuse filters and stop stolen voices first',()=>{
  for(const order of [[32,5,2,11,8,13,25],[2,5,8,11,13,25,32],[32,25,13,11,8,5,2]]){
    const mix=setup()
    for(const d of order)mix.shot(d,d)
    assert.deepEqual(mix.bank.voices.map(v=>v.actor).sort((a,b)=>a-b),[2,5,8])
    assert.equal(mix.shot(2,2),null)
    assert.equal(mix.shot(1,7,true),null)
    for(let i=0;i<480;i++){
      mix.ctx.currentTime+=.015
      mix.shot(i%7,2+i%15)
      assert.equal(new Set(mix.bank.voices.map(v=>v.actor)).size,3)
    }
    assert.equal(mix.high,3)
    assert.equal(mix.stages,9)
    mix.bank.clear()
    assert.equal(mix.active.size,0)
  }
})
