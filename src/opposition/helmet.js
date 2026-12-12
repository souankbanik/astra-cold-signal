import { surface as M } from './surfaces.js'
import { halfPi } from './modeler.js'
import { sides } from './rig.js'

// Both helmets share a deeply recessed, wraparound sensor. Its luminous inner
// surface can dim on power loss independently of the outer ceramic and glass.
export function helmet({loft,plate,cylinder,tube}, heavy) {
  const j='neck', shell=heavy?M.carbon:M.ivory, edge=heavy?M.alloy:M.carbon
  const guard=[[-.54,-1],[.54,-1],[1,.2],[.78,1],[-.78,1],[-1,.2]]
  const n=heavy?1.06:1
  loft(j,M.rubber,[
    [-.045,.071,.074,0,-.01,.4],[.016,.087,.092,0,.002,.67],
    [.06,.099,.118,0,.003],[.136,.11,.123,0,.003],
    [.174,.099,.113,0,.002,.61],[.222,.069,.087],
  ],{sections:14})
  loft(j,M.carbon,[
    [.061,.112*n,.116,0,-.02,.69],[.083,.124*n,.137,0,-.012],
    [.16,.125*n,.139,0,.005],[.18,.12*n,.131,0,.006,.7],
  ],{curve:.77,sections:18,slant:.018})
  loft(j,M.lens,[
    [.089,.116*n,.141,0,.015,.35],[.096,.123*n,.145,0,.015],
    [.115,.126*n,.148,0,.015],[.146,.124*n,.146,0,.015],
    [.16,.119*n,.141,0,.015,.52],
  ],{curve:.69,sections:20,slant:.003})
  loft(j,shell,[
    [.124,.131*n,.147,0,-.001,.58],[.132,.134*n,.153,0,.001,.91],
    [.16,.132*n,.149,0,.001],[.193,.126*n,.135,0,.001],
    [.22,.103*n,.114,0,.001],[.239,.073*n,.091,0,.001],
    [.25,.038*n,.063,0,.003],
  ],{curve:.8,sections:18,slant:.028, deform(p,t,k) {
    if (k>3) p.y-=Math.cos(t)*.012*(k-3)
    if (k<2) p.z+=.016*Math.max(0,Math.cos(t))**3
  }})
  // Divided cheek guards and tucked chin vents.
  plate(j,M.carbon,[0,.068,.108],[.161,.116,.087],{shape:guard,rim:.014,rot:[-.155,0,0]})
  plate(j,heavy?M.ceramic:M.carbon,[0,.055,.145],[.099,.088,.04],{shape:guard,rim:.009,rot:[-.12,0,0]})
  plate(j,M.vent,[0,.049,.166],[.054,.041,.009],{cut:.42,sides:M.rubber,rot:[-.12,0,0]})
  plate(j,M.alloy,[0,.08,.163],[.047,.008,.007],{rot:[-.12,0,0]})
  for (const s of sides) {
    const sideRot=[0,s*halfPi,0]
    plate(j,shell,[s*.079,.058,.094],[.089,.085,.036],{rot:[-.26,s*.87,-s*.17],rim:.006,shape:guard})
    plate(j,M.carbon,[s*.077,.057,.115],[.049,.057,.019],{cut:.54,rot:[-.26,s*.87,-s*.17],rim:.004})
    plate(j,M.vent,[s*.083,.056,.125],[.034,.036,.009],{cut:.46,rot:[-.26,s*.87,-s*.17],sides:M.carbon})
    // Optical strip follows the curvature of the visor.
    tube(j,M.diode,[
      [s*.004,.122,.165,.61],[s*.028,.124,.166],[s*.053,.128,.163],
      [s*.078,.133,.154,.88],[s*.096,.135,.142,.36],
    ],.0033,{thickness:heavy?.011:.008,bias:[0,0,1],sections:6,curve:.49})
    plate(j,M.vermilion,[s*.103,.131,.126],[.021,.009,.009],{rot:[0,s*.79,s*.19]})
    plate(j,M.diode,[s*.056,.115,.163],[.026,.003,.003],{rot:[0,s*.18,s*.11],cut:0})
    // Armored ear shrouds and independently framed status lenses.
    plate(j,M.rubber,[s*.127*n,.115,-.004],[.119,.144,.034],{rot:sideRot,rim:.006,cut:.56})
    cylinder(j,M.carbon,[s*.143*n,.114,-.004],.053,.019,[0,0,halfPi],{sections:12})
    cylinder(j,edge,[s*.151*n,.114,-.004],.04,.014,[0,0,halfPi],{sections:10})
    plate(j,heavy?M.brow:M.insignia,[s*.16*n,.113,-.004],[.057,.057,.006],{cut:.34,rot:sideRot,sides:M.carbon})
    plate(j,M.vermilion,[s*.143*n,.109,.049],[.019,.055,.015],{rot:[0,s*halfPi,-s*.08]})
    plate(j,M.carbon,[s*.12*n,.177,.011],[.174,.032,.024],{rot:[.15,s*halfPi,0],cut:.46,rim:.003})
    for(let k=0;k<3;k++) {
      plate(j,edge,[s*.104*n,.21,.025-k*.026],[.014,.031,.008],{cut:.31,rot:[0,s*halfPi,s*.52]})
    }
    tube(j,M.rubber,[[s*.118,.157,-.061],[s*.13,.117,-.085],[s*.107,.061,-.101],[s*.067,.009,-.1]],.01,{bias:[0,1,0]})
    if(heavy) {
      plate(j,M.vermilion,[s*.095,.183,.116],[.034,.044,.019],{rot:[-.56,.57*s,0],rim:.004})
      plate(j,M.carbon,[s*.12,.064,.029],[.077,.083,.022],{rot:[.32,s*halfPi,.13*s],rim:.006})
    }
  }
  plate(j,M.carbon,[0,.19,.147],[.111,.066,.029],{rot:[-.53,0,0],cut:.3,rim:.006})
  plate(j,M.brow,[0,.191,.164],[.074,.05,.009],{rot:[-.53,0,0],sides:M.carbon})
  plate(j,heavy?M.vermilion:M.carbon,[0,.249,.018],[.075,.165,.016],{rot:[-1.46,0,0],cut:.31,rim:.003})
  if(heavy) {
    // The heavy's forward sensor mask extends below both eyes.
    plate(j,M.carbon,[0,.125,.162],[.036,.07,.021],{shape:guard,rim:.005})
    plate(j,M.diode,[0,.13,.175],[.009,.044,.005],{cut:.42})
  }
  plate(j,M.carbon,[0,.126,-.141],[.115,.056,.025],{rot:[0,Math.PI,0],rim:.006})
  plate(j,M.diode,[0,.126,-.156],[.075,.01,.004],{rot:[0,Math.PI,0]})
  plate(j,M.carbon,[-.122,.167,-.071],[.032,.093,.038],{rot:[.17,0,-.11],rim:.003})
  cylinder(j,M.rubber,[-.127,.245,-.084],.004,.093,[-.15,0,.063],{sections:5})
}
