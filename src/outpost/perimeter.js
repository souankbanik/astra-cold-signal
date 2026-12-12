import { PI, TAU, vec, tone } from './geometry.js'
import {
  black, rubber, navy, steel, zinc, chalk, panel, concrete, powder,
  orange, caution, beacon, railing, lamp, drift
} from './details.js'

function rail(g,w,i) {
  g.box(0,.132,0,w,.264,.42,tone(concrete,.63),'concrete',.023)
  g.box(0,.253,0,w,.056,.429,powder,'snow')
  const blocked = i%6===1
  const col = i%3===0?orange:steel
  if (blocked) {
    g.box(0,.863,-.076,w-.18,1.316,.152,navy,'alloy')
    for(const dx of [-.28,0,.28]) {
      g.box(w*dx,.894,.021,w*.264,1.127,.094,steel,'detail')
    }
    g.box(0,1.492,-.029,w-.027,.154,.249,zinc,'alloy')
    g.box(0,1.591,-.019,w,.084,.244,powder,'snow')
    g.label('restricted',0,.965,.081,1.158,.294)
    for(const dx of [-.419,.419])
      g.plate(dx*w,.897,.079,.047,1.064,orange)
  } else {
    const n = Math.ceil(w/2.292)
    for(let j=0;j<n;j++) {
      const x=(j/n-.5)*w
      g.box(x,.835,-.011,.09,1.17,.088,col,'detail')
      g.box(x,.353,-.011,.167,.196,.163,black,'detail')
      g.box(x,1.21,-.011,.104,.242,.113,rubber,'detail')
      g.plate(x,1.214,.048,.098,.148,0xe08c2f)
    }
    for (const h of [.721,1.371]) g.box(0,h,-.01,w,.063,.076,col,'detail')
    g.box(0,1.411,-.01,w,.027,.079,powder,'snow')
    if(i%4===2) {
      g.box(0,.936,.049,.894,.629,.048,panel,'detail')
      g.label('voltage',-.204,.942,.078,.375,.412)
      g.label('bio',.195,.944,.078,.361,.393)
    }
  }
  if(g.random()>.34) {
    drift(g.at(.2*w*(g.random()-.5),0,.172),w*(.714+g.random()*.431),.401+g.random()*.369,.254+g.random()*.367)
  }
}

function lightPost(g,h,flasher=false) {
  g.box(0,.211,0,.541,.436,.538,navy,'alloy',.028)
  g.rod([0,.303,0],[0,h,0],.144,steel,8,'alloy',true,.088)
  g.rod([0,.446,0],[0,1.326,0],.153,orange,8)
  for(const y of [.448,1.326,h-.713]) g.rod([0,y,0],[0,y+.064,0],.172,rubber,8)
  g.box(0,h-.236,0,.218,.631,.283,black,'detail')
  g.box(0,h-.146,.09,1.637,.137,.206,zinc,'alloy')
  for (const s of [-1,1]) {
    const f=g.at(s*.461,h-.074,.264,0,.489)
    f.box(0,0,0,.719,.464,.199,rubber,'alloy',.038)
    f.plate(0,0,.102,.628,.375,zinc)
    for (let j=0;j<3;j++) f.plate(0,(j-1)*.099,.107,.557,.076,tone(0xffeac1,3.221),'light')
    f.box(0,.237,.026,.744,.047,.287,black,'detail')
    g.shop.lights.push({p:f.pt(0,0,.149), color:0xffdfa0, size:1.61, alpha:.23})
  }
  if(flasher) beacon(g,0,h+.084,0,.915)
}

function platform(g,width,count,offset) {
  const step=width/count
  // Deep wall around the cut edge and a low rail keep the vista open.
  g.box(0,-2.014,-.073,width,3.952,.561,steel,'alloy')
  for(let i=0;i<count;i++) {
    const f=g.at((i+.5-count*.5)*step,0,0)
    rail(f,step-.013,i+offset)
    if((i+offset)%4===0)
      lightPost(f.at(step*.5,0,-.043),5.804+(i%3)*.731,i%2===0)
    if((i+offset)%3===2)
      beacon(f,-step*.5,1.378,0,.786)
  }
}

function tower(g,height,width,stages) {
  const p=(i,j) => {
    const r=width*.5*(1-.527*i/stages)
    return [j%4<2?-r:r,height*i/stages,j%4===1||j%4===2?r:-r]
  }
  g.box(0,-4.39,0,width+2.321,9.942,width+2.331,concrete,'concrete',.128)
  for(let i=0; i<stages; i++) {
    const col=i%4<2?chalk:orange
    for(let j=0;j<4;j++) {
      g.beam(p(i,j),p(i+1,j),.189,.189,col)
      g.beam(p(i+1,j),p(i+1,j+1),.094,.112,col,'detail')
      g.beam(p(i,j),p(i+1,j+1),.083,.08,col,'detail')
      g.beam(p(i,j+1),p(i+1,j),.083,.08,col,'detail')
    }
    if(i===stages-1||i===stages-4) {
      const f=g.at(0,height*(i+1)/stages,0)
      const w=width*.823
      f.box(0,-.114,0,w,.238,w,rubber,'alloy')
      for(let j=0;j<4;j++) {
        const e=f.at(0,0,0,j*PI/2).at(0,0,w*.5)
        railing(e,w,.877,orange)
        e.box(0,-1.071,.021,.733,1.661,.374,panel,'alloy',.047)
        e.box(0,-1.082,.21,.573,1.544,.078,chalk,'detail')
      }
    }
  }
  g.rod([0,height,0],[0,height+3.902,0],.12,navy,8)
  for(const s of [-1,1]) {
    g.rod([s*.443,height,0],[s*.443,height+2.216,0],.062,zinc,6)
    g.box(s*.448,height+1.961,0,.248,1.452,.313,panel,'detail')
  }
  const f=g.at(0,height*.665,0,.617)
  f.rod([0,0,.22],[0,0,width*.619],.339,steel,8)
  f.rod([0,0,width*.589],[0,0,width*.651],.929,orange,16)
  f.rod([0,0,width*.65],[0,0,width*.763],.937,chalk,16)
  beacon(g,0,height+3.887,0,1.67)
}

function cableLift(g) {
  // Loading platform extends past the south wall. The approach from the west
  // remains open above the marked extraction apron.
  g.box(0,-4.076,0,17.448,8.142,11.67,steel,'alloy')
  g.box(0,.017,0,17.562,.147,11.771,powder,'snow')
  for(const s of [-1,1]) {
    const f=g.at(s*5.74,0,0)
    f.box(0,1.142,0,2.256,2.293,5.774,concrete,'concrete',.087)
    for(const k of [-1,1]) {
      f.beam([0,2.275,k*2.053],[0,8.042,k*1.181],.783,.941,orange)
      f.beam([0,2.275,k*1.876],[0,7.914,-k*1.16],.283,.349,navy)
    }
    f.box(0,7.956,0,1.456,.994,4.073,steel,'alloy')
    f.box(0,8.401,0,1.502,.146,4.169,powder,'snow')
    f.label('stripe',0,2.049,2.902,1.995,.361)
    f.label('mark',0,1.064,2.906,1.218,1.07,navy)
    for (let i=0;i<3;i++) {
      const p=f.at(0,7.136,(i-1)*1.622)
      p.rod([-1.196,0,0],[1.196,0,0],.264,navy,12)
      p.rod([s*.816,0,0],[s*1.204,0,0],.672,rubber,16)
      p.rod([s*1.092,0,0],[s*1.273,0,0],.492,orange,16)
    }
    railing(g.at(s*8.527,.027,0,PI/2),11.612,.99,steel)
    beacon(f,0,8.437,1.863,1.14)
    g.wire([s*6.765,7.744,1.607],[s*6.765,-6.51,-91],3.692,.082,black,24)
    g.wire([s*6.765,6.489,1.607],[s*6.765,-7.86,-91],3.662,.068,black,24)
  }
  for (const z of [-1.462,1.462]) {
    g.box(0,7.427,z,12.23,.273,.368,navy,'alloy')
    g.box(0,8.257,z,12.23,.251,.395,navy,'alloy')
    for(let i=0;i<14;i++) {
      const x=(i-7)*.811
      g.beam([x,i%2?7.419:8.234,z],[x+.817,i%2?8.234:7.419,z],.136,.168,orange)
    }
  }
  g.box(0,7.81,1.864,8.911,1.351,.312,rubber,'alloy',.095)
  g.label('extract',0,7.809,2.027,4.235,.972)
  for(const s of [-1,1]) lamp(g,s*3.542,7.817,2.035,1.269)
  g.box(0,8.49,0,12.834,.233,3.799,powder,'snow',.061)
  g.box(0,1.126,-1.096,6.147,2.287,3.337,orange,'alloy',.068)
  g.label('station',0,1.226,.585,4.836,1.416)
  g.box(0,2.277,-1.096,6.261,.153,3.43,powder,'snow',.049)
}

function terminal(g,p) {
  const [x,y,z]=p
  g.rod([x,y-2.21,z],[x,y+.159,z],.089,steel,8)
  g.box(x,y-.195,z,.211,.128,1.272,rubber,'detail')
  for(const side of [-1,0,1]) {
    const dz=side*.434
    g.rod([x,y-.132,z+dz],[x,y+.034,z+dz],.078,zinc,6)
    g.rod([x,y-.083,z+dz],[x,y-.017,z+dz],.114,black,6)
  }
}

function span(g,a,b,sag,n=3) {
  terminal(g,a)
  terminal(g,b)
  for(let i=0;i<n;i++) {
    const offset=(i-(n-1)*.5)*.434
    g.wire([a[0],a[1],a[2]+offset],[b[0],b[1],b[2]+offset],sag*(.978+i*.192),i===0?.026:.018,black,19)
  }
}

export function perimeter(shop) {
  const f=shop.frame('Cliff rail')
  platform(f.at(0,0,-30.29),48.745,8,1)
  platform(f.at(0,0,30.29,PI),48.745,8,5)
  platform(f.at(-24.23,0,0,PI/2),60.43,10,2)
  platform(f.at(24.23,0,0,-PI/2),60.43,10,4)
  const g=shop.frame('Ridge support')
  tower(g.at(-26.941,-.38,-14.324,.194),19.414,4.194,8)
  tower(g.at(31.641,-1.47,16.651,.921),16.079,3.946,7)
  cableLift(g.at(0,0,36.245,PI))
  const wires=shop.frame('Overhead cable runs')
  span(wires,[-11.153,7.432,15.824],[9.011,8.821,20.298],1.682)
  span(wires,[-13.118,7.178,12.818],[-11.252,8.412,-.911],1.283,2)
  span(wires,[16.847,8.851,11.722],[17.785,6.864,-.191],1.241)
  span(wires,[18.583,6.944,-8.837],[16.083,9.166,-18.869],1.135,2)
  span(wires,[-13.797,6.167,-19.0],[-26.45,12.946,-14.426],1.224,2)
  span(wires,[-20.637,6.304,30.301],[-14.027,6.911,19.957],1.46,2)
  wires.rod([-20.637,.16,30.301],[-20.637,4.34,30.301],.128,steel,8)
  span(wires,[18.15,8.322,21.751],[31.946,10.704,16.943],1.248,2)
}
