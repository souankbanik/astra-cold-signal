import * as T from 'three'
import {reflexGlass} from '../viewmodel/optics.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The first-person models truncate the buttplate and omit hardware hidden
// by the player hands. Complete their silhouettes for the inspection camera.
export function fittings(parts){
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.56,roughness:.48})
  const glass=new T.MeshStandardMaterial({color:0x6697b0,metalness:.8,roughness:.12,transparent:true,opacity:.39,side:T.DoubleSide})
  const black=0x181d20,edge=0x494f54,rubber=0x262929,gunmetal=0x34383c,silver=0x9a9c99
  const colors=[0xfe7831,0x30abb4,0xbc8a4a,0xb7b3a9]
  const body=['body','vex','rail','auto']
  let batch=[]
  function add(color,g,y,z,x=0,rx=0){
    g.rotateX(rx).translate(x,y,z)
    const c=new T.Color(color),a=new T.BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
    for(let j=0;j<a.count;j++)a.setXYZ(j,c.r,c.g,c.b)
    g.setAttribute('color',a)
    batch.push(g.index?g.toNonIndexed():g)
  }
  const box=(color,w,h,d,...p)=>add(color,new RoundedBoxGeometry(w,h,d,1,Math.min(.16,w/4,h/4,d/4)),...p)
  const pin=(x,y,z,r)=>{
    add(edge,new T.CylinderGeometry(r,r,.17,16).rotateZ(1.57),y,z,x)
    add(black,new T.CylinderGeometry(r*.58,r*.58,.21,6).rotateZ(1.57),y,z,x)
  }
  const complete=name=>{
    const mesh=new T.Mesh(mergeGeometries(batch),finish)
    parts[name].add(mesh)
    batch=[]
  }
  for(let i=0;i<4;i++){
    if(i===1||i===2){
      // These two models include complete stocks, grips and magazines.
      const name=body[i]
      for(const mesh of parts[name].children)if(mesh.name===name+' / cerakote')mesh.geometry.setDrawRange(0,Infinity)
      if(i===1&&!parts.vex.getObjectByName('VEX / lens'))parts.vex.add(reflexGlass(glass))
      continue
    }
    const trim=colors[i]
    // Trigger and swept guard.
    box(edge,1.36,.57,5.94,-10.93,-3.11)
    box(gunmetal,1.39,4.72,.62,-8.75,-6.11,0,-.19)
    box(black,1,2.45,.66,-7.6,-2.92,0,-.41)
    box(silver,.98,1.21,.47,-9.14,-2.59,0,.14)
    if(i===0){
      const start=19.3,len=8,end=start+len
      box(edge,3.8,2.6,len+1,-2.26,start+len*.5)
      box(gunmetal,4.27,2.1,len*.74,-1.65,start+len*.32)
      box(rubber,4.36,10.37,1.67,-5.97,end,0,-.07)
      box(black,4.17,10.8,.84,-5.94,end+.92,0,-.07)
      box(edge,2.73,1.15,len*1.26,-7.1,end-len*.54,0,Math.atan(6/len))
      for(let j=0;j<12;j++)box(edge,3.94,.17,.3,-1.2-.87*j,end+1.31-j*.057)
      for(const s of [-1,1]){
        pin(s*2.18,-2.04,end,.39)
        pin(s*2.18,-9.94,end-.22,.29)
        box(trim,.22,.36,1.76,-1.64,start+1,s*2.12)
        box(black,.19,1.24,3.2,-3.2,start-3.2,s*2.51)
        for(let j=0;j<4;j++)box(edge,.2,.79,.25,-3.2,start-4.23+j*.66,s*2.62,.26)
      }
      const lens=new T.Mesh(new T.PlaneGeometry(7.15,5),glass)
      lens.position.set(0,6.61,.38)
      parts.body.add(lens)
    }
    for(const s of [-1,1]){
      for(let j=0;j<9;j++)box(j%3?gunmetal:edge,.23,.22,4.08,-10.2-j*.78,2.1+j*.18,s*2.08,-.21)
      pin(s*2.14,-16.72,3.51,.31)
    }
    complete(body[i])
  }
}
