import { seededRandom, clamp, range, angle, at } from './math.js'
import { createPlayer, updatePlayer, eye, COOLDOWN, playerHeight } from './player.js'
import { botControls } from './team-ai.js'
import { Navigation } from './navigation.js'
import { sight, resolve, rayScene, normalAt, capsule, freeAt } from './collision.js'
import { TICK, COUNTDOWN, TIME_LIMIT, RESPAWN, emptyStats, rulesets, seatsFor, settingsFor } from './rules.js'
import { gun,damageAt,validPrimary } from './weapons.js'
import { newSignal,tickSignal,whiteoutScores,SCAN } from './signal.js'
import { present } from './events.js'
import {earnRecon,updateRecon} from './recon.js'
export {TICK, rulesets, comms} from './rules.js'

const bases=[
  [[0,26],[-3.9,25.7],[3.65,25],[-8.8,24.3]],
  [[3.85,-26.4],[-6.2,-23.6],[9.6,-26.6],[-11.4,-27.85]],
]
const fresh=(id,team)=>({id,team,x:bases[team][id%4][0],z:bases[team][id%4][1]})
const sharedNav = new WeakMap()

export function navigationFor(world){
  if(!sharedNav.has(world))sharedNav.set(world,new Navigation(world))
  return sharedNav.get(world)
}

export function makeFighter(seat,size){
  const start=fresh(seat.id%size,seat.team)
  return {
    ...seat,...createPlayer(start,seat.primary),variant:seat.id%2,
    stats:emptyStats(),life:1,death:-1,shield:0,respawn:0,stun:0,hitReact:99,
    streak:0,phase:0,attacker:'',yaw:seat.team?Math.PI:0,pitch:.042,
    touches:new Map(),ack:0,
  }
}

// Server and solo use the same fixed-step rules. A client supplies controls,
// never positions, hit confirmations, score totals, timers or team identities.
export class Simulation {
  constructor(world, options={}){
    this.world=world
    this.nav=options.nav||navigationFor(world)
    const size=options.size??4
    Object.assign(this,settingsFor(size,options))
    this.whiteoutScores=whiteoutScores(this.goal)
    this.rules=rulesets[this.difficulty]
    this.mode='tdm'
    this.online=!!options.online
    this.roomCode=options.code??null
    this.random=seededRandom(options.seed??Math.floor(Math.random()*2147483647))
    const seats=seatsFor(size,options.humans??[{id:0,primary:options.primary,name:options.name||'Rook'}])
    this.players=seats.map(seat=>makeFighter(seat,size))
    this.player=this.players[options.localId??0]
    this.enemies=this.players.filter(p=>p!==this.player)
    this.stats=this.player.stats
    this.events=[]
    this.stream=[]
    this.score=[0,0]
    this.signal=newSignal()
    this.recon=[null,null]
    this.time=0;this.frame=0
    this.countdown=COUNTDOWN
    this.remaining=TIME_LIMIT
    this.status='playing';this.winner=null
    this.current=null
    this.pulseTime=-90
    this.lastCall=-20
    this.lastLeader=-1
    this.radio=null
    this.history=[]
    this.lag=Array(size*2).fill(0)
    this.spawnPoints=world.spawns.concat(bases.flat().map(([x,z])=>({x,z})))
      .filter(s=>freeAt(world,s.x,s.z,.46))
    this.usedSpawns=new Map()
    this.emit('start')
    this.emit('count',{value:COUNTDOWN})
  }
  emit(type,data,actor=this.current) {
    const event={type,actor:actor?.id??-1,team:actor?.team??-1,...data}
    if(type==='footstep')event.point={x:actor.x,y:actor.y,z:actor.z}
    if(this.online)this.stream.push(event)
    else present(this,event)
  }
  announce(id,leader){
    this.lastCall=this.time
    this.emit('radio',{id,leader})
  }
  reward(p,value,label,target){
    p.stats.score+=value
    this.emit('award',{value,label,to:p.id,target},p)
  }
  finish(winner){
    if(this.winner!==null)return
    this.winner=winner
    this.status=winner===-1?'draw':winner===this.player.team?'won':'lost'
    this.emit('finish',{winner})
  }
  startLife(p,where) {
    const nearest=this.players.filter(e=>e.team!==p.team && e.death<0)
      .sort((a,b)=>range(where,a)-range(where,b))[0]
    const yaw=nearest?Math.atan2(where.x-nearest.x,where.z-nearest.z):Math.atan2(where.x,where.z)
    Object.assign(p,createPlayer(where,p.primary),{
      boost:p.boost,scanStorm:p.scanStorm,
      life:p.life+1,death:-1,shield:1.65,stun:0,respawn:0,hitReact:99,streak:0,
      phase:0,attacker:'',touches:new Map(),yaw,pitch:0,ack:0,
    })
    this.usedSpawns.set(where,this.time)
    this.emit('spawn',{to:p.id},p)
  }
  swapSeat(seat) {
    const p=this.players[seat.id]
    if(!p||p.team!==seat.team)throw Error('Invalid replacement')
    for(const other of this.players)other.touches.delete(seat.id)
    Object.assign(p,seat,{primary:validPrimary(seat.primary),stats:emptyStats(),scanStorm:0})
    this.startLife(p,this.selectSpawn(p))
    if(p===this.player)this.stats=p.stats
  }
  selectSpawn(p) {
    let best,high=-Infinity
    const alive=this.players.filter(e=>e!==p&&e.death<0)
    // Check both the current firing lane and where a moving opponent can
    // actually be when the player clears the spawn. Never project past cover.
    const threats=new Map()
    for(const e of alive){
      if(e.team===p.team)continue
      const from=eye(e)
      const next={x:e.x+e.vx*.72,y:from.y,z:e.z+e.vz*.72}
      const moving=Math.hypot(e.vx,e.vz)>1.5&&freeAt(this.world,next.x,next.z,.33)
        &&sight(this.world,{...from,y:.44},{...next,y:.44},.32)
      threats.set(e,{from,next:moving?next:null})
    }
    for(const point of this.spawnPoints) {
      let nearest=60,friend=60,exposed=0,blocked=false
      const view={...point,y:1.62}
      for(const e of alive){
        const distance=range(e,point)
        if(distance<2.15){blocked=true;break}
        if(e.team===p.team){friend=Math.min(friend,distance);continue}
        const {from,next}=threats.get(e)
        const approach=next?Math.min(distance,range(next,point)):distance
        nearest=Math.min(nearest,approach)
        if(distance<38&&sight(this.world,from,view)){
          const bearing=Math.atan2(e.x-point.x,e.z-point.z)
          exposed+=(Math.abs(angle(e.yaw-bearing))<1.14?48:19)+(e.shot<.65?11:0)
        }else if(next&&approach<24&&sight(this.world,next,view)){
          exposed+=17
        }
      }
      if(blocked)continue
      const ownSide=(p.team?-point.z:point.z)
      const recent=clamp((4-this.time+(this.usedSpawns.get(point)??-99))/4)
      const score=this.random()*5+Math.min(26,nearest)*1.34+Math.min(28,ownSide)*.16-
        Math.max(0,14-nearest)*8-Math.max(0,friend-9)*.33-exposed-recent*17
      if(score>high){high=score;best=point}
    }
    return best??this.world.start
  }
  eliminate(killer,victim,critical){
    const stats=killer.stats
    victim.death=0;victim.respawn=RESPAWN
    victim.health=0;victim.attacker=killer.name
    victim.stats.deaths++
    victim.vx=victim.vz=0
    victim.aim=victim.ads=victim.firing=victim.thermal=0
    killer.combo++;killer.comboTime=3.55
    killer.streak++
    stats.kills++
    stats.combo=Math.max(stats.combo,killer.streak)
    const count=++this.score[killer.team]
    for(const [id,time] of victim.touches){
      if(id===killer.id||this.time-time>6)continue
      const other=this.players[id]
      other.stats.assists++
      this.reward(other,50,'Assist')
    }
    victim.touches.clear()
    const label=critical?'Headshot':killer.combo>1?'Multi-kill':'Elimination'
    this.reward(killer,100+(critical?25:0)+clamp(killer.combo-1,0,4)*25,label,victim.name)
    this.emit('kill',{killer:killer.id,victim:victim.id,killerName:killer.name,victimName:victim.name,
      killerTeam:killer.team,victimTeam:victim.team,critical,combo:killer.combo,streak:killer.streak},killer)
    this.emit('eliminated',{to:victim.id,by:killer.name},victim)
    if(count>=this.goal){this.finish(killer.team);return}
    earnRecon(this,killer)
    const lead=this.score[0]===this.score[1]?-1:this.score[0]>this.score[1]?0:1
    if(count===this.goal-1)this.announce('last',killer.team)
    else if(count===this.goal/2&&lead===killer.team)this.announce('half',killer.team)
    else if(lead!==this.lastLeader&&this.time-this.lastCall>11)
      this.announce(lead===-1?'tie':'lead',lead)
    if(lead!==-1)this.lastLeader=lead
  }
  fire(p,origin,d) {
    p.stats.shots++
    const wall=rayScene(this.world,origin,d,115)
    let distance=wall.distance,target=null,critical=false,leg=false,protectedHit=false
    // To compensate for transit and interpolation only, rewind other players
    // a short bounded amount. Never rewind a respawn or a world collider.
    const delay=this.online&&!p.bot?Math.min(this.history.length,Math.round(clamp(this.lag[p.id],0,.16)/TICK)):0
    const history=delay?this.history[this.history.length-delay]:null
    for(const e of this.players){
      if(e.team===p.team||e.death>=0)continue
      const old=history?.[e.id]
      const q=old?.life===e.life&&old.death<0?old:e
      const hy=q.y+playerHeight(q)
      const hx=q.x-.047*Math.sin(q.yaw),hz=q.z-.047*Math.cos(q.yaw)
      const head=capsule(origin,d,hx,hz,hy-.068,hy+.071,.174)
      const body=Math.min(
        capsule(origin,d,q.x,q.z,q.y+Math.min(.91,(hy-q.y)*.54),hy-.301,.292),
        capsule(origin,d,q.x,q.z,q.y+.215,q.y+Math.min(.9,(hy-q.y)*.55),.23))
      const t=Math.min(head,body)
      if(t<distance){
        // Keep spawn protection transparent to other shots, but explain
        // why a clean hit on a newly spawned opponent did no damage.
        if(e.shield>0){protectedHit=true;continue}
        target=e;distance=t
        const impactY=origin.y+d.y*t
        // Overlapping capsule caps alone must not turn a sliding chest
        // into a headshot. Prefer the head only up near the jaw.
        critical=head<wall.distance && (head<=body||head<body+.115&&impactY>=hy-.158)
        // Use the stance and elevation from the same frame as the hit.
        leg=impactY<q.y+(hy-q.y)*.49
      }
    }
    const point=at(origin,d,distance)
    this.emit('fire',{origin,d,point,weapon:p.weapon,serial:p.stats.shots,life:p.life},p)
    if(target){
      p.stats.hits++
      this.damage(p,target,origin,point,damageAt(gun(p),critical,distance,leg),critical)
    }else if(protectedHit){
      this.emit('protected',{to:p.id},p)
    }else if(wall.box||wall.ground){
      this.emit('impact',{point,kind:wall.box?.surface??'snow',normal:normalAt(point,wall.box)},p)
    }
  }
  melee(p){
    const origin=eye(p)
    let best=2.12, victim, point
    for(const q of this.players){
      if(q.team===p.team||q.death>=0||q.shield>0)continue
      const body=eye(q)
      body.y-=.31
      const dx=body.x-origin.x,dz=body.z-origin.z
      const d=Math.hypot(dx,dz,body.y-origin.y)
      if(d>best||-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)<Math.hypot(dx,dz)*.56)continue
      if(!sight(this.world,origin,body))continue
      victim=q;point=body;best=d
    }
    if(victim)this.damage(p,victim,origin,point,100,false,true)
  }
  damage(p,q,origin,point,amount,critical,melee=false){
    p.stats.damage+=Math.min(q.health,amount)
    if(critical)p.stats.critical++
    q.health=Math.max(0,q.health-amount)
    q.hurt=0;q.hitReact=0
    q.impactPower=clamp(amount/58,.25,1)
    q.impactDir=Math.atan2(origin.x-q.x,q.z-origin.z)
    q.touches.set(p.id,this.time)
    p.hit=0;p.critical=critical;p.frag=q.health===0;p.deal=amount
    this.emit('impact',{point,kind:'unit',melee,critical,kill:p.frag},p)
    this.emit('hit',{to:p.id,critical,melee,kill:p.frag,weapon:melee?null:p.weapon},p)
    this.emit('damage',{point:origin,to:q.id,dir:q.impactDir,power:q.impactPower},q)
    if(p.frag)this.eliminate(p,q,critical)
  }
  overload(p) {
    p.thermal=SCAN
    p.scanStorm=this.signal.wave
    p.pulse=COOLDOWN
    p.shield=0
    let count=0
    for(const e of this.players)if(e.team!==p.team&&e.death<0&&!e.shield&&range(e,p)<10&&sight(this.world,eye(p),eye(e))){
      e.stun=1.5;e.hitReact=0;count++
    }
    this.emit('pulse',{point:eye(p),count},p)
  }
  // 'controls' is keyed by seat ID for rooms. A single control object can be
  // supplied by solo play. The authority runs the same rule set for both.
  tick(controls={}) {
    if(this.winner!==null)return
    this.frame++
    this.time=this.frame*TICK
    const before=Math.ceil(this.countdown)
    this.countdown=Math.max(0,COUNTDOWN-this.time)
    this.remaining=Math.max(0,TIME_LIMIT-Math.max(0,this.time-COUNTDOWN))
    if(this.remaining<=0){
      this.finish(this.score[0]===this.score[1]?-1:this.score[0]>this.score[1]?0:1)
      return
    }
    if(Math.ceil(this.countdown)!==before) {
      this.emit('count',{value:Math.ceil(this.countdown)})
      if(!this.countdown)this.announce('ready')
    }
    if(this.frame===(TIME_LIMIT-60+COUNTDOWN)/TICK)this.announce('minute')
    const n=this.players.length
    for(let i=0;i<n;i++){
      const p=this.players[(i+this.frame)%n]
      this.current=p
      p.hitReact+=TICK
      if(p.death>=0){
        const choice=Array.isArray(controls)?controls[p.id]:p===this.player?controls:null
        if(!p.bot&&choice&&(choice.life==null||choice.life===p.life)){
          if(choice.load1)p.primary=0
          if(choice.load2)p.primary=1
          if(choice.load3)p.primary=2
        }
        p.boost=p.boost>TICK+1e-7?p.boost-TICK:0
        p.death+=TICK;p.shot+=TICK;p.hurt+=TICK
        p.respawn=Math.max(0,RESPAWN-p.death)
        if(p.respawn<1e-6)this.startLife(p,this.selectSpawn(p))
        continue
      }
      let input={}
      if(!p.bot){
        input=Array.isArray(controls)?(controls[p.id]||{}):p===this.player?controls:{}
        if(input.life!=null&&input.life!==p.life)input={}
        if(Number.isFinite(input.yaw))p.yaw=angle(input.yaw)
        if(Number.isFinite(input.pitch))p.pitch=clamp(input.pitch,-1.51,1.49)
        if(input.seq!=null)p.ack=input.seq
      }
      if(this.countdown>0) {
        p.equip=Math.min(1,this.time/.57)
        continue
      }
      if(p.bot)input=botControls(this,p,TICK)
      updatePlayer(this,p,input,TICK)
      if(this.winner!==null)break
    }
    this.current=null
    if(this.winner===null){tickSignal(this);updateRecon(this)}
    if(this.online) {
      this.history.push(this.players.map(({x,y,z,crouch,slide,yaw,life,death})=>({x,y,z,crouch,slide,yaw,life,death})))
      if(this.history.length>12)this.history.shift()
    }
    // Player bodies cannot block a teammate's route out of spawn.
    for(const p of this.players) if(p.death<0)for(const other of this.players){
      if(other.id<=p.id||other.death>=0||other.team===p.team||Math.abs(p.y-other.y)>.81)continue
      const d=range(p,other)
      if(d>=.616)continue
      const f=(.616-d)*.5/Math.max(.001,d)
      const x=(p.x-other.x||.001)*f,z=(p.z-other.z)*f
      p.x+=x;p.z+=z;other.x-=x;other.z-=z
      resolve(this.world,p,.327,p.y)
      resolve(this.world,other,.327,other.y)
    }
  }
}
