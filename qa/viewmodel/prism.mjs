import { at, block, plate, rect, disc, group, sticker, inset, side, top, right, PI, cos, sin } from './forge.mjs'
import {
  shadow, rubber, tire, graphite, carbon, pitch, smoke, gunmetal, chalk, silver,
  hard, copper, darkCopper, gold, orange, amber, oxide, aqua, ice, dim, hot,
  screen, fastener, gripBand,
} from './palette.mjs'

function prism() {
  // A layered faceted bridge surrounds the electrochromic pane.
  const contour=[
    [4.28,-1.78],[4.15,1.52],[3.64,2.67],[2.45,3.38],
    [-2.45,3.38],[-3.64,2.67],[-4.15,1.52],[-4.28,-1.78],
    [-3.38,-3.06],[-2.85,-3.31],[2.85,-3.31],[3.38,-3.06],
  ]
  const rim=(z,d,out,inside,mat,b=.035)=>{
    plate([0,0,z],inset(contour,out),d,mat,b,[0,0,0],inset(contour,inside))
  }
  // Deep stepped lip, rubber impact protection and anodised rim.
  rim(-1.08,3.93,.05,.73,carbon,.08)
  rim(-2.97,.65,.16,.91,pitch,.055)
  rim(-3.29,.18,.34,.98,rubber,.025)
  rim(-2.14,.35,-.055,.23,graphite,.045)
  rim(-1.81,.095,0,.27,orange,.012)
  rim(.1,1.54,-.14,.47,graphite,.064)
  rim(1.35,1.04,-.15,.82,carbon,.095)
  rim(1.45,.73,.78,.92,pitch,.03)
  rim(1.51,.33,.91,1.04,hard,.017)
  rim(1.26,.25,1.021,1.087,darkCopper,.008)
  rim(1.16,.12,1.081,1.125,orange,.007)
  rim(1.11,.055,1.12,1.147,pitch,.006)
  rim(1.872,.12,.14,.22,shadow,.016)
  rim(1.897,.083,.24,.34,gunmetal,.014)
  // Top band, inset ID and paired witness marks.
  plate([0,3.48,-.52],[[-3.42,-.41],[-2.43,.21],[2.43,.21],[3.42,-.41],[2.6,-.62],[-2.6,-.62]],4.24,carbon,.06)
  block([0,3.715,-.58],[4.42,3.67,.05],tire,.012,.14,top)
  for(let k=0;k<6;k++) block([0,3.746,-1.88+k*.44],[3.6,.1,.04],pitch,0,0,top)
  block([0,3.157,1.94],[3.12,.59,.13],rubber,.028,.11)
  block([0,3.164,2.012],[2.91,.428,.036],pitch,.009,.07)
  sticker('prismName',[0,3.167,2.036],2.54,.348)
  for(const s of [-1,1]) {
    block([s*2.075,3.095,1.942],[.42,.178,.094],chalk,.011,.039)
    block([s*2.075,3.095,1.999],[.274,.082,.037],amber,0)
    at([s*3.93,.1,1.83],[0,0,-s*.035],()=>{
      block([0,0,0],[.426,2.48,.145],rubber,.03,.116)
      block([0,0,.07],[.19,1.94,.084],gunmetal,.021,.05)
      block([0,.43,.119],[.062,.852,.035],silver,0)
      for(let j=0;j<3;j++) block([0,-.31-j*.22,.119],[.074,.116,.032],orange)
    })
    fastener([s*3.414,2.337,1.912],.19)
    fastener([s*3.805,-1.98,1.89],.174)
    // Armoured side rails stand proud of the viewport.
    at([s*4.244,.025,-.77],s<0?side:right,()=>{
      plate([0,0,0],[[-2.28,-1.35],[-2.28,.97],[-1.88,1.39],[1.87,1.39],[2.18,1.04],[2.18,-1.24],[1.76,-1.56],[-1.95,-1.56]],.284,graphite,.04)
      block([-.84,-.16,.19],[1.96,2.28,.2],pitch,.042,.21)
      for(let i=0;i<5;i++) block([-1.51+i*.325,-.14,.301],[.13,1.855,.118],gunmetal,.022,.04,[0,0,-.15])
      block([.428,.03,.18],[.41,2.56,.24],orange,.038,.12)
      block([.971,.09,.186],[.29,2.37,.21],pitch,.019,.08)
      block([1.478,.07,.165],[.56,1.99,.19],carbon,.03,.07)
      fastener([1.434,.643,.267],.173)
      fastener([1.434,-.528,.267],.173)
    })
  }
}

function controls() {
  plate([0,2.365,-.632],[
    [4.42,-.93],[4.42,.78],[3.85,1.38],[-3.85,1.38],
    [-4.42,.78],[-4.42,-.93],[-3.74,-1.29],[3.74,-1.29],
  ],6.03,graphite,.085)
  block([0,1.095,-.61],[7.87,1.075,6.4],pitch,.075,.275)
  block([0,.59,-.56],[7.94,.313,6.64],hard,.05,.15)
  block([0,.365,-.56],[7.68,.216,6.57],rubber,.03,.09)
  block([0,2.66,2.43],[7.3,1.874,.387],pitch,.091,.358)
  plate([0,3.248,2.723],[
    [-2.84,.33],[2.84,.33],[3.12,-.073],[2.51,-.462],[-2.51,-.462],[-3.12,-.073],
  ],.183,rubber,.034)
  block([0,3.141,2.829],[4.57,.48,.087],gunmetal,.019,.152)
  block([0,3.149,2.891],[4.38,.34,.07],shadow,.015,.11)
  for(let j=0;j<9;j++) block([(j-4)*.39,3.149,2.937],[.279,.138,.05],j<7?aqua:dim,.008,.026)
  fastener([-2.514,3.195,2.832],.171)
  fastener([2.514,3.195,2.832],.171)
  for(const sign of [-1,1]) {
    block([sign*3.898,2.38,2.374],[.78,1.602,.413],tire,.061,.168)
    block([sign*3.898,2.383,2.58],[.6,1.36,.126],pitch,.024,.114)
    fastener([sign*3.898,2.552,2.65],.232,[0,0,0],hard)
    block([sign*3.898,2.004,2.672],[.317,.122,.086],orange,0)
  }
  // Asymmetric index wheel and tether.
  at([-4.243,2.312,-.117],side,()=>{
    disc([0,0,.089],1.677,.57,pitch,20,.063)
    disc([0,0,.396],1.435,.246,gunmetal,24,.032)
    disc([0,0,.541],1.335,.124,orange,24,.022)
    disc([0,0,.967],1.36,.73,carbon,24,.047)
    gripBand(.943,1.363,.58,28,gunmetal)
    disc([0,0,1.372],1.17,.171,hard,24,.017)
    disc([0,0,1.481],1.043,.197,pitch,24,.024)
    disc([0,0,1.576],.783,.093,graphite,20,.02)
    sticker('seal',[0,0,1.628],1.394,1.394,[0,0,.55])
    block([1.213,.07,1.273],[.37,.117,.125],orange,0,0,[0,0,.05])
  })
  at([4.339,2.38,-.15],right,()=>{
    block([0,0,.278],[3.897,1.834,.578],tire,.08,.46)
    for(let i=0;i<3;i++) block([-1.11+i*1.11,0,.616],[.87,1.166,.302],pitch,.055,.175)
  })
}

function readout() {
  // Glazed telemetry display on an inclined shell.
  plate([0,1.447,5.55],[
    [-3.203,-1.433],[-3.203,1.437],[-.628,1.437],[2.863,-1.123],[2.863,-1.433],
  ],6.23,carbon,.055,side)
  for(const s of [-1,1]) {
    plate([s*3.174,1.157,5.207],[
      [-2.346,-.893],[-2.346,1.415],[-.617,1.415],[2.479,-.871],[2.479,-.986],
    ],.346,graphite,.05,side)
    fastener([s*3.341,1.336,4.073],.213,s<0?side:right)
  }
  at([0,1.466,6.6],[-.918,0,0],()=>{
    block([0,0,-.055],[6.8,4.572,.688],graphite,.084,.461)
    block([0,0,.299],[6.391,4.238,.155],pitch,.03,.326)
    plate([0,0,.414],rect(6.16,4.043,.331),.158,gunmetal,.029,[0,0,0],rect(5.948,3.863,.27))
    block([0,0,.398],[5.912,3.84,.092],screen,.023,.262)
    for(const s of [-1,1]) {
      block([s*3.204,.372,.378],[.278,3.41,.413],tire,.029,.094)
      block([s*3.213,.217,.574],[.12,2.172,.055],carbon,.009,.042)
      block([s*3.209,-1.23,.586],[.123,.377,.047],orange,.01,.041)
    }
  })
}
export function buildPrism() {
  at([0,6.8,0],[0,0,0],prism)
  controls()
  readout()
}
