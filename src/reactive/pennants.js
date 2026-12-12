import { BufferGeometry, BufferAttribute, DynamicDrawUsage, Mesh, Vector3 } from 'three'
import { sphere } from '../game/collision.js'

const anchors=[
  {x:7.18,y:4.22,z:16.59,side:-1,phase:.42,length:1.84,width:.28},
  {x:-13.96,y:4.22,z:.80,side:1,phase:2.78,length:1.62,width:.25},
]
const steps=17
const step=new Vector3(),point=new Vector3(),across=new Vector3()

// Surveyor's ribbons over the two open balconies. Each section is a fixed
// length. A gust rolls down the strip and bends it around the rail anchors.
export function pennants(group,material) {
  const geo=new BufferGeometry()
  const count=anchors.length*(steps+1)*2
  const pos=new BufferAttribute(new Float32Array(3*count),3)
  pos.setUsage(DynamicDrawUsage)
  const c=new BufferAttribute(new Float32Array(3*count),3)
  const u=new BufferAttribute(new Float32Array(2*count),2)
  const f=new BufferAttribute(new Float32Array(2*count),2)
  const index=[]
  const motion=anchors.map(()=>0)
  for(let a=0;a<anchors.length;a++){
    for(let i=0;i<=steps;i++)for(let j=0;j<2;j++){
      const k=(a*(steps+1)+i)*2+j
      const t=i/steps
      c.setXYZ(k,.89,.86,.83)
      u.setXY(k,(535+j*198)/768,1-(422+t*316)/768)
      f.setXY(k,.858,0)
      if(i>0&&j)index.push(k-3,k-2,k,k,k-1,k-3)
    }
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('uv',u)
  geo.setAttribute('color',c)
  geo.setAttribute('surface',f)
  geo.setIndex(index)
  const mesh=new Mesh(geo,material)
  mesh.name='Kestrel / balcony wind telltales'
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  group.add(mesh)
  function event(e) {
    if(e.type!=='pulse'&&e.type!=='fire')return
    for(let i=0;i<anchors.length;i++){
      const a=anchors[i]
      if(e.type==='fire'){
        const dist=sphere(e.origin,e.d,a.x+a.side*.28,a.y-.62,a.z+.25,.63)
        if(dist<point.copy(e.point).distanceTo(e.origin))motion[i]=.63
      }else if(point.copy(e.point).distanceTo(a)<7)motion[i]=1
    }
  }
  function update(dt,sim){
    const time=sim.time+(sim.endTime??0)
    for(let i=0;i<anchors.length;i++) {
      const a=anchors[i]
      const gust=.42+.31*Math.sin(1.82*time+a.phase)+.17*Math.sin(time*3.82)
      const wave=motion[i]
      motion[i]*=Math.exp(-dt*3.8)
      point.set(a.x,a.y,a.z)
      for(let j=0;j<=steps;j++){
        const t=j/steps
        const rolling=Math.sin(10.32*t-5.04*time+a.phase)
        const flutter=.19*Math.sin(t*19.-9.56*time+a.phase)+.13*Math.sin(t*33.-14.5*time)
        const bend=.21+gust*.71+rolling*.27+t*flutter+wave
        const s=a.side
        if(s===1)step.set(bend,-.87+.22*rolling,.19+bend*.36)
        else step.set(-.36-rolling*.19,-.79+.22*rolling,.18+bend*.92)
        if(j>0)point.addScaledVector(step.normalize(),a.length/steps)
        const twist=(rolling*.32+flutter)*t
        if(s===1)across.set(1,twist,.82*t)
        else across.set(.92*t,twist,1)
        across.normalize().multiplyScalar(a.width*.5*(.83+.17*Math.sin(t*3.76)))
        const k=(i*(steps+1)+j)*2
        pos.setXYZ(k,point.x-across.x,point.y-across.y,point.z-across.z)
        pos.setXYZ(k+1,point.x+across.x,point.y+across.y+(j===steps?.063:0),point.z+across.z)
      }
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
  }
  return {update,event,reset(){motion.fill(0)}}
}
