import { PI, TAU, tone, Workshop } from '../outpost/geometry.js'

// In model space +Z is the nose, +Y is up. The rescue ship deliberately uses
// the site's bevel/mesh batcher and its metre-scale weathered coatings.
const paint=0xe9e6dd, shell=0xc6ccca, steel=0x687379, dark=0x26323b,
  tires=0x12191f, trim=0x414d53, zinc=0x98a5a9, orange=0xfb5716,
  stripe=0xf4951e, glass=0x133547, light=tone(0xe8fbff,5), amber=tone(0xff8617,3.3)
const pair=[-1,1]

function loft(g) {
  // Station coordinates give the width, belly and crown at each bulkhead.
  const sections=[
    [-4.31,.46,.48,.92],[-3.93,.58,.33,1.02],[-3.27,.61,.23,1.09],
    [-2.85,.73,.115,1.03],[-2.3,.84,-.22,.91],[-1.69,1.13,-.83,1.025],
    [-1.23,1.184,-.969,1.088],[.5,1.184,-.969,1.088],
    [1.35,1.14,-.95,1.043],[1.68,1.116,-.917,1.034],
    [2.62,1.045,-.877,.847],[3.35,.864,-.768,.258],
    [3.56,.786,-.762,.082],[3.93,.55,-.56,-.15],[4.04,.37,-.466,-.232]
  ]
  const rings=sections.map(([z,x,l,h])=>{
    const mid=l+(h-l)*.478
    return [[0,h,z],[.665*x,h,z],[.94*x,mid+(h-mid)*.756,z],[x,mid,z],
      [.966*x,l+(mid-l)*.4,z],[x*.668,l,z],[0,l,z]]
  })
  for(const side of pair){
    const half=rings.map(points=>points.map(([x,y,z])=>[x*side,y,z]))
    for(let i=0;i<half.length-1;i++){
      const prev=half[i], next=half[i+1]
      for(let j=0;j<6;j++){
        const cockpit=i===10&&j<2 || (i===9||i===10)&&j===2
        const col=cockpit ? glass:
          i===1||i===8?(j<4?orange:dark):
          i<4 ? [paint,paint,dark,dark,orange,dark][j]:
          i===4? [shell,shell,dark,trim,orange,tires][j]:
          i>11? [orange,orange,orange,dark,dark,dark][j]:
          [shell,paint,paint,orange,dark,trim][j]
        const face=[prev[j],next[j],next[j+1],prev[j+1]]
        g.face(side<0?face.reverse():face,col,cockpit?'glass':'alloy')
      }
    }
    g.face(half[half.length-1],dark)
    g.face(half[0],tires)
    const pipe=(a,b,c,r=.024)=>g.rod(a,b,r,c,5,'alloy')
    for (const [i,j,h,v] of [[9,2,9,3],[9,2,10,2],[9,3,10,3],[10,3,11,3],[11,0,11,1],
      [11,1,11,2],[11,2,11,3],[10,0,10,1],[10,1,10,2],[10,2,10,3],[10,2,11,2]]) {
      pipe(half[i][j],half[h][v],tires,.035)
    }
    for(const i of [3,5,6,8,9,12]){
      for(let j=0;j<6;j++)pipe(half[i][j],half[i][j+1],i===8?trim:dark,.012)
    }
    const s=side
    for(const n of [.35,.64]){
      pipe([s*.692*n,.869,2.624],[s*.575*n,.303,3.34],trim,.011)
    }
    pipe([s*.66,.9,2.58],[s*.60,.315,3.342],dark,.023)
    // Windscreen wiper and arc crown.
    pipe([s*.522,.321,3.36],[s*.226,.499,3.102],dark,.012)
    pipe([s*.07,.405,3.207],[s*.425,.585,3.012],tires,.015)
    g.beam([s*.64,-.337,3.77],[s*.87,-.311,3.4],.095,.084,dark)
    const f=g.at(s*.47,-.43,3.893,s*.53)
    f.box(0,0,0,.418,.196,.105,tires,'alloy',.04)
    f.plate(0,0,.056,.319,.077,light,'light')
    f.plate(0,-.056,.057,.21,.019,amber,'light')
    g.shop.lights.push({p:f.pt(0,.01,.11),c:0xd2f1ff,size:1.14,alpha:.9})
    const sideWindow=g.at(s*1.097,-.268,2.22,s*(PI/2+.065))
    sideWindow.box(0,0,0,.922,.318,.061,shell,'alloy',.028)
    sideWindow.label('id',0,.017,.035,.767,.117)
    sideWindow.box(-s*.22,-.14,.032,.296,.034,.035,trim)
  }
  g.rod([0,.258,3.373],[0,.857,2.617],.042,tires,6,'alloy')
  const nose=g.at(0,.061,3.593,0,-.795)
  nose.box(0,0,0,1.206,.279,.099,orange,'alloy',.043)
  nose.label('brand',0,0,.052,.723,.174)
  g.box(0,.988,1.674,1.404,.182,.465,tires,'alloy',.052)
  g.box(0,1.057,1.718,1.096,.132,.284,paint,'alloy',.042)
  g.box(0,1.05,1.916,.874,.042,.035,tone(0x4eefff,2),'light')
}

function doors(g){
  for(const side of pair) {
    const f=g.at(side*1.178,-.002,-.041,side*PI/2)
    f.box(0,0,-.024,2.194,1.482,.17,tires,'alloy',.076)
    f.box(0,.012,.057,1.967,1.321,.077,orange,'alloy',.032)
    f.box(0,.276,.087,1.76,.655,.063,trim,'alloy',.03)
    f.box(0,.27,.115,1.687,.575,.038,dark,'alloy',.017)
    for(const s of pair){
      f.box(s*.416,.266,.124,.772,.504,.062,glass,'glass',.03)
      f.box(s*.48,-.14,.1,.189,.049,.062,tires,'alloy',.023)
      f.box(s*.48,-.132,.134,.148,.03,.015,zinc)
      f.box(s*.96,.695,.093,.283,.107,.144,trim,'alloy',.03)
      f.box(s*.938,-.637,.097,.179,.084,.116,trim,'alloy',.02)
    }
    f.label('brand',-.04,-.413,.101,1.474,.365)
    f.box(0,-.759,.013,2.451,.117,.196,trim,'alloy',.029)
    f.box(0,-.765,.111,2.283,.049,.024,stripe)
    const pod=g.at(side*.91,-.563,-1.49,side*PI/2)
    pod.box(0,.073,0,.664,.824,.574,steel,'alloy',.108)
    pod.box(0,.114,.282,.59,.599,.097,tires,'alloy',.043)
    for(let i=0;i<6;i++)pod.at(0,-.122+i*.09,.342,0,.49).box(0,0,0,.471,.037,.121,zinc)
    pod.label('maintenance',0,-.259,.289,.381,.095)
    const handle=g.at(side*1.074,-.463,1.609,side*PI/2)
    handle.box(0,0,0,.327,.501,.117,trim,'alloy',.043)
    handle.box(0,0,.05,.242,.441,.059,shell,'alloy',.025)
    handle.label('access',0,.067,.087,.196,.092)
    handle.box(0,-.061,.085,.14,.1,.022,tires)
    for(const sign of pair)handle.box(.078*sign,-.061,.089,.018,.111,.026,stripe)
  }
}

function cockpit(g) {
  // Recessed flight deck behind the tinted canopy. Keep passengers and
  // instruments in the hull batch so the windows cost one shared draw.
  g.box(0,.312,1.654,1.992,1.298,.087,tires,'alloy',.04)
  g.box(0,-.049,2.237,1.908,.061,1.234,dark)
  g.at(0,.117,2.991,0,.256).box(0,0,0,1.636,.225,.594,trim,'alloy',.062)
  for(const s of pair){
    const f=g.at(.496*s,.025,2.193)
    f.box(0,.295,-.264,.632,.868,.233,trim,'alloy',.103)
    f.box(0,.38,-.169,.513,.758,.164,tires,'alloy',.072)
    f.box(0,.409,-.141,.472,.122,.131,stripe,'alloy',.059)
    f.box(0,.172,.047,.407,.377,.284,trim,'alloy',.106)
    f.box(0,.248,.041,.526,.197,.285,dark,'alloy',.068)
    f.rod([0,.297,.066],[0,.423,.066],.108,tires,8,'alloy')
    const helmet=f.at(0,.487,.09,s*.125,.083)
    helmet.rod([0,-.121,0],[0,.091,0],.164,paint,10,'alloy',true,.174)
    helmet.rod([0,.09,0],[0,.152,0],.173,shell,10,'alloy',true,.112)
    helmet.box(0,-.018,.133,.311,.163,.116,tires,'alloy',.048)
    helmet.box(0,-.004,.186,.249,.081,.036,0xb4571f,'alloy',.017)
    helmet.box(0,.033,.205,.204,.009,.012,stripe)
    for(const j of pair) {
      helmet.rod([j*.117,-.009,.005],[j*.2,-.009,.005],.093,tires,8,'alloy')
      helmet.rod([j*.2,-.009,.005],[j*.218,-.009,.005],.065,orange,8,'alloy')
      f.rod([j*.206,.229,.062],[j*.224,.097,.292],.076,dark,6,'alloy')
      f.rod([j*.224,.097,.292],[j*.178,.168,.467],.069,trim,6,'alloy')
      f.rod([j*.205,.164,.373],[j*.178,.168,.481],.076,tires,6,'alloy')
    }
    const console=f.at(0,.166,.537,PI,-.24)
    console.box(0,0,0,.511,.277,.084,tires,'alloy',.024)
    console.plate(0,0,.047,.422,.209,0x087997,'light')
    for(let i=0;i<4;i++)console.plate(-.131,.056-i*.036,.049,.104,.014,0x59dcef,'light')
  }
}

function tail(g) {
  // A high split stabilizer keeps the approach to the belly hoist clear.
  for(const s of pair){
    const f=g.at(s*.538,.49,-3.68,0,-.12,-s*.526)
    const chord=[[.04,-.385],[.04,.86],[1.54,-.148],[1.54,-.652]]
    for(const side of pair){
      const x=.096*side
      const p=chord.map(([y,z])=>[x,y,z])
      f.face(p,orange)
      f.face([[x*1.02,1.237,-.605],[x*1.02,1.237,.056],[x*1.02,1.34,-.015],[x*1.02,1.34,-.62]],paint)
      f.face([[x*1.02,.4,-.452],[x*1.02,.4,.622],[x*1.02,.59,.502],[x*1.02,.59,-.484]],dark)
      f.at(x*1.03,.901,-.183,side*PI/2).label('serial',0,0,0,.452,.481)
    }
    for(let i=0;i<4;i++){
      const [y,z]=chord[i], [y2,z2]=chord[(i+1)%4]
      f.face([[.096,y,z],[-.096,y,z],[-.096,y2,z2],[.096,y2,z2]],i===2?paint:dark)
    }
    f.box(0,1.566,-.315,.21,.108,.489,dark,'alloy',.046)
    f.box(0,1.576,-.558,.141,.072,.063,amber,'light')
    g.shop.lights.push({p:f.pt(0,1.61,-.592),c:0xff5030,size:1.39,alpha:1.29,blink:1})
    const p=g.at(.401*s,.336,-2.947,s*.25,.105,-s*.16)
    p.box(s*.633,0,0,1.377,.226,.715,shell,'alloy',.074)
    p.box(s*1.243,0,0,.291,.239,.73,orange,'alloy',.06)
    p.box(s*1.408,0,-.069,.101,.341,.951,tires,'alloy',.032)
    p.box(.577*s,0,-.379,1.11,.118,.142,steel,'alloy',.033)
    const exhaust=g.at(s*.306,.615,-4.223,Math.PI)
    exhaust.rod([0,0,-.12],[0,0,.113],.191,dark,12,'alloy')
    exhaust.rod([0,0,.111],[0,0,.137],.143,tires,12,'alloy')
    for(const y of [-.067,0,.067])exhaust.box(0,y,.139,.214,.02,.017,trim)
    for(let j=0;j<6;j++){
      const frame=g.at(s*.496,.55,-2.24-.103*j,0,-.47)
      frame.box(0,0,0,.159,.291,.026,tires)
    }
    g.rod([s*.272,.947,-3.95],[s*.279,1.517,-4.652],.029,steel,6,'alloy')
    g.rod([s*.28,1.498,-4.64],[s*.283,1.944,-5.027],.014,tires,5,'alloy')
  }
}

function underside(g) {
  const deck=g.at(0,-.992,.222,0,PI/2)
  deck.box(0,0,-.042,1.602,2.922,.246,tires,'alloy',.092)
  deck.box(0,0,.061,1.451,2.787,.146,steel,'alloy',.049)
  deck.box(0,.912,.128,1.324,.938,.081,dark,'alloy',.038)
  deck.box(0,.934,.179,1.185,.702,.035,orange,'alloy',.015)
  deck.label('belly',0,.946,.201,1.044,.266)
  for(const s of pair){
    deck.box(0,s*.265+.944,.196,1.149,.037,.015,paint)
    deck.box(s*.582,-.213,.136,.148,1.239,.095,trim,'alloy',.031)
    deck.label('caution',0,-1.23,.168,1.203,.122)
    for(let i=0;i<6;i++){
      const x=s*.61,y=i*.253-.911
      deck.rod([x,y,.185],[x,y,.214],.029,zinc,6,'alloy')
    }
    // Lateral emergency floats, coat hangers and shock struts.
    const y=-.749
    const f=g.at(s*.847,y,-.1)
    f.box(0,0,0,.477,.486,3.35,dark,'alloy',.121)
    f.box(s*.123,.123,0,.378,.191,3.138,orange,'alloy',.065)
    for(let i=0;i<10;i++)f.box(0,-.205,i*.294-1.29,.38,.095,.034,steel)
    g.rod([.628*s,-.79,1.32],[1.095*s,-1.507,1.025],.083,trim,8,'alloy')
    g.rod([.87*s,-1.167,1.169],[1.107*s,-1.536,1.02],.101,zinc,8,'alloy')
    g.rod([.719*s,-.71,-1.238],[1.095*s,-1.524,-1.335],.077,trim,8,'alloy')
    g.rod([.94*s,-1.136,-1.292],[1.095*s,-1.543,-1.347],.101,zinc,8,'alloy')
    g.rod([1.088*s,-1.501,-1.323],[.788*s,-.861,-.764],.047,dark,6,'alloy')
    for(const z of [-1.33,1.03]) g.box(s*1.098,-1.519,z,.21,.197,.367,stripe,'alloy',.056)
    g.tube([[1.09*s,-1.499,-1.883],[1.09*s,-1.631,-1.689],
      [1.09*s,-1.631,1.539],[1.09*s,-1.547,1.839],[1.09*s,-1.309,2.111]],
      .087,dark,8,'alloy',true)
    g.box(s*1.092,-1.692,-.041,.147,.069,3.054,zinc,'alloy',.025)
    g.box(s*1.091,-1.617,.11,.206,.19,.209,steel,'alloy',.033)
    const intake=g.at(s*.53,-.86,2.3,0,PI/2-.126)
    intake.box(0,0,0,.549,1.15,.19,steel,'alloy',.08)
    intake.box(0,0,.079,.442,.987,.073,tires,'alloy',.036)
    for(let i=0;i<7;i++)intake.at(0,-.388+i*.134,.118,0,-.29).box(0,0,0,.344,.047,.128,zinc)
    const spots=g.at(s*.278,-.766,3.117,0,PI/2-.375)
    spots.box(0,0,0,.508,.484,.251,dark,'alloy',.067)
    spots.rod([0,0,.109],[0,0,.153],.195,zinc,12,'alloy')
    spots.rod([0,0,.154],[0,0,.163],.15,tires,12,'alloy')
    spots.rod([0,0,.166],[0,0,.179],.121,light,12,'light')
    g.shop.lights.push({p:spots.pt(0,0,.19),c:0xf4fffb,size:1.7,alpha:.91})
    const grate=g.at(s*.454,-.474,-1.997,0,PI/2+.785)
    grate.box(0,0,0,.657,.937,.147,trim,'alloy',.047)
    grate.box(0,0,.061,.517,.831,.084,tires,'alloy',.039)
    for(let i=0;i<7;i++)grate.box(0,-.323+i*.111,.093,.504,.047,.119,zinc)
  }
  // Hoist well. The moving line and spreader retract into this assembly.
  const r=deck.at(0,-.215,.115)
  for(const [width,depth,col] of [[.583,.102,tires],[.494,.136,zinc],[.406,.178,orange],[.31,.197,dark],[.23,.206,tires]]){
    r.rod([0,0,depth-.08],[0,0,depth],width,col,16,'alloy')
  }
  for(let i=0;i<12;i++){
    const angle=i*PI/6, x=.455*Math.cos(angle), y=.455*Math.sin(angle)
    r.rod([x,y,.13],[x,y,.148],.032,trim,6,'alloy')
  }
  const lamps=g.at(0,-.023,-2.42,0,PI/2+.475)
  lamps.box(0,0,0,1.147,.437,.232,orange,'alloy',.06)
  lamps.label('hoist',0,0,.119,.566,.278)
  for(const s of pair){
    lamps.box(.475*s,0,.115,.125,.321,.06,dark)
    lamps.box(.475*s,0,.157,.094,.281,.033,amber,'light')
  }
}

function duct(g,side) {
  const f=g.at(side*3.064,.38,-.194)
  const spoke=(r,y,theta)=>[r*Math.cos(theta),y,r*Math.sin(theta)]
  const N=40
  const lip=[
    [1.095,.342,trim],[1.223,.427,paint],[1.376,.397,orange],
    [1.451,.316,orange],[1.465,.188,shell],[1.455,-.153,dark],
    [1.423,-.282,orange],[1.383,-.335,shell],[1.233,-.383,zinc],
    [1.118,-.326,tires],[1.075,-.151,trim],[1.066,.109,tires]
  ]
  for(let i=0;i<N;i++){
    const theta=TAU*i/N, next=TAU*(i+1)/N
    for(let j=0;j<lip.length;j++){
      const [r,y,base]=lip[j], [r2,y2]=lip[(j+1)%lip.length]
      let col=(i%10===0||i%10===9)&&j<9?dark:base
      if(i%10===1&&j<8)col=stripe
      if((j===4||j===7)&&(i%20===3||i%20===4))col=orange
      f.face([spoke(r,y,theta),spoke(r,y,next),spoke(r2,y2,next),spoke(r2,y2,theta)],col)
    }
  }
  for(let i=0;i<8;i++){
    const h=f.at(0,0,0,i*PI/4)
    h.box(0,-.264,.665,.079,.126,.95,steel)
    h.box(0,-.337,.65,.028,.028,.71,zinc)
    h.box(0,.331,.677,.057,.067,.95,dark)
    h.box(0,-.383,1.299,.192,.086,.176,trim,'alloy',.026)
    h.rod([0,-.41,1.291],[0,-.451,1.291],.047,zinc,6,'alloy')
    h.box(0,.41,1.239,.122,.056,.224,dark)
    const cap=h.at(0,-.012,1.464)
    cap.box(0,0,0,.376,.25,.071,tires,'alloy',.031)
    cap.label('maintenance',0,0,.039,.317,.077)
    if(i%2===0) {
      cap.box(0,-.14,.038,.319,.042,.039,light,'light')
      g.shop.lights.push({p:cap.pt(0,-.146,.059),c:0xdeeaff,size:.71,alpha:.42})
    }
  }
  for(const [radius,y0,y1,color,r2=radius] of [
    [.302,-.327,.337,trim],[.326,-.366,-.27,tires],[.294,-.392,-.367,shell],
    [.276,-.398,-.392,orange],[.243,-.489,-.393,dark,.253],[.185,-.521,-.49,zinc],
    [.134,-.533,-.522,tires],[.076,-.538,-.534,light],[.285,.31,.523,orange,.152],
    [.149,.521,.548,trim,.125]
  ]) f.rod([0,y0,0],[0,y1,0],radius,color,16,color===light?'light':'alloy',true,r2)
  const end=f.at(1.447*side,.066,0,side*PI/2)
  const lamp=side===1?0x53f4bc:0xff3318
  end.box(0,0,0,.651,.298,.147,dark,'alloy',.056)
  end.box(0,0,.074,.372,.171,.092,tone(lamp,3.9),'light',.032)
  g.shop.lights.push({p:end.pt(0,0,.141),c:lamp,size:1.5,alpha:1.6})
  const wing=g.at(1.38*side,.403,-.142)
  wing.box(0,0,0,1.193,.461,1.166,trim,'alloy',.105)
  wing.box(0,.219,0,1.006,.161,1.114,shell,'alloy',.066)
  wing.box(0,-.224,0,.986,.188,.963,orange,'alloy',.06)
  wing.rod([-.373,-.093,0],[.373,-.093,0],.321,zinc,12,'alloy')
  for (const z of [-.558,.558]) {
    wing.rod([-.396,-.18,z],[.396,-.18,z],.092,zinc,8,'alloy')
    wing.rod([-.213,-.18,z],[.213,-.18,z],.107,tires,8,'alloy')
    wing.rod([-.124,-.18,z],[.124,-.18,z],.112,stripe,8,'alloy')
    g.tube([[1.069*side,.168,z*1.96],[1.164*side,.234,z*2.206],
      [1.777*side,.268,z*2.306],[2.245*side,.349,z*1.904]],.065,trim,6,'alloy')
  }
  for (const z of [-.538,.538])g.beam([.97*side,.65,z*2.39],[1.987*side,.44,z*1.676],.184,.205,orange)
}

function spine(g) {
  g.box(0,1.036,0,1.332,.249,2.722,steel,'alloy',.114)
  g.box(0,1.21,0,.793,.364,1.497,dark,'alloy',.154)
  for (const side of pair){
    const f=g.at(.717*side,.902,-.171)
    f.box(0,0,0,.625,.614,2.294,paint,'alloy',.171)
    f.box(0,0,1.102,.479,.459,.145,trim,'alloy',.057)
    for(let j=0;j<4;j++) f.box(0,-.144+j*.079,1.177,.385,.045,.035,tires)
    f.rod([0,0,-1.11],[0,0,-1.35],.252,dark,12,'alloy')
    f.rod([0,0,-1.354],[0,0,-1.441],.191,steel,12,'alloy')
    f.rod([0,0,-1.445],[0,0,-1.451],.152,tires,12,'alloy')
    f.at(side*.315,.083,-.55,side*PI/2).label('maintenance',0,0,0,.475,.12)
  }
  g.box(0,1.403,-.47,.476,.106,.297,tires,'alloy',.035)
  g.box(0,1.483,-.47,.409,.092,.218,amber,'light')
  g.shop.lights.push({p:g.pt(0,1.57,-.47),c:0xff8211,size:1.802,alpha:1.3,blink:1})
  g.rod([0,1.328,.163],[0,1.937,-.106],.03,trim,6,'alloy')
  g.rod([0,1.932,-.104],[0,2.252,-.251],.018,dark,6,'alloy')
}

export function buildShip(parent,kit) {
  const shop=new Workshop(kit.materials,kit.signs)
  const g=shop.frame('Mistral').at(0,2,0)
  loft(g)
  cockpit(g)
  doors(g)
  tail(g)
  underside(g)
  spine(g)
  duct(g,1)
  duct(g,-1)
  shop.finish(parent)
  for(const object of parent.children){
    object.position.y=-2
    object.name=object.name.replace('Outpost / ','')
    object.receiveShadow=object.castShadow=false
  }
  for(const light of shop.lights)light.p.y-=2
  return shop.lights
}

export function rotorGeometry(kit,parent){
  const shop=new Workshop(kit.materials,kit.signs)
  const g=shop.frame('Mistral / fan')
  for(let i=0;i<9;i++){
    const blade=g.at(0,0,0,TAU*i/9)
    const point=(r,t)=>[.179*Math.pow(r,2)+t*.159,.078*t,r]
    blade.face([point(.19,-1),point(.98,-1),point(.98,1),point(.19,1)],steel,'rotor')
    blade.face([point(.98,-1),point(1.047,-1),point(1.047,1),point(.98,1)],stripe,'rotor')
    blade.face([point(.26,-1.12),point(1.047,-1.12),point(1.047,-1),point(.26,-1)],paint,'rotor')
  }
  shop.finish(parent)
  const mesh=parent.children[0]
  mesh.name='Mistral / left impeller'
  mesh.receiveShadow=false
  mesh.position.set(-3.064,.38,-.194)
  const twin=mesh.clone()
  twin.position.x*= -1
  twin.name='Mistral / right impeller'
  parent.add(twin)
  return [mesh,twin]
}

export function basketGeometry(kit,parent) {
  const shop=new Workshop(kit.materials,kit.signs)
  const g=shop.frame('Mistral / spreader')
  g.box(0,.06,0,.56,.195,.204,orange,'alloy',.04)
  for(const s of pair){
    g.rod([s*.25,.049,0],[s*.57,-.23,0],.034,zinc,6,'alloy')
    g.rod([s*.258,.041,0],[s*.357,-.043,0],.046,dark,8,'alloy')
    g.rod([s*.508,-.177,0],[s*.588,-.244,0],.046,trim,8,'alloy')
    g.box(s*.591,-.225,0,.187,.114,.207,tires,'alloy',.026)
    g.box(s*.67,-.221,0,.061,.073,.138,amber,'light')
    const face=g.at(0,0,0,s===1?0:PI)
    for(const side of pair){
      face.rod([side*.197,.065,.097],[side*.197,.065,.107],.029,trim,8,'alloy')
      face.rod([side*.197,.065,.107],[side*.197,.065,.118],.017,zinc,6,'alloy')
      face.rod([side*.584,-.219,.096],[side*.584,-.219,.111],.023,zinc,6,'alloy')
      face.box(side*.197,-.001,.105,.052,.016,.009,tires)
    }
    g.rod([s*.163,-.237,0],[s*.441,-.237,0],.068,tires,10,'alloy')
    for(const x of [.168,.439])g.rod([s*(x-.009),-.237,0],[s*(x+.009),-.237,0],.071,zinc,10,'alloy')
    for(let i=0;i<6;i++){
      const at=.199+i*.041
      g.rod([s*(at-.004),-.237,0],[s*(at+.004),-.237,0],.071,dark,8,'alloy',false)
    }
  }
  g.rod([0,.11,0],[0,.264,0],.074,steel,6,'alloy')
  g.rod([0,.154,0],[0,.211,0],.081,tires,8,'alloy')
  g.rod([0,.23,0],[0,.251,0],.078,stripe,8,'alloy')
  g.box(0,-.237,0,1.135,.084,.126,stripe,'alloy',.029)
  g.at(0,-.237,0,0,PI/2).label('caution',0,0,.044,.239,.053)
  g.label('hoist',0,.064,.105,.229,.112)
  g.at(0,0,0,PI).label('hoist',0,.064,.105,.229,.112)
  shop.finish(parent)
  for (const item of parent.children){item.castShadow=item.receiveShadow=false}
}
