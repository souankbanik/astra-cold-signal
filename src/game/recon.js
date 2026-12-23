// A three-elimination streak sends three discrete fixes to the squad.
// Reports are new immutable snapshots. Never follow an unseen player
// between pulses or carry a marker over into their next life.
export const STREAK=3, INTERVAL=3, DURATION=9

function sample(sim,team,until){
  const contacts=[]
  for(const q of sim.players){
    if(q.team===team||q.death>=0||q.shield>0)continue
    contacts.push({id:q.id,life:q.life,x:Math.round(q.x*4)/4,z:Math.round(q.z*4)/4})
  }
  return {until,time:sim.time,contacts}
}

export function earnRecon(sim,p){
  if(p.streak<STREAK||p.streak%STREAK)return
  sim.recon[p.team]=sample(sim,p.team,sim.time+DURATION)
}

export function updateRecon(sim){
  for(let team=0;team<2;team++){
    const scan=sim.recon[team]
    if(!scan)continue
    if(sim.time>=scan.until-1e-7)sim.recon[team]=null
    else if(sim.time-scan.time>=INTERVAL-1e-7)sim.recon[team]=sample(sim,team,scan.until)
  }
}

export function radarContact(scan,opponent){
  return scan?.contacts.find(c=>c.id===opponent.id&&c.life===opponent.life)
}
