// Procedural skinned hard-surface and soft-goods modeler. Shapes are in metres,
// relative to each joint in the neutral pose. A finished suit is one indexed draw.
import {
  BufferGeometry, Euler, Float32BufferAttribute, Quaternion, Uint16BufferAttribute, Uint8BufferAttribute,
  Vector3,
} from 'three'
import { grid, gutter, surface as M } from './surfaces.js'

export const halfPi = Math.PI / 2
const { sin, cos, abs, min, max } = Math
const round = (v,k) => Math.sign(v)*Math.pow(abs(v),k)
const zero = [0,0,0]
const up = new Vector3(0,1,0)
const point = new Vector3(), xAxis = new Vector3(), yAxis = new Vector3()

function chamfer(r) {
  if (!r) return [[-1,-1],[1,-1],[1,1],[-1,1]]
  return [[-1+r,-1],[1-r,-1],[1,-1+r],[1,1-r],[1-r,1],[-1+r,1],[-1,1-r],[-1,-1+r]]
}

export function modeler(rest) {
  const xyz=[], uv=[], rgb=[], joints=[], weights=[], faces=[], seams=[], kit=[]
  let origin = new Vector3(), transform = new Quaternion(), index = 0, mat = 0, light = 1
  let limbName='',local=zero
  function frame(bone, material, at, rotation, shading) {
    const joint = rest[bone]
    limbName=bone
    local=at
    index = joint.index
    origin.fromArray(at).add(joint.origin)
    if (rotation?.isQuaternion) transform.copy(rotation)
    else if (rotation) transform.setFromEuler(new Euler(...rotation,'YXZ'))
    else transform.identity()
    mat = material
    light = shading ?? 1
  }
  function v(x,y,z,u,w,t=1,second,blend=0) {
    point.set(x,y,z).applyQuaternion(transform).add(origin)
    xyz.push(point.x,point.y,point.z)
    uv.push(
      (mat%grid + gutter + u*(1-2*gutter))/grid,
      1-(Math.floor(mat/grid) + gutter + (1-w)*(1-2*gutter))/grid,
    )
    t *= light
    rgb.push(t,t,t)
    // The extra mask is constant within a panel, so both sides can reuse the
    // exact same mesh and visibility bake. Never tint an entire character.
    const shell=mat===M.ivory||mat===M.carbon
    const bracer=limbName.startsWith('elbow')&&shell&&Math.abs(local[0])===.062
    const collar=limbName.startsWith('arm')&&mat===M.webbing
    const knee=limbName.startsWith('calf')&&shell&&local[2]===.098
    const shoulder=limbName.startsWith('arm')&&shell&&Math.abs(local[0])===.1
    const pack=limbName==='spine'&&shell&&local[2]===-.282
    const front=limbName==='spine'&&shell&&local[2]===.16
    const dome=limbName==='neck'&&shell&&local===zero&&point.y>rest.neck.origin.y+.138
    const tag=mat===M.tag||mat===M.insignia||mat===M.brow
    const accent=mat===M.vermilion||mat===M.diode
    kit.push(shoulder||pack||collar?255:front||knee?176:bracer?211:dome?138:0,
      mat===M.ivory?255:mat===M.carbon?44:66,
      accent?255:tag?128:0,
      collar?255:dome?174:pack?110:0)
    joints.push(index,second?rest[second].index:0,0,0)
    weights.push(1-blend,blend,0,0)
    return xyz.length/3-1
  }
  function quad(a,b,c,d) {
    faces.push(a,b,d, b,c,d)
  }
  function fan(base,n,reverse) {
    for(let i=1;i<n-1;i++) {
      if (reverse) faces.push(base,base+i+1,base+i)
      else faces.push(base,base+i,base+i+1)
    }
  }

  // y, lateral radius, depth radius, lateral offset, depth offset, shade,
  // optional secondary joint and blend weight for cloth spanning two bones.
  function loft(bone,material,rows,opts={}) {
    const {
      at=zero, rot, shade, sections=12, curve=.82, folds=0, slant=0, twist=0,
      caps=true, deform,
    } = opts
    frame(bone,material,at,rot,shade)
    const n = sections, m = rows.length -1, first = xyz.length / 3
    function vertex(i,j,cap) {
      const [y,rx,rz,dx=0,dz=0,ao=1,other,blend] = rows[j]
      const t=i*Math.PI*2/n - Math.PI
      const a=t+twist*(j/m-.5)
      const s=round(sin(a),curve), c=round(cos(a),curve)
      const f=folds * (.06*sin(a*3+j*2.7)+.045*cos(a*5-j*.7))
      point.set(
        dx + rx*s*(1+f),
        y + slant*c + folds * (.006*sin(a*2+j*.7)+.003*sin(a*3+j*.58)),
        dz + rz*c*(1+f),
      )
      if(deform) deform(point,t,j)
      v(point.x,point.y,point.z,cap?s*.5+.5:i/n, cap?.5-c*.5:j/m,ao,other,blend)
    }
    for(let j=0;j<=m;j++) {
      const start=first+j*(n+1)
      seams.push(start,start+n)
      for(let i=0;i<=n;i++) {
        vertex(i,j,false)
        const a=start+i
        if(j>0 && i>0) quad(a-n-2,a-n-1,a,a-1)
      }
    }
    if(caps) for (const j of [0,m]) {
      const start=xyz.length/3
      for(let i=0;i<n;i++) vertex(i,j,true)
      fan(start,n,!j)
    }
  }

  // A cut polygon, optionally inset along the front to catch a fine rim light.
  function plate(bone,material,at,size,opts={}) {
    const {rot,shade,shape=chamfer(opts.cut??.24),rim=0,sides=material,back=true} = opts
    frame(bone,material,at,rot,shade)
    const [w,h,d]=size, n=shape.length, z=d/2, bevel=min(.45*d,.23*w,.23*h,rim)
    function cap(front) {
      const start=xyz.length/3
      for (const [u,t] of shape) {
        const k=front?bevel:0
        v(u*(w/2-k),t*(h/2-k),front?z:-z,(u+1)/2,(t+1)/2,front?1:.74)
      }
      fan(start,n,!front)
    }
    cap(true)
    if (!d) return
    mat=sides
    if(back) cap(false)
    for(let i=0;i<n;i++) {
      const a=shape[i], b=shape[(i+1)%n]
      const x=a[0]*w/2, y=a[1]*h/2, xx=b[0]*w/2, yy=b[1]*h/2
      quad(v(x,y,-z,0,0,.65), v(xx,yy,-z,1,0,.65), v(xx,yy,z-bevel,1,1,.96), v(x,y,z-bevel,0,1,.96))
      if(bevel) {
        quad(v(x,y,z-bevel,0,0,1.15),v(xx,yy,z-bevel,1,0,1.15),
          v(xx-b[0]*bevel,yy-b[1]*bevel,z,1,1,1.28), v(x-a[0]*bevel,y-a[1]*bevel,z,0,1,1.28))
      }
    }
  }
  function cylinder(bone, material, at, r, length, rot, opts={}) {
    const h=length/2
    loft(bone,material,[[-h,r,r],[h,r,r]],{at,rot,curve:1,sections:8,...opts})
  }
  function capsule(bone,material,at,size,opts={}) {
    const [x,y,z]=size
    const rings = opts.rings || 6
    const rows=[]
    for(let i=0; i<=rings; i++) {
      const a=(i/rings-.5)*Math.PI*.91
      rows.push([sin(a)*y,x*cos(a),z*cos(a)])
    }
    loft(bone,material,rows,{at,curve:1,sections:10,...opts})
  }
  function pouch(bone,at,size,rot,material=M.eclipse,buckle=M.carbon) {
    const [w,h,d]=size
    const q=new Quaternion().setFromEuler(new Euler(...rot,'YXZ'))
    const p=(x,y,z)=>new Vector3(x*w,y*h,z*d).applyQuaternion(q).add(new Vector3(...at)).toArray()
    loft(bone,material,[
      [-h*.49,w*.39,d*.37,0,0,.74],[-h*.418,w*.492,d*.49],
      [-h*.103,w*.512,d*.51],[h*.186,w*.48,d*.5,0,0,.81],
      [h*.422,w*.49,d*.48],[h*.489,w*.398,d*.35],
    ],{at,rot,curve:.36,sections:12,folds:.156})
    plate(bone,M.pouch,p(0,-.052,.486),[w*.82,h*.727,d*.104],{rot,sides:material,cut:.13})
    plate(bone,material,p(0,.27,.471),[w*.97,h*.42,d*.25],{rot,cut:.24,rim:.005})
    plate(bone,M.webbing,p(0,.1,.593),[w*.275,h*.69,d*.129],{rot,cut:.096})
    plate(bone,buckle,p(0,-.044,.653),[w*.389,h*.208,d*.159],{rot,cut:.28,rim:.003})
    plate(bone,M.rubber,p(0,-.044,.748),[w*.241,h*.083,d*.024],{rot,cut:.09,back:false})
  }
  // A bent hose, strip or harness with a stable local cross section.
  function tube(bone,material,path,radius,opts={}) {
    const {sections=6, shade, thickness=radius, at=zero, rot, bias=[1,0,0], curve=1} = opts
    frame(bone,material,at,rot,shade)
    const tangent=new Vector3(), p=new Vector3(), dir=new Vector3().fromArray(bias)
    for(let j=0;j<path.length;j++) {
      const row=path[j]
      tangent.fromArray(path[min(j+1,path.length-1)]).sub(p.fromArray(path[max(j-1,0)])).normalize()
      yAxis.crossVectors(dir,tangent).normalize()
      if(yAxis.lengthSq()<.1) yAxis.crossVectors(up,tangent).normalize()
      xAxis.crossVectors(tangent,yAxis).normalize()
      const start=xyz.length/3, n=sections
      seams.push(start,start+n)
      for(let i=0;i<=n;i++) {
        const t=i*Math.PI*2/n+(n===4?Math.PI*.25:0)
        p.fromArray(row)
        p.addScaledVector(xAxis,round(sin(t),curve)*radius*(row[3]??1))
        p.addScaledVector(yAxis,round(cos(t),curve)*thickness*(row[3]??1))
        const a=v(p.x,p.y,p.z,i/n,j/(path.length-1),row[4])
        if(i && j) quad(a-n-2,a-n-1,a,a-1)
      }
    }
  }

  function finish() {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
    geo.setAttribute('kit',new Uint8BufferAttribute(kit,4,true))
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4))
    geo.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    const normals=geo.attributes.normal
    for(let i=0;i<seams.length;i+=2) {
      const a=seams[i], b=seams[i+1]
      point.fromBufferAttribute(normals,a).add(xAxis.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,point.x,point.y,point.z)
      normals.setXYZ(b,point.x,point.y,point.z)
    }
    return geo
  }
  return {loft,plate,cylinder,capsule,tube,pouch,finish}
}
