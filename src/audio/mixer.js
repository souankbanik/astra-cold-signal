import {clamp, damp, range} from '../game/math.js'
import {comms} from '../game/simulation.js'
import {asset} from '../assets.js'

const files='arc0 arc1 arc2 cast whiz clang chip confirm fracture hurt heart snow0 snow1 snow2 snow3 land slide suit lock release seal charging pulse hover ui secure wind lift'.split(' ')
const scores=['ice','contact','victory','defeat']
const lane=(context,volume,target)=>{
  const gain=context.createGain()
  gain.gain.value=volume
  gain.connect(target)
  return gain
}
function gainTo(bus,a,ts,duration=.055){
  if(bus)bus.gain.setTargetAtTime(a,ts,duration)
}

// Fetch compressed sound on demand. AudioContext creation stays synchronous
// with a pointer or key gesture, so sound works on first deployment.
export class Mixer {
  constructor(settings){
    this.settings=settings
    this.raw=new Map();this.bank=new Map()
    this.current='menu'
    this.n=0;this.lastFoot=0
    this.voiceUntil=-1
  }
  preload(){
    if(this.requested)return this.requested
    const queue=[...Object.keys(comms).map(k=>'radio-'+k),'ui','wind','arc0','lift',...files.filter(n=>!['ui','wind','arc0','lift'].includes(n)),...scores]
    const run=async()=>{
      while(queue.length){
        const name=queue.shift()
        try{
          const url=(scores.includes(name)?'/score/':'/sound/')+name.replace(/^radio-/,'')+'.ogg'
          const response=await fetch(asset(url))
          if(!response.ok)throw Error(response.status)
          this.raw.set(name,await response.arrayBuffer())
          if(this.ctx)await this.decode(name)
        } catch(err){console.warn('Audio clip unavailable',name,err.message)}
      }
    }
    this.requested=Promise.all(Array.from({length:4},run))
    return this.requested
  }
  async decode(name){
    const data=this.raw.get(name)
    if(!data||!this.ctx)return
    this.raw.delete(name)
    try{
      this.bank.set(name,await this.ctx.decodeAudioData(data))
      if(['ice','contact','lift','wind'].includes(name))this.loops()
    }catch(e){console.warn('Could not decode audio',name,e.message)}
  }
  enable(){
    if(this.disabled||!window.AudioContext)return
    try { this.startContext() }
    catch(e){
      this.disabled=true
      this.ctx?.close?.().catch(()=>{})
      this.ctx=null
      console.warn('Audio unavailable, continuing silently',e.message)
    }
  }
  startContext(){
    if(this.ctx){
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
      return
    }
    const c=this.ctx=new AudioContext({latencyHint:'interactive'})
    const limiter=c.createDynamicsCompressor()
    Object.assign(limiter.threshold,{value:-8})
    limiter.knee.value=10
    limiter.ratio.value=7
    limiter.attack.value=.004
    limiter.release.value=.22
    limiter.connect(c.destination)
    this.master=lane(c,0,limiter)
    this.music=lane(c,.6,this.master)
    this.dialog=lane(c,.9,this.master)
    this.sfx=lane(c,.9,this.master)
    this.air=lane(c,0,this.master)
    this.ambient=lane(c,.32,this.music)
    this.combat=lane(c,0,this.music)
    this.helicopter=lane(c,0,this.master)
    this.airPan=c.createStereoPanner()
    this.airPan.connect(this.helicopter)
    this.configure()
    const pending=Array.from(this.raw.keys())
    const pump=async()=>{while(pending.length)await this.decode(pending.shift())}
    this.ready=Promise.all([this.preload(),pump(),pump(),pump()])
    if(c.state==='suspended')c.resume().catch(()=>{})
  }
  configure() {
    if(!this.ctx)return
    const s=this.settings,t=this.ctx.currentTime
    gainTo(this.master,s.muted||document.hidden?0:s.volume,t)
    gainTo(this.dialog,s.voice,t)
    gainTo(this.music,s.music,t)
  }
  loops() {
    const c=this.ctx
    if(!c)return
    const loop=(name,bus,start)=>{
      const n=c.createBufferSource()
      n.buffer=this.bank.get(name)
      n.loop=true
      n.connect(bus);n.start(start)
      return n
    }
    if(!this.bed && this.bank.has('ice') && this.bank.has('contact')){
      const then=c.currentTime+.09
      this.bed=loop('ice',this.ambient,then)
      this.battle=loop('contact',this.combat,then)
    }
    if(!this.wind && this.bank.has('wind'))this.wind=loop('wind',this.air,c.currentTime+.05)
    if(!this.lift && this.bank.has('lift'))this.lift=loop('lift',this.airPan,c.currentTime+.03)
  }
  screen(next) {
    this.current=next
    if(!this.ctx)return
    const t=this.ctx.currentTime
    const play=next==='playing',menu=next==='menu',pause=next==='paused'
    if(!play){
      gainTo(this.ambient,menu?.68:pause?.31:next==='loading'?.58:0,t,.18)
      gainTo(this.combat,0,t,.18)
      gainTo(this.helicopter,0,t,.15)
      gainTo(this.air,menu?.054:.08,t,.14)
    }else{
      gainTo(this.air,.207,t,.34)
      this.tempo=0
      this.heart=0
    }
    gainTo(this.sfx,pause?.17:1,t,.12)
    if(['menu','loading','paused'].includes(next)){
      if(this.voice)this.voice.stop(t)
      this.voice=null;this.voiceUntil=-1
    }
    if(['menu','loading'].includes(next)&&this.stinger) {
      this.stinger.stop(t);this.stinger=null
    }
  }
  play(name,amount=1,speed=1,pan=0,bus=this.sfx,delay=0){
    if(!this.ctx||!this.bank.has(name)||this.settings.muted||amount<=.012)return null
    const c=this.ctx,n=c.createBufferSource()
    n.buffer=this.bank.get(name)
    n.playbackRate.value=speed
    const g=c.createGain();g.gain.value=amount
    n.connect(g)
    if(pan && Math.abs(pan)>.035){
      const stereo=c.createStereoPanner()
      stereo.pan.value=clamp(pan,-1,1)
      g.connect(stereo);stereo.connect(bus)
    }else g.connect(bus)
    n.start(c.currentTime+delay)
    return n
  }
  local(name,e,p,volume,random=.085){
    if(!e.point)return
    const dist=range(e.point,p)
    const pan=(Math.cos(p.yaw)*(e.point.x-p.x)-Math.sin(p.yaw)*(e.point.z-p.z))/Math.max(1,dist)
    const attenuation=1/(1+dist*.105+dist*dist*.005)
    return this.play(name,volume*attenuation,1+(Math.random()-.5)*random,pan*.88)
  }
  ui(name){
    if(this.ctx)this.play(name,name==='hover'?.18:.41,1,0,this.master)
  }
  event(e,p){
    if(!this.ctx)return
    const name=e.type
    const v=()=>.936+.128*Math.random()
    switch(name){
      case 'start': this.play('suit',.55);this.play('seal',.52,1,0,this.sfx,.28);break
      case 'radio': {
        this.voice?.stop(this.ctx.currentTime)
        this.voice=this.play('radio-'+e.id,.92,1,0,this.dialog)
        this.voiceUntil=this.ctx.currentTime+(this.voice?.buffer.duration??0)
        break
      }
      case 'fire':this.play('arc'+this.n++%3,.73,v(),.048);break
      case 'remoteFire':this.local('cast',{point:e.origin},p,e.friendly?.53:.83);break
      case 'remotePulse':this.local('pulse',e,p,.63);break
      case 'count':this.play(e.value?'ui':'secure',.45,e.value?1.1:1.35);break
      case 'spawn':this.play('seal',.51);break
      case 'eliminated':this.play('fracture',.48,.74);break
      case 'impact': {
        if(e.kind==='unit'){
          if(!e.hostile)this.play('confirm',.47,e.critical?1.17:.99)
          this.local('clang',e,p,.65)
        }else this.local(e.kind==='metal'?'clang':'chip',e,p,e.hostile?.61:.75)
        break
      }
      case 'kill':if(e.killer===p.id)this.play('fracture',.46,e.critical?1.1:.88);break
      case 'damage':this.play('hurt',.82,v());break
      case 'whiz':this.local('whiz',e,p,.33,.45);break
      case 'motion': this.local('snow'+((this.n+2)%4),e,p,.28,.15);break
      case 'footstep':
        this.lastFoot=(this.lastFoot+1)%4
        this.play('snow'+this.lastFoot,(.22+e.speed*.028)*e.power,v(),this.lastFoot%2?.18:-.18)
        break
      case 'jump':this.play('suit',.36,1.11);break
      case 'land':this.play('land',.52*e.power,v());break
      case 'slide':this.play('slide',.57,v());break
      case 'reload':this.play('lock',.44);this.play('suit',.29);break
      case 'cellOut':this.play('release',.44);this.play('charging',.28,1.33);break
      case 'cellIn':this.play('seal',.52);break
      case 'charged':this.play('ui',.45,1.05);break
      case 'secure':this.play('secure',.39);break
      case 'link':this.play('ui',.47,1.68);break
      case 'pulse':this.play('pulse',.96);break
      case 'finish': {
        this.screen('ending')
        this.stinger=this.play(e.win?'victory':'defeat',.82,1,0,this.music,.15)
        break
      }
    }
  }
  update(sim,dt,aircraft) {
    if(!this.ctx||this.current!=='playing')return
    const t=this.ctx.currentTime,p=sim.player
    const threatened=sim.enemies.some(e=>e.team!==p.team&&e.death<0&&e.shot<.88&&range(e,p)<20)
    const intensity=threatened||p.hurt<3.2||p.shot<2.8?1:.19
    this.tempo=damp(this.tempo,intensity,intensity>this.tempo?2.6:.67,dt)
    const voice=t<this.voiceUntil
    const base=voice?.37:.58
    gainTo(this.ambient,base*(1-this.tempo),t,.115)
    gainTo(this.combat,base*this.tempo,t,.115)
    gainTo(this.sfx,voice?.77:1,t,.093)
    if(p.health<36&&this.heart<t) {
      this.play('heart',.43)
      this.heart=t+.64+p.health*.006
    }
    if(aircraft?.visible){
      const pos=aircraft.position
      const dist=Math.hypot(pos.x-p.x,pos.y-1.6,pos.z-p.z)
      const amp=clamp((60-dist)/44)*.24+(sim.stage===2?.064:0)
      const pan=(Math.cos(p.yaw)*(pos.x-p.x)-Math.sin(p.yaw)*(pos.z-p.z))/Math.max(1,dist)
      this.airPan.pan.setTargetAtTime(clamp(pan,-1,1),t,.14)
      this.lift?.playbackRate.setTargetAtTime(1.13-dist*.003,t,.27)
      gainTo(this.helicopter,amp,t,.26)
    }else gainTo(this.helicopter,0,t,.27)
  }
}
