import { PI, tone } from './geometry.js'
import { groundFloor, buildingNames } from './facades.js'
import {
  black, rubber, steel, zinc, navy, chalk, panel, rust, orange, caution, powder,
  wall, lamp, beacon, railing, pipe, antenna
} from './details.js'

function skylight(g, width, top, canopy, side) {
  const base=3.484, height=top-base-.493, over=.346
  const count=Math.ceil(width/1.423), step=width/count
  const glass=tone(0x364b59,.76)
  const col=side?zinc:steel
  g.box(0,base-.142,.291,width+.108,.282,.714,rubber,'alloy',.049)
  g.box(0,base-.072,.541,width+.104,.087,.217,col,'detail')
  for(let i=0;i<count;i++) {
    const x=-width*.5+i*step
    const z0=.267,z1=z0+over
    const shade=.78+g.random()*.22
    g.face([[x,base,z0],[x+step,base,z0],[x+step,base+height,z1],[x,base+height,z1]],
      tone(glass,shade),'glass',[.51,.51,1,1])
    if (g.random()>.16) {
      const y=base+height*(.74+.10*g.random())
      const z=z0+over*((y-base)/height)+.014
      g.plate(x+step*.5,y,z,step*.83,.035,tone(i%3===0?0xa9c6d7:0xffce89,.58),'light')
    }
    // Dim layered reflections of the suspended interior ceiling.
    for(let j=0;j<3;j++) {
      const t=.62+j*.092
      g.plate(x+step*.5,base+t*height,z0+t*over+.012,step-.06,.02,tone(0x73899c,.62))
    }
  }
  for(let i=0;i<=count;i++) {
    const x=-width*.5+i*step
    g.beam([x,base-.03,.329],[x,base+height+.05,.329+over],.169,.096,rubber)
    if (i===0||i===count||i%3===0)
      g.beam([x,base-.076,.51],[x,base+height+.015,.51+over],.308,.142,canopy)
  }
  for(const s of [-1,1]) {
    g.box(s*width*.5,base+height*.5,.297,.14,height,.81,canopy,'alloy',.031)
  }
  g.box(0,top-.267,.356,width+.307,.531,1.376,canopy,'alloy',.072)
  g.box(0,top-.494,.858,width+.344,.065,.463,black,'detail')
  g.box(0,top-.073,.678,width+.379,.147,.965,powder,'snow',.047)
  g.box(0,3.222,.622,width+.533,.218,1.435,navy,'alloy',.034)
  g.box(0,3.323,1.17,width+.55,.057,.366,powder,'snow')
  railing(g.at(0,3.304,1.271),width+.4,.897,side?orange:caution)
  for(const s of [-1,1])
    railing(g.at(s*(width*.5+.19),3.304,.707,PI/2),1.132,.897,side?orange:caution)
  for(let i=0;i<4;i++) {
    const x=(i/3-.5)*(width-.263)
    g.beam([x,2.846,.024],[x,3.124,1.099],.131,.131,steel)
  }
}

function panels(g,width,top,col,ribbed) {
  const h=top-3.16
  const count=Math.ceil(width/(ribbed?1.546:2.392))
  const w=width/count
  for(let i=0;i<count;i++) {
    const x=(i+.5-count*.5)*w
    const tint=tone(col,.872+.148*g.random())
    g.box(x,3.129+h*.5,.022,w-.038,h-.091,.183,tint,'alloy',.019)
    if(ribbed) {
      for(let j=0;j<6;j++) g.box(x+(j-2.5)*w/6,3.119+h*.5,.119,.074,h-.171,.057,tint,'detail')
    } else {
      for(const s of [-1,1]) for(const y of [3.307,top-.232]) {
        g.plate(x+s*(w*.5-.123),y,.117,.042,.041,steel)
      }
    }
  }
  g.box(0,3.111,.073,width+.052,.091,.228,steel,'detail')
  g.box(0,top-.095,.057,width+.233,.147,.456,rubber,'alloy')
  g.box(0,top-.021,.08,width+.281,.083,.441,powder,'snow',.029)
}

function observation(g,item) {
  const {width:w,depth:d,height:h,variant:key}=item
  const lab=key==='lab', comms=key==='comms'
  const canopy=lab?chalk:comms?steel:orange
  const code=buildingNames[key][0]
  g.box(0,(h+3)/2,0,w-.18,h-3,d-.18,navy,'alloy')
  for(let i=0; i<4; i++) {
    const width=(i%2?d:w)-.034
    const f=wall(g,w,d,i)
    if(i===0 || i===3 && key==='ops' || i===1 && lab) {
      const left=i===0?1:-1, p=lab?2.288:2.667
      const win=width-p
      const side=f.at(left*(win*.5),0,0)
      skylight(f.at(-left*(p*.5),0,0),win-.12,h,canopy,lab)
      side.box(0,(h+3.11)*.5,.204,p-.076,h-3.136,.647,lab?orange:canopy,'alloy',.064)
      if (i===0) {
        side.label(code,0,(h+3.28)/2+.052,.536,p*.706,p*.745,chalk)
        if(key==='ops') side.label('word',0,3.607,.541,p*.54,p*.132,chalk)
      } else if(!lab) {
        side.label('mark',0,(h+3.28)/2+.052,.536,p*.608,p*.64,chalk)
      }
      side.plate(0,h-.356,.538,p-.223,.045,chalk)
      side.box(0,h-.041,.137,p+.025,.152,.914,powder,'snow',.034)
    } else {
      panels(f,width,h,lab?panel:steel,i===1)
      if(i===2 && !lab) {
        f.box(0,h-1.619,.155,width*.778,1.946,.223,navy,'alloy',.036)
        f.label('station',0,h-1.592,.273,width*.688,1.413)
        f.plate(0,h-2.482,.274,width*.683,.027,orange)
        lamp(f,0,h-.612,.245,1.187)
      } else {
        const n=Math.floor(width/2.17)
        for(let j=0;j<n;j++) {
          const x = (j-(n-1)*.5)*2.176
          f.box(x,h-1.59,.225,1.942,1.913,.478,navy,'alloy',.066)
          f.label('ventGrid',x,h-1.567,.471,1.789,1.552)
          f.box(x,h-.604,.273,2.066,.124,.741,powder,'snow',.032)
        }
        pipe(f,[-width*.477,3.832,.335],[width*.477,3.832,.335],.121,orange,5)
      }
    }
  }
  g.box(0,h-.016,0,w+.119,.192,d+.137,powder,'snow',.062)
  railing(g.at(0,h,-d*.5+.147),w-.22,.99,lab?steel:orange)
  railing(g.at(w*.5-.147,h,0,PI/2),d-.22,.99,lab?steel:orange)
  const roof=g.at(0,h,0)
  roof.box(w*.141,.477,-1.31,w*.491,1.055,2.378,steel,'alloy',.091)
  roof.box(w*.141,1.03,-1.31,w*.511,.169,2.531,powder,'snow',.053)
  roof.label('vent',w*.141,.607,-.115,w*.452,.459)
  if(!comms) {
    antenna(roof.at(-w*.302,0,-1.842,.398),lab?3.51:4.89,chalk,true)
    antenna(roof.at(-w*.359,0,-2.459,-.295),2.62,orange)
    beacon(roof,-w*.302,lab?3.415:4.772,-1.842,.87)
  }
  if(lab) {
    for(let i=0;i<3;i++)
      exhaust(roof.at(1.67+.8*i,0,-1.249),1.841,.245,i===0)
  }
}

function exhaust(g,height,radius,steam) {
  const r=radius, h=height
  g.rod([0,0,0],[0,h,0],r,zinc,12,'alloy')
  for (const y of [h*.28,h*.72,h*.91]) g.rod([0,y,0],[0,y+.077,0],r*1.07,rubber,12)
  g.rod([0,h-.285,0],[0,h-.017,0],r*1.009,orange,12,'detail',false)
  g.rod([0,h,0],[0,h+.049,0],r*1.168,steel,12)
  if(steam) g.shop.vents.push({p:g.pt(0,h,0), size:r*4.11})
}

function warehouse(g,item) {
  const {width:w, depth:d, height:h, variant:key}=item
  const plant=key==='power', code=buildingNames[key][0]
  g.box(0,(h+3.04)/2,0,w-.03,h-3.004,d-.03,navy,'alloy')
  for(let i=0; i<4; i++) {
    const width=(i%2?d:w)
    const f=wall(g,w,d,i)
    panels(f,width,h,plant?navy:panel,true)
    if(i===0) {
      f.box(1.25,h-.828,.266,width-2.791,1.32,.36,plant?orange:navy,'alloy',.057)
      f.label(i===0?buildingNames[key][1]:'station',1.241,h-.844,.459,width-3.873,.817)
      f.box(-width*.5+1.149,h-.841,.249,2.053,1.371,.273,navy,'alloy',.048)
      f.label(code,-width*.5+1.162,h-.858,.391,.978,1.014)
      f.box(0,h-.069,.317,width+.211,.146,.847,powder,'snow',.029)
      if(plant) f.box(0,3.166,.447,width+.193,.212,.935,rubber,'alloy',.023)
    } else {
      pipe(f,[-width*.481,h-.724,.33],[width*.481,h-.724,.33],.167,plant?orange:zinc,4)
      pipe(f,[-width*.481,h-1.126,.33],[width*.481,h-1.126,.33],.114,steel,4)
    }
  }
  g.box(0,h-.018,0,w+.211,.184,d+.271,powder,'snow',.041)
  const roof=g.at(0,h,0)
  railing(roof.at(0,0,d*.5-.113),w-.186,1.024,caution)
  railing(roof.at(w*.5-.112,0,0,PI/2),d-.198,1.024,caution)
  roof.box(0,.553,-.527,w*.461,1.16,3.14,steel,'alloy',.079)
  roof.box(0,1.129,-.527,w*.477,.126,3.25,powder,'snow',.044)
  roof.label('vent',0,.641,1.054,w*.403,.586)
  if(plant) {
    for(let i=0;i<2;i++) exhaust(roof.at((i-1)*1.13,1,-.286),i===0?3.439:2.837,.36,i===0)
    roof.box(2.674,.407,2.254,1.162,.811,2.141,navy,'alloy',.089)
    exhaust(roof.at(2.669,.739,2.749),3.652,.327,true)
    exhaust(roof.at(2.669,.741,1.814),2.949,.28,false)
    for(const s of [-1,1]) {
      const x=s*1.51
      roof.tube([[x*.48,.736,.91],[x,.741,1.867],[x,.653,2.163],[x,.425,2.38],[x,0,2.395]],
        .212,zinc,12,'alloy')
    }
    antenna(roof.at(-w*.39,0,-d*.355),3.92)
    beacon(roof,w*.471,1.01,d*.471,.94)
  } else antenna(roof.at(w*.38,0,1.35),4.55,orange,true)
}

function cryo(g,item) {
  const w=item.width,d=item.depth,roof=g.at(0,3.188,0)
  g.box(0,3.102,0,w+.339,.293,d+.339,steel,'alloy')
  g.box(0,3.219,0,w+.492,.135,d+.492,powder,'snow',.051)
  roof.box(0,1.028,-1.66,w-.162,2.195,4.051,navy,'alloy',.069)
  roof.box(0,2.107,-1.66,w-.052,.136,4.183,powder,'snow',.048)
  const back=roof.at(0,0,-3.72,PI)
  for(let i=0;i<5;i++) {
    back.label('ventGrid',(i-2)*2.087,1.089,0,1.864,1.452)
  }
  for(let i=0;i<4;i++) {
    const f=roof.at((i-1.5)*2.53,.019,1.657)
    const col=i===0?orange:panel
    f.rod([0,0,0],[0,2.362,0],1.057,col,20,'alloy')
    f.rod([0,2.362,0],[0,2.558,0],1.057,powder,20,'snow',true,.79)
    for(const y of [.267,.661,1.97,2.306])
      f.rod([0,y,0],[0,y+.083,0],1.099,steel,20)
    f.box(0,1.41,1.048,.89,.896,.095,rubber,'detail',.056)
    f.label('0'+(i+1),0,1.39,1.102,.626,.612)
    f.rod([0,2.555,0],[0,2.797,0],.346,zinc,12)
    f.tube([[0,2.769,0],[0,3.157,0],[0,3.327,-.136],[0,3.419,-.341],[0,3.43,-1.56],
      [0,3.36,-1.756],[0,3.156,-1.913],[0,2.118,-1.917]],.173,i%2?orange:steel,12,'alloy')
    if (i===2) exhaust(roof.at(2.55,2.031,-1.732),1.556,.341,true)
  }
  pipe(roof,[-5.192,.474,3.09],[5.192,.474,3.09],.165,orange,6)
  railing(roof.at(0,0,d*.5-.102),w,.998,caution)
  for (const s of [-1,1]) railing(roof.at(s*5.4,0,0,PI/2),d-.14,.998,caution)
}

function transfer(g,item) {
  const w=item.width, d=item.depth
  g.box(0,3.081,0,w+.248,.212,d+.237,navy,'alloy')
  g.box(0,3.184,0,w+.342,.155,d+.341,powder,'snow',.041)
  for(const s of [-1,1]) {
    const e=g.at(s*w*.48,3.134,0)
    e.box(0,.207,0,.144,.383,d,steel,'detail')
    for(let i=0;i<3;i++) e.box(0,.29,(i-1)*2.421,.247,.395,.097,orange,'detail')
    e.box(0,.41,0,.251,.062,d-.018,powder,'snow')
  }
}

export function building(g,item) {
  groundFloor(g,item)
  switch(item.variant) {
    case 'power': case 'cargo': warehouse(g,item); break
    case 'lab': case 'comms': case 'ops': observation(g,item); break
    case 'coolant': cryo(g,item); break
    case 'transfer': transfer(g,item); break
  }
}
