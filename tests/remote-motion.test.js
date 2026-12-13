import test from 'node:test'
import assert from 'node:assert/strict'
import {RemoteMatch} from '../src/net/remote.js'
import {packFighter} from '../src/net/protocol.js'

test('remote movement is even across snapshots and never runs past a delayed update',()=>{
  const seats=[{id:0,team:0,bot:false},{id:1,team:1,bot:false}]
  const match=new RemoteMatch({}, {size:1,me:0,seats,difficulty:1,round:1},{send(){}})
  const remote=match.players[1]
  const deliver=(tick,x,yaw,life=1)=>match.apply({tick,round:1,remaining:480,countdown:2,
    score:[0,0],events:[],winner:null,players:[packFighter(match.player),packFighter({...remote,x,yaw,life})]})
  deliver(0,0,3.1)
  deliver(3,.3,-3.1)
  for(const x of [.1,.2,.3,.3]){
    match.tick({})
    assert.ok(Math.abs(remote.x-x)<1e-6)
    assert.ok(Math.cos(remote.yaw)<-.99)
  }
  deliver(2,2,0)
  assert.equal(remote.x,.3)
  deliver(6,24,0,2)
  assert.equal(remote.x,24)
  match.tick({})
  assert.equal(remote.x,24)
})
