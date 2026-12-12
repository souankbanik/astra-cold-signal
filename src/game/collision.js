import { clamp, sq } from './math.js'

/** Slab test. Returns the first intersection parameter or Infinity. Direction
 * need not be normalized, so the same test serves segments and long rays. */
export function rayBox(o,d,b,limit=Infinity,pad=0){
  let near=0, far=limit
  const x=o.x,z=o.z,y=o.y
  if(Math.abs(d.x)<1e-8) {
    if(x<b.minX-pad || x>b.maxX+pad)return Infinity
  }else{
    const a=(b.minX-pad-x)/d.x, c=(b.maxX+pad-x)/d.x
    near=Math.max(near,Math.min(a,c)); far=Math.min(far,Math.max(a,c))
    if(near>far)return Infinity
  }
  if(Math.abs(d.z)<1e-8){
    if(z<b.minZ-pad || z>b.maxZ+pad)return Infinity
  }else{
    const a=(b.minZ-pad-z)/d.z, c=(b.maxZ+pad-z)/d.z
    near=Math.max(near,Math.min(a,c)); far=Math.min(far,Math.max(a,c))
    if(near>far)return Infinity
  }
  if(Math.abs(d.y)<1e-8){
    if(y<b.minY || y>b.maxY)return Infinity
  }else{
    const a=(b.minY-y)/d.y, c=(b.maxY-y)/d.y
    near=Math.max(near,Math.min(a,c)); far=Math.min(far,Math.max(a,c))
  }
  return near<=far ? near : Infinity
}

export function rayScene(layout,o,d,max=145){
  let distance = max, box=null, ground=false
  if(d.y<0 && -o.y/d.y<max){ distance=-o.y/d.y; ground=true }
  for(const b of layout.boxes){
    const t = rayBox(o,d,b,distance)
    if(t<distance){distance=t;box=b;ground=false}
  }
  return {distance, box, ground}
}

export function sight(layout,a,b,pad=0){
  const delta={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z}
  for(const wall of layout.boxes)if(rayBox(a,delta,wall,1,pad)<=1)return false
  return true
}

// Ray/sphere and vertical capsule with unit direction. Returns the entry,
// including zero for a ray starting inside.
export function sphere(o,d,x,y,z,r) {
  const u=o.x-x,v=o.y-y,w=o.z-z
  const b=u*d.x+v*d.y+w*d.z,c=u*u+v*v+w*w-r*r
  if(c<0)return 0
  const h=b*b-c
  return b>0 || h<0 ? Infinity : -b-Math.sqrt(h)
}
export function capsule(o,d,x,z,y0,y1,r) {
  const a=d.x*d.x+d.z*d.z,b=(o.x-x)*d.x+(o.z-z)*d.z
  const c=sq(o.x-x)+sq(o.z-z)-r*r
  if(c<0 && o.y>=y0 && o.y<=y1)return 0
  if(a>1e-8 && b*b>=a*c) {
    const t=(-b-Math.sqrt(b*b-a*c))/a, y=o.y+t*d.y
    if(t>=0 && y>=y0 && y<=y1) return t
  }
  return Math.min(sphere(o,d,x,y0,z,r),sphere(o,d,x,y1,z,r))
}

export function normalAt(p,b){
  if(!b||Math.abs(p.y-b.maxY)<.001)return {x:0,y:1,z:0}
  if(Math.abs(p.x-b.minX)<.001)return {x:-1,y:0,z:0}
  if(Math.abs(p.x-b.maxX)<.001)return {x:1,y:0,z:0}
  if(Math.abs(p.z-b.minZ)<.001)return {x:0,y:0,z:-1}
  return {x:0,y:0,z:1}
}
export function freeAt(world,x,z,r){
  const box=world.bounds
  if(x<box.minX+r||x>box.maxX-r||z<box.minZ+r||z>box.maxZ-r)return false
  for(const b of world.boxes) {
    if(x>b.maxX+r||x<b.minX-r||z>b.maxZ+r||z<b.minZ-r)continue
    if(sq(x-clamp(x,b.minX,b.maxX))+sq(z-clamp(z,b.minZ,b.maxZ))<r*r)return false
  }
  return true
}
// Resolve the player or sentinel cylinder against rectangles, returning the
// highest walkable surface directly underneath the feet.
export function resolve(world,body,r,feet=0) {
  const bounds=world.bounds
  let floor=0
  if('vx' in body) {
    if((body.x<bounds.minX+r&&body.vx<0)||(body.x>bounds.maxX-r&&body.vx>0))body.vx=0
    if((body.z<bounds.minZ+r&&body.vz<0)||(body.z>bounds.maxZ-r&&body.vz>0))body.vz=0
  }
  body.x=clamp(body.x,bounds.minX+r,bounds.maxX-r)
  body.z=clamp(body.z,bounds.minZ+r,bounds.maxZ-r)
  for(let pass=0;pass<3;pass++) {
    let changed = false
    floor=0
    for(const b of world.boxes) {
      if(body.x<=b.minX-r||body.x>=b.maxX+r||body.z<=b.minZ-r||body.z>=b.maxZ+r)continue
      const dx=body.x-clamp(body.x,b.minX,b.maxX)
      const dz=body.z-clamp(body.z,b.minZ,b.maxZ)
      const sum=dx*dx+dz*dz
      if(sum>=r*r-1e-8)continue
      if(feet>=b.maxY-.002){ floor=Math.max(floor,b.maxY);continue }
      if(sum<1e-10){
        const penetration = [body.x-b.minX,b.maxX-body.x,body.z-b.minZ,b.maxZ-body.z]
        const side = penetration.indexOf(Math.min(...penetration))
        if(side===0) body.x=b.minX-r
        if(side===1) body.x=b.maxX+r
        if(side===2) body.z=b.minZ-r
        if(side===3) body.z=b.maxZ+r
      }else{
        const f = (r/Math.sqrt(sum)-1)
        body.x+=dx*f;body.z+=dz*f
        // Remove only velocity directed at the wall, preserving the slide.
        if('vx' in body){
          const inward = Math.min(0,(body.vx*dx+body.vz*dz)/sum)
          body.vx-=inward*dx;body.vz-=inward*dz
        }
      }
      changed=true
    }
    if(!changed)break
    body.x=clamp(body.x,bounds.minX+r,bounds.maxX-r)
    body.z=clamp(body.z,bounds.minZ+r,bounds.maxZ-r)
  }
  return floor
}
