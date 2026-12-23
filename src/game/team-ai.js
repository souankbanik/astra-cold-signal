import { angle, clamp, range, seededRandom } from './math.js'
import { objective,stormStrength } from './signal.js'
import { eye } from './player.js'
import { freeAt, sight } from './collision.js'
import {lowCover} from './traversal.js'
import {gun} from './weapons.js'

// Decisions go through the same controls as a human. Only the simulation
// owns movement, equipment, damage, tags and the score. Each life gets its
// own random sequence, so rendering or packet rates cannot affect decisions.
const minds = new WeakMap()
const squads = new WeakMap()
const skills = [
  { reaction: .88, tracking: 5.4, turn: 3.3, spread: .11, burst: .5, rest: .7, vision: 19, pulse: .12 },
  { reaction: .65, tracking: 7.1, turn: 4.2, spread: .085, burst: .66, rest: .56, vision: 22, pulse: .23 },
  { reaction: .37, tracking: 8.9, turn: 5.2, spread: .05, burst: .86, rest: .4, vision: 26, pulse: .42 },
]
const to = (a,b) => Math.atan2(a.x-b.x, a.z-b.z)
const live = p => p.death<0 && p.health>0
const sign = random => random()<.5?-1:1
const at = (p,y) => ({x:p.x,y,z:p.z})

function spawn(sim,p) {
  const random=seededRandom((sim.random()*4294967296)>>>0)
  const team=sim.players.filter(o=>o.team===p.team).sort((a,b)=>a.x-b.x||a.id-b.id)
  const rank=team.indexOf(p)
  const lane=team.length===1 ? 0 : 2*rank/(team.length-1)-1
  const mind={
    sim,life:p.life,team:p.team,random,skill:skills[sim.difficulty]||skills[1],
    lane,heading:p.z>0?-1:1,range:p.primary===1?4.8+random()*3:p.primary===2?16+random()*4:9+random()*6,
    shortcutAt:0,landing:null,
    target:null,visible:false,last:null,heard:null,nextSense:0,
    ready:0,aimAt:null,biasX:0,biasY:0,nextAim:0,look:p.yaw,pitch:0,
    burstEnd:0,nextBurst:0,nextCall:0,nextPulse:0,
    path:[],goal:null,kind:'',reconsider:0,opening:true,avoid:sign(random),
    side:sign(random),weave:0,sideSpeed:0,
    cover:null,rest:0,seek:0,peek:0,duck:0,
    lastX:p.x,lastZ:p.z,check:sim.time+.75,recover:0,nextSlide:sim.time+2+random()*3,
  }
  if(!squads.has(sim))squads.set(sim,[null,null])
  minds.set(p,mind)
  return mind
}

// A last sighting or sound is a position at a particular instant. Never
// follow hidden actors using their current position or velocity.
function remember(m,point,time,error=0) {
  return {x:point.x+(m.random()-.5)*error,z:point.z+(m.random()-.5)*error,time}
}
function perceive(sim,p,m) {
  const now=sim.time, r=m.random, skill=m.skill, origin=eye(p)
  const shared=squads.get(sim)
  m.nextSense=now+.069+r()*.051
  let seen=null, point=null, score=Infinity, heard=null, volume=0, near=0
  for(const q of sim.players) {
    if(q.team===p.team || !live(q))continue
    const d=range(p,q)
    if(d>(p.thermal>0?32:(skill.vision+(p.primary===2?5:0))*(1-.52*stormStrength(sim))))continue
    const fov=Math.abs(angle(to(p,q)-p.yaw))
    const sound=q.shot<.18?18:q.sprint>.65&&q.move>.3&&q.grounded?7:0
    if(sound-d>volume){heard=q;volume=sound-d}
    if(!p.thermal&&fov>1.18+(d<5?.35:0))continue
    const head=eye(q), chest=at(q,head.y-.44+.15*q.crouch)
    const spot=sight(sim.world,origin,chest)?chest:sight(sim.world,origin,head)?head:null
    if(!spot)continue
    if(d<9.2 && !q.shield)near++
    const weight=d+fov*5+(q.shield>0?16:0)-(q.id===m.target?5:0)-(q.shot<.3?2.4:0)
    if(weight<score){score=weight;seen=q;point=spot}
  }
  const scan=sim.recon?.[p.team]
  if(scan&&scan.time!==m.lastScan&&now>=scan.time+skill.reaction){
    m.lastScan=scan.time
    // The same old radar fix as the human player gets, never a live target.
    let closest=18
    for(const fix of scan.contacts){
      const distance=range(fix,p)
      if(distance>=closest)continue
      closest=distance
      m.heard=remember(m,fix,scan.time)
    }
  }
  if(heard)m.heard=remember(m,heard,now,2.9)
  if(p.hurt<.115 && Number.isFinite(p.impactDir)){
    // The same directional indicator the HUD gives the human player.
    const az=p.impactDir+(r()-.5)*.38
    m.heard={x:p.x+Math.sin(az)*7,z:p.z-Math.cos(az)*7,time:now}
  }
  m.visible=!!seen
  m.near=near
  if(!seen) {
    if(m.last && now-m.last.time>.43)m.target=null
    return
  }
  if(m.target!==seen.id || m.targetLife!==seen.life){
    m.ready=now+skill.reaction*(.8+.47*r())+(p.primary===2?.18:0)
    m.target=seen.id
    m.targetLife=seen.life
    m.burstEnd=m.nextAim=0
  }
  m.last=remember(m,point,now)
  m.aimAt=point
  m.protected=seen.shield>0
  if(now>=m.nextCall) {
    shared[p.team]={...remember(m,point,now,2),sender:p.id}
    m.nextCall=now+1.65+r()
  }
}

function changePath(sim,p,m,kind,point,seconds) {
  m.path=sim.nav.route(p,point)
  m.goal=point
  m.kind=kind
  m.reconsider=sim.time+seconds
}
function clearPath(m){
  m.path.length=0
  m.kind=''
  m.goal=null
  m.reconsider=0
}
function patrol(sim,p,m) {
  // Alternate between the central crossings. Prefer a separate lane from
  // teammates, with occasional long rotations around the exterior buildings.
  const r=m.random
  if(m.heading*p.z>5)m.heading*=-1
  if(!m.opening && r()<.47)m.lane=r()*2-1
  const lane=m.lane*14.7
  const targetZ=m.heading*(3+r()*8.1)
  let best=-Infinity, point=null
  for(const q of sim.world.spawns) {
    if(Math.abs(q.z)>18 || range(q,p)<5.7)continue
    let score=-Math.abs(q.x-lane)-Math.abs(q.z-targetZ)+r()*7
    for(const f of sim.players){
      if(p===f || f.team!==p.team || !live(f))continue
      const destination=minds.get(f)?.goal
      if(destination && range(q,destination)<4.3)score-=10
      if(range(q,f)<4.7)score-=4
    }
    if(score>best){best=score;point=q}
  }
  m.opening=false
  if(point)changePath(sim,p,m,'cross',point,6+r()*2.3)
}
function routeToSound(sim,p,m) {
  const now=sim.time
  const call=squads.get(sim)[p.team]
  const stale=m.last && now-m.last.time<2.4
  const recent=m.heard && now-m.heard.time<1.5
  const assist=call && call.sender!==p.id && now-call.time<1.9 && now-call.time>.28 && range(call,p)<23
  const marker=recent&&(!stale||m.heard.time>m.last.time+.2)?m.heard:stale?m.last:assist?call:null
  if(!marker)return null
  if(sim.time>=m.reconsider || !m.path.length || m.kind==='cross') {
    if(range(marker,p)<1.25)return marker
    const a=to(p,marker)
    const offset=(marker===call?2.9:1.1)*m.avoid
    const q={x:marker.x+Math.cos(a)*offset,z:marker.z-Math.sin(a)*offset}
    changePath(sim,p,m,'search',freeAt(sim.world,q.x,q.z,.4)?q:marker,.81+m.random()*.36)
  }
  return marker
}

// Probe the safe edges of nearby cover when hurt or out of charge. The
// crouching height is the same as the player controller's. A low barrier is
// preferable to a wall because the bot can stand to look over it again.
function seekCover(sim,p,m) {
  const now=sim.time, memory=m.last
  if(m.cover || m.seek>now || !memory || now-memory.time>.45 || !p.grounded)return
  const hurt=p.health<=67&&p.hurt<1.35
  const charging=p.reload>0||p.ammo<3
  const peek=p.hurt<.68&&m.random()<.16
  if(!hurt&&!charging&&!peek)return
  m.seek=now+2.8+m.random()*1.8
  const enemy=at(memory,1.51)
  let nearest=5.2,best
  for(const box of sim.world.boxes) {
    if(box.maxX+5<p.x||box.minX-5>p.x||box.maxZ+5<p.z||box.minZ-5>p.z)continue
    const x=clamp(p.x,box.minX,box.maxX),z=clamp(p.z,box.minZ,box.maxZ)
    const candidates=[
      {x:memory.x<box.x?box.maxX+.62:box.minX-.62,z:clamp(z,box.minZ+.21,box.maxZ-.21)},
      {x:clamp(x,box.minX+.21,box.maxX-.21),z:memory.z<box.z?box.maxZ+.62:box.minZ-.62},
    ]
    for(const dest of candidates){
      const d=range(dest,p)
      if(d>nearest||!freeAt(sim.world,dest.x,dest.z,.36))continue
      if(sight(sim.world,at(dest,.90),enemy))continue
      if(d>.38&&!sim.nav.openLine(p,dest))continue
      if(sim.players.some(o=>o.team===p.team&&o!==p&&live(o)&&range(o,dest)<1.1))continue
      nearest=d
      best=dest
    }
  }
  if(!best)return
  m.cover=best
  m.rest=now+nearest/3.8+(charging?1.56:hurt?3.7:.83)+m.random()*.82
  changePath(sim,p,m,'cover',best,3.4)
}

function evade(sim,p,m,enemy) {
  const now=sim.time
  const distance=Math.max(.08,range(enemy,p))
  const dx=(enemy.x-p.x)/distance, dz=(enemy.z-p.z)/distance
  if(now>m.weave){
    const r=m.random
    if(r()<.82)m.side*=-1
    m.weave=now+.61+r()*1.15
    m.sideSpeed=r()<.19?.12:.55+.44*r()
    if(r()<.12 && distance>6)m.duck=now+.23+r()*.3
  }
  const forward=distance<(p.primary===1?2.65:4.5)?-.95:clamp((distance-m.range)*.16,-.74,.87)
  if(p.primary===2&&distance>14) m.sideSpeed=Math.min(m.sideSpeed,.42)
  let right=m.sideSpeed*m.side
  let x=dx*forward-dz*right,z=dz*forward+dx*right
  if(!freeAt(sim.world,p.x+x*.8,p.z+z*.8,.35)){
    if(freeAt(sim.world,p.x+(dx*forward+dz*right)*.8,p.z+(dz*forward-dx*right)*.8,.35)){
      m.side*=-1
      m.weave=now+.7
      right*=-1
      x=dx*forward-dz*right
      z=dz*forward+dx*right
    }else if(distance>10 && p.y===0) {
      // A blocked advance is often a low barrier. Look over the lip
      // between bursts instead of repeatedly walking against it.
      if(now>m.peek && p.hurt<.8){
        m.duck=now+.24+m.random()*.4
        m.peek=now+1.85
      }
      x=-dz*right;z=dx*right
    }
  }
  return {x,z}
}

// Choose the two closest available bots per squad. Keep assignments stable
// across individual turns and let another teammate replace a fallen runner.
const relayRoles=new WeakMap()
function relayRole(sim,p,site){
  let order=relayRoles.get(sim)
  if(!order||order.wave!==sim.signal.wave||sim.time>=order.until){
    const runners=[[],[]]
    for(const actor of sim.players)if(actor.bot&&live(actor))runners[actor.team].push(actor)
    for(const squad of runners)squad.sort((a,b)=>range(a,site)-range(b,site)||a.id-b.id)
    order={runners,wave:sim.signal.wave,until:sim.time+1.2}
    relayRoles.set(sim,order)
  }
  return order.runners[p.team].indexOf(p)
}

function traverse(sim,p,m,cmd) {
  const now=sim.time
  if(m.cover && m.rest<=now){m.cover=null;clearPath(m)}
  if(m.cover && range(p,m.cover)<.36){
    cmd.crouch=true
    return {x:0,z:0}
  }
  const site=objective(sim)
  // Two runners take opposite edges. The others cover the approaches.
  if(site&&!m.cover){
    const offset=relayRole(sim,p,site)
    const runner=offset>=0&&offset<2
    const angle=(p.team?Math.PI:0)+(offset%2?1:-1)*.92
    const radius=runner?1.5:6.1
    const x=site.x+Math.sin(angle)*radius,z=site.z+Math.cos(angle)*radius
    const dest=freeAt(sim.world,x,z,.4)?{x,z}:site
    if(range(p,site)<2.3&&runner){
      cmd.crouch=!m.visible
      if(!m.visible)m.look=to(p,site)+Math.sin(now*1.6)
      return {x:0,z:0}
    }
    if(runner||!m.visible){
      if(m.kind!=='relay'||now>m.reconsider)changePath(sim,p,m,'relay',dest,1.3)
      while(m.path.length&&range(p,m.path[0])<.42)m.path.shift()
      const next=m.path[0]||dest
      if(!m.visible)m.look=to(p,next)
      cmd.run=!m.visible&&range(p,site)>5
      const distance=Math.max(.48,range(p,next))
      return {x:(next.x-p.x)/distance,z:(next.z-p.z)/distance}
    }
  }else if(m.kind==='relay')clearPath(m)
  if(m.visible && !m.cover){
    if(m.kind)clearPath(m)
    return evade(sim,p,m,m.last)
  }
  while(m.path.length && range(p,m.path[0])<.24)m.path.shift()
  const marker=m.cover?null:routeToSound(sim,p,m)
  if(!m.cover && (!m.path.length || m.reconsider<now))patrol(sim,p,m)
  const next=m.path[0]||m.goal
  if(!next)return {x:0,z:0}
  const aim=marker||m.path[1]||next
  const sweep=Math.sin(p.id*1.57+now*1.57)
  m.look=to(p,aim)+(marker?.045:.217)*sweep
  m.pitch=.016*Math.sin(now*1.6+p.id)-.019
  let speed=1/Math.max(.43,range(p,next))
  cmd.run=!m.cover && !marker && range(next,p)>4 && p.hurt>1.1 && (p.primary===1||Math.sin(p.id+now*.67)>.46)
  if(now>=m.nextSlide && cmd.run && p.sprint>.83 && p.grounded && range(next,p)>4){
    m.nextSlide=now+8+m.random()*10
    cmd.duckPressed=m.random()<.42
  }
  return {x:(next.x-p.x)*speed,z:(next.z-p.z)*speed}
}

// A direct line to a later waypoint can replace a detour around low
// cover. Verify head clearance and a free landing before committing. The
// controller still has to jump, turn and collide like any local player.
function vaultRoute(sim,p,m,walk,cmd){
  const now=sim.time
  if(m.visible||m.cover||cmd.crouch||p.sliding>0||p.reload){m.landing=null;return walk}
  if(m.landing&&now>=m.landing.until){
    m.landing=null
    clearPath(m)
    return walk
  }
  if(!m.landing&&p.grounded&&p.y===0&&m.path.length>1&&now>=m.shortcutAt){
    m.shortcutAt=now+.09
    const q=m.path[1],d=range(p,q)
    if(d<2||d>17)return walk
    const x=(q.x-p.x)/d,z=(q.z-p.z)/d
    if(-x*Math.sin(p.yaw)-z*Math.cos(p.yaw)<.54||!lowCover(sim.world,p,x,z))return walk
    const end={x:p.x+x*3.35,z:p.z+z*3.35}
    if(!freeAt(sim.world,end.x,end.z,.39)||!sight(sim.world,at(p,1.19),at(end,1.19),.34))return walk
    m.landing={x,z,until:now+.68}
    cmd.jump=true
    cmd.duckPressed=false
  }
  if(!m.landing)return walk
  const {x,z}=m.landing
  cmd.run=true
  m.look=Math.atan2(-x,-z)
  return {x,z}
}

function avoid(sim,p,m,walk,cmd){
  const now=sim.time
  // Yield to nearby squadmates, but never mistake an intentional stop at
  // cover or a relay for failed navigation and jump out of the capture.
  const stopped=walk.x===0&&walk.z===0
  if(stopped)m.recover=0
  for(const friend of sim.players) {
    if(friend===p || !live(friend))continue
    const d=range(friend,p)
    const spacing=friend.team!==p.team?(m.kind==='relay'?2.9:3.8):m.kind==='relay'?1.35:2.45
    if(d>=spacing)continue
    const strength=(spacing-d)*.86/Math.max(.05,d)
    walk.x+=(p.x-friend.x)*strength
    walk.z+=(p.z-friend.z)*strength
  }
  if(now>m.check){
    m.check=now+.64
    const moved=Math.hypot(p.x-m.lastX,p.z-m.lastZ)
    if(!stopped&&!m.cover&&!m.visible&&moved<.34 && p.grounded){
      // Recover from a pair of actors arriving at a corner together.
      const s=sign(m.random)
      const a=Math.atan2(walk.x,walk.z)
      m.escape=null
      for(const offset of [1.27*s,-1.27*s,2.49*s,-2.49*s,Math.PI]){
        const v={x:Math.sin(a+offset),z:Math.cos(a+offset)}
        if(freeAt(sim.world,p.x+v.x*1.2,p.z+v.z*1.2,.43)){
          m.escape=v
          break
        }
      }
      m.recover=now+.29
      cmd.jump=m.random()<.45
      m.avoid*=-1
      clearPath(m)
    }
    m.lastX=p.x;m.lastZ=p.z
  }
  if(m.recover>now&&m.escape&&!m.visible)walk=m.escape
  const f=1/Math.max(1,Math.hypot(walk.x,walk.z))
  const co=Math.cos(p.yaw),si=Math.sin(p.yaw)
  cmd.x=(walk.x*co-walk.z*si)*f
  cmd.forward=(-walk.x*si-walk.z*co)*f
  cmd.run=cmd.run && cmd.forward>.64
}

function face(sim,p,m,dt,cmd) {
  const now=sim.time, r=m.random, skill=m.skill
  const origin=eye(p), target=m.aimAt
  if(m.visible){
    const d=Math.max(.15,range(origin,target))
    if(now>=m.nextAim) {
      m.nextAim=now+.22+r()*.17
      // Marksmen take deliberate shots. A rushing SMG is less precise
      // at distance, but closes the gap before starting its next burst.
      const focus=p.primary===2?.57:p.primary===1?1.06:1
      const cone=skill.spread*focus*(.9+.2*Math.sin(p.id+now))+.183/(d+.35)
      m.biasX=(r()*2-1)*cone
      m.biasY=(r()*2-1.21)*cone*.46
    }
    m.look=to(origin,target)+m.biasX-p.kickYaw*.45
    m.pitch=Math.atan2(target.y-origin.y,d)+m.biasY-p.kick*.55
    cmd.aim=d>(p.primary===2?3.7:6.1) && !cmd.run && now>m.ready-.144
    if(p.primary===1&&d<1.55&&!m.protected&&now>=m.ready&&!p.meleeWait&&Math.abs(angle(p.yaw-m.look))<.45){
      cmd.melee=true
      return
    }
    if(m.near>0 && !p.pulse && now>m.nextPulse && now>m.ready){
      m.nextPulse=now+3.25
      cmd.pulse=r()<skill.pulse*(m.near>1?1.5:.58)
    }
  }
  const step=1-Math.exp(-skill.tracking*dt)
  const limit=skill.turn*dt
  p.yaw=angle(p.yaw+clamp(angle(m.look-p.yaw)*step,-limit,limit))
  p.pitch=clamp(p.pitch+clamp((m.pitch-p.pitch)*step,-limit*.7,limit*.7),-1.45,1.45)
  if(!m.visible||m.protected||now<m.ready||p.reload||now<m.nextBurst||!p.ammo)return
  if(m.burstEnd>0&&now>=m.burstEnd){
    m.nextBurst=now+skill.rest+.2*r()
    m.burstEnd=0
    return
  }
  // Aim error is re-sampled within a burst. Allow the muzzle to track that
  // small correction without stuttering. Cover always stops fire at once.
  const tolerance=m.burstEnd?.31:.113
  if(Math.abs(angle(p.yaw-m.look))>tolerance||Math.abs(p.pitch-m.pitch)>tolerance+.011)return
  if(!sight(sim.world,origin,target))return
  if(!m.burstEnd)m.burstEnd=now+skill.burst+r()*.24
  cmd.fire=true
}

export function botControls(sim,p,dt) {
  const cmd={x:0,forward:0,fire:false,aim:false,run:false,jump:false,crouch:false,duckPressed:false,pulse:false,reload:false}
  if(!live(p)||p.stun>0)return cmd
  let m=minds.get(p)
  if(!m || m.life!==p.life || m.sim!==sim || m.team!==p.team)m=spawn(sim,p)
  if(sim.time>=m.nextSense){
    perceive(sim,p,m)
    seekCover(sim,p,m)
  }
  let walk=traverse(sim,p,m,cmd)
  if(m.duck>sim.time)cmd.crouch=true
  walk=vaultRoute(sim,p,m,walk,cmd)
  face(sim,p,m,dt,cmd)
  if(objective(sim)&&!p.pulse&&sim.time>sim.signal.end-24-(p.id%4)*1.9)cmd.pulse=true
  avoid(sim,p,m,walk,cmd)
  cmd.reload=!p.reload && !cmd.fire && (p.ammo===0||p.ammo<gun(p).mag*.35 && !m.visible && p.shot>.47)
  return cmd
}
