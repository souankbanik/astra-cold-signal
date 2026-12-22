// Original VEX-9. Centimetre coordinates, front -Z. Keep the working grip,
// left palm, capsule feed and discharge aligned with the shared glove rig.
import {reflexOutline as arch,vexEye} from '../../src/viewmodel/vex.js'
import {at,block as bevelBlock,disc,finish,indexCount,plate,side,right,sticker,top} from './forge.mjs'
import {shadow,rubber,tire,carbon,pitch,graphite,gunmetal,hard,brushed,copper,orange,aqua,
  darkCopper,screen,fastener,gripBand} from './palette.mjs'

const shell=finish(0xd1d5cc,.39,.25,.56,'cerakote',3.9)
const glacier=finish(0x206076,.38,.61,.77,'cerakote',2.7)
const teal=finish(0x20a4b0,.36,.44,.62,'cerakote',3.5)
const slate=finish(0x364858,.42,.56,.81,'cerakote',2.4)
const phosphate=finish(0x222932,.52,.39,.27,'cerakote',3.1)
// Tiny ribs and stripes need a silhouette but no four extra bevel rings.
function block(p,d,m,b=0,c=0,r){
  const small=Math.min(...d)<.34||b<.055
  bevelBlock(p,d,m,small?0:b,small&&c<.18?0:c,r)
}
const sides=[-1,1]
const face=s=>s<0?side:right

function chassis(){
  // Narrow spines beneath the armour preserve the break between upper and lower.
  block([0,-2.55,-2.55],[5.39,6.39,23.3],slate,.17,.95)
  block([0,-4.99,-1.78],[5.68,2.88,20.9],phosphate,.16,.53)
  block([0,.56,-5.45],[4.36,1.04,26.84],carbon,.075,.23)
  block([0,-10.72,2.14],[4.04,14.1,5.47],rubber,.25,.59,[-.23,0,0])
  block([0,-17.1,3.56],[4.25,1.19,5.75],phosphate,.13,.42,[-.15,0,0])
  // Flared magazine well and orange release pad.
  block([0,-5.93,-10.92],[5.93,3.5,7.74],glacier,.15,.65,[-.085,0,0])
  block([0,-7.39,-10.81],[6.1,.81,7.93],slate,.08,.32,[-.078,0,0])
  for(const s of sides){
    const f=face(s)
    plate([s*2.77,0,0],[[-15.14,-.29],[-13.9,.58],[6.86,.58],[8.61,-.86],[8.61,-2.86],
      [7.2,-4.38],[1.37,-4.38],[-.3,-3.51],[-12.84,-3.51],[-15.14,-2.07]],.66,shell,.075,side)
    plate([s*3.11,0,0],[[-10.98,-2.44],[-9.86,.25],[2.55,.25],[3.44,-.54],[3.44,-2.16],
      [2.79,-2.88],[-10.33,-2.88]],.18,phosphate,.04,side)
    block([s*3.219,-1.31,-3.59],[11.74,1.76,.13],shadow,.04,.32,side)
    block([s*3.3,-2.35,-3.44],[10.15,.094,.053],brushed,0,0,side)
    for(let j=0;j<3;j++){
      block([s*3.123,-1.32,-12.42+.64*j],[.41,3.18,.095],[slate,glacier,teal][j],.018,0,[0,-Math.PI/2,-.38,'YXZ'])
    }
    // Chamfered maintenance hatch, brass latch, counterbored screws.
    plate([s*3.14,0,0],[[4.14,-.41],[6.46,-.41],[7.37,-1.23],[7.37,-2.73],[6.62,-3.43],
      [4.14,-3.43],[3.88,-3.18],[3.88,-.68]],.28,graphite,.065,side)
    block([s*3.318,-1.03,5.34],[2.25,.48,.16],orange,.034,.12,side)
    for(let j=0;j<3;j++)block([s*3.407,-1.03,4.88+j*.46],[.135,.39,.025],darkCopper,0,0,side)
    fastener([s*3.29,-2.53,6.33],.4,f,hard)
    fastener([s*3.15,-1.13,-13.79],.25,f)
    fastener([s*2.88,-5.13,-4.99],.36,f)
    block([s*2.9,-5.3,-7.91],[.64,.92,1.61],orange,.1,.22)
    block([s*2.93,-5.18,.17],[.35,.71,3.11],slate,.08,.14,[-.19,0,0])
    disc([s*3.08,-4.96,1.48],.68,.47,graphite,12,.06,f)
    fastener([s*3.323,-4.96,1.48],.33,f)
    block([s*2.94,-5.64,5.65],[.19,.27,4.37],teal,.02)
  }
  sticker('vex',[-3.295,-1.27,-3.59],10.58,1.24,side)
  // Rear inspection spine. Machined shoulder, offset pins and witness line.
  block([0,.52,6.45],[5.18,1.23,4.19],slate,.085,.35)
  block([0,.974,6.36],[3.77,.32,3.82],phosphate,.05,.16)
  for(const s of sides){
    block([s*2.09,1.16,6.42],[.24,.25,3.6],hard,.036)
    fastener([s*1.3,1.14,7.48],.255,top)
  }
  for(let j=0;j<4;j++)block([0,1.14,5.14+j*.54],[1.91,.07,.21],j===0?teal:graphite,.012)
}

function shroud(){
  // Deep, staggered vent openings. The dark internal barrel is a separate surface.
  block([0,-2.92,-23.05],[5.27,6.31,18.88],pitch,.16,.8)
  block([0,-5.69,-24.02],[6.17,3.73,16.78],rubber,.15,.67)
  block([0,-.22,-23.08],[5.47,1.37,18.86],glacier,.1,.36)
  for(const s of sides){
    plate([s*2.74,0,0],[[-32.35,-.84],[-31.31,.36],[-15.81,.36],[-14.86,-.35],
      [-14.86,-2.37],[-16.71,-3.82],[-30.64,-3.82],[-32.35,-2.73]],.51,glacier,.07,side)
    at([s*3,0,0],side,()=>{
      for(let j=0;j<5;j++){
        const z=-29.68+j*2.76
        block([z,-1.71,-s*.03],[2.03,2.83,.119],phosphate,.035,.37,[0,0,-.28])
        block([z,-1.73,-s*.1],[1.65,2.41,.06],shadow,.009,.31,[0,0,-.28])
        block([z+.19,-2.51,-s*.14],[1.36,.21,.036],j===4?copper:slate,0,0)
      }
      for(let j=0;j<9;j++)block([-30.14+j*1.59,-4.97,-s*.14],[.74,1.71,.29],tire,.054,.21,[0,0,-.21])
    })
    block([s*2.18,.58,-22.3],[.52,.28,14.58],shell,.054,.12)
    fastener([s*3.01,-1.65,-31.54],.253,face(s))
  }
  block([0,.56,-21.51],[2.92,.87,22.44],graphite,.09,.14)
  for(let j=0;j<15;j++)block([0,1.11,-30.28+j*1.45],[3.28,.48,.88],carbon,0,.19)
  block([0,1.44,-31.58],[2.56,1.25,1.54],phosphate,.1,.29)
  block([0,1.89,-30.78],[.33,.37,.08],aqua,0)
  // Recessed crown, stepped, fluted brake and a single copper ferrule.
  at([0,-2.85,-32.32],[0,0,0],()=>{
    disc([0,0,0],2.66,1.55,slate,12,.067)
    disc([0,0,-1],2.37,.6,copper,24,.049)
    disc([0,0,-2],2.16,1.51,phosphate,20,.09)
    disc([0,0,-5.37],2.05,5.84,gunmetal,24,.083,undefined,1.01)
    disc([0,0,-5.41],2.09,3.94,shadow,20,.04,undefined,1.41)
    gripBand(-5.41,2.09,3.85,14,graphite)
    disc([0,0,-8.14],2.22,.86,phosphate,24,.1,undefined,1.04)
    disc([0,0,-8.54],1.76,.16,hard,24,.036,undefined,1.08)
  })
}


function reflex(){
  block([0,1.24,-1.15],[5.05,.97,8.98],graphite,.084,.31)
  block([0,2.1,-.44],[5.93,1.98,7.23],phosphate,.134,.57)
  block([0,2.83,-1.93],[6.08,.74,4.26],glacier,.067,.28)
  block([0,2.99,.36],[5.18,.46,3.49],carbon,.04,.115)
  // A low, faceted arch. Thin front lip, recessed seat and a contrasting witness.
  at([0,vexEye.height,-.92],[0,0,0],()=>{
    plate([0,0,-.62],arch(3.44,2.85),2.41,pitch,.068,undefined,arch(2.94,2.33))
    plate([0,0,.56],arch(3.48,2.88),.31,slate,.04,undefined,arch(2.96,2.35))
    plate([0,0,.736],arch(3.36,2.77),.136,phosphate,.029,undefined,arch(2.92,2.33))
    plate([0,0,.76],arch(3.012,2.416),.084,brushed,.012,undefined,arch(2.887,2.294))
    for(const s of sides){
      block([s*3.35,-1.39,-.48],[.85,2.97,3.01],slate,.105,.29)
      block([s*3.4,-1.54,1.06],[.48,1.66,.15],pitch,.044,.14)
      fastener([s*3.4,-1.98,1.15],.194,[0,0,0],brushed)
      block([s*3.4,-.977,1.18],[.25,.24,.054],orange,.019,.045)
      disc([s*3.82,-1.22,-.26],1.055,.62,graphite,16,.064,face(s))
      disc([s*4.131,-1.22,-.26],.838,.08,phosphate,12,.026,face(s))
      block([s*4.18,-1.22,-.26],[.05,.179,1.22],hard,0,0,[-.4,0,0])
    }
  })
  // Integral readout below the window, kept clear of the optical axis.
  block([0,2.039,3.226],[4.19,1.61,.4],gunmetal,.072,.29)
  block([0,2.039,3.45],[3.944,1.433,.13],shadow,.042,.21)
  block([0,2.039,3.53],[3.663,1.22,.087],screen,.03,.122)
  for(const s of sides){
    fastener([s*2.5,2.1,3.18],.283,[0,0,0],hard)
    block([s*2.59,1.53,3.18],[.514,.11,.076],teal,0)
    block([s*2.61,1.39,-2.09],[.46,.53,5.74],glacier,.04,.08)
    fastener([s*3.005,1.99,-2.7],.42,face(s))
  }
}

function magazine(){
  // Broken rake at the feed side, inset witness strip, ribbed polymer floor.
  at([0,-6.2,-11],[-.085,0,0],()=>{
    block([0,-6.5,0],[4.64,13.87,6.01],phosphate,.155,.52)
    block([0,-12.84,0],[4.95,1.2,6.39],glacier,.11,.44)
    block([0,-13.6,0],[5.06,.63,6.54],rubber,.076,.32)
    for(const s of sides){
      for(let j=0;j<3;j++)block([s*2.345,-6.975,-1.966+j*1.242],[.135,8.85,.69],graphite,.052,.06)
      block([s*2.35,-6.23,1.65],[.126,7.56,1.14],shadow,.06,.06)
      for(let j=0;j<8;j++)block([s*2.422,-3.34-j*.82,1.65],[.06,.43,.696],j<6?copper:carbon,.017)
      block([s*2.491,-12.88,.45],[.085,.41,3.69],teal,.023)
    }
    for(let j=0;j<4;j++)block([0,-11.68+.54*j,3.04],[3.43,.29,.172],tire,.024,.056)
  })
}

function rear(){
  // Rear latch and short cheek surface remain visible from the shoulder.
  block([0,-2.86,9.6],[5.68,6.48,2.31],carbon,.14,.89)
  block([0,-2.64,10.92],[4.84,5.07,.63],orange,.059,.64)
  for(const s of sides){
    block([s*1.71,-2.29,15.92],[1.04,2.12,10.73],hard,.099,.23)
    block([s*2.246,-2.32,15.42],[.115,.66,7.67],phosphate,.041)
    for(let j=0;j<4;j++)block([s*2.316,-2.32,12.51+1.52*j],[.04,.29,.53],slate,0)
    fastener([s*2.89,-2.81,9.75],.58,face(s))
    fastener([s*2.265,-2.21,19.78],.411,face(s))
  }
  block([0,-.88,14.33],[4.36,1.52,7.01],glacier,.131,.47)
  block([0,-.122,14.58],[4.92,1.24,7.51],tire,.135,.42)
  // Profiled charge latch, fasteners, and micro-ribs catch the rim light.
  block([0,-1.25,9.18],[5.96,1.63,1.67],slate,.1,.42)
  block([0,-1.22,10.04],[5.44,1.37,.31],phosphate,.046,.37)
  block([0,-1.17,10.19],[2.98,.63,.22],hard,.04,.19)
  block([0,-1.14,10.326],[1.7,.173,.09],orange,0)
  for(const s of sides){
    fastener([s*2.1,-1.21,10.22],.33,[0,0,0],hard)
    block([s*2.53,-.42,10.36],[.79,.46,2.23],slate,.057,.2)
  }
  for(let j=0;j<8;j++)block([0,.513,11.54+j*.831],[4.22,.124,.44],graphite,0)
  // Only the inspection mesh needs the heel and trigger guard.
  const first=indexCount()
  block([0,-6.21,15.93],[2.17,1.17,12.96],slate,.117,.28,[.54,0,0])
  block([0,-5.64,21.39],[4.35,10.74,2.91],slate,.21,.62,[-.062,0,0])
  block([0,-5.67,23.07],[4.48,11.22,1.37],rubber,.19,.5,[-.062,0,0])
  for(let j=0;j<10;j++)block([0,-1.05-j*1.01,24.09-j*.061],[3.84,.46,.32],tire,.033,.08)
  for(const s of sides){
    block([s*2.21,-5.42,21.29],[.15,5.52,1.38],pitch,.055)
    fastener([s*2.22,-1.61,21.57],.55,face(s))
    fastener([s*2.22,-9.69,21.15],.33,face(s))
    for(let j=0;j<7;j++)block([s*2.056,-10.37-j*.88,2.03+j*.2],[.191,.42,3.84],tire,.04,.07,[-.23,0,0])
  }
  block([0,-10.91,-3.7],[1.44,.64,6.74],slate,.083,.18)
  block([0,-8.68,-6.75],[1.44,5.2,.76],slate,.093,.14,[-.22,0,0])
  block([0,-7.37,-3.54],[1.03,2.33,.68],copper,.054,.13,[-.4,0,0])
  block([0,-8.91,-3.29],[1.03,1.08,.65],orange,.047,.18,[.26,0,0])
  return first
}

export function buildVex(batch){
  let first
  batch(1,'vex',()=>{
    chassis()
    shroud()
    reflex()
    first=rear()
  })
  batch(1,'vexCell',magazine)
  return first
}
