/**
 * Bake seamless perspective-integrated auroral curtains to the upper part
 * of a cylindrical panorama. The folded paths overlap in azimuth, so this
 * sheet has genuine layered folds even on the Performance preset.
 * Run with node qa/night/curtain.mjs.
 */
import sharp from 'sharp'
const {sin,cos,PI,pow,exp,round,floor,max,min,abs}=Math
const W=4096,H=960, samples=7, TAU=2*PI
let seed=327
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const noise=Array.from({length:4096},()=>rand()-.5)
function n(t,f) {
  t=t/TAU*f
  const i=floor(t),u=t-i,m=u*u*(3-2*u)
  const index=(i+f*4)%f
  return noise[index]*(1-m)+noise[(index+1)%f]*m
}
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const rgb=new Float32Array(W*H*3)
const phase=1.37
for(let j=0;j<5;j++){
  for(let i=0;i<W*samples;i++){
    const t=TAU*(i/(W*samples)-.5)
    const a=t+j*2.427+phase
    const q=t+.187*sin(3*a)+.048*sin(8*a+.691)+.014*sin(22*a+1.37)
      +.043*n(a,31)+.011*n(a,112)+.003*n(a,259)+.00065*n(a,1663)
    const ht=.364+.128*sin(4*a+.54)+.078*sin(8*a-.2)+.013*n(a,58)+.003*n(a,213)
    const base=ht*[1.16,.86,.75,1.56,1.29][j]
    const top=base*(.79+.29*n(a,13)+.21*n(a,54)+.34*n(a,1093))
    const plasma=pow(.6+.32*n(a,13)+.38*n(a,62)+.29*n(a,148)+.23*n(a,271)+.45*n(a,1802),2)
    const dusk=1-.74*smooth((-cos(t)-.57)/.48)
    const cycle=.82+.41*sin(a*9)+.25*cos(a*5.32+.1)
    const violet=.16+.30*(1+cos(t*3+j+1))* .5
    const energy=[1,.76,.49,.38,.19][j]*dusk*plasma*max(.074,cycle)/samples
    const bx=(.5+q/TAU)*W
    for(let y=max(0,round((base-top*.25)*H/1.24));y<min(H,(base+top*1.35)*H/1.24);y++){
      const altitude=y/H*1.24
      const height=(altitude-base)/top
      const d=max(height,0)
      const core=smooth((height+.064)/.138)*exp(-d*5.7)
      const ray=smooth((height+.25)/.37)*exp(-d*2.88)
      const halo=.089*exp(-abs(height)*7.04)
      const glow=smooth((.11+height)/.75)*exp(-d*2.4)*violet
      const x=bx+altitude*.032*W*sin(t+.28)+.58*sin(22*altitude+t*40)
      const xi=floor(x),frac=x-xi
      const v=(H-1-y)*W
      const red=energy*(.079*core+.107*ray+glow*.87+.092*halo)
      const green=energy*(.72*core+.59*ray+glow*.08+halo)
      const blue=energy*(.37*core+.418*ray+glow*1.57+.94*halo)
      for(let k=0;k<2;k++){
        const p=3*(v+((xi+k)&(W-1))), f=k?frac:1-frac
        rgb[p]+=red*f
        rgb[p+1]+=green*f
        rgb[p+2]+=blue*f
      }
    }
  }
}
const out=Buffer.alloc(rgb.length)
for(let i=0;i<rgb.length;i++) out[i]=round(255*pow(1-exp(-rgb[i]*1.54),.56))
const source=()=>sharp(out,{raw:{width:W,height:H,channels:3}})
const fine=await source().blur(1.28).raw().toBuffer()
const soft=await source().blur(11.26).raw().toBuffer()
const haze=await source().blur(39).raw().toBuffer()
for(let i=0;i<out.length;i++) out[i]=min(255,round(.20*out[i]+.39*fine[i]+.37*soft[i]+.21*haze[i]))
await source().webp({quality:94,effort:5}).toFile('public/night/aurora.webp')
await source().resize(1440).png().toFile('qa/night/curtain.png')
