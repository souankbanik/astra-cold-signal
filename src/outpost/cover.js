import { PI, tone } from './geometry.js'
import { black, rubber, steel, zinc, navy, chalk, panel, orange, caution, powder, concrete, ice,
  wall, drift, lamp, antenna } from './details.js'

function barrier(g, item) {
  const w = item.width, h = item.height
  // A mix of pours from the original build and recent snow-clearance works.
  // Only the check-in barriers still have the painted station sign.
  const style = item.x===-3.55 || item.x===-21.8 ? 0 :
    item.x===.35 || item.x===16.3 ? 1 :
    Math.abs(Math.floor(item.x+item.z))%2 ? 2 : 3
  const stain=tone(concrete,.78+.21*g.random())
  const profile = [[.4,0],[.4,.17],[.185,.49],[.13,h-.05],[.09,h]]
  for(let side=0;side<2;side++) {
    const f = g.at(0,0,0,side*PI)
    for (let j=1; j<profile.length; j++) {
      const [z0,y0] = profile[j-1], [z1,y1] = profile[j]
      f.face([[-w/2,y0,z0],[w/2,y0,z0],[w/2,y1,z1],[-w/2,y1,z1]],
        j===1?tone(stain,.7):stain,'concrete')
    }
    const end = f.at(w/2,0,0,PI/2)
    end.face([...profile.map(([x,y])=>[x,y,0]),...profile.slice().reverse().map(([x,y])=>[-x,y,0])],
      tone(concrete,.85),'concrete')
    const slope = f.at(0,.735,.164,0,-.112)
    if(style<2) slope.plate(0,0,0,w-.073,.325,style===1?0xa74122:navy)
    for (const s of [-1,1]) {
      if(style===0) {
        slope.label('stripe',s*(w*.5-.47),.00,.003,.83,.247,tone(chalk,.83))
      } else if(style===1) {
        slope.plate(s*1.317,0,.003,.349,.236,chalk)
      } else {
        slope.plate(s*1.36,0,.003,.287,.413,style===2?orange:navy)
        slope.plate(s*1.36,0,.006,.179,.238,style===2?panel:caution)
      }
      f.box(s*(w/2-.21),.98,.116,.17,.082,.082,black,'detail')
      if(style!==3 || s>0) f.plate(s*(w/2-.21),.98,.16,.129,.054,tone(0xff7920,1.17),'light')
      f.box(s*.84,.10,.403,.33,.18,.023,rubber,'detail')
      f.box(s*.76,h+.024,.0,.123,.051,.042,tone(steel,.8),'detail')
      // Form ties, sill and access holes have independent wear.
      if(style>1) {
        slope.plate(s*.77,.038,.003,.062,.069,tone(steel,.55))
        slope.plate(s*.77,.04,.005,.036,.033,rubber)
      }
    }
    if(style===1) slope.label('clear',0,0,.004,.94,.177,tone(chalk,.89))
    if(style===0) slope.label('word',0,0,.004,.921,.199,tone(chalk,.82))
    if(style===3) slope.label('serial',-.418,-.045,.004,.491,.12,tone(steel,.91))
    if(!side || style===3) {
      const len=style===2?2.96:1.44+g.random()*.95
      const side=style===1?1:-1
      drift(f.at(side*(w-len)*.54,0,.375),len,.54+g.random()*.31,.34+g.random()*.14,13)
    }
  }
  g.box(0,h,.0,w,.012,.18,powder,'snow')
}

function crate(g, item) {
  const stack = item.height > 1.5 ? 2:1
  const colors = [0x48535a,0xc45328,0xacb0a9]
  const serial = Math.round(item.x*13+item.z*3)
  for (let i=0; i<stack; i++) {
    const body = g.at(0,i*1.09,0,i?PI:0)
    let color = tone(colors[(item.variant+i)%colors.length],.76+.4*g.random())
    const trim = tone(color, .72), w = item.width, d = item.depth
    body.box(0,.525,0,w-.063,.94,d-.064,color,'alloy',.061)
    body.box(0,.093,0,w,.159,d,rubber,'alloy',.026)
    body.box(0,.872,0,w,.058,d,black,'detail')
    body.box(0,.977,0,w,.17,d,trim,'alloy',.039)
    for (const s of [-1,1]) {
      body.box(s*.596,.067,0,.196,.14,d-.01,steel,'detail')
      body.box(s*.596,1.05,0,.196,.08,d-.021,rubber,'detail')
      body.box(s*.596,1.092,0,.087,.012,d-.13,zinc,'detail')
    }
    for(let side=0;side<4;side++) {
      const f=wall(body,w,d,side)
      const span=side%2?d:w
      f.plate(0,.515,-.027,span-.21,.536,tone(color,.52))
      f.plate(0,.515,-.024,span-.26,.484,color)
      for(const s of [-1,1]) {
        const x = s*(span*.5-.25)
        f.box(x,.503,-.003,.114,.686,.054,rubber,'detail')
        f.box(x,.839,.02,.166,.226,.052,steel,'detail')
        f.plate(x,.824,.048,.11,.113,zinc)
        f.plate(x,.858,.052,.062,.019,black)
        f.plate(x,.51,.028,.058,.23,caution)
        f.box(s*(span*.5-.078),.507,-.057,.116,.677,.116,trim,'detail')
      }
      const marked = Math.abs(serial+3*i)%5
      const variant = side===2 && marked!==2 ? (marked+1)%5===2?1:(marked+1)%5 : (marked+side%2)%5
      const ink=(item.variant+i)%3===2?black:tone(chalk,.82)
      if(side%2===0) {
        if(!variant) {
          f.label('word',-.16,.578,-.019,.456,.124,ink)
          f.label('serial',-.16,.417,-.018,.435,.099,ink)
        } else if(variant===2){
          // Composite shells, tied for airlift.
          for(const s of [-1,1]) {
            f.box(s*.311,.535,-.011,.047,1.078,.041,0x262d33,'detail')
            f.box(s*.311,.592,.019,.067,.102,.037,zinc,'detail')
            f.plate(s*.311,.585,.039,.045,.063,steel)
          }
          if(side===0&&i===stack-1){
            for(const s of [-1,1]) {
              body.box(s*.311,1.079,0,.047,.028,d-.045,0x262d33,'detail')
            }
          }
          f.label('arrows',.0,.46,-.018,.129,.133,ink)
        } else if(variant===3){
          // Embossed edges on the unlabelled side.
          for(let j=-2;j<=2;j++) f.box(j*.171,.518,-.011,.093,.364,.044,trim,'detail',.016)
        } else {
          f.label(variant===4?'supply':'serial',-.18,.508,-.018,.493,variant===4?.21:.11,ink)
        }
        if(variant===0||variant===1||variant===4) {
          f.at(.29,.517,-.018,0,0,(g.random()-.5)*.11).label('manifest',0,0,0,.325,.176)
        }
      } else {
        f.box(0,.623,-.022,.438,.144,.038,black,'detail')
        f.box(0,.645,.009,.328,.044,.039,steel,'detail')
        if(variant===1||variant===4) {
          f.label('arrows',-.106,.397,-.017,.156,.15,ink)
          f.label('fragile',.119,.397,-.017,.143,.15,ink)
        } else if(variant===2) f.label('serial',0,.398,-.017,.376,.091,ink)
        else f.label('vent',0,.389,-.017,.407,.113)
      }
    }
  }
  if(g.random()>.31) drift(g.at(0,stack*1.09-.008,-.344),1.53,.821,.177,14)
  if(g.random()>.18) drift(g.at(-.23,0,.644),1.63,.55,.29+g.random()*.13,11)
}

function freight(g,item) {
  const w=item.width, d=item.depth, h=item.height
  const color = [navy,0xb64b24,0x7b898e][item.variant], seam = tone(color,.63)
  g.box(0,h*.5,0,w-.065,h-.12,d-.15,seam,'alloy')
  g.box(0,.082,0,w,.165,d,rubber,'alloy')
  g.box(0,h-.075,0,w,.15,d,color,'alloy')
  for (let side=0;side<4;side++) {
    const f = wall(g,w,d,side), len=side%2?d:w
    if(side%2===0) {
      const n = 18, cell = (w-.35)/n
      for(let i=0;i<n;i++) {
        const x = (i-(n-1)*.5)*cell
        const y = .175, top = h-.15, a = cell*.28, b = cell*.423
        f.face([[x-b,y,-.075],[x-a,y,0],[x-a,top,0],[x-b,top,-.075]],tone(color,.87))
        f.plate(x,(y+top)/2,0,a*2,top-y,color,'alloy')
        f.face([[x+a,y,0],[x+b,y,-.075],[x+b,top,-.075],[x+a,top,0]],tone(color,.8))
      }
      if(!side && item.variant===1) {
        f.box(-.68,1.53,.005,3.72,1.20,.031,tone(color,.87),'detail')
        f.label('station',-.70,1.53,.026,3.27,.895)
      } else {
        f.box(-1.891,1.668,.007,1.098,.627,.034,tone(color,.68),'detail')
        f.label('supply',-1.891,1.668,.026,.876,.391)
      }
      f.label('serial',1.927,1.85,.008,1.042,.279)
      f.label('bio',2.20,.811,.009,.349,.377)
      f.label('voltage',1.753,.84,.009,.322,.344)
    } else {
      f.box(0,1.302,-.01,d-.15,h-.303,.095,black,'detail')
      for (const s of [-1,1]) {
        f.box(s*.54,1.30,.05,1.06,2.218,.06,color,'detail')
        for (let j=0;j<4;j++) {
          f.plate(s*.54,.515+j*.524,.084,.966,.186,seam)
          f.box(s*1.046,.38+j*.628,.095,.214,.1,.105,zinc,'detail')
        }
        for(const offset of [.211,.79]) {
          const x=offset*s
          f.rod([x,.206,.157],[x,h-.206,.157],.037,zinc,8)
          for(const y of [.306,1.027,2.22]) f.box(x,y,.15,.134,.09,.137,steel,'detail')
          f.box(x-s*.097,.89,.182,.321,.055,.061,zinc,'detail')
        }
      }
      f.label('manifest',-.491,1.656,.089,.429,.242)
      f.label('fragile',.497,1.69,.089,.31,.365)
    }
    for (const s of [-1,1]) {
      f.box(s*(len*.5-.082),h/2,-.069,.161,h,.165,color,'alloy')
      for(const y of [.116,h-.116]) {
        f.box(s*(len*.5-.103),y,-.048,.207,.197,.163,steel,'detail')
        f.plate(s*(len*.5-.103),y,.035,.115,.080,rubber)
      }
      f.plate(s*(len*.5-.080),1.96,.023,.069,.53,caution)
    }
  }
  g.box(0,h,.01,w-.19,.091,d-.112,powder,'snow',.035)
  drift(g.at(-1.08,.0,d*.5),3.51,.65,.353)
}

function relay(g,item) {
  const id = item.variant
  g.box(0,.122,0,2.4,.245,1.54,black,'alloy',.055)
  g.box(0,1.147,0,2.23,1.905,1.441,steel,'alloy',.077)
  g.box(0,2.11,0,2.36,.188,1.53,rubber,'alloy',.046)
  g.box(0,2.187,0,2.34,.066,1.513,powder,'snow',.028)
  for(const s of [-1,1]) {
    g.box(s*1.107,1.175,0,.17,1.72,1.404,orange,'alloy',.056)
    const f = g.at(s*1.2,0,0,s*PI/2)
    f.plate(0,1.31,-.006,.886,1.03,navy)
    f.label(id,0,1.32,-.002,.692,.834)
    f.label('vent',0,.544,-.001,1.027,.263)
    f.label('stripe',0,2.105,-.016,1.347,.083)
    g.box(s*.935,1.15,.731,.084,1.86,.092,rubber,'detail')
    g.box(s*.935,1.68,.781,.039,.617,.021,tone(0xa6f5ff,3.5),'light')
  }
  const back = g.at(0,0,-.724,PI)
  back.label('station',0,1.7,.011,1.769,.516)
  back.label('stripe',0,.325,.009,1.726,.076)
  for(const s of [-1,1]) {
    back.label('fan',s*.511,.921,.019,.828,.847)
    back.box(s*.5,1.326,.029,.839,.025,.07,black,'detail')
  }
  const f = g.at(0,0,.725)
  f.box(0,1.124,.017,1.729,1.685,.07,rubber,'alloy',.023)
  f.plate(-.526,1.469,.062,.545,.873,orange)
  f.label(id,-.525,1.469,.067,.444,.636)
  f.box(.282,1.493,.07,1.012,.807,.095,black,'detail',.036)
  f.plate(.282,1.515,.12,.926,.56,tone(ice,4.6),'light')
  f.label('lcd',.282,1.514,.125,.926,.56,tone(ice,2.9))
  for(let i=0;i<7;i++) {
    f.box(-.077+i*.126,1.149,.128,.077,.049,.024,i<4?zinc:i===4?caution:orange,'detail')
  }
  f.label('insulator',-.529,.689,.058,.548,.569)
  f.label('danger',-.547,.67,.064,.436,.252)
  for(let i=0;i<4;i++) {
    f.box(.28,.438+i*.166,.079,.928,.146,.092,steel,'detail')
    f.label('vent',.22,.438+i*.166,.128,.715,.087)
    f.plate(.659,.438+i*.166,.128,.047,.045,tone(i===3?0xff4b1a:0x83eeed,2.21),'light')
  }
  for(let i=0;i<4;i++) {
    f.tube([[-.739+i*.095,.489,.109],[-.78+i*.094,.29,.218],[-.687+i*.1,.177,.194],
      [-.277+i*.084,.172,.199],[-.188+i*.084,.305,.103]],.029,i===1?orange:black,7)
  }
  lamp(f,0,2.064,.003,1.656,ice)
  antenna(g.at(-.902,2.161,-.43),1.702,orange)
  drift(g.at(id==='A'?.787:-.787,0,.722),1.026,.447,.249,9)
  drift(g.at(.361,0,-.765,PI),1.718,.677,.381)
}

const creators = { crate, barrier, freight, relay }
export function cover(g,item) { creators[item.kind](g,item) }
