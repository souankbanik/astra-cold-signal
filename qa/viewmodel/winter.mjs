import * as T from 'three'
import {
  at, block, plate, rect, disc, group, sticker, cord, stitch, patch, sweep, finish,
  xyz, v3, side, top, right, PI, TAU, min, max, cos, sin, abs,
} from './forge.mjs'
import {
  shadow, rubber, tire, graphite, carbon, pitch, smoke, gunmetal, frost, hard,
  copper, orange, amber, oxide, aqua, fastener,
} from './palette.mjs'

const woven=finish(0x505453,.79,.014,.047,'twill')
const webbing=finish(0x303536,.82,.013,.058,'twill')
const lining=finish(0x1b2024,.84,.01,.036,'twill')
const ripstop=finish(0x444946,.78,.025,.088,'twill')
const blue=finish(0x292f31,.84,.012,.072,'twill')
const pull=finish(0xcc5626,.73,.013,.15,'twill')
const binding=finish(0x2d3338,.76,.026,.065,'leather')
const glove=finish(0x4b504e,.71,.03,.079,'leather')
const matte=finish(0x303333,.65,.05,.048,'leather')
const grip=finish(0x1d2024,.72,.072,.081,'leather')
const grey=finish(0x898e8c,.82,.02,.023,'twill')
const thread=finish(0x858478,.81,.01,.024,'twill')
const shell=finish(0x34393b,.54,.13,.23,'cerakote')
const knuckle=finish(0x212528,.59,.11,.252,'cerakote')
const cap=finish(0x484c4c,.53,.23,.32,'cerakote')
const badge=finish(0x242a2c,.74,.04,.08,'twill')

function crinkle(a,f,t) {
  const sine=sin(t*4.923+sin(a*3.157)*.76)
  const soft=sin(t*2.61+sin(4*a+1.29)*.884+cos(a+t))*.5
  const ridges=sin(t*7.17+sin(5*a)*.96)*.35
  const low=sin(a*5+t*.367)*.53+sin(a*9+t*.174)*.21
  return {scale:1+.023*(sine+soft+ridges+low),shade:.98+.027*(sine+soft+low)}
}

function padOver(spine,dir,t0,t1,half,amount,mat,phase=0,nx=10,ny=7) {
  const sample=(u,v,extra=0)=>{
    const t=t0+(t1-t0)*v
    const p=spine.curve.getPoint(t)
    const tangent=spine.curve.getTangent(t)
    const radial=v3(dir).projectOnPlane(tangent).normalize()
    const s=t*(spine.rr.length-1),j=min(spine.rr.length-2,Math.floor(s))
    const r=T.MathUtils.lerp(spine.rr[j],spine.rr[j+1],s-j)
    const q=min(1,4.5*v,4.5*(1-v))
    const border=min(1,u*nx,(1-u)*nx,v*ny,(1-v)*ny)
    const a=(u-.5)*2*half*(.83+.17*q)+phase
    const thick=amount*(.27+.58*border+.15*sin(u*PI)*sin(v*PI))
    return p.addScaledVector(radial.applyAxisAngle(tangent,a),r+thick+extra)
  }
  patch((u,v)=>sample(u,v),mat,nx,ny,half*2.6,spine.curve.getLength()*(t1-t0))
  return sample
}
const curveOf=path=>({curve:new T.CatmullRomCurve3(path.map(xyz),false,'catmullrom',.4),rr:path.map(p=>p[3])})

function leftThumb() {
  const path=[
    [-8.253,-5.844,-20.946,1.642],
    [-7.96,-4.984,-21.648,2.627],
    [-7.381,-3.934,-22.424,2.691],
    [-6.6,-2.517,-23.973,2.32],
    [-5.441,-1.172,-25.235,1.782],
    [-4.578,-.092,-26.244,1.676],
    [-3.782,.765,-27.033,1.566],
    [-2.934,1.314,-27.631,1.442],
    [-1.81,1.587,-28.025,1.403],
    [-.948,1.645,-28.126,1.213],
    [-.431,1.674,-28.092,.81],
    [-.176,1.646,-28.066,.316],
  ]
  sweep(path,glove,{sides:18,steps:2,up:[0,0,1],warp:crinkle})
  const s=curveOf(path)
  const view=[-.38,.45,.924]
  const base=padOver(s,view,.16,.639,1.304,.138,matte,-.074,15,16)
  const leather=padOver(s,view,.623,.974,1.548,.115,grip,-.096,16,12)
  for(const u of [.079,.921]) {
    const line=Array.from({length:9},(_,i)=>base(u,.074+.872*i/8,.021).toArray())
    cord(line,.038,binding,5,1)
    stitch(line,.025,thread,.349)
  }
  const seam=Array.from({length:10},(_,i)=>leather(.739,.041+.915*i/9,.01).toArray())
  cord(seam,.039,binding,5,1)
  stitch(seam,.026,thread,.285)
  padOver(s,view,.25,.41,.98,.271,knuckle,-.12,9,6)
  padOver(s,view,.27,.39,.811,.335,shell,-.12,9,6)
  for(let j=0;j<3;j++) {
    const t=.424+j*.072
    padOver(s,view,t,t+.058,.819,.335,knuckle,-.094,8,4)
    padOver(s,view,t+.014,t+.047,.632,.371,j===0?cap:shell,-.094,8,3)
  }
  padOver(s,view,.663,.868,.877,.23,knuckle,-.218,11,7)
  for(let j=0;j<4;j++) {
    const start=.679+j*.042
    padOver(s,view,start,start+.022,.641,.279,shell,-.19,7,2)
  }
}

function leftPalm() {
  const path=[
    [-10.47,-7.542,-19.916,3.179,2.833],
    [-9.548,-6.817,-20.172,3.885,3.171],
    [-7.354,-5.807,-21.491,4.179,2.661],
    [-6.433,-5.324,-23.38,4.204,2.625],
    [-5.867,-5.031,-25.547,4.064,2.131],
    [-5.527,-5.181,-27.354,3.877,1.981],
    [-5.427,-5.386,-28.67,3.719,1.691],
    [-5.424,-5.554,-29.675,2.656,1.116],
    [-5.434,-5.845,-30.009,1.354,.603],
  ]
  sweep(path,woven,{sides:20,steps:2,warp:crinkle})
  // Dorsal leather patch, corded hem and thumb gusset.
  sweep([
    [-9.711,-7.354,-20.241,2.195,1.45],
    [-8.582,-6.9,-21.516,3.17,1.8],
    [-7.861,-6.742,-23.156,3.126,1.255],
    [-7.185,-6.751,-25.282,2.968,.827],
    [-6.855,-6.513,-27.49,2.772,.757],
    [-6.66,-5.956,-29.159,1.62,.492],
    [-6.589,-5.955,-29.861,.974,.333],
  ],binding,{sides:15,steps:2,warp:crinkle})
  const outer=[[-8.976,-4.341,-21.884],[-8.044,-3.852,-23.875],[-7.136,-3.761,-25.653],[-6.872,-3.797,-27.423],[-6.45,-4.074,-29.196]]
  cord(outer,.092,binding,7,3)
  stitch(outer.map(([x,y,z])=>[x-.083,y-.076,z]),.039,grey,.371)
  for(let j=0;j<4;j++) {
    const z=-29.201+j*2.206
    const r=[1.159,1.225,1.15,1.037][j]
    const xx=[0,-.351,-.698,-1.591][j]
    const yy=[.134,0,-.24,-.54][j]
    const path=[
      [-5.42+xx,-5.697+yy,z,r*.825],
      [-5.545+xx,-6.592+yy,z,r*1.286],
      [-5.411+xx*.682,-7.677+yy,z-.046,r*1.21],
      [-4.041+xx*.527,-8.533+yy*.867,z-.131,r*1.047],
      [-2.415,-8.759+yy*.4,z-.101,r*1.031],
      [-.34,-8.85,z-.016,r*.94],
      [1.823,-8.766,z+.194,r*.987],
      [3.342,-8.111-abs(yy)*1.087,z+.216,r*.897],
      [4.047,-6.913+yy*1.484,z+.225,r*.676],
      [4.172,-6.356+yy*1.773,z+.221,r*.243],
    ]
    sweep(path,matte,{sides:11,steps:1,warp:crinkle})
    const s=curveOf(path)
    padOver(s,[-1,-.2,.13],.075,.301,.795,.266,knuckle,0,9,6)
    padOver(s,[0,-1,.125],.342,.555,.783,.182,grip,0,7,5)
    padOver(s,[0,-1,.125],.587,.776,.741,.122,binding,0,7,4)
  }
  leftThumb()
}

function wrist(base,axis,face,fn) {
  // Local +Z follows the forearm toward the elbow. +X faces the dorsal cuff.
  const z=xyz(axis).normalize(),x=xyz(face).projectOnPlane(z).normalize()
  const y=z.clone().cross(x)
  const matrix=new T.Matrix4().makeBasis(x,y,z)
  at(base,new T.Quaternion().setFromRotationMatrix(matrix),fn)
}
function textile(z0,z1,rx,ry,mat,detail=28) {
  sweep([[0,0,z0,rx*.977,ry*.979],[0,0,z0+.071,rx,ry],[0,0,z1-.071,rx,ry],[0,0,z1,rx*.977,ry*.979]],
    mat,{sides:detail,up:[1,0,0]})
}
function ringSeam(z,rx,ry,r,mat,start=-1.54,end=1.54) {
  const pts=Array.from({length:21},(_,i)=>{
    const a=start+(end-start)*i/20
    return [rx*cos(a),ry*sin(a),z]
  })
  cord(pts,r,mat,5,1)
}

function leftCuff() {
  sweep([
    [0,0,-2.04,2.71,3.27],
    [0,0,-.772,2.974,3.54],
    [0,0,.515,3.14,3.692],
    [0,0,2.464,3.258,3.783],
    [0,0,3.458,3.283,3.778],
    [0,0,4.437,3.51,3.99],
    [0,0,4.994,3.42,3.946],
    [0,0,5.641,3.406,3.821],
  ],glove,{sides:24,up:[1,0,0],steps:2,warp:crinkle})
  textile(-.22,3.883,3.429,3.904,lining)
  textile(.39,3.449,3.56,4.082,webbing)
  textile(3.78,4.601,3.649,4.11,matte)
  for(const z of [.501,3.313]) {
    ringSeam(z,3.551,4.077,.072,matte)
    const pts=Array.from({length:21},(_,i)=>{
      const a=-1.47+2.94*i/20
      return [3.581*cos(a),4.113*sin(a),z+(z<1?.123:-.123)]
    })
    stitch(pts,.032,thread,.396)
  }
  // Low-profile instrument latch and recessed orange woven pull.
  at([3.332,.195,1.807],right,()=>{
    block([0,0,0],[3.325,5.448,.913],knuckle,.101,.449)
    block([0,0,.386],[3.048,5.065,.468],shell,.077,.308)
    block([0,.008,.618],[2.607,4.368,.135],pitch,.023,.257)
    block([0,-.16,.72],[1.966,3.767,.237],rubber,.045,.223)
    for(let j=0;j<4;j++) block([0,-1.278+j*.434,.854],[1.633,.194,.149],knuckle,.018,.061)
    block([0,1.114,.841],[1.947,1.643,.261],pull,.055,.238)
    block([0,1.896,.977],[1.802,.18,.125],oxide,.025,.066)
    sticker('tab',[0,1.15,.984],1.652,.858)
    for(const sign of [-1,1]) fastener([sign*.922,-1.942,.694],.155)
  })
}

function bunch(a,f,t) {
  const fold1=sin(t*2.46+2.684*sin(a*2+.15)+.73*cos(a*3-.36*t))
  const fold2=sin(t*1.212+2.42*cos(a*3-t*.285)+1.54*sin(a+.267*t))
  const fold3=sin(t*3.87+.698*cos(a*6+t*.43)+3.1*sin(a*2-.11*t))
  const grain=sin(8*a+t*.331)+.46*sin(a*13-t*.11)+.51*cos(a*4-2.37)
  const tension=1-min(1,f*4.3)
  const level=.078*fold1+.056*fold2+.035*grain+.038*fold3
  const pucker=-.086*max(0,fold1+.33*fold3-.31)**2
  return {scale:1+(level+pucker)*(1-tension*.63),shade:.945+level*.62+pucker*1.12,shift:.319*fold2+.154*fold1+.139*grain}
}

function leftSleeve() {
  const path=[
    [0,0,4.226,3.407,3.86],
    [0,0,4.724,3.689,4.011],
    [0,0,5.572,3.91,4.265],
    [0,0,6.535,4.158,4.706],
    [0,0,7.417,4.81,5.235],
    [0,0,8.382,5.09,5.621],
    [0,0,9.584,5.159,5.82],
    [0,0,11.17,5.012,5.793],
    [0,0,12.777,5.493,6.012],
    [0,0,14.395,5.562,6.147],
    [0,0,16.133,5.764,6.379],
    [0,0,17.809,6.034,6.628],
    [0,0,19.644,6.148,6.802],
    [0,0,21.727,6.349,6.892],
    [0,0,23.728,6.616,7.141],
    [0,0,25.638,6.811,7.428],
    [0,0,28.823,6.936,7.717],
    [0,0,31.933,7.049,7.865],
    [0,0,35.665,7.391,8.067],
    [0,0,39.635,7.453,8.115],
    [0,0,46,7.549,8.221],
  ]
  sweep(path,ripstop,{sides:42,steps:4,up:[1,0,0],warp:bunch})
  // A second stitched ripstop panel follows the deformation of the main sleeve.
  const axis=new T.CatmullRomCurve3(path.map(xyz),false,'catmullrom',.4)
  const point=(a,t,raise=.056)=>{
    const i=min(path.length-2,Math.floor(t))
    const mix=k=>T.MathUtils.lerp(path[i][k],path[i+1][k],t-i)
    const f=t/(path.length-1)
    const {scale,shift}=bunch(a,f,t)
    return [cos(a)*(mix(3)*scale+raise),sin(a)*(mix(4)*scale+raise),axis.getPoint(f).z+shift]
  }
  const lineA=t=>.393+.137*sin(t*.493)+.037*t
  patch((u,v)=>point(lineA(2+16*v)+u*1.22,2+16*v,.093),blue,10,64,6,32)
  const border=Array.from({length:65},(_,i)=>point(lineA(2+i/4),2+i/4,.112))
  cord(border,.085,binding,6,1)
  const seam=Array.from({length:65},(_,i)=>point(lineA(2+i/4)-.049,2+i/4,.108))
  stitch(seam,.037,thread,.509)
  textile(4.444,6.747,4.258,4.667,blue)
  textile(4.71,5.891,4.38,4.779,webbing)
  ringSeam(4.819,4.382,4.791,.052,matte)
  ringSeam(5.756,4.383,4.79,.063,matte)
  // Broken orange field stripe on the cuff.
  patch((u,v)=>[4.433*cos(-1.68+2.01*u),4.803*sin(-1.68+2.01*u),4.99+.514*v],pull,14,2,8,.5)
  // Flexible hook-and-loop insignia with raised woven edging.
  at([5.462,-.213,14.803],right,()=>{
    block([0,0,0],[9.66,4.11,1.55],blue,.21,.455)
    block([0,0,.68],[9.31,3.778,.611],badge,.084,.348)
    block([0,0,.988],[8.959,3.481,.132],lining,.027,.266)
    sticker('sleeve',[0,0,1.061],7.776,2.45)
    for(const sign of [-1,1]) {
      stitch([[-4.032,sign*1.62,1.061],[4.032,sign*1.62,1.061]],.035,thread,.398)
      stitch([[sign*4.315,-1.258,1.061],[sign*4.315,1.258,1.061]],.033,thread,.416)
    }
  })
}

function rightHand() {
  sweep([
    [4.451,-11.836,10.277,3.63,2.79],
    [3.451,-11.161,7.799,4.773,2.813],
    [3.098,-10.845,5.427,5.061,2.459],
    [3.527,-10.247,2.916,4.676,2.088],
    [3.028,-10.067,1.25,3.265,1.539],
  ],glove,{sides:18,steps:2,warp:crinkle})
  sweep([
    [1.743,-9.495,7.281,2.158],
    [-.378,-8.691,6.48,1.912],
    [-2.589,-8.309,5.196,1.673],
    [-3.441,-8.104,2.917,1.419],
    [-3.627,-8.117,.838,1.349],
    [-3.411,-8.294,-.746,1.047],
    [-3.059,-8.807,-1.09,.51],
  ],binding,{sides:12,steps:2,warp:crinkle,up:[0,1,0]})
  for(let j=0;j<4;j++) {
    const y=-9.01-j*1.938
    const fz=1.341+j*.52
    const path=[[4.606,y,fz+3.89,1.279],[4.132,y,fz,1.295],[2.735,y,fz-1.95,1.16],[.863,y,fz-2.62,1.039],[-1.169,y,fz-2.504,.997],[-2.682,y+.097,fz-1.601,1.033],[-3.175,y+.234,fz+.31,.845],[-3.028,y+.345,fz+1.098,.375]]
    sweep(path,matte,{sides:10,steps:1,warp:crinkle})
    padOver(curveOf(path),[.46,.32,-1],.126,.362,.814,.262,knuckle,0,7,4)
  }
  wrist([5.589,-12.073,9.395],[.659,-.442,.608],[0,.731,.47],()=>{
    textile(-2.426,3.446,3.693,4.42,binding,15)
    textile(.124,3.286,3.891,4.559,webbing,15)
    textile(.713,1.14,3.935,4.612,pull,15)
    sweep([[0,0,2.824,3.614,4.312],[0,0,5.226,4.475,4.964],[0,0,7.458,4.842,5.481],[0,0,10.402,5.159,5.81],[0,0,14.127,5.679,6.292],[0,0,21,6.148,7.14],[0,0,34,6.743,7.905]],ripstop,{sides:18,steps:2,up:[1,0,0],warp:bunch})
  })
}

export function gloves() {
  group('left',()=>{
    leftPalm()
    wrist([-9.678,-7.318,-19.925],[-.836,-.266,.487],[-.184,.469,.846],()=>{
      leftCuff()
      leftSleeve()
    })
  })
  group('right',rightHand)
}
