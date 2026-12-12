export const PI2 = Math.PI*2
export const clamp = (x,lo=0,hi=1) => Math.max(lo,Math.min(hi,x))
export const mix = (a,b,t)=>a+(b-a)*t
export const damp = (a,b,s,dt) => b + (a-b)*Math.exp(-s*dt)
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a))
export const range = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const sq = v=>v*v
export function seededRandom(seed) {
  let state = seed|0 || 43411
  return function random(){
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state>>>0)/4294967296
  }
}
export function forward(yaw,pitch){
  const h = Math.cos(pitch)
  return {x:-Math.sin(yaw)*h,y:Math.sin(pitch),z:-Math.cos(yaw)*h}
}
export function at(o,d,k) { return { x:o.x+d.x*k,y:o.y+d.y*k,z:o.z+d.z*k } }
