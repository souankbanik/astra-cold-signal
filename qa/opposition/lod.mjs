// Retain the original rig, skin weights, UV coordinates and vertex shading.
// Only the index list changes at distance. No WASM or simplification at runtime.
import {writeFile} from 'node:fs/promises'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {makeRig} from '../../src/opposition/rig.js'
import {buildSuit} from '../../src/opposition/suit.js'
import {grid} from '../../src/opposition/surfaces.js'

await MeshoptSimplifier.ready
const output=[]
for(const heavy of [false,true]){
  const g=buildSuit(makeRig(heavy).rest,heavy),a=g.attributes
  const p=a.position.array.slice(),attr=new Float32Array(a.position.count*5)
  const tile=v=>Math.floor(a.uv.getX(v)*grid)+grid*Math.floor(a.uv.getY(v)*grid)
  const bone=v=>a.skinIndex.getX(v)
  for(let i=0;i<a.position.count;i++){
    // Prevent welding across a texture or bone boundary at coincident seams.
    // The displacements apply to proxy vertices only.
    p[i*3]+=tile(i)*.000007
    p[i*3+1]+=bone(i)*.000007
    attr.set(a.normal.array.subarray(i*3,i*3+3),i*5)
    attr.set(a.uv.array.subarray(i*2,i*2+2),i*5+3)
  }
  const [index,error]=MeshoptSimplifier.simplifyWithAttributes(
    g.index.array,p,3,attr,5,[.004,.004,.004,.04,.04],null,4200*3,.016,['Prune','Permissive'])
  if(index.length>g.index.count*.4)throw Error('Suit simplification failed')
  for(let i=0;i<index.length;i+=3){
    for(let j=i+1;j<i+3;j++){
      if(tile(index[i])!==tile(index[j])||bone(index[i])!==bone(index[j]))throw Error('Bad suit seam')
    }
  }
  const header=new Uint32Array([a.position.count,index.length])
  output.push(Buffer.from(header.buffer),Buffer.from(new Uint16Array(index).buffer))
  console.log(heavy?'H-09':'S-06',g.index.count/3,'→',index.length/3,'faces, relative error',error.toFixed(5))
}
await writeFile('public/opposition/korva-lod.bin',Buffer.concat(output))