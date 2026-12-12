// Regenerate the original tileable paint, runoff and scratch masks.
// Run from the project root with node qa/outpost/weather.mjs.
import sharp from 'sharp'
import { randomStream } from '../../src/outpost/geometry.js'
const N = 1024
const random = randomStream(251)
const data = new Uint8Array(N*N*3)
const smooth = x => x*x*(3-2*x)
const clip = x => Math.min(255, Math.max(0, x))
function noise(nx, ny = nx) {
  const lattice = Float32Array.from({length:nx*ny}, () => random() * 2 - 1)
  return (u,v) => {
    const x = u * nx, y = v * ny, x0 = Math.floor(x), y0 = Math.floor(y)
    const wx = smooth(x-x0), wy = smooth(y-y0)
    const a = (x0+nx)%nx, b = (x0+1+nx)%nx, j = ((y0+ny)%ny)*nx, k = ((y0+1+ny)%ny)*nx
    return (lattice[j+a]*(1-wx) + lattice[j+b]*wx)*(1-wy) + (lattice[k+a]*(1-wx)+lattice[k+b]*wx)*wy
  }
}
const clouds = [3, 7, 16, 34, 69, 138, 290, 520].map(n=>noise(n))
const streaks = [noise(25, 3), noise(90, 5), noise(210, 6), noise(320, 8)]
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const u = x/N, v = y/N, pixel = 3 * (x + y*N)
    let cloud = 0, drip = 0
    for (let i = 0; i < clouds.length; i++) cloud += clouds[i](u,v) * Math.pow(.84, i)
    for (const n of streaks) drip += n(u+cloud*.00083, v)
    const grain = random() - .5
    const rust = Math.max(0, Math.abs(cloud + .33*drip) + .65*grain - 1.36)
    data[pixel] = clip(195 + 31*cloud + 33*grain - rust*60 + drip*10)
    data[pixel+1] = clip(80*rust + 20 + 20*grain - cloud*15)
    data[pixel+2] = clip(189 + 58*drip + 36*grain + cloud*14)
  }
}
for (let j = 0; j < 620; j++) {
  const x0 = random()*N, y0 = random()*N, length = Math.pow(random(),4)*124+3
  const angle = random()*Math.PI*2, dx = Math.cos(angle), dy = Math.sin(angle)
  const strength = random()
  for (let i = 0; i < length; i++) {
    const x = Math.floor(x0+i*dx+random()*.45+N)%N, y = Math.floor(y0+i*dy+random()*.45+N)%N
    const index = 3*(x+y*N)
    data[index] = clip(data[index] * .68)
    data[index+1] = clip(data[index+1]+strength*(120+random()*120))
  }
}
await sharp(data, {raw:{width:N,height:N,channels:3}}).webp({quality:91}).toFile('public/outpost/patina.webp')
