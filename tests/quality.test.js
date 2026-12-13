import test from 'node:test'
import assert from 'node:assert/strict'
import {initialLevel,pixelBudget,adjustQuality} from '../src/world/quality.js'

test('Auto starts lighter on integrated GPUs without changing manual quality',()=>{
  assert.equal(initialLevel(-1,true),0)
  assert.equal(initialLevel(-1,false),2)
  for(const level of [0,1,2,3]){
    assert.equal(initialLevel(level,true),level)
    assert.equal(pixelBudget(level,true,false),pixelBudget(level,false,false))
  }
  assert.ok(pixelBudget(0,true,true)<pixelBudget(0,true,false))
})

test('Auto responds to sustained frame drops and holds steady around its target',()=>{
  assert.deepEqual(adjustQuality(2,1,25,false),[0,1])
  assert.deepEqual(adjustQuality(1,1,45,false),[0,1])
  assert.deepEqual(adjustQuality(0,1,37,true),[0,.91])
  assert.deepEqual(adjustQuality(0,.91,54,true),[0,.91])
  assert.deepEqual(adjustQuality(0,.82,23,true),[0,.82])
  assert.deepEqual(adjustQuality(0,.99,60,true),[0,1])
})
