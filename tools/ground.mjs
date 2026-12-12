/**
 * Bake a site-specific blend texture. Red is snow coverage, green is wetness,
 * blue is stencil paint, and alpha is surface occlusion. The artist's painted
 * layer remains in world space while fine scan detail tiles at its native scale.
 */
import sharp from 'sharp'
import { createLayout } from '../src/outpost/layout.js'
import fs from 'node:fs/promises'
const {boxes} = createLayout()
const source = ['hangar_concrete_floor','snow_02','snow_05','asphalt_snow']
const fields = ['Diffuse','nor_gl','Displacement','Rough']
async function scan(name, field) {
  const filename = 'art/'+name+'_'+field+'.jpg'
  try { await fs.access(filename) } catch {
    const url = 'https://api.polyhaven.com/files/'+name
    const ref = (await (await fetch(url)).json())[field][field==='Diffuse'?'2k':'1k'].jpg.url
    const response = await fetch(ref)
    if(!response.ok) throw Error(ref)
    await fs.writeFile(filename, Buffer.from(await response.arrayBuffer()))
  }
  return sharp(filename)
}
function raw(image, width = 1024) {return image.resize(width).removeAlpha().raw().toBuffer()}
const maps = {}
for(const name of source) {
  maps[name] = {}
  for(const data of fields) maps[name][data]=await raw(await scan(name,data))
}
const concrete = maps.hangar_concrete_floor, snow = maps.snow_02, gravel = maps.asphalt_snow
const clamp = (a, l=0, h=1) => Math.min(h,Math.max(l,a))
const lerp = (a,b,t) => a+(b-a)*t
const byte = (a)=> Math.round(clamp(a,0,255))
const smooth = (x) => x*x*(3-2*x)
function step(a,b,x){ return smooth(clamp((x-a)/(b-a))) }
function rng(x,y){
 let n = Math.imul(x,17312537) ^ Math.imul(y,1500450271)
 n = Math.imul(n^n>>>16,0x85ebca6b)
 n = Math.imul(n^n>>>13,0xc2b2ae35)
 return ((n^n>>>16)>>>0)/4294967296
}
function noise(x,y) {
  const i=Math.floor(x), j=Math.floor(y), f=smooth(x-i), g=smooth(y-j)
  return lerp(lerp(rng(i,j),rng(i+1,j),f),lerp(rng(i,j+1),rng(i+1,j+1),f),g)
}
function dunes(x,z) {
  return .48*noise(x*.37,z*.26)+.24*noise(x*.92,z*.91)+.15*noise(x*2.13,z*2.2)
   +.08*noise(x*5.31,z*6.15)+.05*noise(x*13,z*11)
}
function surface(name, s, gain, detail) {
  // Pack albedo and surface relief into a single texture, normal.xy + roughness + height.
  const albedo = Buffer.alloc(1024*1024*3), pbr=Buffer.alloc(1024*1024*4)
  for(let i=0;i<1024*1024;i++){
    const j=i*3, k=i*4
    for(let c=0;c<3;c++){
      const v = s.Diffuse[j+c]
      albedo[j+c]=byte(v*gain+(gravel.Diffuse[j]-120)*detail)
    }
    pbr[k]=byte(s.nor_gl[j]+(gravel.nor_gl[j]-127)*detail)
    pbr[k+1]=byte(s.nor_gl[j+1]+(gravel.nor_gl[j+1]-127)*detail)
    pbr[k+2]=s.Rough[j]
    pbr[k+3]=s.Displacement[j]
  }
  return Promise.all([
    sharp(albedo,{raw:{width:1024,height:1024,channels:3}}).webp({quality:94}).toFile('public/terrain/'+name+'.webp'),
    sharp(pbr,{raw:{width:1024,height:1024,channels:4}}).png().toFile('public/terrain/'+name+'-nrh.png')
  ])
}
await surface('slab',concrete,1.64,.27)
await surface('snow',snow,1.06,.12)
const N = 2048, span=64, out = Buffer.alloc(N*N*4)
const tire = maps.snow_05.Diffuse
const distance = new Float32Array(N*N).fill(4)
for(const b of boxes) {
  const margin=b.kind==='building'?2.15:1.5
  const pix = p=>Math.max(0,Math.floor(N*(.5+p/span)))
  for(let y=pix(b.minZ-margin);y<=Math.min(N-1,pix(b.maxZ+margin));y++){
    for(let x=pix(b.minX-margin);x<=Math.min(N-1,pix(b.maxX+margin));x++){
      const xm=((x+.5)/N-.5)*span, zm=((y+.5)/N-.5)*span
      const dx=Math.max(b.minX-xm,0,xm-b.maxX), dz=Math.max(b.minZ-zm,0,zm-b.maxZ)
      const d = Math.hypot(dx,dz) * (b.kind==='building' ? .7 : 1.13)
      distance[y*N+x] = Math.min(distance[y*N+x],d)
    }
  }
}
const abs = Math.abs
function tread(x,z) {
  const width=3.45
  const u=x/width+.5, v=z/width
  if(u<0||u>=1)return 0
  const a=tire[((Math.floor(v*1024)&1023)*1024+Math.floor(u*1024))*3]
  return step(.0,.08,Math.min(u,1-u))*step(.28,.365,abs(u-.5))*step(213,84,a)
}
for(let y=0;y<N;y++)for(let i=0;i<N;i++){
  const idx=y*N+i, x=(i+.5)*span/N-32, z=(y+.5)*span/N-32
  const d=distance[idx], n=dunes(x+15,z+45), p=dunes(z,x*.7)
  const grain=rng(i+100,y+434)
  const road=Math.abs(x+.35-Math.sin(z*.29)*.45), north=Math.abs(x-3.3)
  const center = step(3,6,road), cross=step(1,4,abs(z-6))
  const t=Math.max(tread(x+.12+.9*Math.sin(z*.18),z)*step(1,7,z),
    tread(z-6.2-.84*Math.cos(.21*x),x)*step(14,3,x),tread(x-3.3+Math.cos(.13*z),z)*step(8,-4,z))
  const edge=step(19,24,abs(x))+step(27,30,abs(z))
  const gutter=Math.min(Math.abs(abs(x)-6.8),Math.abs(abs(z)-11.6))
  const wear=step(.8,.0,gutter)
  let c=(n-.5)*1.58+(p-.5)*.62+(.46+.16*center*cross)+edge*.5+step(1.6,0,d)*.43
    -.135*step(3.2,.3,road)-.1*step(4,.1,north)*step(1,-7,z)-wear*.18
  c+=.12*(grain-.5)
  let slush=step(.57,.28,c)*step(.17,.56,p+.2*wear)
  c=step(.24,.72,c)-t*.69
  slush=clamp(slush+t*.77)
  const dst=abs(x+.35), line=step(.10,.037,abs(dst-2.9))
  const strip=step(.25,.1,abs(x+.35))*step(.5,.4,abs(z%2.8))
  const loading=step(9,8.9,abs(x))*step(.092,.04,abs(abs(z-6.0)-2.3))
  const curb=step(2.7,2.63,abs(dst-4.95))*step(.24,.11,abs(z-21.06))*step(3.18,3.24,dst)
  const hatch=step(2.38,2.33,abs(dst-5.65))*step(1.12,1.08,abs(z-19.6))*step(.05,.35,Math.sin((x+z)*7.85))
  const paint=Math.max(line*step(-9,-6,z),strip*step(8,12,z),loading,curb,hatch)
    *step(.24,.58,grain*.4+n*.45+p*.15)
  out[idx*4]=byte(c*255)
  out[idx*4+1]=byte(slush*255)
  out[idx*4+2]=byte(paint*255)
  out[idx*4+3]=byte(255*(.78+.22*step(.14,1.35,d))*(.89+.11*step(0,.23,d)))
}
await sharp(out,{raw:{width:N,height:N,channels:4}}).png({compressionLevel:7}).toFile('public/terrain/weather.png')
await sharp(out,{raw:{width:N,height:N,channels:4}}).removeAlpha().resize(760).png().toFile('qa/review/weather.png')
