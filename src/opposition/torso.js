import { surface as M } from './surfaces.js'
import { sides } from './rig.js'
import { halfPi } from './modeler.js'

const chestShape=[[-.72,-1],[.72,-1],[1,-.58],[1,.39],[.67,1],[-.67,1],[-1,.39],[-1,-.58]]
const cover=[[-.69,-1],[.69,-1],[1,-.29],[1,.77],[.81,1],[-.81,1],[-1,.77],[-1,-.29]]
const rear=[0,Math.PI,0]

export function torso(g, heavy) {
  const {loft,plate,tube,cylinder,pouch}=g
  const hips='hips',j='spine'
  const coat=heavy?M.drift:M.eclipse, armor=heavy?M.carbon:M.ivory
  const width=heavy?1.06:1
  // Soft layers between the armored girdle, utility belt, and shoulders.
  loft(hips,heavy?M.eclipse:M.drift,[
    [-.1,.089,.097,0,-.009,.54],[-.064,.153,.12,0,-.014,.74],
    [-.037,.174,.126,0,-.014],[.04,.186,.122,0,-.017,.72],
    [.115,.154,.105,0,-.007,.47,j,.36],[.175,.144,.105,0,0,.45,j,.88],
  ],{curve:.78,folds:.61,sections:14})
  loft(hips,M.webbing,[[.019,.186,.133],[.031,.195,.146],[.098,.193,.139],[.115,.181,.127]],{curve:.72,sections:14})
  plate(hips,M.carbon,[0,.073,.142],[.103,.074,.032],{rim:.006})
  plate(hips,M.alloy,[0,.073,.164],[.073,.049,.018],{rim:.004})
  plate(hips,M.rubber,[0,.073,.174],[.038,.026,.007],{cut:0})
  plate(hips,M.webbing,[.007,-.012,.124],[.064,.127,.028],{rot:[-.24,0,.036],cut:.38})
  plate(hips,M.carbon,[.008,-.039,.143],[.061,.054,.014],{rot:[-.24,0,.036],rim:.004})
  plate(hips,M.vermilion,[.008,-.039,.152],[.039,.011,.007],{rot:[-.24,0,.036],cut:.11})
  for(const s of sides) {
    pouch(hips,[s*.14,.069,.106],[.104,.137,.081],[0,s*.71,0],M.eclipse,s>0?M.carbon:M.alloy)
    pouch(hips,[s*.103,.057,-.146],[.151,.124,.085],[0,s*2.72,0],M.shell)
    plate(hips,M.ceramic,[s*.066,.067,.143],[.023,.081,.019],{rot:[0,s*.33,0],rim:.005})
  }
  // The lower edge of the vest flexes above the belt as the torso leans.
  loft(j,M.webbing,[
    [-.024,.167,.134,0,-.008,.61],[.006,.184,.143,0,-.011],
    [.049,.185,.145,0,-.015],[.084,.186,.144,0,-.009,.7],
  ],{curve:.68,sections:14,folds:.39})
  plate(j,M.tag,[-.078,.032,.133],[.061,.037,.009],{rot:[0,-.27,.04],sides:M.carbon})
  for(const s of sides) {
    plate(j,M.carbon,[s*.18,.043,.019],[.129,.081,.026],{rot:[0,s*halfPi,.12*s],rim:.006})
    plate(j,M.alloy,[s*.194,.057,.018],[.072,.016,.006],{rot:[0,s*halfPi,.12*s]})
  }
  loft(j,coat,[
    [-.054,.142,.113,0,0,.6],[.002,.164,.132,0,-.006,.79],[.041,.176,.126,0,0,.73],
    [.083,.158,.127,0,.001,.7],[.128,.171,.123,0,.005],
    [.199,.184*width,.135],[.277,.204*width,.141],
    [.351,.222*width,.14,0,-.007],[.395,.232*width,.131,0,-.011],
    [.426,.216*width,.119,0,-.012],[.456,.158,.102,0,-.007,.7],
    [.473,.11,.096,0,-.01,.42],
  ],{curve:.82,folds:.76,sections:16})
  loft(j,M.shell,[
    [.076,.181,.14,0,0,.59],[.098,.19,.148],[.188,.192*width,.147],
    [.248,.219*width,.152],[.321,.212*width,.145],[.383,.192*width,.139],
  ],{curve:.68,sections:14})
  for(let i=0;i<3;i++) {
    const h=.107+i*.058, r=.195*width+i*.009
    loft(j,M.webbing,[[h,r,.149],[h+.036,r,.15]],{sections:14,curve:.71,caps:false})
  }
  // Chamfered chest plate, side webbing and utility cells.
  plate(j,M.rubber,[0,.267,.128],[.354*width,.309,.066],{shape:chestShape,rim:.021})
  plate(j,armor,[0,.268,.16],[.33*width,.281,.049],{shape:chestShape,rim:.017})
  plate(j,heavy?M.heavySerial:M.serial,[.026,.325,.184],[.149,.109,.014],{cut:.08,sides:armor})
  plate(j,M.carbon,[-.087,.333,.189],[.053,.083,.023],{cut:.21,rim:.005})
  plate(j,M.diode,[-.087,.34,.204],[.029,.009,.004],{cut:.04})
  plate(j,M.vermilion,[-.087,.321,.204],[.029,.006,.004],{cut:.04})
  for(let i=-1;i<=1;i++) {
    const x=i*.092
    const tilt=i*.07
    plate(j,M.pouch,[x,.162,.188],[.086,.164,.063],{rot:[0,tilt,0],sides:M.felt,rim:.009})
    plate(j,M.webbing,[x,.194,.222],[.042,.092,.015],{rot:[0,tilt,0],cut:.1})
    plate(j,M.carbon,[x,.17,.231],[.053,.036,.016],{rot:[0,tilt,0],rim:.004})
    plate(j,i===1?M.vermilion:M.alloy,[x,.169,.24],[.027,.011,.004],{rot:[0,tilt,0],cut:0})
  }
  for(const s of sides) {
    tube(j,M.webbing,[
      [s*.141,.189,.165],[s*.151,.303,.154],[s*.152,.37,.112],[s*.152,.432,.081],
      [s*.154,.455,.021],[s*.143,.458,-.061],[s*.152,.412,-.122],[s*.146,.266,-.164],
    ],.045,{thickness:.018,sections:8,curve:.27})
    plate(j,M.carbon,[s*.154,.379,.125],[.081,.076,.041],{rot:[-.54,s*.26,0],rim:.008})
    plate(j,M.ceramic,[s*.156,.383,.143],[.063,.043,.01],{rot:[-.54,s*.26,0],cut:.19})
    plate(j,M.rubber,[s*.159,.384,.149],[.049,.02,.009],{rot:[-.54,s*.26,0],cut:.1})
    plate(j,heavy?M.ivory:M.carbon,[s*.215*width,.178,-.017],[.136,.158,.036],{rot:[0,halfPi*s,0],rim:.008})
  }
  if(heavy) {
    plate(j,M.carbon,[0,.279,.183],[.363,.043,.026],{rim:.008})
    plate(j,M.vermilion,[0,.279,.2],[.307,.014,.009],{cut:.13})
    for(const s of sides) {
      plate(j,M.carbon,[s*.164,.25,.161],[.086,.213,.056],{rot:[0,s*.64,s*.04],rim:.014})
      for(let i=0;i<3;i++) plate(j,M.alloy,[s*.185,.26-.033*i,.18],[.061,.013,.013],{rot:[0,s*.64,s*.04]})
    }
  }
  // Folded weather seal; the asymmetric inner edge tucks underneath the jaw.
  loft(j,M.liner,[
    [.416,.112,.102,0,-.018,.54],[.458,.106,.096,0,-.016,.58],
    [.505,.081,.084,0,-.011,.61],[.55,.077,.079,0,-.009,.49],
  ],{sections:14})
  loft(j,heavy?M.eclipse:M.felt,[
    [.397,.133,.127,0,.001,.56],[.427,.157,.142,0,.004,.84],[.443,.15,.136],
    [.456,.168,.147,0,0,.9],[.47,.159,.142,0,-.005,.68],
    [.49,.162,.145,0,-.011],[.506,.135,.123,0,-.018,.74],[.495,.096,.091,0,-.021,.38],
  ],{curve:.86,sections:18,folds:.99,slant:-.036,twist:-.38,deform(p,t,k) {
    p.y+=.018*Math.sin(t+.2)*Math.sin(.24*k)
  }})
  // Power spine and weatherproof rear pack.
  plate(j,M.eclipse,[0,.254,-.175],[.354,.396,.148],{rot:rear,shape:cover,rim:.031})
  plate(j,M.carbon,[0,.277,-.249],[.273,.321,.076],{rot:rear,shape:cover,rim:.017})
  plate(j,armor,[0,.316,-.282],[.231,.235,.042],{rot:rear,shape:chestShape,rim:.014})
  plate(j,M.vent,[0,.327,-.303],[.157,.086,.018],{rot:rear,sides:M.carbon})
  plate(j,M.rubber,[0,.262,-.306],[.206,.042,.022],{rot:rear,rim:.003})
  plate(j,M.diode,[0,.265,-.319],[.125,.009,.006],{rot:rear})
  plate(j,M.tag,[0,.161,-.293],[.092,.053,.018],{rot:rear,sides:M.carbon})
  for (const s of sides) {
    pouch(j,[s*.16,.205,-.21],[.104,.224,.113],[0,s*2.87,0],M.eclipse)
    tube(j,M.rubber,[[s*.073,.428,-.213],[s*.09,.466,-.182],[s*.113,.465,-.125],[s*.133,.415,-.102]],.014)
  }
  plate(j,M.carbon,[.176,.391,-.178],[.068,.152,.097],{rim:.008})
  cylinder(j,M.rubber,[.175,.512,-.182],.006,.17,[-.14,0,-.024],{sections:7})
  cylinder(j,M.vermilion,[.177,.557,-.189],.007,.016,[-.14,0,-.024],{sections:7})
  // Spring latches and retention catches close the upper power pack.
  for (const s of sides) {
    plate(j,M.carbon,[s*.107,.345,-.296],[.035,.083,.03],{rot:rear,rim:.005})
    plate(j,M.vermilion,[s*.107,.35,-.314],[.022,.036,.008],{rot:rear,cut:.18})
    for (const h of [.381,.215]) {
      cylinder(j,M.alloy,[s*.075,h,-.303],.006,.009,[halfPi,0,0],{sections:6})
    }
    tube(j,M.cord,[[s*.098,.149,-.28],[s*.104,.098,-.266],[s*.11,.074,-.211],[s*.109,.089,-.15]],.007)
  }
  // A flexible tether crosses the left side, creating a moving silhouette.
  tube(j,M.rubber,[
    [.157,.418,-.159],[.209,.427,-.127],[.239,.437,-.033],[.221,.45,.056],
    [.198,.411,.123],[.132,.358,.18],[.117,.29,.198],[.117,.233,.19],
  ],.008,{bias:[0,1,0],sections:7})
}
