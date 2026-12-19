import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {suitIndices} from '../src/opposition/index.js'
import {buildSuit} from '../src/opposition/suit.js'
import {makeRig} from '../src/opposition/rig.js'
import {grid} from '../src/opposition/surfaces.js'

test('both distant suits keep their original skin joints and material islands',()=>{
  const file=readFileSync(new URL('../public/opposition/korva-lod.bin',import.meta.url))
  const sets=suitIndices(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
  assert.equal(sets.length,2)
  for(const [slot,{vertices,indices}] of sets.entries()){
    const heavy=slot===1
    const suit=buildSuit(makeRig(heavy).rest,heavy)
    const {uv,skinIndex,position}=suit.attributes
    const island=v=>Math.floor(uv.getX(v)*grid)+grid*Math.floor(uv.getY(v)*grid)
    assert.equal(vertices,position.count)
    assert.equal(indices.length%3,0)
    assert.ok(indices.length>3000&&indices.length<suit.index.count*.4)
    for(let i=0;i<indices.length;i++){
      const first=indices[i-i%3]
      assert.ok(indices[i]<vertices)
      assert.equal(skinIndex.getX(indices[i]),skinIndex.getX(first))
      assert.equal(island(indices[i]),island(first))
    }
  }
})