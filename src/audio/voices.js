import {clamp} from '../game/math.js'
import {playerHeight} from '../game/player.js'

// Distances are metres. Use the full ear-to-muzzle vector, even across levels.
// Reflections outside the courtyard lose most of their treble and energy.
export const battleGain=d=>3/(3+.85*Math.max(0,d-1))/(1+Math.max(0,d-18)**2*.014)
export const cutoff=d=>490+14900/(1+(d/7.35)**2.9)
export const earRange=(point,p)=>Math.hypot(point.x-p.x,(point.y??0)-p.y-playerHeight(p),point.z-p.z)
export const panFor=(point,p,d)=>clamp(((point.x-p.x)*Math.cos(p.yaw)-(point.z-p.z)*Math.sin(p.yaw))/Math.max(.25,d),-1,1)

// BufferSource is single-use by design. Keep all routing, filtering and
// panning nodes connected for the life of the mixer. An occupied channel
// can only be stolen by a stronger sound. Its old source stops first.
export class VoicePool {
  constructor(context,bus,count,spatial=false){
    this.ctx=context
    this.voices=Array.from({length:count},()=>{
      const amp=context.createGain(),pan=context.createStereoPanner()
      const filter=spatial?context.createBiquadFilter():null
      if(filter){
        filter.type='lowpass'
        filter.Q.value=-2
        filter.connect(amp)
      }
      amp.connect(pan);pan.connect(bus)
      return {amp,filter,pan,source:null,actor:-1,until:-1,start:-1,priority:0}
    })
  }
  choose(priority,actor,t){
    let free,weakest
    for(const v of this.voices){
      if(v.until<=t){free??=v;continue}
      if(actor>=0&&v.actor===actor){
        // Leave room for the first transient before retriggering a lane.
        return t-v.start<.14?null:v
      }
      if(!weakest||v.priority<weakest.priority)weakest=v
    }
    return free||(weakest?.priority<=priority?weakest:null)
  }
  trigger(buffer,gain,rate,pan=0,delay=0,priority=gain,actor=-1,hz=18000){
    const c=this.ctx,t=c.currentTime
    const slot=this.choose(priority,actor,t)
    if(!slot)return null
    if(slot.source){
      slot.source.stop(t)
      slot.source.disconnect()
    }
    const n=c.createBufferSource()
    n.buffer=buffer
    n.playbackRate.value=rate
    slot.amp.gain.value=gain
    slot.pan.pan.value=clamp(pan,-1,1)
    if(slot.filter)slot.filter.frequency.value=Math.min(hz,c.sampleRate*.48)
    n.connect(slot.filter??slot.amp)
    slot.source=n
    slot.actor=actor
    slot.priority=priority
    slot.start=t+delay
    slot.until=slot.start+buffer.duration/rate
    n.start(slot.start)
    return n
  }
  clear(){
    for(const v of this.voices){
      if(v.source){
        v.source.stop(this.ctx.currentTime)
        v.source.disconnect()
        v.source=null
      }
      v.until=-1
    }
  }
}