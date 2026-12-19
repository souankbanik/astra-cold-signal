import test from 'node:test'
import {Grade} from '../src/world/post.js'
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
  assert.deepEqual(adjustQuality(0,1,52,true),[0,.91])
  assert.deepEqual(adjustQuality(0,.91,54,true),[0,.91])
  assert.deepEqual(adjustQuality(0,.82,23,true),[0,.82])
  assert.deepEqual(adjustQuality(0,.99,60,true),[0,1])
})


test('Auto scales the world viewport in place and returns to full size',()=>{
  const renderer={extensions:{has:()=>true}}
  const grade=new Grade(renderer,0,{})
  grade.resize(858,484)
  const target=grade.world,texture=target.texture
  let disposals=0
  target.addEventListener('dispose',()=>disposals++)
  for(const factor of [.91,.82,.86,.9,.94,.98,1]){
    grade.setScale(factor)
    const {width,height}=grade
    assert.equal(grade.world,target)
    assert.equal(target.texture,texture)
    assert.deepEqual([target.width,target.height],[858,484])
    assert.ok(Math.abs(width-858*factor)<=1&&Math.abs(height-484*factor)<=1)
    assert.deepEqual(target.viewport.toArray(),[0,0,width,height])
    assert.deepEqual(grade.out.uniforms.region.value.toArray(),[width/858,height/484])
  }
  assert.equal(disposals,0)
  grade.resize(340,600,.82)
  assert.equal(disposals,1)
  assert.deepEqual(target.viewport.toArray(),[0,0,278,492])
  grade.dispose()
})

test('Manual bloom and contact shadows always use the entire target',()=>{
  for(const level of [1,2,3]){
    const grade=new Grade({extensions:{has:()=>true}},level,{})
    grade.resize(960,540,.82)
    assert.deepEqual(grade.world.viewport.toArray(),[0,0,960,540])
    assert.deepEqual(grade.out.uniforms.region.value.toArray(),[1,1])
    grade.dispose()
  }
})
