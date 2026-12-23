import {clamp} from '../game/math.js'
export const PROTOCOL=2
export const CODESET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH=6
export const VALID_CODE=/^[PS][A-HJ-NP-Z2-9]{5}$/
export const CODE_ERROR='Enter the full six-character room code.'
export const normalizeCode=code=>String(code??'').toUpperCase().replace(/[\s-]+/g,'').trim()
export function makeCode(prefix='S'){
  const bytes=crypto.getRandomValues(new Uint8Array(CODE_LENGTH-1))
  return prefix+Array.from(bytes,n=>CODESET[n%CODESET.length]).join('')
}

export const HELD=['fire','run','crouch','aim']
export const EDGES=['pressed','jump','duckPressed','pulse','reload','melee','primary','secondary','swap','load1','load2','load3']
const booleans=[...HELD,...EDGES]
export function encodeControl(p,input,seq){
  let flags=0
  for(let k=0;k<booleans.length;k++)if(input[booleans[k]])flags|=1<<k
  return {type:'input',seq,life:p.life,x:input.x||0,forward:input.forward||0,
    yaw:Math.round(p.yaw*1e5)/1e5,pitch:Math.round(p.pitch*1e5)/1e5,flags}
}
export function decodeControl(packet,prior){
  if(!packet||!Number.isSafeInteger(packet.seq)||packet.seq<=0||!Number.isInteger(packet.life)
    || !Number.isInteger(packet.flags)||![packet.x,packet.forward,packet.yaw,packet.pitch].every(Number.isFinite))return null
  const out={seq:packet.seq,life:packet.life,x:clamp(packet.x,-1,1),forward:clamp(packet.forward,-1,1),
    yaw:clamp(packet.yaw,-Math.PI,Math.PI),pitch:clamp(packet.pitch,-1.51,1.49)}
  for(let j=0;j<booleans.length;j++)out[booleans[j]]=!!(packet.flags&(1<<j))
  if(prior&&prior.life===out.life)for(const k of EDGES)out[k] ||= !!prior[k]
  return out
}

// The snapshot schema is shared by the browser host and standalone server.
// Quantized fields fit comfortably in one small WebRTC data message for 4v4.
const core=['x','y','z','vx','vy','vz','yaw','pitch','ammo','reload','health','shot','hurt','hit',
  'impactDir','kick','kickYaw','bob','phase','crouch','slide','sliding','sprint','move','jump','landing',
  'ads','stun','shield','death','respawn','equip','delay','bloom','pulse','combo','comboTime','streak',
  'hitReact','slideWait','grace','stepTime','fireWait','jumpBuffer','life','ack','primary','weapon','reserve','draw','strike','meleeWait','thermal','boost','scanStorm']
const stats=['score','kills','deaths','assists','critical','combo','shots','hits','damage','signals']
const round=n=>Math.round(n*1000)/1000

export function packFighter(p){
  const flags=(p.bot?1:0)|(p.grounded?2:0)|(p.frag?4:0)|(p.critical?8:0)|(p.firing?16:0)
  const values=[p.id,p.team,p.name,flags,p.attacker]
  // Quantizing 1/15 to .067 adds a full simulation tick to a VEX burst
  // during replay. Keep the action timer precise at cadence boundaries.
  for(const k of core)values.push(k==='delay'?p[k]:round(p[k]))
  for(const k of stats)values.push(p.stats[k])
  // Optional trailing fields preserve existing stat offsets on older clients.
  values.push(round(p.slideBuffer),round(p.impactPower),
    round(p.runTime),round(p.sprintRest),round(p.rush),round(p.vault),round(p.stanceSpeed),p.holsteredDelay)
  return values
}
export function unpackFighter(values){
  const [id,team,name,flags,attacker]=values
  const p={id,team,name,bot:!!(flags&1),grounded:!!(flags&2),frag:!!(flags&4),critical:!!(flags&8),firing:!!(flags&16),attacker,stats:{}}
  let i=5
  for(const k of core)p[k]=values[i++]
  for(const k of stats)p.stats[k]=values[i++]
  p.slideBuffer=values[i++]??0
  p.impactPower=values[i++]??.7
  p.runTime=values[i++]??0
  p.sprintRest=values[i++]??0
  p.rush=values[i++]??0
  p.vault=values[i++]??0
  p.stanceSpeed=values[i++]??0
  p.holsteredDelay=values[i]??0
  return p
}
export function snapshot(sim,roundId,drain=true){
  return {type:'frame',round:roundId,tick:sim.frame,signal:{...sim.signal},recon:sim.recon.slice(),score:sim.score.slice(),winner:sim.winner,
    remaining:round(sim.remaining),countdown:round(sim.countdown),
    players:sim.players.map(packFighter),events:drain?sim.stream.splice(0):[]}
}
export function stringify(msg) {
  if(msg.type!=='frame'||!msg.events.length)return JSON.stringify(msg)
  // Only round vectors in the event list. Numeric snapshot fields already
  // have their correct precision and are shared by every recipient.
  return JSON.stringify({...msg,events:msg.events.map(e=>{
    const event={...e}
    for(const k of ['point','origin','normal','d']){
      if(e[k])event[k]={x:round(e[k].x),y:round(e[k].y),z:round(e[k].z)}
    }
    return event
  })})
}
