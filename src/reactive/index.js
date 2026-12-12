import { InstancedMesh, Matrix4, Vector3, Group, DynamicDrawUsage, Color } from 'three'
import { coneGeometry, canGeometry, finish } from './art.js'
import { createMotion } from './motion.js'
import { shadowBatch } from './shadows.js'
import { pennants } from './pennants.js'

export const placements=[
  // Repaving by the generator lane and the barrier's freshly painted side.
  ['cone',-5.84,18.66,-.23],['cone',-7.84,19.11,.62],
  ['can',-6.65,18.10,-1.12],['can',-6.27,17.77,.24],
  // Loading yard and the cryogenics service corner.
  ['cone',4.81,20.35,.39],
  ['cone',8.29,-1.17,-.11],['cone',6.16,-1.31,.42],
  ['can',7.42,-1.84,1.33],['can',7.03,-1.99,-2.13]
]
const matrix=new Matrix4(),scale=new Vector3(1,1,1),tint=new Color()

export function createReactive(scene,world) {
  const motion=createMotion(world,placements)
  const group=new Group()
  group.name='Kestrel / maintenance crew'
  scene.add(group)
  const material=finish()
  const meshes={}
  for(const kind of ['cone','can']){
    const selected=motion.bodies.filter(b=>b.kind===kind)
    const mesh=new InstancedMesh(kind==='cone'?coneGeometry():canGeometry(),material,selected.length)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    mesh.name='Kestrel / '+kind
    selected.forEach((body,index)=>{
      body.index=index
      mesh.setColorAt(index,tint.setScalar(1.-.086*(index%3)))
    })
    group.add(mesh)
    meshes[kind]=mesh
  }
  const shadow=shadowBatch(group,world,motion.bodies)
  const flags=pennants(group,material)
  function sync(){
    for(let i=0;i<motion.bodies.length;i++){
      const b=motion.bodies[i]
      if(!b.dirty)continue
      const mesh=meshes[b.kind]
      mesh.setMatrixAt(b.index,matrix.compose(b.p,b.q,scale))
      mesh.instanceMatrix.needsUpdate=true
      shadow(b,i)
      b.dirty=false
    }
  }
  const api={
    onSound:null,
    reset(){motion.reset();flags.reset();sync();flags.update(0,{time:0})},
    update(dt,sim){motion.update(dt,sim,api.onSound);sync();flags.update(dt,sim)},
    event(e){motion.event(e,api.onSound);flags.event(e)}
  }
  api.reset()
  return api
}
