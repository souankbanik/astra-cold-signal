import { PI, tone } from './geometry.js'
import {
  black, rubber, steel, navy, zinc, panel, chalk, orange, caution, concrete, powder,
  lamp, drift, pipe, wall
} from './details.js'

// All facade fixtures are modelled in the local plane of the structural wall.
// Keep the doorway frames and junction boxes within the contact footprint.
function door(g, w, h, code, loading = false, col = steel) {
  const half = w * .5
  g.box(0,h*.5,.036,w+.30,h+.06,.087,rubber,'alloy',.041)
  for(const s of [-1,1]) {
    g.box(s*(half+.097),h*.5,.11,.159,h,.107,steel,'alloy',.025)
    g.box(s*(half+.089),.47,.169,.123,.882,.034,orange,'detail')
    g.plate(s*(half+.089),.47,.188,.083,.637,caution)
    g.box(s*(half+.08),h-.05,.114,.182,.164,.184,zinc,'detail')
  }
  if (loading) {
    const rows = 12
    for(let i=0;i<rows;i++) {
      const hh=(h-.069)/rows, y=.068+hh*(i+.5)
      g.box(0,y,.085,w-.05,hh-.015,.045,i===2||i===3?tone(col,.70):col,'detail')
      g.plate(0,y+hh*.5-.024,.110,w-.084,.013,tone(col,1.52))
    }
    for(const s of [-1,1]) {
      g.box(s*half*.55,1.57,.122,w*.281,.281,.048,black,'detail',.021)
      g.plate(s*half*.55,1.573,.15,w*.267,.215,0x405e71,'glass')
      g.plate(s*half*.55,1.648,.154,w*.242,.019,0xb3c9d2)
    }
    if(code==='GENERATOR'||code==='FREIGHT') g.label('clear',0,.646,.114,1.025,.184)
    if(code==='FREIGHT'||code==='TRANSFER') g.label('stripe',0,.129,.119,w-.034,.109)
  } else {
    for(const s of [-1,1]) {
      const x = s*w*.245
      g.box(x,h*.496,.084,w*.47,h-.089,.058,col,'detail',.022)
      g.plate(x,h*.68,.117,w*.336,.52,black)
      g.plate(x,h*.68,.120,w*.30,.467,0x254154,'glass')
      g.box(s*.117,.983,.133,.045,.371,.084,zinc,'detail')
      g.plate(x,.28,.119,w*.42,.303,tone(zinc,.74))
      g.plate(x,h-.112,.118,w*.444,.057,orange)
    }
    if(code==='OPERATIONS'||code==='UPLINK') g.label('restricted',0,h-.32,.124,w*.67,.19)
    g.box(half+.31,1.151,.089,.182,.313,.165,navy,'detail',.022)
    g.plate(half+.31,1.22,.174,.142,.067,0xff571a,'light')
    g.label('insulator',half+.31,1.103,.177,.131,.123)
  }
  g.box(0,h+.049,.123,w+.454,.146,.266,steel,'alloy',.018)
  g.box(0,h+.166,.193,w+.566,.111,.45,rubber,'alloy')
  g.box(0,h+.222,.193,w+.568,.034,.45,powder,'snow')
  lamp(g,0,h+.056,.186,Math.max(.61,w*.29))
}

function vent(g,x,y,w,h,fan = false) {
  g.box(x,y,.042,w+.134,h+.133,.099,rubber,'alloy',.025)
  g.label(fan?'fan':'ventGrid',x,y,.096,w,h)
  g.box(x,y+h*.5+.072,.071,w+.246,.067,.254,steel,'detail')
  g.box(x,y+h*.5+.111,.071,w+.229,.032,.252,powder,'snow')
  for(const s of [-1,1]) {
    g.box(x+s*(w*.5+.054),y,.101,.057,h+.105,.062,steel,'detail')
    for(const t of [-1,1]) {
      g.plate(x+s*(w*.5+.054),y+t*(h*.5-.061),.136,.024,.024,zinc)
    }
  }
}

function breaker(g, width = 1.2) {
  const h = 1.08
  g.box(0,1.44,.061,width,h,.137,rubber,'alloy',.026)
  g.box(0,1.446,.151,width-.048,h-.055,.058,panel,'detail',.016)
  g.plate(.0,1.715,.182,width-.084,.108,orange)
  g.label('voltage',0,1.396,.185,.394,.394)
  g.label('vent',0,1.084,.186,width*.79,.131)
  g.label('manifest',-.157,1.86,.187,.224,.109)
  g.box(width*.39,1.437,.203,.046,.205,.052,black,'detail')
  for (let i=0;i<3;i++) {
    const x=(i-1)*.135
    const y=.394+i*.08
    g.tube([[x,.955,.112],[x,y+.313,.108],[x+.07,y+.19,.116],[x+.261,y+.12,.131],
      [width*.73,y+.12,.131],[width*.77,y+.029,.126],[width*.77,.126,.126]],.026,i===1?orange:black,6)
  }
  g.box(width*.77,.256,.12,.14,.10,.145,zinc,'detail')
}

function codePlate(g, code, name, orangeBack = false) {
  if (orangeBack) {
    g.box(0,1.576,.028,1.977,2.625,.089,orange,'alloy',.022)
    g.plate(0,2.754,.077,1.812,.043,chalk)
    g.plate(0,.473,.077,1.812,.044,chalk)
  }
  const z=orangeBack?.081:.007
  g.label(code,0,1.858,z,1.433,1.362,orangeBack?chalk:navy)
  g.label(name,0,.829,z,1.491,.326,orangeBack?chalk:black)
}

function services(g,w) {
  const n = Math.max(2,Math.floor(w/2.68))
  for(let i=0;i<n;i++) {
    const x=(i-(n-1)/2)*w/n
    vent(g,x,1.924,w/n-.338,.867)
  }
  for(let j=0;j<2;j++) {
    const y=.644+j*.285
    pipe(g,[-w*.5,y,.108],[w*.5,y,.108],.087,j===0?steel:orange,n+1)
  }
}

function pipes(g,x,up = 3) {
  for(let i=-1;i<=1;i++) {
    const X=x+i*.238
    pipe(g,[X,.075,.126],[X,up+.021,.126],i===0?.107:.081,i===0?orange:zinc,2)
  }
}

function arrow(g,key,x,y,width=1.68) {
  g.box(x,y,.069,width+.093,width*.25+.086,.104,steel,'detail')
  g.label(key,x,y,.127,width,width*.25)
}

const sides = {
  power:    ['shutter', 'equipment', 'banks', 'service'],
  ops:      ['entry', 'banks', 'service', 'outlet'],
  coolant:  ['pipes', 'equipment', 'shutter', 'entry'],
  lab:      ['entry', 'equipment', 'service', 'banks'],
  transfer: ['transfer', 'equipment', 'outlet', 'service'],
  cargo:    ['shutter', 'service', 'banks', 'equipment'],
  comms:    ['entry', 'outlet', 'banks', 'equipment']
}

export const buildingNames = {
  ops:['01','OPERATIONS'], power:['02','GENERATOR'], coolant:['03','CRYOGENICS'],
  lab:['04','RESEARCH'], transfer:['05','TRANSFER'], cargo:['06','FREIGHT'], comms:['07','UPLINK']
}

export function groundFloor(g, item) {
  const {width:w,depth:d,variant:key}=item
  const [code,name]=buildingNames[key]
  const climate = key==='power'||key==='coolant'||key==='transfer'
  g.box(0,1.535,0,w-.30,3.07,d-.30,climate?tone(concrete,.79):concrete,'concrete',.033)
  g.box(0,.139,0,w,.278,d,tone(concrete,.48),'concrete',.039)
  g.box(0,2.972,0,w-.044,.206,d-.044,rubber,'alloy',.035)
  for (const i of [-1,1]) for(const j of [-1,1]) {
    g.box(i*(w/2-.186),1.47,j*(d/2-.186),.358,2.94,.358,concrete,'concrete',.048)
    g.box(i*(w/2-.185),.591,j*(d/2-.185),.386,.646,.386,climate?steel:orange,'detail',.015)
    g.box(i*(w/2-.185),.87,j*(d/2-.185),.393,.049,.393,zinc,'detail')
  }
  for(let side=0;side<4;side++) {
    const len=side%2?d:w, span=len-.86
    const f=wall(g,w-.3,d-.3,side)
    const mode=sides[key][side]
    const divisions=Math.max(2,Math.round(len/2.76))
    f.plate(0,.408,.006,span+.25,.193,climate?navy:orange)
    f.plate(0,.54,.006,span+.25,.025,climate?navy:orange)
    for(let j=1;j<divisions;j++) {
      const x=(j/divisions-.5)*len
      f.plate(x,1.57,.003,.018,2.689,steel)
      for(const dx of [-.102,.102]) for(const y of [.788,2.697])
        f.plate(x+dx,y,.005,.036,.034,navy)
    }
    if(mode==='entry') {
      const signX=-span*.5+1.09
      if(key==='ops'||key==='lab') {
        arrow(f,key==='ops'?'AR':'BR',signX,1.906,1.893)
        f.label(name,signX,1.286,.012,1.782,.434,navy)
      } else if(key==='comms') breaker(f.at(signX,0,0))
      else codePlate(f.at(signX,0,0),code,name,true)
      door(f.at(-span*.5+3.629,0,0),1.922,2.407,name,false,navy)
      const remaining=span-5.22
      if(remaining>2) {
        vent(f,span*.5-remaining/2,1.694,remaining-.52,1.219)
        f.label('bio',span*.5-remaining/2,.826,.009,.323,.323)
      }
      drift(f.at(-span*.5+1.17,0,.074),2.82,.97,.502)
    } else if(mode==='shutter') {
      const doorW = Math.min(span-3.02,5.15)
      door(f.at(-span*.5+doorW*.5+.36,0,0),doorW,2.59,name,true,key==='cargo'?steel:orange)
      if(key==='power'||key==='cargo') breaker(f.at(span*.5-1.141,0,0),1.284)
      else codePlate(f.at(span*.5-1.141,0,0),code,name)
      if(span>8.66) pipes(f,1.71)
      drift(f.at(span*.5-1.122,0,.108),3.101,.98,.493)
    } else if(mode==='equipment') {
      const ventW=key==='transfer'?1.039:1.45
      const count=Math.min(3,Math.floor((span-1.81)/(ventW+.241)))
      for(let j=0;j<count;j++)
        vent(f,-span*.5+ventW*.5+.177+(ventW+.237)*j,1.708,ventW,ventW,true)
      breaker(f.at(span*.5-.92,0,0),1.167)
      if(span>7.88) pipes(f,span*.5-2.494)
      drift(f.at(-span*.5+1.633,0,.087),4.166,.927,.516)
    } else if(mode==='banks') {
      services(f,len-.9)
      drift(f.at(span*.25,0,0),span*.65,.903,.587)
    } else if(mode==='service') {
      const x = -span*.5+1.28
      door(f.at(x,0,0),1.52,2.429,name,false,key==='power'?orange:steel)
      const len=span-2.94
      if(len>2.28) {
        if(key==='ops'||key==='power') {
          f.label('station',1.374,1.658,.007,Math.min(len-.35,4.18),Math.min(len/4,1.116),navy)
        } else {
          vent(f,1.374,1.926,len-.93,.901)
        }
        drift(f.at(span*.5-1.272,0,0),3.49,.823,.504)
      } else pipes(f,1.314)
    } else if(mode==='outlet') {
      codePlate(f.at(span*.5-1.096,0,0),code,name,key==='comms')
      vent(f,-span*.5+1.031,1.67,1.791,1.339)
      if(span>6.1) pipes(f,.01)
      drift(f.at(-.571,0,0),4.83,.759,.502)
    } else if(mode==='transfer') {
      door(f.at(-.922,0,0),3.183,2.509,name,true,navy)
      f.label('voltage',1.881,1.201,.009,.488,.517)
      arrow(f,'BR',1.842,2.19,1.466)
      drift(f.at(1.722,0,0),2.86,.618,.376)
    } else if(mode==='pipes') {
      codePlate(f.at(-span*.5+1.186,0,0),code,name,true)
      services(f.at(1.38,0,0),span-2.93)
      drift(f.at(2.371,0,0),5.298,.794,.517)
    }
    // Soft apron at the bottom of an exposed wall. Keep thresholds clear.
    const bankSide = mode==='equipment'||mode==='entry' ? 1 : -1
    const exposed = mode==='shutter' || mode==='service' || mode==='transfer'
    if(!exposed) drift(f.at(bankSide*span*.304,0,.13),span*.457,.824+g.random()*.336,.211+g.random()*.22,14)
    if(mode==='entry' && span>7) drift(f.at(1.32,0,.12),3.53,.495,.161,11)
  }
}
