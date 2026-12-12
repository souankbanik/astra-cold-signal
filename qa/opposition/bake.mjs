// Uniformly sample the sphere, using a software depth buffer to estimate
// per-vertex ambient visibility. Rebuild after geometry edits:
// node qa/opposition/bake.mjs
import { writeFile } from 'node:fs/promises'
import { Matrix4, Vector3 } from 'three'
import { makeRig } from '../../src/opposition/rig.js'
import { buildSuit } from '../../src/opposition/suit.js'

const N=704, samples=96
const {cos,sin,sqrt,min,max,ceil,floor}=Math
const depth=new Float32Array(N*N)

function project(mesh,U,V,W) {
  const {positions:P,X,Y,Z}=mesh
  for(let i=0,k=0;i<X.length;i++,k+=3) {
    const x=P[k],y=P[k+1],z=P[k+2]
    X[i]=N*.5+(U.x*x+U.y*y+U.z*z)*N*.435
    Y[i]=N*.5+(V.x*x+V.y*y+V.z*z)*N*.435
    Z[i]=W.x*x+W.y*y+W.z*z
  }
}

function raster({X,Y,Z,indices}) {
  depth.fill(-Infinity)
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const ax=X[a],ay=Y[a],az=Z[a]
    const bx=X[b]-ax,by=Y[b]-ay,bz=Z[b]-az
    const cx=X[c]-ax,cy=Y[c]-ay,cz=Z[c]-az
    const det=bx*cy-cx*by
    if(det<.0001) continue
    const x0=max(0,ceil(min(ax,X[b],X[c])))
    const y0=max(0,ceil(min(ay,Y[b],Y[c])))
    const x1=min(N-1,floor(max(ax,X[b],X[c])))
    const y1=min(N-1,floor(max(ay,Y[b],Y[c])))
    for(let y=y0;y<=y1;y++) {
      const yv=(y-ay)*bx,yu=(y-ay)*cx
      for(let x=x0;x<=x1;x++) {
        const u=(x-ax)*cy-yu, v=yv-(x-ax)*by
        if(u<0 || v<0 || u+v>det) continue
        const p=y*N+x
        depth[p]=max(depth[p],az+(u*bz+v*cz)/det)
      }
    }
  }
}

function evaluate({normals:T,X,Y,Z,occlusion,irradiance},W) {
  for(let i=0,k=0;i<X.length;i++,k+=3) {
    const cosTheta=T[k]*W.x+T[k+1]*W.y+T[k+2]*W.z
    if(cosTheta<=.025) continue
    const weight=cosTheta*(.68+.32*W.y)
    irradiance[i]+=weight
    const p=Math.round(X[i])+N*Math.round(Y[i])
    const d=depth[p]-Z[i]
    if(d>.0027/max(.18,cosTheta)) {
      occlusion[i]+=weight/(1+d*d*14)
    }
  }
}

function prepare(heavy) {
  const {rest,bones,skeleton}=makeRig(heavy)
  const geo=buildSuit(rest,heavy)
  bones.hips.updateMatrixWorld(true)
  skeleton.calculateInverses()
  for(const s of [-1,1]) {
    bones['arm'+s].rotation.z=.4*s
    bones['elbow'+s].rotation.x=-.33
    bones['thigh'+s].rotation.z=.13*s
  }
  bones.focus.position.set(0,.35,.32)
  bones.hips.updateMatrixWorld(true)
  const matrices=skeleton.bones.map((b,i)=>new Matrix4().multiplyMatrices(b.matrixWorld,skeleton.boneInverses[i]))
  const {position,normal,skinIndex,skinWeight}=geo.attributes
  const n=position.count
  const positions=new Float32Array(n*3),normals=new Float32Array(n*3)
  const v=new Vector3(),w=new Vector3()
  for(let i=0;i<n;i++) {
    const a=matrices[skinIndex.getX(i)],b=matrices[skinIndex.getY(i)],t=skinWeight.getY(i)
    v.fromBufferAttribute(position,i).applyMatrix4(a)
    w.fromBufferAttribute(position,i).applyMatrix4(b)
    v.lerp(w,t)
    v.y-=.91
    v.toArray(positions,i*3)
    v.fromBufferAttribute(normal,i).transformDirection(a)
    w.fromBufferAttribute(normal,i).transformDirection(b)
    v.lerp(w,t).normalize().toArray(normals,i*3)
  }
  const array=()=>new Float32Array(n)
  return {positions,normals,indices:geo.index.array,X:array(),Y:array(),Z:array(),occlusion:array(),irradiance:array()}
}
function bake(heavy) {
  const mesh=prepare(heavy)
  const U=new Vector3(),V=new Vector3(),W=new Vector3()
  for(let i=0;i<samples;i++) {
    const theta=2.39996322973*(i+.5)
    const y=1-2*(i+.5)/samples
    const r=sqrt(1-y*y)
    W.set(sin(theta)*r,y,cos(theta)*r)
    U.set(cos(theta),0,-sin(theta))
    V.crossVectors(W,U)
    project(mesh,U,V,W)
    raster(mesh)
    evaluate(mesh,W)
  }
  const {irradiance,occlusion}=mesh
  const data=Buffer.alloc(irradiance.length)
  for(let i=0;i<data.length;i++) {
    const amount=occlusion[i]/max(.001,irradiance[i])
    data[i]=Math.round(255*min(1,max(.26,1-amount*1.19)))
  }
  console.log(heavy?'H-09':'S-06',data.length,'bytes')
  return data
}
const standard=bake(false), heavy=bake(true)
const header=Buffer.alloc(8)
header.writeUInt32LE(standard.length,0)
header.writeUInt32LE(heavy.length,4)
await writeFile('public/opposition/korva-occlusion.bin',Buffer.concat([header,standard,heavy]))
