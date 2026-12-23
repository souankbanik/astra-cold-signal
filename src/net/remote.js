import {TICK,rulesets} from '../game/rules.js'
import {makeFighter} from '../game/simulation.js'
import {updatePlayer} from '../game/player.js'
import {angle,seededRandom} from '../game/math.js'
import {present} from '../game/events.js'
import {encodeControl,unpackFighter} from './protocol.js'

const axes=['x','y','z','move','ads','crouch','slide','sprint','rush','pitch','phase']
export class RemoteMatch {
  constructor(world,room,connection){
    this.world=world;this.roomCode=room.code;this.connection=connection
    this.mode='tdm';this.online=true;this.size=room.size;this.round=room.round
    this.goal=room.goal;this.rules=rulesets[room.difficulty]
    this.players=room.seats.map(seat=>makeFighter(seat,room.size))
    this.player=this.players[room.me];this.enemies=this.players.filter(e=>e!==this.player)
    this.score=[0,0];this.recon=[null,null];this.status='playing';this.events=[]
    this.countdown=3;this.remaining=480;this.time=0;this.frame=-1
    this.pulseTime=-99;this.seq=0;this.pending=[]
    this.triggers=new Map()
    this.localShotAge=99
    this.predictor={world,rules:this.rules,random:seededRandom(23),fire:p=>this.trigger(p),melee(){},emit(){},overload(){}}
  }
  trigger(p){
    // The predicted magazine may advance while the server score stays put.
    // Replaying an unacknowledged input advances only this ordinal.
    const serial=p.nextShot=(p.nextShot??p.stats.shots)+1
    if(p!==this.player||this.triggers.has(serial))return
    this.triggers.set(serial,{life:p.life,weapon:p.weapon,seq:this.seq})
    this.localShotAge=0
    this.events.push({type:'fire',actor:p.id,team:p.team,weapon:p.weapon,predicted:true})
  }
  apply(frame){
    if(frame.round!==this.round||frame.tick<=this.frame)return
    const initial=this.frame===-1
    const steps=Math.min(3,frame.tick-this.frame)
    this.time=frame.tick*TICK;this.frame=frame.tick
    this.remaining=frame.remaining;this.countdown=frame.countdown;this.score=frame.score;this.signal=frame.signal;this.recon=frame.recon??[null,null]
    this.ping=this.connection.ping
    for(const packed of frame.players){
      const next=unpackFighter(packed)
      const p=this.players[next.id]
      const fresh=initial||p.life!==next.life||p.bot!==next.bot
      if(p===this.player){
        // Sway is visual and belongs to the local mouse. The wire snapshot
        // deliberately omits it, so seed prediction with the current values.
        const sway={swayX:p.swayX,swayY:p.swayY,yawSpeed:p.yawSpeed,pitchSpeed:p.pitchSpeed}
        Object.assign(next,sway)
        next.nextShot=next.stats.shots
        if(fresh||p.weapon!==next.weapon)this.localShotAge=99
        if(fresh||next.death>=0)this.pending=[]
        else{
          // Local look never waits on the network. Reapply unacknowledged
          // controls to the authoritative position, never to game results.
          this.pending=this.pending.filter(i=>i.seq>next.ack)
          if(!this.countdown)for(const sent of this.pending){
            next.yaw=sent.yaw;next.pitch=sent.pitch
            updatePlayer(this.predictor,next,sent.input,TICK)
          }
          next.yaw=p.yaw;next.pitch=p.pitch
          if(Math.hypot(p.x-next.x,p.z-next.z)<.29){
            next.x=p.x*.63+next.x*.37;next.z=p.z*.63+next.z*.37
          }
          if(next.shot<.05)next.shot=Math.min(next.shot,p.shot)
        }
        Object.assign(p,next,sway)
        this.stats=p.stats
      }else{
        const pose={}
        if(!fresh){
          for(const key of axes)pose[key]=p[key]
          pose.yaw=p.yaw
        }
        Object.assign(p,next,pose)
        p.target=next
        p.blendSteps=fresh?0:steps
      }
    }
    for(const event of frame.events){
      if(event.type==='fire'&&event.actor===this.player.id){
        const shot=this.triggers.get(event.serial)
        if(shot&&shot.life===event.life&&shot.weapon===event.weapon){
          // Keep the authoritative tracer, physics and impacts. The local
          // trigger already produced its flash, ejection and gun report.
          present(this,{...event,confirmed:true})
          continue
        }
        this.localShotAge=0
      }
      present(this,event)
    }
    for(const [id,shot] of this.triggers){
      if(id<=this.stats.shots||shot.life!==this.player.life||shot.seq+3<this.player.ack||this.seq-shot.seq>30)this.triggers.delete(id)
    }
    if(frame.winner!==null&&this.status==='playing')present(this,{type:'finish',winner:frame.winner})
  }
  tick(input) {
    if(this.status!=='playing')return
    const p=this.player
    this.time+=TICK
    this.localShotAge+=TICK
    for(const remote of this.enemies)if(remote.target){
      // Spread each 20 Hz snapshot evenly over the 60 Hz simulation.
      // Stop at the last known pose if an update is delayed.
      if(remote.blendSteps>0){
        const weight=1/remote.blendSteps--
        for(const k of axes)remote[k]+=(remote.target[k]-remote[k])*weight
        remote.yaw+=angle(remote.target.yaw-remote.yaw)*weight
      }
      remote.shot+=TICK;remote.hitReact+=TICK
    }
    if(p.death>=0&&!input.load1&&!input.load2&&!input.load3)return
    const seq=++this.seq
    const packet=encodeControl(p,input,seq)
    packet.round=this.round
    if(seq%2===0||packet.flags!==this.flags||packet.flags>=16)this.connection.send(packet)
    this.flags=packet.flags
    if(p.death>=0)return
    this.pending.push({seq,yaw:p.yaw,pitch:p.pitch,input:{...input}})
    if(this.pending.length>16)this.pending.shift()
    if(!this.countdown){
      const weapon=p.weapon
      updatePlayer(this.predictor,p,input,TICK)
      if(weapon!==p.weapon)this.localShotAge=99
    }
  }
}
