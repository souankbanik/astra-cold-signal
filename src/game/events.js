import {comms} from './rules.js'

// One canonical event stream on the host. Presentation is relative to the
// local participant, including team colors, radio calls, cues, and hit feedback.
export function present(sim, event) {
  const {player:p,events} = sim
  const mine=event.actor===p.id
  const friendly=event.team===p.team
  if(event.to!=null&&event.to!==p.id)return
  let e=event
  switch(event.type){
    case 'whiteout': case 'signal': case 'count': case 'kill': case 'start': break
    case 'finish':{
      const win=event.winner===p.team
      const draw=event.winner===-1
      sim.status=draw?'draw':win?'won':'lost'
      radio(sim,draw?'draw':win?'victory':'defeat')
      e={...event,win,draw}
      break
    }
    case 'radio':{
      const id=event.id
      const own=event.leader==null || event.leader===p.team
      if(id==='half'&&!own)return
      radio(sim,!own&&id==='lead'?'behind':!own&&id==='last'?'enemyLast':id)
      return
    }
    case 'pulse':
      if(mine)sim.pulseTime=sim.time
      else e={...event,type:'remotePulse',friendly}
      break
    case 'fire':
      if(!mine)e={...event,type:'remoteFire',friendly}
      break
    case 'footstep':
      if(!mine)e={...event,type:'motion',friendly}
      break
    case 'impact':
      e={...event,hostile:!mine,friendly}
      break
    case 'damage':case 'hit':case 'award':case 'spawn':case 'eliminated':
      if(!mine)return
      break
    default:
      if(!mine)return
  }
  events.push(e)
}
function radio(sim,id) {
  sim.radio={id,text:comms[id],time:sim.time,duration:id==='ready'?2.5:2.85}
  sim.events.push({type:'radio',id})
}
