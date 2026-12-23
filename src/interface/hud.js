import {asset} from '../assets.js'
import { Vector3 } from 'three'
import { clamp, PI2 } from '../game/math.js'
import { COOLDOWN, displayedCharge, playerHeight } from '../game/player.js'
import { gun, weapons, SIDEARM } from '../game/weapons.js'
import { DURATION, HOLD, inZone, objective, stormStrength } from '../game/signal.js'
import { TEAMS } from '../game/rules.js'
import { sight } from '../game/collision.js'
import {STREAK,INTERVAL,radarContact} from '../game/recon.js'
import { clock, format } from './menu.js'

const white='#f4f7f5', muted='#c1cfd5', amber='#ffc983', cyan='#79ebfb', red='#ff7967'
const navy='#071620', title='"Barlow Condensed",sans-serif', mono='"IBM Plex Mono",monospace'
const orange='#ff862d', cream='#efe8d9'
const teamNames=TEAMS.map(team=>team.toUpperCase())
// Group the lit and empty segments into two reusable paths. A blurred
// shadow per individual round otherwise costs up to 36 passes every frame.
const magazineTicks=weapons.map(({mag})=>{
  const tick=105/mag
  return Array.from({length:mag+1},(_,ammo)=>{
    const full=new Path2D(),empty=new Path2D()
    for(let i=0;i<mag;i++)(i<ammo?full:empty).rect(-104+i*tick,-6,tick-1,5)
    return {full,empty}
  })
})
const rad=Math.PI/180
const dirs=['N','NE','E','SE','S','SW','W','NW']
const project=new Vector3()
// A winged peak and a split descending chevron, always tinted from the local perspective.
const insignia=[
  new Path2D('M0 72L48 0H60L108 72H91L54 16L17 72Z M25 72L54 29L83 72H66L54 54L42 72Z M48 72L54 63L60 72Z'),
  new Path2D('M0 0L44 19V35L7 17Z M108 0L64 19V35L101 17Z M11 26L54 46L97 26L90 43L54 62L18 43Z M26 55L54 68L82 55L54 77Z M54 0L62 5L54 29L46 5Z')
]
const shield = new Path2D('M0 -8L7 -5.5V-1Q7 4 0 8Q-7 4 -7 -1V-5.5Z')
const spark = new Path2D('M3 -8L-2 -1L5 -2L-4 8L-1 1L-8 2Z')
const inset=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
function wash(c,x,y,w,h,opacity=.65,rev=false) {
  const g=c.createLinearGradient(x,0,x+w,0)
  g.addColorStop(rev?1:0,'rgba(2,10,16,'+opacity+')')
  g.addColorStop(rev?.48:.52,'rgba(2,10,16,'+opacity*.72+')')
  g.addColorStop(rev?0:1,'rgba(4,12,20,0)')
  inset(c,g,x,y,w,h)
}
function ring(c,x,y,r,start,end,color,width=2){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.arc(x,y,r,start,end);c.stroke()
}
function polygon(c,points,color,width=0) {
  c.beginPath();c.moveTo(...points[0])
  for(let i=1;i<points.length;i++)c.lineTo(...points[i])
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
  else{c.closePath();c.fillStyle=color;c.fill()}
}
function crest(c,team,color,x,y,width) {
  c.save()
  c.translate(x-width*.5,y-width/3)
  c.scale(width/108,width/108)
  c.fillStyle=color;c.fill(insignia[team]);c.restore()
}
function font(c,size,face=title,weight=700,tracking=.56) {
  c.font=weight+' '+size+'px '+face
  c.letterSpacing=tracking+'px'
  c.textBaseline='middle'
}
function text(c,str,x,y,size=16,color=white,align='left',tracking=.56,width=3000,weight=700){
  font(c,size,title,weight,tracking)
  c.textAlign=align
  c.fillStyle=color;c.fillText(str,Math.round(x),Math.round(y),width)
}
function code(c,str,x,y,size=12,color=white,align='left',tracking=.36,width=2500) {
  font(c,size,mono,500,tracking)
  c.textAlign=align
  c.fillStyle=color;c.fillText(str,Math.round(x),Math.round(y),width)
}
function outlined(c) {
  c.shadowColor='rgba(0,4,10,.93)';c.shadowOffsetY=1;c.shadowBlur=3.4
}
function badge(c,str,x,y,color=white,size=15,width=0){
  font(c,size,title,600,.95)
  const w=width||Math.ceil(c.measureText(str).width+19)
  const h=size+9
  inset(c,'rgba(3,13,19,.80)',Math.round(x-w*.5),Math.round(y-h*.5),w,h)
  text(c,str,x,y-1,size,color,'center',.95,w-6,600)
}
function heading(yaw){
  const bearing=(Math.round(-yaw/rad)%360+360)%360
  return dirs[Math.round(bearing/45)%8]
}
function locationName(p) {
  if(p.z>21)return 'LANDING ZONE'
  if(p.z>10)return p.x<0?'GENERATOR':'OPERATIONS'
  if(p.z>=0)return p.x<0?'ALPHA YARD':'EAST PASS'
  if(p.z>=-10)return p.x<0?'RESEARCH':'COOLANT'
  if(p.z<-19)return 'NORTH ARRAY'
  return p.x>0?'BRAVO YARD':'LOADING BAY'
}
const rows=(sim,team)=>sim.players.filter(p=>p.team===team).sort((a,b)=>
  (b.stats.score-a.stats.score)||(b.stats.kills-a.stats.kills)||(a.stats.deaths-b.stats.deaths)||(a.id-b.id))

// Bake the fixed geometry once. Rotation, camera cone and moving marks stay
// live. This also keeps line weights consistent while sprinting and aiming.
function makeRadar(world) {
  const atlas=document.createElement('canvas')
  const s=9
  atlas.width=atlas.height=72*s
  const c=atlas.getContext('2d')
  c.setTransform(s,0,0,s,atlas.width*.5,atlas.height*.5)
  const b=world.bounds
  inset(c,'#7290a222',b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ)
  for(let i=-36;i<=36;i+=6){
    inset(c,'#afc8cc27',i-.06,-36,.12,72)
    inset(c,'#afc8cc27',-36,i-.06,72,.12)
  }
  c.strokeStyle='#d5e6eb88';c.lineWidth=.23
  c.strokeRect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ)
  for(const b of world.boxes){
    const w=b.maxX-b.minX,h=b.maxZ-b.minZ
    inset(c,b.maxY>2.5?'#80949ebd':'#9ab2be6a',b.minX,b.minZ,w,h)
    c.strokeStyle=b.maxY>2.5?'#bdcdd5ad':'#bcd0d966';c.lineWidth=.16
    c.strokeRect(b.minX,b.minZ,w,h)
  }
  return atlas
}

export class Hud {
  constructor(canvas,settings,input){
    this.arsenal=new Image()
    this.arsenal.src=asset('/art/arsenal.webp')
    this.canvas=canvas
    this.c=canvas.getContext('2d')
    this.settings=settings
    this.input=input
    this.resize()
    this.reset()
  }
  reset(){
    this.input.trackRespawn?.(null)
    this.awards=[]
    this.protectedAt=-10
    this.feed=[]
    this.arcs=Array.from({length:4},()=>({t:-10,dir:0}))
    this.medal=null
    this.msg=null
    this.fps=0;this.n=0;this.elapsed=0
  }
  resize(){
    const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,2)
    this.canvas.width=Math.round(w*dpr)
    this.canvas.height=Math.round(h*dpr)
    const f=Math.max(.72,Math.min(w/1280,h/792))
    this.scale=f
    this.w=w/f;this.h=h/f
    this.small=this.h<690
    this.portrait=this.w<this.h
    this.narrow=this.w<835
    this.c.setTransform(f*dpr,0,0,f*dpr,0,0)
    this.c.lineJoin='round'
    this.pad=this.small||this.narrow?17:30
    this.mapSize=this.narrow?112:this.small?117:148
    this.mapBounds={x:this.pad*f,y:this.pad*f,w:this.mapSize*f,h:(this.mapSize+25)*f}
  }
  clear(){this.c.clearRect(0,0,this.w,this.h)}
  event(e,t) {
    if(e.type==='protected'){
      this.protectedAt=t
    }else if(e.type==='hit'||e.type==='spawn')this.protectedAt=-10
    if(e.type==='award'){
      this.awards.unshift({...e,t})
      this.awards.length=Math.min(3,this.awards.length)
    }else if(e.type==='kill'){
      this.feed.unshift({...e,t})
      this.feed.length=Math.min(4,this.feed.length)
      if((e.combo>=2||e.critical)&&e.killer===this.localId)this.medal={...e,t}
    }else if(e.type==='damage'){
      let slot=this.arcs[0]
      for(const a of this.arcs){
        if(Math.cos(e.dir-a.dir)>.94&&t-a.t<1){slot=a;break}
        if(a.t<slot.t)slot=a
      }
      slot.t=t;slot.dir=e.dir;slot.power=e.power??.7
    }else if(e.type==='pulse'){
      this.msg={t,text:e.count?e.count+' DISRUPTED':'PULSE FIRED'}
    }else if(e.type==='spawn'){
      this.msg=null
      for(const a of this.arcs)a.t=-10
    }
  }
  radar(sim,camera) {
    const {c,pad,mapSize:size}=this,p=sim.player
    if(this.mapWorld!==sim.world){
      this.mapWorld=sim.world
      this.map=makeRadar(sim.world)
    }
    const r=size/2,x=pad+r,y=pad+r,m=size/36
    c.save()
    c.translate(x,y)
    inset(c,'rgba(4,15,22,.85)',-r,-r,size,size)
    c.beginPath();c.rect(-r,-r,size,size);c.clip()
    // -Z is north, increasing yaw turns the camera left. Rotate the world
    // clockwise in screen space so the local marker always points straight up.
    c.save()
    c.rotate(p.yaw)
    c.scale(m,m)
    c.drawImage(this.map,-36-p.x,-36-p.z,72,72)
    const target=objective(sim)
    if(target){
      const tx=target.x-p.x,tz=target.z-p.z
      ring(c,tx,tz,3.1,0,PI2,cyan,.38)
      ring(c,tx,tz,1.4+Math.sin(sim.time*6)*.35,0,PI2,white,.48)
    }
    c.restore()
    const recon=sim.recon?.[p.team]
    const age=recon?Math.max(0,sim.time-recon.time):0
    const sweep=recon?clamp(age/1.15):(sim.time%2.6)/2.6
    c.globalAlpha=(recon?.94:.25)*(1-sweep)
    ring(c,0,0,r*sweep*1.5,0,PI2,cyan,recon?2.1:1.1)
    c.globalAlpha=1
    const cone=c.createRadialGradient(0,0,1,0,0,r*1.52)
    cone.addColorStop(0,'#b6eff44a');cone.addColorStop(1,'#b6eff407')
    const field=camera?Math.tan(camera.fov*rad/2)*camera.aspect:1.16
    polygon(c,[[0,0],[-r*field,-r],[r*field,-r]],cone)
    const storm=stormStrength(sim)
    if(storm>.02){
      c.globalAlpha=storm*(p.thermal?.14:.34)
      const phase=Math.floor(sim.time*16)
      for(let i=0;i<23;i++){
        inset(c,i%4?'#b7edff':'#050b18',((i*77+phase*111)%size)-r-25,((phase*29+i*i*13)%size)-r,33+(i*79)%83,i%6?.75:2.6)
      }
      c.globalAlpha=1
    }
    const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
    for(const e of sim.players){
      if(e.id===p.id||e.death>=0)continue
      const ally=e.team===p.team
      const live=ally||p.thermal||e.shot<=1.28||e.stun
      const fix=live?e:radarContact(recon,e)
      if(!fix)continue
      const dx=fix.x-p.x,dz=fix.z-p.z
      const u=(dx*cos-dz*sin)*m,v=(dx*sin+dz*cos)*m
      const radius=Math.max(Math.abs(u),Math.abs(v))
      const edge=radius>r-7,scale=edge?(r-7)/radius:1
      c.save()
      c.translate(u*scale,v*scale)
      if(!live){
        c.globalAlpha=1-.43*clamp(age/INTERVAL)
        const shape=edge?[[0,-4],[4.5,2],[-4.5,2],[0,-4]]:[[0,-5.5],[5.5,0],[0,5.5],[-5.5,0],[0,-5.5]]
        if(edge)c.rotate(Math.atan2(u,-v))
        polygon(c,shape,'#23151a')
        polygon(c,shape,red,2.25)
        if(age<.55)ring(c,0,0,6+age*13,0,PI2,red,1.3)
      }else if(edge){
        c.rotate(Math.atan2(u,-v))
        polygon(c,[[-4.5,2],[0,-4],[4.5,2]],ally?cyan:red)
      }else if(ally){
        c.rotate(p.yaw-e.yaw)
        polygon(c,[[0,-6],[5,5],[0,2.5],[-5,5]],cyan)
        c.strokeStyle='#062731';c.lineWidth=1;c.stroke()
      }else{
        polygon(c,[[0,-5],[5,0],[0,5],[-5,0]],p.thermal?'#ffaf42':'#ff5843')
        c.strokeStyle='#35150e';c.lineWidth=1;c.stroke()
        if(e.stun>0)ring(c,0,0,7,0,PI2,cyan,1.35)
        if(e.shot<.53){
          c.globalAlpha=clamp(1-e.shot/.53)
          ring(c,0,0,5+e.shot*11,0,PI2,red,1.4)
        }
      }
      c.restore()
    }
    polygon(c,[[0,-8],[6.3,7],[0,4.4],[-6.3,7]],white)
    c.strokeStyle='#092f3f';c.lineWidth=1.5;c.stroke()
    c.restore()
    c.save()
    c.lineWidth=1.2;c.strokeStyle='#e6eff789';c.strokeRect(pad,pad,size,size)
    for(const i of [-1,1])for(const j of [-1,1]){
      polygon(c,[[x+(r-9)*i,y+r*j],[x+r*i,y+r*j],[x+r*i,y+(r-9)*j]],'#e6f4f7e8',1.85)
    }
    const row=pad+size+2
    inset(c,'#051017dc',pad,row,size,22)
    text(c,locationName(p),pad+7,row+10,13.7,white,'left',.9,size-34,600)
    code(c,heading(p.yaw),pad+size-6,row+11,12,cyan,'right')
    this.mapBottom=row+22
    if(recon){
      // Use the existing radar footprint even on a short landscape screen.
      inset(c,navy,pad,pad,size,20)
      text(c,'RECON',pad+7,pad+9,13.5,cyan,'left',1.15)
      code(c,Math.max(0,Math.ceil(recon.until-sim.time))+'s',pad+size-6,pad+9,12,white,'right')
      inset(c,cyan,pad,pad+19,size*(1-clamp(age/INTERVAL)),1.7)
    }
    c.restore()
  }
  score(sim){
    const {c,w,pad,small,narrow}=this,p=sim.player
    const team=p.team, opposing=1-team
    const left=pad+this.mapSize+10
    const right=this.input.touchMode?Math.ceil((.035*innerWidth+48)*w/innerWidth):pad
    const half=Math.floor(Math.min(208,(w-left-right)*.5))
    const mid=clamp(w*.5,left+half,w-right-half)
    const short=half<148
    const h=short?51:small||narrow?40:45
    const center=short?34:46
    const y=pad+h/2
    c.save();c.translate(mid,y)
    for(let i=0;i<2;i++){
      const right=i===1, side=right?1:-1
      const t=right?opposing:team, color=right?red:cyan
      const len=half-center-6, pts=sim.score[t]
      c.save()
      c.scale(side,1)
      const bg=c.createLinearGradient(center,0,half,0)
      bg.addColorStop(0,right?'#411514e0':'#0b303fe0')
      bg.addColorStop(1,'#061118af')
      polygon(c,[[center+2,-h/2],[half,-h/2],[half-9,h/2-1],[center+2,h/2-1]],bg)
      inset(c,right?'#ff614c46':'#44d8ee46',center+2,h/2-3,len-5,3)
      inset(c,color,center+2,h/2-3,Math.max(1,(len-5)*clamp(pts/sim.goal)),3)
      c.restore()
      if(short){
        text(c,pts,side*(center+len*.5),-9,27,white,'center',.5,len-7)
        text(c,teamNames[t],side*(center+len*.5),11,14,color,'center',.89,len-11)
      }else{
        const showBadge=half>184
        text(c,pts,side*(center+26),-1,small?31:35,white,'center',.5,40)
        if(showBadge)crest(c,t,color,side*(half-24),-1,23)
        text(c,teamNames[t],side*(center+50),-1,16,color,right?'left':'right',1.25,half-center-(showBadge?91:63))
      }
    }
    inset(c,'#05131bea',-center,-h/2,center*2,h-1)
    code(c,clock(Math.ceil(Math.max(0,sim.remaining))),0,-8,short?16:20,sim.remaining<31?red:white,'center',.56,center*2-6)
    text(c,'GOAL '+sim.goal,0,10,short?12:13,muted,'center',1.25,center*2-6,600)
    this.scoreBottom=y+h/2
    this.scoreMid=mid
    c.restore()
  }
  feedList(sim){
    const {c,w,pad,small,narrow}=this,p=sim.player
    const touch=this.input.touchMode
    const crowded=w<1020
    const y0=touch||crowded?Math.max(this.scoreBottom+5,(.03*innerHeight+45)*this.h/innerHeight):pad
    const right=w-pad
    const maxRows=w<1150&&(sim.player.thermal||sim.signal?.end>sim.time||sim.player.boost)?0:small||narrow?2:4
    const size=small||narrow?15:16.5
    const lim=Math.min(narrow?109:128,(w-2*pad-this.mapSize-61)/2)
    const row=small?23:26
    c.save()
    font(c,size,title,600,.45)
    for(let i=0;i<Math.min(maxRows,this.feed.length);i++){
      const e=this.feed[i],age=sim.time-e.t
      if(age>4.7||age<0)continue
      const me=p.id===e.killer||p.id===e.victim
      const x=right+Math.max(0,1-age*7)*11*this.settings.motion
      const y=y0+i*row+row*.5
      const a=e.killerName||teamNames[e.killerTeam],b=e.victimName||teamNames[e.victimTeam]
      const aW=Math.min(lim,c.measureText(a).width),bW=Math.min(lim,c.measureText(b).width)
      const mark=x-bW-23
      c.globalAlpha=clamp((4.7-age)*2)*(me?1:.89)
      wash(c,x-aW-bW-78,y-row/2,aW+bW+78,row-2,me?.88:.71,true)
      if(me)inset(c,e.killer===p.id?cyan:red,x-2,y-row/2,2,row-2)
      c.save()
      outlined(c)
      text(c,a,mark-15,y-1,size,p.team===e.killerTeam?cyan:red,'right',.45,lim,600)
      text(c,b,x-9,y-1,size,p.team===e.victimTeam?cyan:red,'right',.45,lim,600)
      c.translate(mark,y-1)
      if(e.critical){
        ring(c,0,0,5,0,PI2,amber,1.5)
        for(let k=0;k<4;k++){inset(c,amber,-.7,3,1.4,5);c.rotate(Math.PI*.5)}
      }else{
        c.fillStyle=white;c.fill(spark)
      }
      c.restore()
    }
    c.restore()
    if(this.settings.showFps&&this.fps&&sim.time>1.5){
      if(small&&(sim.time<8||sim.player.death>=0))return
      const baseline=this.mapBottom+(sim.time<8||sim.player.death>=0?42:15)
      badge(c,this.fps+' FPS',pad+34,baseline,white,13,68)
    }
  }
  friends(sim,camera){
    if(sim.size===1||!camera)return
    const {c,w,h}=this,p=sim.player
    const labels=[]
    for(const e of sim.players){
      if(e.team!==p.team||e.id===p.id||e.death>=0)continue
      const head=e.pose?.head ?? {x:e.x,y:e.y+playerHeight(e),z:e.z}
      project.copy(head)
      project.y+=.29
      project.project(camera)
      if(project.z>1||project.z<0||Math.abs(project.y)>.91||Math.abs(project.x)>.98)continue
      const x=(project.x+1)*w*.5,y=(1-project.y)*h*.5
      if(y<this.scoreBottom+18||y<this.mapBottom+22&&x<this.mapSize+this.pad+46)continue
      const midDistance=Math.hypot(x-w*.5,y-h*.5)
      if(midDistance<32)continue
      const visible=sight(sim.world,camera.position,head)
      if(!visible&&midDistance<92)continue
      c.save()
      c.translate(Math.round(x),Math.round(y))
      c.globalAlpha=(visible?.97:.55)*clamp(midDistance/82,.36,1)
      outlined(c)
      polygon(c,[[-6,-8],[0,-4],[6,-8],[6,-4],[0,.7],[-6,-4]],cyan)
      if(visible&&midDistance>56&&!objective(sim)){
        const name=e.name
        font(c,15,title,600,.25)
        const len=Math.min(122,c.measureText(name).width+13)
        const nx=clamp(x,8+len/2,w-8-len/2)
        const overlap=labels.some(a=>Math.abs(y-a.y)<23&&Math.abs(nx-a.x)<(len+a.len)/2+4)
        if(!overlap){
          c.globalAlpha*=1-p.ads*.4
          inset(c,'#072431b5',nx-x-len*.5,-29,len,19)
          text(c,name,nx-x,-20,15,cyan,'center',.25,len-8,600)
          labels.push({x:nx,y,len})
        }
      }
      c.restore()
    }
  }

  signal(sim,camera){
    const {c,w,h,scoreBottom,scoreMid}=this,p=sim.player,s=sim.signal
    const left=s?s.end-sim.time:0,target=objective(sim)
    const storm=left>0
    if(!storm&&!p.thermal&&!p.boost)return
    const top=scoreBottom+7
    const span=Math.min(412,2*(Math.min(scoreMid-this.mapSize-this.pad-8,w-scoreMid-this.pad)))
    const compact=span<298||h<520
    const wide=span>=355
    const lockColor='#ff9d38'
    const hot=p.thermal>0
    const ready=storm&&!p.pulse&&p.scanStorm!==s.wave
    const alarm=left>DURATION-3.6
    const own=s?.holding===p.team,inside=target&&inZone(p,target)
    const occupied=target&&s.holding>=0
    const tone=target?(s.contested?amber:occupied&&!own?red:cyan):storm&&s.owner!==p.team?red:cyan
    let y=top
    c.save()
    if(storm||p.boost){
      const countdown=Math.ceil(storm?left:p.boost)
      const secured=storm&&s.owner>=0
      let status=secured?(s.owner===p.team?'RELAY SECURED   +3':'ENEMY RELAY   +3'):storm?'WHITEOUT':'SIGNAL OVERCLOCK'
      if(target){
        const action=s.contested?'CONTESTED':occupied?(own?'CAPTURING':'LOSING'):'HOLD  4s'
        status=(compact?'':(alarm?'': 'WHITEOUT   /   ')+target.name.toUpperCase()+'   /   ')+action
      }
      const panelH=compact?23:26
      if(alarm){
        const heading='COLD SIGNAL WHITEOUT'
        const note='SENSORS DISRUPTED'
        if(!wide){
          badge(c,heading,scoreMid,y+11,white,15,span)
          y+=23
        }
        badge(c,(wide?heading+'  —  ':'')+note,scoreMid,y+12,cyan,wide?17:14,span)
        y+=wide?28:24
      }
      const line=Math.min(span,compact?272:336)
      const x=scoreMid-line*.5
      inset(c,'#041520e6',x,y,line,panelH)
      inset(c,tone,x,y,3,panelH)
      text(c,status,x+10,y+panelH/2-1,compact?14:16,tone,'left',1.08,line-56,600)
      code(c,countdown+'s',x+line-9,y+panelH/2,13,white,'right',0)
      y+=panelH
      if(target){
        inset(c,'#113344e8',x,y,line,3)
        inset(c,tone,x,y,line*clamp(s.progress/HOLD),3)
        y+=5
      }
    }
    if(hot||p.boost&&storm||ready){
      let label=hot?'THERMAL    '+p.thermal.toFixed(1)+'s':ready?'PULSE READY — THERMAL SCAN':''
      if(ready&&!hot&&!compact)label=(this.input.touchMode?'':this.input.padPrevious.length?'LB   /   ':'Q   /   ')+label
      if(p.boost&&storm&&(!compact||!label))label+=(label?'   ·   ':'')+'OVERCLOCK   '+Math.ceil(p.boost)+'s'
      badge(c,label,scoreMid,y+13,hot?lockColor:white,14,Math.min(span,Math.ceil(label.length*8.2)+22))
      y+=27
    }
    if(camera&&hot){
      c.save()
      c.globalAlpha=clamp(p.thermal*4)
      outlined(c)
      for(const e of sim.players){
        if(e.death>=0||e.team===p.team)continue
        project.set(e.x,e.y+playerHeight(e)+.34,e.z).project(camera)
        if(project.z<0||project.z>1||Math.abs(project.x)>.98||Math.abs(project.y)>.92)continue
        const tx=(1+project.x)*w*.5,ty=(1-project.y)*h*.5
        if(ty<y+12&&Math.abs(tx-scoreMid)<span*.5+10||ty<this.mapBottom+18&&tx<this.mapSize+this.pad+12)continue
        const r=6+Math.sin(sim.time*8)*.9
        c.save()
        c.translate(tx,ty)
        polygon(c,[[0,-r],[r,0],[0,r],[-r,0],[0,-r]],lockColor,2.3)
        inset(c,'#fff6ce',-1.3,-1.3,2.6,2.6)
        c.restore()
      }
      c.restore()
    }
    if(camera&&target){
      const dx=target.x-p.x,dz=target.z-p.z
      const angle=Math.atan2(dx,-dz)+p.yaw
      const distance=Math.round(Math.hypot(dx,dz))
      project.set(target.x,2.9,target.z).project(camera)
      const off=project.z<0||project.z>1||Math.abs(project.x)>.91
      const side=Math.sin(angle)<0?-1:1
      let mx=off?w*.5+side*(w*.5-53):clamp((1+project.x)*w*.5,58,w-58)
      let my=off?h*.44:clamp((1-project.y)*h*.5,y+26,h-121)
      if(mx<this.pad+this.mapSize+65)my=Math.max(my,this.mapBottom+38)
      if(Math.abs(mx-w*.5)<94&&Math.abs(my-h*.5)<99)my=Math.max(y+20,h*.5-115)
      if(inside||Math.abs(mx-w*.5)<100&&Math.abs(my-h*.5)<79){
        mx=w*.5;my=Math.min(h-100,h*.5+122)
      }
      const label=inside?(s.contested?'CONTESTED':'HOLD  '+(HOLD-s.progress).toFixed(1)+'s'):distance+' M'
      c.translate(mx,my)
      if(!inside){
        c.save()
        if(off)c.rotate(side*Math.PI*.5)
        const r=11
        polygon(c,[[0,-r],[r,0],[0,r],[-r,0]],navy)
        polygon(c,[[0,-r],[r,0],[0,r],[-r,0],[0,-r]],tone,2)
        polygon(c,[[-4,3],[0,-4],[4,3]],tone)
        c.restore()
      }
      badge(c,label,0,inside?0:25,tone,15,inside?130:62)
    }
    c.restore()
  }

  vitals(sim) {
    const {c,w,h,pad,small,narrow}=this,p=sim.player
    const compact=small||narrow,bottom=h-pad
    const hpWidth=narrow?Math.min((w-pad*2)*.46,159):small?166:204
    const hp=p.health<30?red:white
    wash(c,0,bottom-66,hpWidth+pad+44,87,.68)
    wash(c,w-pad-265,bottom-72,pad+265,93,.68,true)
    c.save()
    outlined(c)
    crest(c,p.team,cyan,pad+15,bottom-36,30)
    text(c,p.name,pad+38,bottom-37,compact?16:18,white,'left',.78,hpWidth-76)
    text(c,Math.ceil(p.health),pad+hpWidth,bottom-37,22,hp,'right')
    const segment=(hpWidth+3)/5
    c.beginPath()
    for(let i=0;i<5;i++)c.rect(pad+i*segment,bottom-17,segment-3,7)
    c.fillStyle='#b4c2c34a';c.fill()
    c.beginPath()
    for(let i=0;i<5;i++)c.rect(pad+i*segment,bottom-17,(segment-3)*clamp(p.health/20-i),7)
    c.fillStyle=hp;c.fill()
    if(p.shield>0.001){
      c.save()
      c.translate(pad+9,bottom-70)
      wash(c,-10,-13,170,26,.72)
      c.strokeStyle=cyan;c.lineWidth=1.65;c.stroke(shield)
      text(c,'PROTECTED',16,-1,14.5,cyan)
      code(c,(Math.ceil(p.shield*10)*.1).toFixed(1)+'s',99,0,12,white)
      c.restore()
    }else if(p.streak>0){
      const lit=(p.streak-1)%STREAK+1,y=bottom-73
      const earned=lit===STREAK&&sim.recon?.[p.team]
      const tint=earned?cyan:amber
      wash(c,0,y-14,hpWidth+pad+20,24,.68)
      for(let i=0;i<STREAK;i++){
        const x=pad+i*11+1
        polygon(c,[[x,y+5],[x+4,y-5],[x+11,y-5],[x+7,y+5]],i<lit?tint:'#dbe9ed59')
      }
      text(c,p.streak+' STREAK',pad+43,y-1,14,white,'left',.75)
      if(earned)text(c,'RECON',pad+hpWidth,y-1,13,cyan,'right',.5)
    }
    const weapon=gun(p),right=w-pad,ammo=displayedCharge(p.ammo,p.reload,weapon.mag)
    const low=ammo<=Math.ceil(weapon.mag*.2)
    code(c,weapon.name.toUpperCase(),right,bottom-62,12,p.boost?cyan:white,'right',.7,117)
    text(c,String(ammo).padStart(2,'0'),right-49,bottom-34,compact?47:58,low?amber:white,'right',.5)
    inset(c,'#cedeecaa',right-44,bottom-50,1.5,36)
    font(c,28,'Arial',500,0)
    c.fillStyle=white;c.fillText('∞',right-4,bottom-26)
    const ticks=(magazineTicks[p.weapon]??magazineTicks[0])[clamp(ammo,0,weapon.mag)]
    c.save()
    c.translate(right,bottom)
    c.fillStyle='#dff1f745';c.fill(ticks.empty)
    c.fillStyle=low?amber:white;c.fill(ticks.full)
    c.restore()
    const qx=right-(compact?144:175),qy=bottom-32
    const ready=p.pulse<=0
    c.translate(qx,qy)
    const tint=ready?cyan:'#c7d4dd'
    ring(c,0,0,21,0,PI2,'#c9e0ec57',2.4)
    ring(c,0,0,21,-Math.PI*.5,-Math.PI*.5+PI2*(1-p.pulse/COOLDOWN),tint,2.4)
    if(ready)polygon(c,[[-15,0],[-7,0],[-4,-7],[0,9],[5,-12],[7,0],[15,0]],tint,2)
    else code(c,Math.ceil(p.pulse),0,0,15,white,'center')
    if(!this.input.touchMode)badge(c,this.input.padPrevious.length?'LB':'Q',0,29,white,13,26)
    c.restore()
    if(!this.input.touchMode&&!compact)code(c,'PULSE',qx-34,qy,11,ready?cyan:muted,'right')
  }
  reticle(sim) {
    const {c,w,h}=this,p=sim.player
    c.save()
    c.translate(w*.5,h*.5)
    const motion=this.settings.motion
    const recoil=motion*3.3*Math.exp(-(sim.localShotAge??p.shot)*26)
    const space=6+gun(p).spread*(5*p.move+1.18*p.bloom+7*Number(!p.grounded))*(1-p.crouch*.26)+recoil
    const ready=clamp(p.equip*2)*(p.reload||p.strike?.27:1)
    // Keep the centre point through sprint and the optical handoff.
    c.globalAlpha=clamp((.8-p.ads)*2)*ready*clamp((.92-p.sprint)*1.9)
    if(c.globalAlpha>0){
      for(let pass=0;pass<2;pass++){
        c.beginPath()
        for(let i=0;i<4;i++){
          if(pass)c.rect(space,-.91,7.2,1.82)
          else c.rect(space-.7,-1.64,8.6,3.28)
          c.rotate(Math.PI/2)
        }
        c.fillStyle=pass?white:'#06121dba';c.fill()
      }
    }
    c.globalAlpha=clamp((.93-p.ads)*4)*ready
    c.fillStyle=white;c.beginPath();c.arc(0,0,1.82,0,PI2);c.fill()
    c.strokeStyle='#041022ca';c.lineWidth=1.25;c.stroke()
    if(p.weapon===2&&p.delay>0&&!p.reload&&p.ammo>0&&p.ads>.7){
      // Paired bars close as the next round becomes available.
      const left=clamp(p.delay/(p.delay+p.shot))
      c.globalAlpha=clamp(left*8)
      for(const side of [-1,1]){
        const x=side*(5+left*16)
        inset(c,'#06121de0',x-4.5,35,9,4)
        inset(c,white,x-3.5,36,7,2)
      }
    }
    // Confirm scored damage only. Paired tips distinguish head hits by shape.
    const life=p.frag?.35:p.critical?.245:.17
    if(p.hit<life){
      c.globalAlpha=clamp((life-p.hit)/(.64*life))
      const burst=motion*(p.frag?8:5)*Math.exp(-p.hit*28)
      const d=(p.frag?9:6)+burst,len=p.frag?12:p.critical?9:7.5
      const width=p.frag?3.05:2.16
      c.rotate(Math.PI/4)
      c.beginPath()
      for(let i=0;i<4;i++){
        c.rect(d,-width/2,len,width)
        if(p.critical)c.rect(d+len+2.7,-width/2,4.4,width)
        c.rotate(Math.PI/2)
      }
      c.lineWidth=2.2;c.strokeStyle='#0a1218d9';c.stroke()
      c.fillStyle=p.frag?'#ff5941':p.critical?'#ffc363':white;c.fill()
      c.rotate(-Math.PI/4)
    }
    c.globalAlpha=1
    outlined(c)
    if(sim.time-this.protectedAt<.65){
      c.save()
      c.globalAlpha=clamp((.65-sim.time+this.protectedAt)*5)
      c.translate(0,-48)
      c.strokeStyle=cyan;c.lineWidth=2;c.stroke(shield)
      text(c,'PROTECTED',0,-19,13,cyan,'center',1.3)
      c.restore()
    }
    for(const arc of this.arcs){
      const age=sim.time-arc.t
      if(age>=1.1||age<0)continue
      const a=arc.dir+p.yaw-Math.PI*.5,r=83+6*clamp(1-age*6)*this.settings.motion
      c.globalAlpha=clamp((1.1-age)*1.6)
      const span=.19+.22*arc.power
      ring(c,0,0,r,a-span,a+span,'#ff3f34',2.1+4.2*arc.power)
      ring(c,0,0,r-4,a-.13,a+.13,'#ffe0cb',1.75)
    }
    c.globalAlpha=1
    if(p.reload>0){
      const y=57
      inset(c,'#162732ba',-47,y,94,3)
      inset(c,cyan,-47,y,p.reload*94,3)
      text(c,'RELOADING',0,y+17,13.5,white,'center',1.1,150,600)
    }else if(p.ammo<=Math.ceil(gun(p).mag*.2)&&!this.input.touchMode&&!p.strike&&!p.draw){
      badge(c,(this.input.padPrevious.length?'X':'R')+'   RELOAD',0,67,amber,14,97)
    }
    if(p.ammo===0&&p.reserve&&!p.draw&&!p.strike&&!this.input.touchMode){
      const button=this.input.padPrevious.length?'Y':p.weapon===SIDEARM?'1':'2'
      badge(c,button+'   SWAP     /     '+(this.input.padPrevious.length?'RB':'F')+'   MELEE',0,95,white,13,144)
    }
    if(p.stun>.001){
      badge(c,'DISRUPTED    '+(Math.ceil(p.stun*10)/10).toFixed(1)+'s',0,-69,amber,16)
    }else if(this.msg&&this.msg.text!=='PULSE FIRED'&&sim.time-this.msg.t<1.25){
      c.globalAlpha=clamp((1.25-(sim.time-this.msg.t))*3)
      badge(c,this.msg.text,0,-68,cyan,15)
    }
    for(const [i,entry] of this.awards.entries()){
      const age=sim.time-entry.t
      if(age>1.65||age<0)continue
      c.globalAlpha=clamp((1.65-age)*2.8)
      const small=this.small||this.narrow
      const kick=motion*Math.exp(-20*age)
      const x=Math.min(w*.13,109),y=-5-12*age*motion+i*(small?21:38)+4*kick
      text(c,'+'+entry.value,x,y,22+5*kick,amber)
      if(!this.narrow){
        text(c,entry.label.toUpperCase(),x+54,y,small?14:16,white,'left',.83,114)
        if(entry.target&&!small)code(c,entry.target,x+55,y+17,12,muted,'left',.25,116)
      }
    }
    c.restore()
  }
  medalFlash(sim){
    const {medal:m,w,h,c}=this
    if(!m||m.killer!==sim.player.id||sim.player.thermal||sim.signal?.end>sim.time||sim.player.boost)return
    const age=sim.time-m.t
    if(age<0||age>1.85)return
    const x=w*.5,y=Math.min(h*.5-127,this.scoreBottom+(this.narrow&&!this.small?112:61))
    if(y<this.scoreBottom+20)return
    const duration=clamp(age*14)*clamp((1.85-age)*2.6)
    const recoil=this.settings.motion*Math.max(0,1-age*6)
    c.save()
    c.translate(x,y-9*recoil)
    c.scale(1+recoil*.17,1+recoil*.17)
    c.globalAlpha=duration
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1)
      polygon(c,[[19,-4],[50,-12],[42,-3],[20,2]],'#c48143')
      polygon(c,[[18,4],[35,.5],[29,6],[15,10]],amber)
      c.restore()
    }
    const medal=[[0,-22],[19,-11],[19,8],[0,22],[-19,8],[-19,-11],[0,-22]]
    polygon(c,medal,'#15252df1');polygon(c,medal,amber,2)
    if(m.combo>=2)text(c,'×'+m.combo,0,-2,21,white,'center',0,30)
    else{
      ring(c,0,0,8,0,PI2,amber,1.85)
      for(let i=0;i<4;i++){inset(c,white,-1,5,2,8);c.rotate(Math.PI/2)}
      inset(c,amber,-1.5,-1.5,3,3)
    }
    const word=m.combo>=4?'MULTI KILL':m.combo===3?'TRIPLE KILL':m.combo===2?'DOUBLE KILL':'SENSOR BREAK'
    badge(c,word,0,35,amber,15)
    c.restore()
  }
  subtitles(sim){
    const {c,w,h,pad}=this,r=sim.radio
    if(!r||!this.settings.subtitles)return
    const age=sim.time+(sim.endTime??0)-r.time, fraction=clamp(age*6)*clamp((r.duration-age)*3)
    if(fraction<=0)return
    const compact=this.narrow
    const maxWidth=Math.min(w-(compact?2*pad:510),690)
    const size=this.small||compact?15:17
    c.save()
    c.globalAlpha=fraction
    font(c,size,'Barlow',500,.2)
    const lines=[]
    const first='Atlas   /   '
    let row=first
    for(const word of r.text.split(' ')){
      if(c.measureText(row+' '+word).width>maxWidth-25&&row){
        lines.push(row.trimEnd())
        row=''
      }
      row+=(row?' ':'')+word
    }
    lines.push(row)
    const y=h-(sim.player.death>=0?31:compact?111:this.small?36:54)-(lines.length-1)*22
    for(let i=0;i<lines.length;i++){
      const line=lines[i],span=c.measureText(line).width,x=(w-span)/2,top=y+22*i
      inset(c,'#03090dd9',x-11,top-13,span+22,26)
      c.textAlign='left';c.fillStyle=white
      if(i===0){
        const prefix=c.measureText(first).width
        font(c,size,'Barlow',700,.2);c.fillStyle=cyan;c.fillText(first,x,top)
        font(c,size,'Barlow',500,.2);c.fillStyle=white;c.fillText(line.substring(first.length),x+prefix+3,top)
      }else c.fillText(line,x,top)
    }
    c.restore()
  }
  pregame(sim) {
    const {c,w,h}=this
    c.save()
    c.translate(w*.5,h*.435)
    const secs=Math.ceil(sim.countdown)
    const t=sim.countdown-(secs-1)
    c.fillStyle='#07141ecf';c.beginPath();c.arc(0,0,40,0,PI2);c.fill()
    ring(c,0,0,39,0,PI2,'#adbcc765',2)
    ring(c,0,0,39,-Math.PI*.5,-Math.PI*.5+PI2*t,cyan,3)
    text(c,secs,0,-3,60,white,'center',0)
    outlined(c)
    text(c,'TEAM DEATHMATCH',0,66,25,white,'center',2.3)
    text(c,sim.size+' V '+sim.size+'   /   FIRST TO '+sim.goal,0,92,15,cyan,'center',1.37)
    c.restore()
  }
  respawn(sim){
    const {c,w,h,input,scale}=this,p=sim.player
    const time=Math.max(0,p.respawn),duration=Math.max(.001,p.death+time)
    const pad=input.padPrevious.length,touch=input.touchMode
    const {index,primary}=input.respawn||p
    const preset=this.settings.presets?.[index]
    const span=Math.min(612,w-34),right=span/2,left=-right,step=span/3
    const compact=h<540||span<490
    const header=compact?65:82,nav=touch?55:44,row=compact?86:111
    const top=header+nav,height=top+row
    const y=Math.round(Math.max(this.scoreBottom+10,Math.min(h*.66-height/2,h-height-64)))
    const remaining=clamp(time/duration)
    c.save()
    c.translate(w*.5,y)
    const shade=c.createLinearGradient(0,0,0,height)
    shade.addColorStop(0,'#091318f7')
    shade.addColorStop(1,'#0d1c22ea')
    c.shadowColor='#01060877';c.shadowBlur=22
    inset(c,shade,left,0,span,height)
    c.shadowBlur=0
    const cy=header/2-1
    inset(c,red,left,0,4,header-3)
    crest(c,1-p.team,red,left+37,cy,compact?30:37)
    inset(c,'#ffffff30',left+68,cy-19,1,38)
    code(c,'ELIMINATED BY',left+84,cy-15,12,muted,'left',1.4)
    text(c,p.attacker||teamNames[1-p.team],left+84,cy+8,compact?26:31,white,'left',.35,span-265)
    const radius=compact?23:29,cx=right-radius-18
    code(c,'RESPAWN',cx-radius-14,cy,13,cream,'right',1.25)
    ring(c,cx,cy,radius,0,PI2,'#ffffff2b',3)
    ring(c,cx,cy,radius,-PI2/4,PI2*(remaining-.25),orange,3)
    text(c,(Math.ceil(time*10)/10).toFixed(1),cx,cy,compact?22:27,white,'center',.4)
    inset(c,'#425052',left,header-3,span,3)
    inset(c,orange,left,header-3,span*(1-remaining),3)
    const mid=header+nav/2
    const label=preset?String(index+1).padStart(2,'0')+'   '+preset.name.toUpperCase():'CUSTOM PRIMARY'
    text(c,label,0,mid,20,cream,'center',1.3,span-160)
    for(const sign of [-1,1]){
      const x=sign*(right-19)
      polygon(c,[[x-sign*6,mid-7],[x,mid],[x-sign*6,mid+7]],orange,2.5)
      if(!touch)code(c,(pad?['LB','RB']:['Q','E'])[sign>0?1:0],x-sign*26,mid,14,white,'center')
    }
    const keys=pad?['←','↓','→']:['1','2','3']
    for(let i=0;i<3;i++){
      const picked=primary===i,x=(i-1)*step,a=x-step/2+2
      inset(c,picked?cream:'#17282df7',a,top,step-4,row-2)
      const width=Math.min(step-26,(row-37)*640/288),dh=width*288/640
      if(this.arsenal.naturalWidth){
        c.shadowColor='#0006';c.shadowBlur=5;c.shadowOffsetY=3
        c.drawImage(this.arsenal,0,i*288,640,288,x-width/2,top+(row-31-dh)/2,width,dh)
        c.shadowBlur=c.shadowOffsetY=0
      }
      const color=picked?navy:white
      if(picked){
        inset(c,orange,a,top,step-4,4)
        const u=a+step-20
        polygon(c,[[u-9,top+15],[u-5,top+19],[u+2,top+11]],navy,2.4)
      }
      if(!touch){
        inset(c,picked?navy:'#35494f',a+10,top+row-31,22,21)
        text(c,keys[i],a+21,top+row-21,16,white,'center')
      }
      text(c,weapons[i].name,x+(touch?0:9),top+row-20,compact?17:19,color,'center',.7,step-(touch?12:55))
    }
    input.choice={x:(w-span)*.5*scale,top:(y+header)*scale,y:(y+top)*scale,w:span*scale,h:row*scale}
    c.restore()
  }
  result(sim){
    const {c,w,h}=this,won=sim.status==='won',tie=sim.status==='draw'
    const t=(sim.endTime??0)
    const color=tie?white:won?cyan:red
    const team=sim.player.team,enemy=1-team
    c.save()
    const offset=this.settings.motion*clamp(1-t*3)
    c.translate(w*.5,h*.49+8*offset)
    const g=c.createLinearGradient(0,-184,0,184)
    g.addColorStop(0,'#04101c00');g.addColorStop(.23,'#04101cc4')
    g.addColorStop(.77,'#04101cc4');g.addColorStop(1,'#04101c00')
    inset(c,g,-w*.5,-184,w,368)
    code(c,sim.remaining<=.01?'TIME EXPIRED':'SCORE LIMIT REACHED',0,-80,14,white,'center',1.88)
    text(c,tie?'DRAW':won?'VICTORY':'DEFEAT',0,-24,94,color,'center',4.9,w-40,800)
    inset(c,color,-118,33,236,2)
    for(let i=0;i<2;i++){
      const side=i?1:-1,j=i?enemy:team,tint=i?red:cyan
      text(c,teamNames[j],side*100,65,17,tint,'center',1.4)
      text(c,sim.score[j],side*34,64,34,white,'center',.35)
    }
    c.restore()
  }

  // Draw one scoreboard panel. On narrow screens the same rows stack by team.
  teamBoard(sim,team,players,x,y,w,rowH){
    const {c}=this
    const ally=team===sim.player.team,tint=ally?cyan:red
    const compact=this.small||w<460
    const titleH=compact?51:67
    const capH=compact?26:31
    const rowY=titleH+capH
    const nameX=compact?38:49,statX=[.635,.78,.865,.95].map(u=>Math.round(w*u))
    c.save();c.translate(x,y)
    inset(c,'#06131aee',0,0,w,rowY+rowH*players.length)
    const g=c.createLinearGradient(0,0,w,0)
    g.addColorStop(0,ally?'#13586a':'#693633');g.addColorStop(1,ally?'#113644':'#391f24')
    inset(c,g,0,0,w,titleH)
    inset(c,tint,0,0,w,3)
    crest(c,team,tint,compact?29:37,titleH*.52,compact?33:42)
    text(c,teamNames[team],compact?56:72,titleH*.5,compact?25:32,white,'left',1.9)
    text(c,sim.score[team],w-17,titleH*.5,compact?35:47,tint,'right',.22)
    code(c,'PLAYER',nameX,titleH+capH*.5,compact?11.5:12,muted)
    for(const [i,k] of ['SCORE','K','D','A'].entries())code(c,k,statX[i],titleH+capH*.5,compact?11.5:12,muted,'center')
    for(const [index,p] of players.entries()){
      const me=p.id===sim.player.id,mid=rowY+(index+.5)*rowH
      const dead=p.death>=0
      const bot=p.bot
      const nameColor=me?navy:dead?'#b5bdc2':'#e7eef0'
      inset(c,me?cream:index%2?'#0e181adc':'#182425dc',0,mid-rowH/2,w,rowH-1)
      if(me)inset(c,orange,0,mid-rowH/2,5,rowH-1)
      code(c,String(index+1).padStart(2,'0'),nameX*.5,mid,12,me?navy:'#95a5ab','center')
      const display=me?'YOU':bot?'BOT':''
      const labelWidth=display?33:0
      const labelX=statX[0]-.105*w-labelWidth
      const nameLimit=labelX-nameX-9
      text(c,p.name,nameX,mid-1,compact?18:21,nameColor,'left',.36,nameLimit,me?700:600)
      if(display){
        inset(c,me?orange:'#34505f',labelX,mid-8,labelWidth,16)
        code(c,display,labelX+labelWidth*.5,mid,10.8,me?navy:'#d4e1e8','center',.28)
      }
      const stats=p.stats
      for(const [j,n] of [stats.score,stats.kills,stats.deaths,stats.assists].entries()){
        code(c,format(n||0),statX[j],mid,compact?13:15,j===0&&!me?tint:nameColor,'center',0,j===0?w*.16:w*.075)
      }
    }
    c.restore()
    return rowY+rowH*players.length
  }
  standings(sim){
    const {c,small}=this
    const narrow=this.w<670||(this.w<835&&this.h>620)
    const scale=Math.min(1,this.w/(narrow?385:740),this.h/(narrow?555:363))
    const w=this.w/scale,h=this.h/scale
    const gap=narrow?14:18
    const width=Math.min(1088,w-(narrow?30:small?108:120))
    const panelW=Math.floor(narrow?width:(width-gap)*.5)
    const short=small||panelW<460
    const a=rows(sim,sim.player.team),b=rows(sim,1-sim.player.team)
    const rowsTotal=narrow?a.length+b.length:Math.max(a.length,b.length)
    const extra=(short?77:98)*(narrow?2:1)+(narrow?gap:0)
    const topSize=short?77:103,last=short?34:49
    const available=Math.max(200,h-topSize-last-36)
    const row=Math.max(25,Math.min(short?39:48,Math.floor((available-extra)/Math.max(1,rowsTotal))))
    const boardH=extra+rowsTotal*row
    const startY=Math.round((h-boardH-topSize-last)*.5)
    const x=(w-width)*.5,y=startY+topSize
    c.save()
    c.scale(scale,scale)
    inset(c,'#010b13b8',0,0,w,h)
    const heading=short?32:43
    code(c,'KESTREL RIDGE    /    '+sim.size+'V'+sim.size,x,startY+13,short?12:14,orange,'left',1.4)
    text(c,'TEAM DEATHMATCH',x,y-heading*.85-5,heading,cream,'left',1.72,width*.67)
    code(c,clock(Math.ceil(Math.max(0,sim.remaining))),x+width,startY+14,short?16:20,white,'right')
    text(c,'FIRST TO '+sim.goal,x+width,y-24,short?16:21,muted,'right',1.4,width*.31)
    const firstH=this.teamBoard(sim,sim.player.team,a,x,y,panelW,row)
    this.teamBoard(sim,1-sim.player.team,b,narrow?x:x+panelW+gap,narrow?y+firstH+gap:y,panelW,row)
    const endY=y+boardH+23
    const subtitle=sim.online?'ROOM  '+(sim.roomCode||'—')+'   /   '+Math.round(sim.ping||0)+' MS':'SOLO    /    VS AI'
    code(c,subtitle,x,endY,short?11.5:13,muted,'left',.65,width*.61)
    const action=this.input.touchMode?'TAP TO CLOSE':this.input.padPrevious[8]?'RELEASE VIEW':'RELEASE TAB'
    code(c,action,x+width,endY,short?11.5:13,white,'right',.6,width*.35)
    c.restore()
  }
  render(sim,camera,dt) {
    if(!this.canvas.width)return
    this.clear()
    this.input.trackRespawn?.(sim.status==='playing'?sim.player:null)
    this.input.touch?.classList.toggle('respawning',sim.player.death>=0)
    this.localId=sim.player.id
    if(sim.time>.67&&dt<=.2){this.n++;this.elapsed+=dt}
    if(this.elapsed>=.54){this.fps=Math.round(this.n/this.elapsed);this.n=0;this.elapsed=0}
    if(sim.status!=='playing'){
      this.result(sim)
      this.subtitles(sim)
      return
    }
    if(this.input.scoreboard){
      this.standings(sim)
      return
    }
    this.radar(sim,camera)
    this.score(sim)
    this.feedList(sim)
    if(sim.countdown>0)this.pregame(sim)
    else if(sim.player.death>=0)this.respawn(sim)
    else{
      this.friends(sim,camera)
      this.signal(sim,camera)
      this.vitals(sim)
      this.reticle(sim)
      this.medalFlash(sim)
    }
    const hint=this.input.touchMode?'TAP MAP FOR SCORES':this.input.padPrevious.length?'VIEW   /   SCORES':'TAB   /   SCORES'
    if(sim.time<8||sim.player.death>=0)badge(this.c,hint,this.pad+this.mapSize*.5,this.mapBottom+15,white,12,this.mapSize)
    this.subtitles(sim)
    if(this.input.aimToggle&&!this.input.touchMode&&sim.player.death<0&&sim.player.ads>.8&&!this.input.scoreboard){
      const key=this.settings.aimToggle?(this.input.padPrevious.length?'LT':'RMB / X'):'X'
      badge(this.c,key+'   /   EXIT AIM',this.w*.5,this.h*.79,white,12,148)
    }
    if(this.input.dragMode&&!this.input.touchMode){
      const blocked=this.input.lockDenied
      badge(this.c,blocked?'CLICK TO RETRY MOUSE LOCK':'CLICK TO LOCK MOUSE',this.w*.5,this.h*.195,white,16,238)
      if(blocked)badge(this.c,'ALLOW POINTER LOCK   /   OR DRAG + G TO FIRE',this.w*.5,this.h*.195+28,muted,12,292)
    }
  }
}
