import { surface as M } from './surfaces.js'
import { sides } from './rig.js'
import { halfPi } from './modeler.js'

// A floating red crystal suspended between a forked pair of field projectors.
export function focus({plate,cylinder,loft,tube},heavy) {
  const j='focus', shell=heavy?M.ivory:M.ceramic
  const rot=[halfPi,0,0]
  const fin=[[-1,-.52],[-.62,-1],[.71,-1],[1,-.24],[.67,1],[-.68,1],[-1,.26]]
  loft(j,M.carbon,[
    [.026,.049,.066,0,0,.74],[.058,.054,.071],[.119,.042,.057],
    [.185,.047,.061],[.232,.056,.076],[.336,.054,.069],
    [.382,.041,.049],[.455,.041,.049],
  ],{rot,at:[0,-.03,0],curve:.57,sections:10})
  for(const z of [.215,.449]) {
    plate(j,M.rubber,[0,-.13,z],[.047,.112,.054],{rot:[.12,0,0],cut:.27,rim:.008})
  }
  plate(j,M.carbon,[0,.042,.246],[.064,.044,.148],{rim:.009})
  plate(j,M.lens,[0,.045,.323],[.049,.028,.01],{cut:.36})
  plate(j,M.diode,[0,.045,.331],[.024,.009,.006],{cut:.28})
  for (const s of sides) {
    const side=[0,s*halfPi,0]
    plate(j,shell,[s*.043,-.024,.231],[.237,.114,.034],{rot:side,shape:fin,rim:.008})
    plate(j,M.warning,[s*.059,-.018,.252],[.083,.061,.008],{rot:side,sides:M.carbon})
    plate(j,M.carbon,[s*.047,-.028,.37],[.122,.115,.037],{rot:side,rim:.008})
    for(let k=0;k<3;k++) {
      plate(j,k===1?M.diode:M.vermilion,[s*.066,-.028,.344+k*.023],[.009,.068,.006],{rot:[-.22,s*halfPi,0],cut:0})
    }
    // Rounded prongs around the luminous, suspended core.
    loft(j,M.carbon,[
      [.397,.018,.046,s*.043],[.438,.023,.053,s*.05],[.501,.019,.04,s*.058],
      [.558,.015,.028,s*.047],[.576,.011,.022,s*.042],
    ],{at:[0,-.029,0],rot,sections:8,curve:.49})
    plate(j,shell,[s*.066,-.031,.493],[.103,.072,.015],{rot:side,shape:fin,rim:.004})
    tube(j,M.diode,[[s*.031,.005,.45],[s*.046,.001,.495],[s*.038,-.005,.55]],.004,{sections:5})
  }
  cylinder(j,M.vent,[0,-.03,.443],.039,.024,rot,{sections:10})
  loft(j,M.diode,[
    [.461,.013,.013],[.503,.026,.026],[.54,.018,.018],[.572,.005,.005],
  ],{at:[0,-.03,0],rot,sections:8,curve:1})
}
