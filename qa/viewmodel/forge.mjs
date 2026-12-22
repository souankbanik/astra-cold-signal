// ARC-7 offline model construction. Coordinates in centimetres, front faces -Z.
// Export merged triangles, continuous normals, packed finish data and lightmap samples.
import * as T from 'three'
import { writeFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gzipSync, gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const base = dirname(fileURLToPath(import.meta.url))
const work = p => resolve(base, p)
export const { sin, cos, abs, sqrt, PI, hypot, max, min } = Math
export const TAU = PI * 2
export const rad = PI / 180
export const side = [0,-PI/2,0]
export const right = [0,PI/2,0]
export const top = [-PI/2,0,0]
export const bottom = [PI/2,0,0]
export const xyz = p => new T.Vector3(...p)
export const v3 = p => p.isVector3 ? p.clone() : xyz(p)
const origin = [0,0,0]
const zAxis = new T.Vector3(0,0,1)
const xAxis = new T.Vector3(1,0,0)
const yAxis = new T.Vector3(0,1,0)

export function finish(rgb, rough = .5, metal = .32, wear = .55, type = 'cerakote', glow = 0) {
  return { rgb, rough, metal, wear, type, glow }
}
export function light(rgb, glow = 1) {
  return finish(rgb,.3,0,0,'led',glow)
}
let transform = new T.Matrix4(), part = 'body'
const batches = new Map(), decals = []
let uid = 0
function batch(type) {
  const key = part + '/' + type
  if (!batches.has(key)) batches.set(key, { part, type, p:[], n:[], uv:[], color:[], params:[], wear:[], idx:[] })
  return batches.get(key)
}

export function group(name,fn) {
  const last = part
  part = name
  fn()
  part = last
}
export function at(position,rotation,fn) {
  const last = transform
  const q = rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation))
  transform = last.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(q).setPosition(v3(position)))
  uid++
  fn()
  transform = last
}
export function along(a,b,fn) {
  const start = v3(a), end = v3(b), len = start.distanceTo(end)
  at(start.clone().lerp(end,.5), new T.Quaternion().setFromUnitVectors(zAxis,end.sub(start).normalize()), () => fn(len))
}
export function sticker(id,pos,w,h,rotation=origin,tint=0xffffff,opacity=1) {
  at(pos,rotation,() => decals.push({part,id,w,h,tint,opacity,matrix:transform.toArray().map(x=>Math.round(x*1e5)/1e5)}))
}
function vert(buf,mat,p,n,uv,edge = 0,shade = 1) {
  const P = v3(p).applyMatrix4(transform)
  const N = v3(n).transformDirection(transform)
  const id = buf.p.length/3
  buf.p.push(P.x,P.y,P.z)
  buf.n.push(N.x,N.y,N.z)
  const scale = mat.type === 'twill' ? .0666667 : mat.type === 'leather' ? .09 : .036
  buf.uv.push(uv[0]*scale+(uid*.137)%1,uv[1]*scale+(uid*.673)%1)
  const C = mat.rgb
  buf.color.push(min(255,Math.round(((C>>16)&255)*shade)),min(255,Math.round(((C>>8)&255)*shade)),min(255,Math.round((C&255)*shade)))
  buf.params.push(mat.rough*255,mat.metal*255,mat.wear*255,min(255,mat.glow*32))
  buf.wear.push(min(255,max(0,Math.round(edge*255))))
  return id
}
function tri(buf,a,b,c,reverse=false) {
  if (reverse) buf.idx.push(a,c,b)
  else buf.idx.push(a,b,c)
}
function quad(buf,a,b,c,d,reverse=false) {
  tri(buf,a,b,c,reverse)
  tri(buf,a,c,d,reverse)
}

// Chamfered rect in XY, wound counterclockwise.
export function rect(w,h,c=0,r=0) {
  const a=w/2, b=h/2
  if (r>0 && c>0) {
    const points=[]
    for(let k=0;k<4;k++) {
      const t=k*PI/2, x=k===0||k===3?a-c:-a+c, y=k<2?b-c:-b+c
      for(let i=0;i<=r;i++) {
        const u=t+PI*.5*i/r
        points.push([x+c*cos(u),y+c*sin(u)])
      }
    }
    return points
  }
  return c>0 ? [[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c],[-a+c,-b],[a-c,-b],[a,-b+c]] : [[a,b],[-a,b],[-a,-b],[a,-b]]
}

export function ring(n,r,phase=0) {
  return Array.from({length:n},(_,i)=>[cos(TAU*i/n+phase)*r,sin(TAU*i/n+phase)*r])
}

function basis(points) {
  let pts=points.map(([x,y])=>new T.Vector2(x,y))
  if(T.ShapeUtils.isClockWise(pts)) pts.reverse()
  const len=pts.length
  const normals=pts.map((p,i)=>{
    const e=pts[(i+1)%len].clone().sub(p).normalize()
    return new T.Vector2(e.y,-e.x)
  })
  const axis=pts.map((p,i)=>{
    const n=normals[i].clone().add(normals[(i+len-1)%len]).normalize()
    return n.divideScalar(max(.1,n.dot(normals[i])))
  })
  return {pts,normals,axis,len}
}
export function inset(points,dist) {
  const b=basis(points)
  return b.pts.map((p,i)=>p.addScaledVector(b.axis[i],-dist).toArray())
}

// Faces are split into an outer bevel and an inset band for the occlusion bake.
function caps(buf,mat,b,z,distance,reverse,inner,edge) {
  const {pts,axis,len}=b
  const nz=reverse?-1:1
  const face=(i,inset)=>pts[i].clone().addScaledVector(axis[i],-inset)
  const make=(p,e)=>vert(buf,mat,[p.x,p.y,z],[0,0,nz],[p.x,p.y],e)
  const outer=pts.map((p,i)=>face(i,distance))
  if(inner) {
    const inn=inner.pts.map((p,i)=>p.clone().addScaledVector(inner.axis[i],distance))
    const a=outer.map(p=>make(p,edge))
    const l=inn.map(p=>make(p,edge))
    for(let i=0;i<len;i++) {
      const j=(i+1)%len
      quad(buf,a[i],a[j],l[j],l[i],reverse)
    }
  } else {
    // A border for large exposed surfaces retains a tight crevice gradient.
    const width = new T.Box2().setFromPoints(outer).getSize(new T.Vector2())
    const border = distance>0 && min(width.x,width.y)>.75 && len<18 ? min(.125,min(width.x,width.y)*.14) : 0
    let tex=outer
    if(border>0) {
      const insetPts=pts.map((p,i)=>face(i,distance+border))
      const a=outer.map(p=>make(p,edge))
      const l=insetPts.map(p=>make(p,0))
      for(let i=0;i<len;i++) {
        const j=(i+1)%len
        quad(buf,a[i],a[j],l[j],l[i],reverse)
      }
      tex=insetPts
    }
    const inward=tex.map(p=>make(p,0))
    const f=T.ShapeUtils.triangulateShape(tex,[])
    for(const [a,b,c] of f) tri(buf,inward[a],inward[b],inward[c],reverse)
  }
}
function walls(buf,mat,b,depth,bevel,smooth,reverse) {
  const {pts,normals,axis,len}=b
  const h=depth/2
  const sign=reverse?-1:1
  const rings=bevel>0 ? [
    [-h,bevel,0,-1,.03],
    [-h+bevel*.32,bevel*.18,.77,-.64,.92],
    [-h+bevel,0,1,0,.06],
    [h-bevel,0,1,0,.06],
    [h-bevel*.32,bevel*.18,.77,.64,1],
    [h,bevel,0,1,.03],
  ] : [[-h,0,1,0,0],[h,0,1,0,0]]
  const stride=rings.length
  let u=0
  const col=(i,normal,u0) => {
    const v0=buf.p.length/3
    for(const [z,d,nx,nz,e] of rings) {
      const p=pts[i].clone().addScaledVector(axis[i],-d*sign)
      vert(buf,mat,[p.x,p.y,z],[normal.x*nx*sign,normal.y*nx*sign,nz],[u0,z],e)
    }
    return v0
  }
  let last
  for(let i=0;i<len;i++) {
    const j=(i+1)%len
    const n0=normals[i]
    const a=smooth&&i>0?last:col(i,smooth?axis[i].clone().normalize():n0,u)
    u+=pts[i].distanceTo(pts[j])
    const b=col(j,smooth?axis[j].clone().normalize():n0,u)
    for(let k=0;k<stride-1;k++) quad(buf,a+k,b+k,b+k+1,a+k+1,reverse)
    last=b
  }
}

export function plate(pos,shape,depth,mat,bevel=0,rot=origin,inner=null,smooth=false) {
  at(pos,rot,()=>{
    const buf=batch(mat.type), b=basis(shape), h=depth/2, a=min(h*.88,bevel)
    const ins=inner?basis(inner):null
    if(ins&&ins.len!==b.len) throw Error('Mismatched face profiles')
    walls(buf,mat,b,depth,a,smooth,false)
    if(ins) walls(buf,mat,ins,depth,a,smooth,true)
    caps(buf,mat,b,h,a,false,ins,.03)
    caps(buf,mat,b,-h,a,true,ins,.03)
  })
}

export function block(pos,dims,mat,bevel=.035,chamfer=0,rot=origin) {
  plate(pos,rect(dims[0],dims[1],chamfer),dims[2],mat,bevel,rot)
}
export function disc(pos,r,depth,mat,n=16,bevel=0,rot=origin,inner=0,phase=0) {
  plate(pos,ring(n,r,phase),depth,mat,bevel,rot,inner?ring(n,inner,phase):null,n>=12)
}

// General tube: smoothed through control points with elliptical and wrinkled sections.
export function sweep(path,mat,opts={}) {
  const {sides=12,steps=1,up=[0,1,0],twist=0,cap=true,warp=null,uvScale=1,curve='catmullrom',closed=false}=opts
  const buf=batch(mat.type)
  const spine=new T.CatmullRomCurve3(path.map(p=>xyz(p)),closed,curve,.4)
  const n=(path.length-1)*steps
  let radial=v3(up).normalize()
  let len=0, prev
  const rows=[]
  const sample=(k,t)=> {
    const f=min(path.length-2,Math.floor(t))
    const a=path[f][k]??path[f][3], b=path[f+1][k]??path[f+1][3]
    return a+(b-a)*(t-f)
  }
  for(let j=0;j<=n;j++) {
    const frac=j/n, t=j/steps, p=spine.getPoint(frac), tangent=spine.getTangent(frac)
    if(prev) len+=prev.distanceTo(p)
    const x0=radial.clone().addScaledVector(tangent,-radial.dot(tangent))
    if(x0.lengthSq()<.00001) x0.crossVectors(tangent,abs(tangent.x)<.95?xAxis:zAxis)
    x0.normalize()
    radial=x0.clone()
    const x=x0.applyAxisAngle(tangent,twist*frac), y=new T.Vector3().crossVectors(tangent,x).normalize()
    let rx=sample(3,t), ry=sample(4,t)
    const row=[]
    for(let i=0;i<=sides;i++) {
      const a=i/sides*TAU
      const u=cos(a),v=sin(a)
      const data=warp?warp(a,frac,t,u,v):undefined
      const adj=data?.scale??1
      const q=p.clone().addScaledVector(x,rx*u*adj).addScaledVector(y,ry*v*adj).addScaledVector(tangent,data?.shift??0)
      const shade=data?.shade??1
      const tex=[a*(rx+ry)*.5*uvScale,len*uvScale]
      row.push({q,shade,tex,edge:data?.edge??0})
    }
    rows.push(row)
    prev=p
  }
  const first=buf.p.length/3, stride=sides+1
  for(let j=0;j<=n;j++) {
    const row=rows[j]
    for(let i=0;i<=sides;i++) {
      const {q,shade,tex,edge}=row[i]
      const dl=row[(i+1)%sides].q.clone().sub(row[(i+sides-1)%sides].q)
      const dv=rows[min(n,j+1)][i].q.clone().sub(rows[max(0,j-1)][i].q)
      const normal=dl.cross(dv).normalize()
      vert(buf,mat,q,normal,tex,edge,shade)
      const id=first+j*stride+i
      if(j>0&&i>0) quad(buf,id-stride-1,id-stride,id,id-1)
    }
  }
  if(cap) {
    for(const j of [0,n]) {
      const p=spine.getPoint(j/n), norm=spine.getTangent(j/n).multiplyScalar(j===0?-1:1)
      const center=vert(buf,mat,p,norm,[0,0])
      const r=sample(3,j/steps)
      const row=rows[j].map((v,i)=>vert(buf,mat,v.q,norm,[cos(i/sides*TAU)*r,sin(i/sides*TAU)*r]))
      for(let i=0;i<sides;i++) tri(buf,center,row[i],row[i+1],j===0)
    }
  }
}
export function cord(points,r,mat,sides=8,steps=2) {
  sweep(points.map(p=>[...p,r]),mat,{sides,steps})
}
export function stitch(points,r,mat,pitch=.31) {
  const s=new T.CatmullRomCurve3(points.map(p=>xyz(p)))
  const n=max(1,Math.floor(s.getLength()/pitch))
  for(let i=0;i<n;i++) {
    const a=s.getPointAt((i+.06)/n), b=s.getPointAt((i+.78)/n)
    along(a,b,len=>disc(origin,r,len,mat,4))
  }
}
export function patch(sample,mat,nx,ny,width,height) {
  const buf=batch(mat.type),first=buf.p.length/3
  const rows=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>v3(sample(i/nx,j/ny))))
  for(let j=0;j<=ny;j++) {
    for(let i=0;i<=nx;i++) {
      const p=rows[j][i]
      const x=rows[j][min(nx,i+1)].clone().sub(rows[j][max(0,i-1)])
      const y=rows[min(ny,j+1)][i].clone().sub(rows[max(0,j-1)][i])
      const n=x.cross(y).normalize()
      const k=vert(buf,mat,p,n,[i/nx*width,j/ny*height])
      if(i&&j) quad(buf,k-nx-2,k-nx-1,k,k-1)
    }
  }
}

export const indexCount = () => batch('cerakote').idx.length

// Keep other authors' baked groups and their camera cutoffs byte-identical.
function retainOtherParts(path, groups, chunks, firstPersonIndices) {
  const data=gunzipSync(readFileSync(path))
  let cursor=4+data.readUInt32LE(0)
  const old=JSON.parse(data.subarray(4,cursor))
  const changed=new Set(groups.map(g=>g[0]))
  for(const [key,n] of Object.entries(old.firstPersonIndices||{})){
    if(!changed.has(key))firstPersonIndices[key]=n
  }
  for(const record of old.groups){
    const [name,,n,count]=record
    const end=cursor+22*n+count*(n<=65535?2:4)
    if(!changed.has(name)){
      groups.push(record)
      chunks.push(data.subarray(cursor,end))
    }
    cursor=end
  }
  if(cursor!==data.length)throw Error('Unexpected packed mesh size')
  decals.push(...old.decals.filter(d=>!changed.has(d.part)))
}
export function emit(filename='arc7', islands={}, firstPersonIndices={}, partial=false) {
  // Ambient visibility is baked only in development; the game only decodes an asset.
  const meshes=[...batches.values()]
  let total=0,faces=0
  const pos=[],norm=[],idx=[]
  for(const b of meshes) {
    console.log(b.part,b.type,b.p.length/3,'vertices',b.idx.length/3,'triangles')
    // Keep different weapons out of each other's occlusion bake.
    const shift=(islands[b.part]??0)*256
    for(let j=0;j<b.p.length;j++)pos.push(b.p[j]+(j%3===0?shift:0))
    for(const v of b.n) norm.push(v)
    for(const v of b.idx) idx.push(total+v)
    total+=b.p.length/3
    faces+=b.idx.length/3
  }
  if(pos.some(v=>!Number.isFinite(v))||norm.some(v=>!Number.isFinite(v))) throw Error('Invalid mesh')
  console.log('Total',total,'vertices',faces,'triangles')
  const fast=process.argv.includes('--fast')
  const aoFile=work('light.tmp')
  let ambient
  if(fast) ambient=Buffer.alloc(total,200)
  else {
    writeFileSync(aoFile, Buffer.concat([
      Buffer.from(new Uint32Array([total,faces]).buffer),
      Buffer.from(new Float32Array(pos).buffer),
      Buffer.from(new Float32Array(norm).buffer),
      Buffer.from(new Uint32Array(idx).buffer),
    ]))
    execFileSync('python',[work('bake.py'),aoFile,process.argv.includes('--proof')?'36':'128'],{stdio:'inherit'})
    ambient=readFileSync(aoFile)
  }
  let start=0
  const chunks=[]
  const groups=[]
  const append=arr=>chunks.push(Buffer.from(arr.buffer))
  for(const b of meshes) {
    const n=b.p.length/3
    const u16=n<=65535
    groups.push([b.part,b.type,n,b.idx.length])
    append(new Int16Array(b.p.map(x=>Math.round(x*360))))
    append(new Int8Array(b.n.map(x=>Math.round(x*127))))
    append(new Int16Array(b.uv.map(x=>Math.round(x*2048))))
    append(new Uint8Array(b.color))
    append(new Uint8Array(b.params))
    append(new Uint8Array(b.wear))
    chunks.push(ambient.subarray(start,start+n))
    append(u16?new Uint16Array(b.idx):new Uint32Array(b.idx))
    start+=n
  }
  const path=work('../../public/viewmodel/'+filename+'.mesh')
  if(partial)retainOtherParts(path,groups,chunks,firstPersonIndices)
  const header=Buffer.from(JSON.stringify({groups,decals,firstPersonIndices}), 'utf8')
  const file=Buffer.concat([Buffer.from(new Uint32Array([header.length]).buffer),header,...chunks])
  const final=gzipSync(file,{level:9})
  console.log('Mesh package',Math.round(final.length/1024),'KiB')
  writeFileSync(path,final)
}
