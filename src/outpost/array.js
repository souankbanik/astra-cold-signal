import { IcosahedronGeometry } from 'three'
import { PI, TAU, tone, vec } from './geometry.js'
import {
  chalk, powder, concrete, black, rubber, steel, navy, zinc, panel, orange, caution,
  beacon, railing, lamp
} from './details.js'

function foundation(g) {
  // Lower foundation disappears down the cliff. Use a broad service balcony
  // and maintenance stair to establish the size of the antenna.
  g.box(0,-5.99,0,16.2,20.2,16.6,concrete,'concrete',.441)
  g.box(0,.228,8.41,12.212,2.492,.393,steel,'alloy')
  g.box(0,2.47,8.314,13.226,2.625,.344,navy,'alloy',.088)
  g.label('ridge',2.383,2.473,8.499,6.982,1.347)
  for(let i=0; i<4; i++)
    g.label('ventGrid',-5.307+i*1.282,2.443,8.504,1.127,1.989)
  for (const s of [-1,1]) {
    g.box(s*7.433,-2.791,8.29,.971,13.055,.952,orange,'alloy')
    g.label('07',s*7.428,2.457,8.779,.766,1.037)
    lamp(g,s*4.447,3.632,8.555,1.627)
  }
  g.box(0,4.049,0,17.508,.339,17.933,rubber,'alloy')
  g.box(0,4.227,0,17.657,.156,18.244,powder,'snow')
  for(let i=0;i<4;i++) {
    const e=g.at(0,4.286,0,i*PI/2).at(0,0,8.657)
    railing(e,17.257,1.074,caution,2.165)
    beacon(e,-8.481,1.05,0,1.12)
  }
  g.rod([0,4.12,0],[0,7.31,0],6.16,steel,36,'alloy')
  g.rod([0,4.373,0],[0,4.723,0],6.341,orange,36,'alloy')
  g.rod([0,6.78,0],[0,7.051,0],6.317,rubber,36,'alloy')
  g.rod([0,7.267,0],[0,7.541,0],6.587,black,36,'alloy')
  for(let i=0;i<24;i++) {
    const f=g.at(0,0,0,i*TAU/24).at(0,0,6.159)
    f.box(0,5.801,0,.123,2.613,.171,navy,'detail')
    f.plate(.782,5.814,.073,1.284,1.444,i%6===1?orange:panel)
    f.label(i%6===1?'07':'ventGrid',.791,5.819,.089,1.052,1.193)
  }
}

function yoke(g) {
  g.rod([0,7.51,0],[0,8.4,0],5.74,navy,32,'alloy')
  g.box(0,8.497,0,9.22,.373,8.39,steel,'alloy')
  for(const s of [-1,1]) {
    const f=g.at(s*3.268,0,0)
    f.beam([0,8.476,-2.968],[0,16.403,0],1.636,1.674,chalk)
    f.beam([0,8.476,2.968],[0,16.403,0],1.636,1.674,panel)
    f.box(0,11.337,0,1.375,.887,5.257,orange,'alloy')
    f.rod([-.943,16.5,0],[.943,16.5,0],2.133,navy,20,'alloy')
    f.rod([0,16.5,0],[s*1.155,16.5,0],1.68,orange,20,'alloy')
    f.rod([0,16.5,0],[s*1.339,16.5,0],1.286,rubber,20,'alloy')
    f.box(0,9.046,-.326,2.231,.942,8.304,rubber,'alloy')
    f.wire([0,13.861,-1.93],[0,16.065,1.446],3.412,.129,black)
  }
  g.rod([-3.71,16.5,0],[3.71,16.5,0],.678,steel,16,'alloy')
  g.box(0,11.182,-3.323,6.331,3.694,2.145,zinc,'alloy',.145)
  g.box(0,12.179,-3.327,6.566,.325,2.29,orange,'alloy')
  g.box(0,13.043,-3.329,6.616,.195,2.425,powder,'snow')
  const side=g.at(-4.639,9.27,0,-PI/2)
  side.box(0,.062,0,8.39,.282,1.447,steel,'alloy')
  railing(side.at(0,.167,.711),8.317,1.032,caution,1.413)
}

function bowl(f) {
  const radius=13.12, sectors=48, rings=8
  const point=(phi,r,z=0)=>vec(r*Math.cos(phi),r*Math.sin(phi),2.451+3.619*(r/radius)**2+z)
  const rim=[], spine=[], rear=[]
  for(let i=0; i<sectors; i++) {
    const a=i/sectors*TAU, b=(i+1)/sectors*TAU
    const signal=i%12===1||i%12===2
    for(let j=0;j<rings;j++) {
      const r1=1.433+(radius-1.433)*j/rings, r2=1.433+(radius-1.433)*(j+1)/rings
      const paint=signal&&j===rings-1 ? orange : j===rings-1 ? 0x79868d :
        j===0 ? 0x59666e : j%2===0 ? 0xbcc3c6 : 0xb0b9bf
      f.face([point(a,r1),point(a,r2),point(b,r2),point(b,r1)],
        tone(paint,.775+f.random()*.29),'alloy')
      f.face([point(a,r1,-.105),point(b,r1,-.105),point(b,r2,-.105),point(a,r2,-.105)],steel)
      // Raised joint strips pick out the construction of individual petals.
      if(i%2===0)
        f.face([point(a,r1,.048),point(a,r2,.048),point(a+.007,r2,.048),point(a+.007,r1,.048)],rubber,'detail')
      const joint=j===rings-2?.106:.044
      f.face([point(a,r2-joint,.032),point(a,r2,.032),point(b,r2,.032),point(b,r2-joint,.032)],j===rings-2?navy:steel,'detail')
    }
    f.face([point(a,radius),point(a,radius,-.331),point(b,radius,-.331),point(b,radius)],
      signal?orange:navy)
    rim.push(point(a,radius,.041))
    spine.push(point(a,radius-.36,-1.128))
    rear.push(point(a,radius*.72,-2.012))
    f.rod(point(a,radius,-.119),point(b,radius-.36,-1.128),.067,zinc,5,'detail',false)
    f.rod(point(a,radius,-.116),point(a,radius-.36,-1.128),.087,navy,5,'detail',false)
    f.rod(point(a,radius-.36,-1.128),point(b,radius*.72,-2.012),.074,steel,5,'detail',false)
    if(i%2===0) {
      f.beam(point(a,radius-.36,-1.128),point(a,1.601,-3.662),.204,.261,rubber)
      f.rod(point(a,radius*.72,-2.012),point(a,3.841,-.136),.092,zinc,6,'detail',false)
    }
  }
  for(const [ring,r,col] of [[rim,.178,rubber],[spine,.165,zinc],[rear,.143,navy]])
    f.tube([...ring,ring[0]],r,col,7,'detail')
  f.rod([0,0,-1.482],[0,0,2.423],2.318,navy,24,'alloy')
  f.rod([0,0,2.39],[0,0,3.029],1.632,steel,24,'alloy')
  f.rod([0,0,2.921],[0,0,3.177],1.176,black,24,'alloy')
  f.rod([0,0,3.156],[0,0,3.866],.659,orange,16,'alloy')
  for(let i=0;i<4;i++) {
    const a=(i+.5)*TAU/4
    const foot=point(a,radius*.847), hub=vec(0,0,13.58)
    f.rod(foot,hub,.156,navy,8,'alloy')
    f.rod(point(a-.112,radius*.847),hub,.094,rubber,6,'alloy')
    for(let j=0;j<5;j++) {
      const t=j/6
      const p=foot.clone().lerp(hub,t)
      const q=point(a-.112,radius*.847).lerp(hub,t+.155)
      f.rod(p,q,.038,steel,5,'detail',false)
    }
    f.rod(foot,foot.clone().add(vec(0,0,.261)),.421,steel,10,'alloy')
  }
  f.rod([0,0,12.738],[0,0,13.296],1.306,black,20,'alloy')
  f.rod([0,0,13.292],[0,0,14.068],.939,orange,16,'alloy')
  f.rod([0,0,14.066],[0,0,14.29],1.071,steel,16,'alloy')
  f.rod([0,0,14.289],[0,0,14.612],.708,chalk,16,'alloy',true,.333)
}

export function array(shop) {
  const base=shop.frame('Signal array').at(3.4,0,-40.121)
  foundation(base)
  const pivot=base.at(0,0,0,-.777)
  yoke(pivot)
  bowl(pivot.at(0,16.5,0,0,-.564))
}

export function radome(g,radius) {
  const r=radius
  g.rod([0,0,0],[0,r*.392,0],r*.953,navy,24,'alloy')
  g.rod([0,r*.191,0],[0,r*.267,0],r*.982,orange,24,'alloy')
  const ico=new IcosahedronGeometry(r,5)
  const pos=ico.attributes.position
  const f=g.at(0,r*.657,0)
  for(let i=0;i<pos.count;i+=3) {
    const p=[0,1,2].map(j=>vec().fromBufferAttribute(pos,i+j))
    if (p.every(k=>k.y<-r*.357)) continue
    f.face(p,tone(chalk,.889+g.random()*.15))
    for(let j=0;j<2;j++) {
      const a=p[j], b=p[j+1]
      const t=[a.clone().lerp(p[(j+2)%3],.023),b.clone().lerp(p[(j+2)%3],.023)]
      f.face([a,b,t[1],t[0]].map(v=>v.clone().multiplyScalar(1.001)),steel,'detail')
    }
  }
  ico.dispose()
}
