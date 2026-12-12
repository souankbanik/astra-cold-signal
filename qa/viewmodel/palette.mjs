import { finish, light, disc, block, at, PI } from './forge.mjs'

export const shadow = finish(0x0d1014,.52,.12,.08)
export const rubber = finish(0x171a1c,.74,.04,.09)
export const tire = finish(0x26282a,.61,.09,.19)
export const pitch = finish(0x1d2328,.44,.63,.66)
export const carbon = finish(0x252a2f,.46,.44,.66)
export const graphite = finish(0x343b41,.43,.54,.88)
export const gunmetal = finish(0x494e52,.36,.76,.83)
export const smoke = finish(0x545b62,.47,.49,.75)
export const hard = finish(0x71787b,.32,.78,.88)
export const frost = finish(0xb8bcb4,.46,.18,.86)
export const chalk = finish(0xdbdcd3,.38,.15,.74)
export const silver = finish(0xb0b0a7,.29,.8,.77)
export const brushed = finish(0x92989a,.32,.87,.72)
export const copper = finish(0xc77940,.33,.73,.62)
export const darkCopper = finish(0x935127,.38,.66,.7)
export const orange = finish(0xf26813,.42,.22,.86)
export const amber = finish(0xff911c,.39,.16,.65)
export const oxide = finish(0x9c3a0d,.47,.23,.52)
export const gold = finish(0xe7b15d,.23,.81,.63)
export const screen = finish(0x101922,.16,.54,.12)
export const aqua = light(0x5ff2ff,2.8)
export const ice = light(0xb8f7ff,3.5)
export const hot = light(0xff6619,2.9)
export const dim = light(0x427881,.85)
export const paper = light(0xc8cac3,.44)

let serial = 0
export function fastener(pos,r,rot=[0,0,0],mat=gunmetal) {
  at(pos,rot,()=>{
    const a=serial++*1.81
    disc([0,0,0],r,.038,shadow,10)
    disc([0,0,.032],r*.85,.047,mat,10,.016)
    disc([0,0,.058],r*.48,.011,shadow,6,0,[0,0,a])
  })
}

export function gripBand(atZ,r,d,n,mat,accent=null) {
  const size=2*Math.PI*r/n*.52
  for(let i=0;i<n;i++) {
    const a=i*2*PI/n
    block([r*Math.cos(a),r*Math.sin(a),atZ],[.065,size,d],
      accent&&i%5===0?accent:mat,0,0,[0,0,a])
  }
}
