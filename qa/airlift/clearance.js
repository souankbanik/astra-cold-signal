import {Box3, Matrix4, Triangle, Vector3} from 'three'

/**
 * Compare every elevated outpost triangle, including visual-only cables and
 * antennas, against a conservative set of cabin, fan, tail and landing skid
 * bounds. No collision representations from ground navigation are involved.
 */
export function checkClearance(outpost,airlift) {
  const v=(x,y,z)=>new Vector3(x,y,z)
  const envelope=[
    new Box3(v(-1.29,-1.741,-2.41),v(1.29,1.475,2.31)),
    new Box3(v(-1.19,-1.23,2.31),v(1.19,1.04,4.08)),
    new Box3(v(-1.99,-.51,-5.04),v(1.99,2.152,-2.41)),
    new Box3(v(-4.58,-.21,-1.71),v(4.58,.935,1.34)),
    new Box3(v(-.12,1.36,-.313),v(.12,2.31,.24)),
  ]
  for(const shape of envelope)shape.expandByScalar(.23)
  const stacks=new Map()
  const key=(i,j)=>i*1000+j
  const cell=x=>Math.floor(x/5)
  outpost.updateMatrixWorld(true)
  let count=0
  outpost.traverse(mesh=>{
    if(!mesh.isMesh||mesh.material.transparent)return
    const index=mesh.geometry.index,p=mesh.geometry.attributes.position
    if(!index)return
    const t=new Triangle()
    for(let i=0;i<index.count;i+=3){
      t.a.fromBufferAttribute(p,index.getX(i)).applyMatrix4(mesh.matrixWorld)
      t.b.fromBufferAttribute(p,index.getX(i+1)).applyMatrix4(mesh.matrixWorld)
      t.c.fromBufferAttribute(p,index.getX(i+2)).applyMatrix4(mesh.matrixWorld)
      if(Math.max(t.a.y,t.b.y,t.c.y)<7)continue
      const b=new Box3().setFromPoints([t.a,t.b,t.c])
      const row={tri:t.clone(),name:mesh.name,max:b.max.y,min:b.min.y,index:count++}
      for(let x=cell(b.min.x);x<=cell(b.max.x);x++)for(let z=cell(b.min.z);z<=cell(b.max.z);z++){
        if(!stacks.has(key(x,z)))stacks.set(key(x,z),[])
        stacks.get(key(x,z)).push(row)
      }
    }
  })
  const inv=new Matrix4(), t=new Triangle(), seen=new Uint32Array(count)
  const root=airlift.root
  let n=0
  for(const stage of [0,2])for(let tick=0;tick<120*(stage===0?9:17);tick++){
    const u=tick/120
    airlift.update(1/120,{mode:'mission',stage,time:stage===0?u:40+u,stageTime:u,
      progress:Math.min(1,Math.max(0,(u-6)/6.5)),status:'playing'})
    root.updateMatrix()
    inv.copy(root.matrix).invert()
    const {x,y,z}=root.position
    n++
    for(let i=cell(x-6);i<=cell(x+6);i++){
      for(let j=cell(z-6);j<=cell(z+6);j++){
        const xs=stacks.get(key(i,j))
        if(!xs)continue
        for(const row of xs){
          if(row.max<y-3.71 || row.min>y+3.71 || seen[row.index]===n)continue
          seen[row.index]=n
          t.copy(row.tri)
          t.a.applyMatrix4(inv);t.b.applyMatrix4(inv);t.c.applyMatrix4(inv)
          if(envelope.some(box=>box.intersectsTriangle(t))) {
            throw Error('Aircraft clearance failure at stage '+stage+', t = '+u+', '+row.name)
          }
        }
      }
    }
  }
  return {elevatedTriangles:count,poses:n}
}
