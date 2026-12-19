// Offline authoring in the same centimetre coordinates as the ARC-7 and gloves.
// node qa/viewmodel/arsenal.mjs [--fast | --proof]
import {block,disc,plate,rect,at,side,right,top,group,sticker,finish,light,emit,PI} from './forge.mjs'
import {shadow,rubber,tire,graphite,carbon,pitch,gunmetal,chalk,silver,brushed,
  copper,orange,amber,hard,ice,aqua,hot,screen,fastener,gripBand} from './palette.mjs'

const marine=finish(0x166076,.4,.52,.9)
const cobalt=finish(0x249caa,.37,.34,.8)
const ceramic=finish(0xc8d3d6,.45,.18,.66)
const bronze=finish(0xbd863c,.34,.71,.8)
const steel=finish(0x586573,.38,.7,.8)
const power=light(0xf2a331,2.25)
const islands={}
function batch(id,name,fn){
  islands[name]=id
  group(name,fn)
}
function grip(){
  block([0,-10.7,2.1],[4.1,14,5.65],rubber,.27,.58,[-.23,0,0])
  block([0,-5.66,-2.91],[3.91,1.95,7.12],pitch,.14,.32)
}
function rail(from,count,y,width=3.1){
  block([0,y-.33,from+.52*(count-1)],[width-.45,.63,count*1.04],pitch,.04,.12)
  for(let j=0;j<count;j++)block([0,y,from+1.04*j],[width,.48,.61],j%4?graphite:gunmetal,.045,.137)
}
function gas(z,len,r,mat,band,inner){
  const center=[0,-2.85,z]
  disc(center,r,len,mat,24,.064,undefined,inner)
  for(let k=0;k<2;k++){
    const pos=z+(.5*len-.5)*(k?1:-1)
    disc([0,-2.85,pos],r+.08,.323,band,24,.027,undefined,r-.2)
  }
}
function plateID(id,x,y,z,w){
  at([x,y,z],side,()=>{
    block([0,0,0],[w+.5,w*.128+.31,.14],pitch,.028,.12)
    sticker(id,[0,0,.08],w,w*.115)
  })
}
function stock(color,length){
  block([0,-3.27,8.1+length/2],[4.83,5.94,length],carbon,.135,.76)
  block([0,-1.19,8.4+length/2],[5.83,2.68,length],color,.16,.65)
  block([0,-.022,8.7+length/2],[4.64,.91,length-1.47],rubber,.105,.34)
  for(let i=0;i<length-2;i++)block([0,.44,9.37+i],[4.06,.067,.253],tire,.018,.033)
  for(const s of [-1,1]){
    block([s*2.91,-1.29,9.71],[.1,1.28,.39],orange,.02,.04)
    fastener([s*2.94,-1.11,11],.28,s<0?side:right)
  }
}
function cell(id,mat,led,x,z){
  batch(id,['','vexCell','railCell','autoCell'][id],()=>{
    at([0,0,z],[0,0,0],()=>{
      block([0,-8.4,0],[x*2,7.6,5.3],mat,.134,.52)
      block([0,-11.91,0],[x*2+.32,1.15,5.6],pitch,.123,.32)
      for(let i=0;i<4;i++){
        block([-x,-8.35,-1.5+i],[.13,4.44,.46],graphite,.045,.052)
        block([-x-.08,-7.14,-1.5+i],[.07,.45,.23],led,.01)
      }
    })
  })
}

// Short-stroke receiver, ribbed telescoping stock and an open reflex bridge.
batch(1,'vex',()=>{
  grip()
  stock(marine,9)
  block([0,-3.25,-11.6],[5.95,6.56,43.1],pitch,.18,1.17)
  block([0,-.84,-11.05],[5.61,3.42,42.2],ceramic,.132,.83)
  block([0,-4.61,-.68],[6.67,3.23,19.9],marine,.14,.53)
  block([0,.51,-11.6],[4.87,.99,40.47],carbon,.07,.31)
  for(const s of [-1,1]){
    const face=s<0?side:right
    at([s*3.053,-1.07,-.38],face,()=>{
      block([0,0,0],[19.71,2.84,.64],ceramic,.074,.41)
      block([-.63,0,.359],[16.64,1.82,.13],cobalt,.029,.33)
      for(const z of [-8.92,8.77])fastener([z,0,.34],.29)
      for(let i=0;i<4;i++)block([5.19+.56*i,0,.452],[.26,1.86,.13],i===0?aqua:graphite,.018,.03,[0,0,-.23])
      block([-6.49,0,.456],[1.78,1.68,.16],pitch,.029,.19)
      block([-6.49,0,.559],[1.29,1.31,.15],orange,.029,.14)
      for(let k=0;k<3;k++)block([-6.93+k*.421,.02,.671],[.102,1.14,.074],amber,.012,.033)
    })
    block([s*3.23,-3.56,0],[.35,.31,18.88],graphite,.05,.07)
    for(let j=0;j<8;j++){
      const z=-12.66-j*2.54
      block([s*2.93,-1.58,z],[1.11,3.05,2.19],ceramic,.25,.46)
      block([s*3.47,-1.54,z],[.11,1.52,1.29],pitch,.045,.23)
      block([s*3.536,-1.44,z],[.07,.443,.88],j%2?marine:cobalt,.018,.08)
    }
  }
  plateID('vex',-3.549,-1.081,-1.26,9.9)
  rail(-30,20,1.17)
  gas(-35.1,5.73,2.11,steel,cobalt,1.02)
  gas(-39,3.37,1.89,carbon,silver,1.08)
  for(let i=0;i<3;i++)disc([0,-2.85,-38+i*.62],2.04,.32,pitch,22,.03,undefined,1.8)
  block([0,.95,-31.34],[3.98,1.69,1.94],cobalt,.1,.31)
  block([0,1.83,-31.34],[1.22,.19,1.22],ice,.04,.062)
  // Open sight. Bicolour shoulders and a recessed power switch.
  block([0,1.57,-1.6],[5.69,1.37,10.07],graphite,.13,.4)
  block([0,2.35,-.15],[6.55,1.47,6.32],marine,.145,.4)
  block([0,3.39,-.15],[6.32,1.14,5.21],carbon,.089,.31)
  block([0,2.32,3.061],[4.88,.69,.173],shadow,.044,.17)
  for(let i=0;i<8;i++)block([-1.73+i*.491,2.34,3.153],[.32,.163,.06],i<6?aqua:steel,.011)
  at([0,6.8,-.36],[0,0,0],()=>{
    const frame=(z,w,h,d,trim,mat)=>plate([0,0,z],rect(w,h,.91),d,mat,.044,undefined,rect(w-trim,h-trim,.69))
    frame(-.55,8.5,6.73,2.04,1.32,pitch)
    frame(.54,8.62,6.83,.31,1.16,steel)
    frame(.734,8.45,6.71,.13,.56,carbon)
    frame(.781,7.77,6.03,.073,.33,cobalt)
    for(const s of [-1,1]){
      block([s*4.22,-.11,-.42],[.88,3.15,2.94],ceramic,.095,.29)
      block([s*4.22,.02,1.06],[.42,2.08,.12],marine,.045,.11)
      block([s*4.22,.63,1.13],[.19,.67,.061],aqua,.013)
      fastener([s*3.76,-2.47,.85],.152)
    }
  })
})
cell(1,marine,aqua,2.71,-11)

// Two independent accelerator rails, an exposed copper bus, turret and a
// stepped rubber eyecup. The scope glass stays concentric with the aim ray.
batch(2,'rail',()=>{
  grip()
  stock(steel,13)
  block([0,-3.02,-12.44],[6.32,7.75,44.4],graphite,.16,.95)
  block([0,-5.81,-19.41],[5.69,2.24,33.35],steel,.14,.44)
  block([0,-.27,-14.63],[5.73,2.66,46.68],pitch,.124,.64)
  rail(-37,26,1.31,3.55)
  for(const s of [-1,1]){
    block([s*3.14,-2.61,-.82],[1.43,5.97,21.22],steel,.15,.48)
    block([s*3.88,-2.35,-.76],[.31,3.64,20.91],chalk,.091,.13)
    at([s*4.03,-2.21,-.76],s<0?side:right,()=>{
      for(let j=0;j<3;j++)block([4.65+j*.81,0,.04],[.48,3.43,.13],j?carbon:orange,.022,.053,[0,0,-.21])
      for(const z of [-9.51,8.96])fastener([z,.09,.061],.35)
      block([-6.35,0,.15],[2.14,3.97,.69],pitch,.09,.31)
      for(let i=0;i<4;i++)block([-6.35,-1.09+i*.709,.52],[1.44,.24,.11],i<3?power:copper,.024)
    })
    block([s*2.28,-1.25,-35.95],[1.79,2.21,40.09],steel,.12,.35)
    for(let i=0;i<16;i++){
      const z=-13.34-i*2.59
      block([s*2.94,-1.32,z],[1.21,3.09,1.23],i%4===0?bronze:carbon,.129,.23)
      block([s*2.65,.24,z],[1.49,.23,1.16],i%4===0?orange:steel,.044,.085)
    }
    block([s*1.3,-.46,-45],[.34,.435,19.48],power,.064,.12)
  }
  plateID('rail',-4.11,-2.22,-.915,9.7)
  gas(-45.71,23.8,1.57,gunmetal,orange,.89)
  gas(-59.44,7.2,2.36,pitch,bronze,1.05)
  for(let j=0;j<4;j++)disc([0,-2.85,-58.1-j*.99],2.68,.55,steel,20,.056,undefined,2.28)
  for(const z of [-9.01,1.88]){
    block([0,1.54,z],[6.9,1.97,3.8],gunmetal,.134,.51)
    block([0,2.55,z],[5.97,2.1,2.35],pitch,.149,.38)
    fastener([-3.46,1.5,z],.57,side)
  }
  at([0,6.8,0],[0,0,0],()=>{
    const collar=(z,r,d,inside,mat,n=48,b=.053)=>disc([0,0,z],r,d,mat,n,b,undefined,inside)
    collar(-3.34,5.28,19.5,4.79,pitch)
    collar(-11.6,5.61,4.6,4.99,steel)
    collar(-9.26,5.59,.23,5.21,bronze)
    collar(-5.44,5.65,2.77,5.08,graphite)
    collar(1.28,5.69,4.83,5.01,steel)
    collar(3.89,5.75,.42,5.07,orange)
    collar(5.45,5.94,2.61,5.17,carbon)
    collar(6.82,6.11,1.36,4.9,tire)
    collar(7.49,6.05,.38,5.29,rubber)
    collar(7.71,5.96,.16,5.78,steel)
    collar(7.53,5.26,.23,5.05,gunmetal)
    collar(7.54,5.02,.19,4.89,copper)
    collar(7.63,4.89,.09,4.81,bronze,48,.012)
    gripBand(5.61,5.966,1.71,56,gunmetal,bronze)
    for(let i=0;i<40;i++){
      const a=i*PI/20
      block([5.56*Math.cos(a),5.56*Math.sin(a),7.733],[i%5?.145:.34,.055,.061],i%5?hard:chalk,0,0,[0,0,a])
    }
    for(const [x,y,rot] of [[-5.33,0,side],[0,5.11,top]]){
      at([x,y,-4.52],rot,()=>{
        disc([0,0,.53],1.92,2.52,pitch,24,.069)
        disc([0,0,1.48],2.1,.46,bronze,24,.052)
        disc([0,0,2.02],2.15,.85,steel,24,.062)
        gripBand(2.07,2.158,.83,24,gunmetal)
        disc([0,0,2.5],1.81,.14,carbon,24,.055)
        block([0,0,2.59],[.16,2.22,.12],chalk,.023)
      })
    }
  })
})
cell(2,carbon,power,3.18,-11.2)

// Short slide and an under-barrel illuminator. The open rear notch frames
// the top of the fibre post, both at 2.35 cm above the receiver origin.
batch(3,'auto',()=>{
  grip()
  block([0,-5.63,-5.57],[4.9,3.13,21.12],graphite,.18,.56)
  block([0,-4.48,-5.88],[5.06,1.81,22.08],rubber,.13,.37)
  block([0,-6.09,-13.26],[4.03,2.81,6.78],pitch,.145,.63)
  for(const s of [-1,1]){
    block([s*2.54,-4.04,-11.24],[.21,.24,9.54],amber,.035,.06)
    disc([s*2.65,-4.82,-4.63],.68,.35,carbon,12,.068,s<0?side:right)
  }
  disc([0,-1.74,-17.75],1.52,4.47,gunmetal,20,.08,undefined,.91)
  disc([0,-1.74,-19.21],1.63,.46,bronze,20,.069,undefined,1.31)
})
batch(3,'slide',()=>{
  block([0,-1.53,-6.55],[5.18,4.55,24.06],steel,.156,.92)
  block([0,-1.22,-6.08],[5.25,3.33,22.6],ceramic,.097,.71)
  block([0,.44,-7.56],[4.73,.91,21.36],carbon,.125,.36)
  block([0,.92,-6.88],[3.11,.24,20.35],pitch,.041,.07)
  block([0,1.055,-5.21],[2.44,.13,7.97],brushed,.022,.04)
  block([0,1.13,-4.87],[2.07,.15,5.85],gunmetal,.021,.04)
  for(let j=0;j<8;j++)block([0,1.253,-7.1+.63*j],[1.69,.123,.29],pitch,.015,.028)
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      block([s*2.56,-1.23,.35+i*.7],[.51,3.44,.41],pitch,.063,.157,[-.21,0,0])
    }
    block([s*2.38,-2.62,-9.44],[.65,.24,15.69],orange,.053,.079)
    block([s*1.46,1.61,3.45],[1.27,1.57,2.36],pitch,.115,.235)
    block([s*1.46,1.84,4.63],[.82,.51,.17],rubber,.04,.12)
    block([s*1.46,1.85,4.721],[.52,.24,.065],ice,.021,.059)
    fastener([s*1.89,-1.59,5.55],.209)
  }
  block([0,1.085,3.23],[4.83,.533,3.11],graphite,.091,.147)
  block([0,1.674,-16.37],[.68,1.389,2.73],pitch,.064,.096)
  disc([0,2.056,-16.13],.239,2.49,hot,12,.032)
  plateID('auto',-2.637,-1.05,-6.86,10.6)
  block([0,-1.44,5.56],[2.76,3.11,.33],graphite,.087,.45)
  block([0,-1.41,5.74],[2.33,2.57,.12],pitch,.033,.35)
  for(let i=0;i<4;i++)block([0,-2.11+i*.45,5.81],[1.54,.16,.08],i?steel:aqua,.02,.035)
})
emit('arsenal',islands)