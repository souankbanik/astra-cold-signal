import {Vector3,Quaternion} from 'three'
import {createSentinel} from '../../src/opposition/index.js'
import {playerHeight} from '../../src/game/player.js'
import {wrist} from '../../src/opposition/rig.js'

const p=new Vector3(), q=new Vector3(), spin=new Quaternion()
const lookups=[
  ['idle',{}],['walk',{move:.72,forward:1}],['strafe',{move:1,strafe:1}],['rush',{move:1,sprint:1,forward:1}],
  ['crouch',{crouch:1}],['low walk',{crouch:1,move:.68,forward:1}],
  ['low turn',{crouch:1,move:.68,strafe:1}],
  ['slide',{crouch:1,slide:1}],['jump',{y:1.2,grounded:false,jump:0}],
  ['stun',{stun:.7}],['hit',{hit:.009}],['mid crouch',{crouch:.5}],
  ['mid slide',{crouch:.5,slide:.5}],['land',{grounded:true,jump:-1}],
]
const result=[]
for(const [name,state] of lookups){
  const values={}
  const record=(field,v)=>{values[field]=Math.max(values[field]||0,v)}
  for(const variant of [0,1]){
    const a=createSentinel(variant)
    const bones=a.mesh.skeleton.bones
    const bone=name=>bones.find(b=>b.name===name)
    for(let i=0;i<64;i++){
      for(const pitch of [0,-.76,.74]){
        const x={time:i/59,phase:i*Math.PI/32,move:0,alert:1,crouch:0,slide:0,...state,aim:pitch}
        a.update(.04,x)
        a.root.updateMatrixWorld(true)
        a.head.getWorldPosition(p)
        if(!pitch)record('eye',Math.abs(p.y-playerHeight(x)))
        record('horizontal',Math.hypot(p.x,p.z-.047))
        record('height',Math.abs(p.y-playerHeight(x)))
        for(const s of [-1,1]) {
          p.fromArray(wrist[s<0?0:1]).applyMatrix4(bone('focus').matrixWorld)
          bone('palm'+s).getWorldPosition(q)
          record('reach',q.distanceTo(p))
          const boot=bone('boot'+s)
          boot.getWorldPosition(p)
          boot.getWorldQuaternion(spin)
          const toe=q.set(0,-.097,.187).applyQuaternion(spin).add(p).y
          const heel=q.set(0,-.097,-.069).applyQuaternion(spin).add(p).y
          record('penetration',-Math.min(heel,toe))
          record('ankle',p.y)
        }
      }
    }
    a.dispose()
  }
  Object.keys(values).forEach(k=>values[k]=Math.round(1000*values[k]))
  result.push({name,...values})
}
console.table(result)
