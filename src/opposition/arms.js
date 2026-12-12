import { surface as M } from './surfaces.js'
import { sides } from './rig.js'
import { halfPi } from './modeler.js'

const shoulders=[[-.66,-1],[.69,-1],[1,-.41],[1,.34],[.51,1],[-.46,1],[-1,.44],[-1,-.32]]
const bracer=[[-.73,-1],[.71,-1],[1,.53],[.49,1],[-.63,1],[-1,.65]]

export function arms({loft,plate,capsule,tube},heavy) {
  const cloth=heavy?M.drift:M.eclipse, shell=heavy?M.carbon:M.ivory
  for(const s of sides) {
    const j='arm'+s,k='elbow'+s,h='palm'+s, side=[0,s*halfPi,0]
    loft(j,cloth,[
      [-.332,.052,.056,0,0,.58,k,.78],[-.29,.065,.069,0,-.007,.62,k,.41],
      [-.267,.068,.081,0,-.005,.83],[-.239,.062,.069,0,-.001,.68],
      [-.206,.079,.078,0,.004],[-.181,.077,.074,0,.001,.8],
      [-.127,.082,.084,0,.003],[-.07,.087,.095,0,-.005],
      [-.015,.096,.101,0,-.004],[.036,.082,.088,0,-.007,.84,'spine',.09],
      [.066,.069,.061,-.016*s,-.003,.77,'spine',.18],[.079,.039,.047,-.02*s,0,.51,'spine',.32],
    ],{sections:12,folds:.7})
    loft(j,M.webbing,[[-.206,.083,.083],[-.166,.085,.084]],{curve:.87,slant:.004,caps:false})
    const tilt=[-.045,s*halfPi,s*.16]
    plate(j,M.rubber,[s*.076,-.041,-.002],[.226,.225,.067],{rot:tilt,shape:shoulders,rim:.014})
    plate(j,shell,[s*.1,-.04,-.005],[.212,.211,.07],{rot:tilt,shape:shoulders,rim:.016})
    plate(j,s<0?M.insignia:(heavy?M.heavySerial:M.serial),[s*.135,-.031,-.003],
      [.146,.123,.013],{rot:tilt,cut:.23,sides:shell})
    plate(j,M.vermilion,[s*.128,-.108,-.003],[.145,.018,.016],{rot:tilt})
    plate(j,M.carbon,[s*.058,-.043,.094],[.091,.102,.035],{rot:[-.13,s*.45,s*.06],rim:.008})
    plate(j,M.diode,[s*.068,-.024,.113],[.04,.009,.005],{rot:[-.13,s*.45,s*.06]})
    if(heavy) {
      plate(j,M.carbon,[s*.116,-.121,-.01],[.227,.139,.059],{rot:[-.06,halfPi*s,-s*.13],shape:shoulders,rim:.016})
      plate(j,M.vermilion,[s*.152,-.141,-.014],[.161,.042,.016],{rot:[-.06,halfPi*s,-s*.13],cut:.12})
      plate(j,M.ivory,[s*.111,.024,.003],[.19,.086,.052],{rot:[0,halfPi*s,s*.4],rim:.013})
    }
    loft(k,cloth,[
      [-.282,.045,.046,0,0,.58,h,.39],[-.245,.053,.058],[-.216,.06,.061,0,0,.78],
      [-.191,.061,.066],[-.147,.064,.068],[-.126,.062,.067,0,0,.78],
      [-.096,.074,.071],[-.064,.069,.073,0,0,.74],[-.036,.075,.073,0,-.006],
      [.003,.068,.072,0,-.008,.77,j,.37],[.037,.053,.061,0,-.004,.55,j,.71],
    ],{sections:11,folds:.77})
    loft(k,M.rubber,[[-.272,.053,.055],[-.25,.06,.061],[-.211,.064,.065]],{sections:10,curve:.77})
    loft(k,M.webbing,[[-.116,.073,.073],[-.079,.077,.078]],{curve:.8,caps:false})
    plate(k,M.carbon,[0,-.011,-.052],[.137,.135,.077],{rot:[0,Math.PI,0],shape:shoulders,rim:.023})
    plate(k,shell,[s*.062,-.16,-.004],[.123,.205,.035],{rot:side,shape:bracer,rim:.009})
    plate(k,s>0?M.monitor:M.vent,[s*.077,-.138,.001],[.087,.105,.023],{rot:side,cut:.22,sides:M.carbon})
    plate(k,M.ceramic,[s*.079,-.218,.003],[.079,.023,.018],{rot:side,cut:.19})
    // Insulated palms and individual curved fingers wrap the control surfaces.
    capsule(h,M.rubber,[s*.005,.018,.018],[.046,.059,.059],{sections:8,rings:5})
    plate(h,M.liner,[s*.037,.023,.017],[.089,.084,.035],{rot:side,rim:.009})
    plate(h,M.carbon,[s*.053,.023,.017],[.063,.059,.012],{rot:side,cut:.3})
    for(let i=0;i<4;i++) {
      const y=.052-i*.021
      tube(h,M.liner,[
        [s*.021,y,.029],[s*.008,y+.004,.059],[-s*.024,y,.07],
        [-s*.052,y-.002,.062],[-s*.066,y-.003,.04,.75],
      ],.012,{sections:6,bias:[0,1,0]})
    }
    tube(h,M.shell,[[s*.013,.038,-.01],[s*.001,.067,-.004],[-s*.029,.069,.013],[-s*.048,.063,.034,.8]],.016,{bias:[0,1,0]})
  }
}
