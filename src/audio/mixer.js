import {clamp, damp, range} from '../game/math.js'
import {comms} from '../game/rules.js'
import {gun} from '../game/weapons.js'
import {stormStrength} from '../game/signal.js'
import {VoicePool,battleGain,cutoff,earRange,panFor} from './voices.js'
import {asset} from '../assets.js'

// The same four close recordings serve the player and the spatial mix.
// One source per shot keeps the action and report locked together at 900 rpm.
const reports=['carbine','vector','lance','hammer']
const volume=[.91,.71,1.46,.84]
const files='tag crit resolve eject seat rack unholster swing strike tread0 tread1 tread2 sonar siren uplink whiz clang chip confirm fracture hurt heart snow0 snow1 snow2 snow3 land slide suit lock release seal charging pulse ui secure wind blizzard lift'.split(' ')
// Reuse short sampled cues across menus. Never route them through the muffled match bus.
const menuCues={
  hover:['kitTick',.06], adjust:['kitTick',.09],
  press:['kitLatch',.2], on:['kitLatch',.2], off:['kitTick',.18],
  open:['kitCloth',.22], back:['kitSling',.15],
  select:['kitTick',.15], save:['kitArc',.23],
  deploy:['kitRail',.29], pause:['kitSling',.23], resume:['kitVex',.19]
}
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
    this.lastRemoteFoot=0;this.lastFoot=0
    this.lastReport=reports.map(()=>-1)
    this.focusUntil=-1
    this.voiceUntil=-1
  }
  preload(){
    if(this.requested)return this.requested
    const queue=[...new Set([...Object.values(menuCues).map(c=>c[0]),...reports,'ui','ice','contact','wind','lift','radio-ready',...files,
      ...Object.keys(comms).map(k=>'radio-'+k),...scores])]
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
      if(this.pendingCue?.clip===name){
        if(performance.now()<this.pendingCue.until)this.pendingCue.play()
        this.pendingCue=null
      }
      if(['ice','contact','lift','wind','blizzard'].includes(name))this.loops()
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
    this.low=c.createBiquadFilter()
    this.low.type='lowpass'
    this.low.frequency.value=19000
    this.low.Q.value=-3
    this.low.connect(this.sfx)
    this.field=lane(c,.8,this.low)
    this.air=lane(c,0,this.low)
    this.gust=lane(c,0,this.low)
    this.pools=new Map([[this.master,4],[this.music,2],[this.dialog,1],[this.sfx,16],[this.field,12]]
      .map(([bus,count])=>[bus,new VoicePool(c,bus,count)]))
    this.guns=new VoicePool(c,this.field,3,true)
    this.duck=1
    this.tone=19000
    this.ambient=lane(c,.32,this.music)
    this.combat=lane(c,0,this.music)
    this.helicopter=lane(c,0,this.low)
    this.airPan=c.createStereoPanner()
    this.airPan.connect(this.helicopter)
    this.configure()
    this.screen(this.current)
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
    if(!this.blizzard && this.bank.has('blizzard'))this.blizzard=loop('blizzard',this.gust,c.currentTime+.05)
    if(!this.lift && this.bank.has('lift'))this.lift=loop('lift',this.airPan,c.currentTime+.03)
  }
  screen(next) {
    const previous=this.current
    this.current=next
    if(!this.ctx)return
    if(next!==previous){
      if(next==='paused')this.ui('pause')
      if(next==='playing'&&previous==='paused')this.ui('resume')
      if(next==='loading')this.ui('deploy')
    }
    const t=this.ctx.currentTime
    this.ambient.gain.cancelScheduledValues(t)
    const play=next==='playing',menu=next==='menu',pause=next==='paused'
    if(!play){
      this.guns.clear()
      this.lastReport.fill(-1)
      this.pools.get(this.field).clear()
      this.low.frequency.setTargetAtTime(19000,t,.08)
      this.tone=19000;this.focusUntil=-1
      gainTo(this.ambient,menu?.68:pause?.31:next==='loading'?.58:0,t,.18)
      gainTo(this.combat,0,t,.18)
      const cabin=menu||next==='network',ramp=next==='loading'
      gainTo(this.helicopter,ramp?.095:cabin?.035:0,t,.26)
      this.airPan.pan.setTargetAtTime(cabin?-.22:0,t,.19)
      gainTo(this.gust,0,t,.12)
      gainTo(this.air,ramp?.29:cabin?.109:.08,t,.32)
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
    if(next==='menu'||next==='loading')this.pools.get(this.sfx).clear()
    if(['menu','loading'].includes(next)&&this.stinger) {
      this.stinger.stop(t);this.stinger=null
    }
  }
  play(name,amount=1,speed=1,pan=0,bus=this.sfx,delay=0){
    if(!this.ctx||!this.bank.has(name)||this.settings.muted||amount<=.012)return null
    return this.pools.get(bus).trigger(this.bank.get(name),amount,speed,pan,delay)
  }
  local(name,e,p,volume,random=.085){
    if(!e.point)return
    const d=earRange(e.point,p)
    const gain=volume/(1+d*.15+d*d*.008)
    if(gain<.025)return
    return this.play(name,gain,1+(Math.random()-.5)*random,panFor(e.point,p,d)*.9,this.field)
  }
  remoteShot(e,p){
    const id=e.weapon??0
    const sample=this.bank.get(reports[id])
    if(!sample||this.settings.muted||!e.origin)return
    const d=earRange(e.origin,p)
    const gain=(e.friendly?.27:.5)*Math.min(1,volume[id])*battleGain(d)
    if(gain<.009)return
    const speed=.96+.06*Math.random()
    this.guns.trigger(sample,gain,speed,panFor(e.origin,p,d),0,gain,e.actor,cutoff(d))
  }
  focus(seconds){
    this.focusUntil=Math.max(this.ctx.currentTime+seconds,this.focusUntil)
  }
  staging(name,amount=.25,pan=0,rate=1){
    if(!this.ctx||this.settings.muted||!['loading','menu','network'].includes(this.current)&&!(name==='kitLatch'&&this.current==='playing'))return
    if(amount>.2&&this.current!=='playing'){
      const t=this.ctx.currentTime,g=this.ambient.gain
      g.cancelScheduledValues(t)
      g.setTargetAtTime(.33,t,.045)
      g.setTargetAtTime(this.current==='network'?0:.6,t+.31,.25)
    }
    this.play(name,amount,rate,pan)
  }
  ui(name){
    if(!this.ctx||this.settings.muted||document.hidden)return
    const [clip,gain]=menuCues[name]
    const now=this.ctx.currentTime
    const quiet=name==='hover'||name==='adjust'
    if(quiet&&now-(this.lastMenuSound??-1)<.095)return
    if(!quiet&&this.lastMenuCue==='save'&&now-this.lastMenuSound<.09)return
    if(name===this.lastMenuCue&&now-this.lastMenuSound<.055)return
    this.lastMenuSound=now
    this.lastMenuCue=name
    const play=()=>this.play(clip,gain,1,0,this.master)
    if(this.bank.has(clip))play()
    else if(!quiet)this.pendingCue={clip,play,until:performance.now()+180}
  }
  event(e,p){
    if(!this.ctx)return
    const name=e.type
    const v=()=>.92+.16*Math.random()
    switch(name){
      case 'start': this.play('suit',.55);this.play('seal',.52,1,0,this.sfx,.28);break
      case 'radio': {
        this.voice?.stop(this.ctx.currentTime)
        this.voice=this.play('radio-'+e.id,.92,1,0,this.dialog)
        this.voiceUntil=this.ctx.currentTime+(this.voice?.buffer.duration??0)
        break
      }
      case 'fire':{
        const id=e.weapon??p.weapon
        this.lastReport[id]=this.ctx.currentTime
        this.play(reports[id],volume[id],(id===2?.94:.978)+.044*Math.random())
        this.focus(id===2?.33:.18)
        break
      }
      case 'remoteFire':this.remoteShot(e,p);break
      case 'remotePulse':this.local('pulse',e,p,.63);break
      case 'count':this.play(e.value?'ui':'secure',.45,e.value?1.1:1.35);break
      case 'spawn':this.play('seal',.51);break
      case 'eliminated':this.play('fracture',.48,.74);break
      case 'impact': {
        if(e.kind==='unit'){
          if(e.hostile)this.local('clang',e,p,.21)
        }else this.local(e.kind==='metal'?'clang':'chip',e,p,e.hostile?.24:.57)
        break
      }
      case 'hit':{
        // Only the shooter's authoritative hit can confirm an elimination.
        // The shared kill feed, a predicted shot and a missed round cannot.
        if(e.kill){
          // Allow the initial crack through. If the server took longer than
          // this to confirm the kill, play the cue as soon as it arrives.
          const gap=e.weapon===2?.092:.043
          const age=this.ctx.currentTime-(this.lastReport[e.weapon]??-1)
          const delay=e.melee?gap:Math.max(0,gap-age)
          if(e.melee)this.play('strike',.68)
          this.play('resolve',e.weapon===2?.97:.78,e.critical?1.22:1,0,this.sfx,delay)
          this.focus(.49)
        }else this.play(e.melee?'strike':e.critical?'crit':'tag',e.melee?.8:.65,1,0,this.sfx,.012)
        break
      }
      case 'swap':this.play('unholster',.56,gun(p).pitch);break
      case 'swing':this.play('swing',.72,v());break
      case 'damage':this.play('hurt',.82,v());break
      case 'whiz':this.local('whiz',e,p,.33,.45);break
      case 'motion': this.local('snow'+(this.lastRemoteFoot++%4),e,p,.28,.15);break
      case 'footstep':
        this.lastFoot=(this.lastFoot+1)%12
        this.play('tread'+this.lastFoot%3,.36*e.power,v(),this.lastFoot%2?.16:-.16)
        this.play('snow'+this.lastFoot%4,(.12+e.speed*.014)*e.power,v(),this.lastFoot%2?.18:-.18)
        break
      case 'jump':this.play('suit',.36,1.11);break
      case 'land':this.play('land',.52*e.power,v());break
      case 'slide':this.play('slide',.57,v());break
      case 'reload':this.play('lock',.44);this.play('suit',.29);break
      case 'cellOut':this.play('eject',.53,gun(p).pitch);this.play('release',.25);break
      case 'cellIn':this.play('seat',.63,gun(p).pitch);this.play('seal',.26);break
      case 'rack':this.play('rack',.55,gun(p).pitch*(p.boost?1.23:1));break
      case 'charged':this.play('ui',.45,1.05);break
      case 'secure':this.play('secure',.39);break
      case 'link':this.play('ui',.47,1.68);break
      case 'pulse':this.play('pulse',.48);this.play('sonar',.51);this.focus(.51);break
      case 'whiteout':this.play('siren',.47);this.focus(.84);break
      case 'signal':this.play('uplink',.59,e.team===p.team?1:.71);this.focus(.57);break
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
    const focus=this.focusUntil>t
    const base=voice?.31:focus?.45:.58
    const duck=voice?.35:focus?.49:.83
    if(this.duck!==duck){
      gainTo(this.field,duck,t,duck<this.duck?.014:.16)
      this.duck=duck
    }
    const injured=p.health<36&&p.death<0
    const tone=injured?1150+p.health*43:19000
    if(this.tone!==tone){
      this.low.frequency.setTargetAtTime(tone,t,injured?.047:.18)
      this.tone=tone
    }
    const storm=stormStrength(sim),airLevel=voice?.48:focus?.74:1
    gainTo(this.air,(.164+.16*storm)*airLevel,t,.18)
    gainTo(this.gust,.46*storm*airLevel,t,.18)
    gainTo(this.ambient,base*(1-this.tempo),t,.115)
    gainTo(this.combat,base*this.tempo,t,.115)
    gainTo(this.sfx,voice?.77:1,t,.093)
    if(injured&&this.heart<t) {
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
      gainTo(this.helicopter,amp*(voice?.4:focus?.58:1),t,.26)
    }else gainTo(this.helicopter,0,t,.27)
  }
}
