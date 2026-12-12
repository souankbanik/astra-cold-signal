import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { clamp, mix } from '../game/math.js'
import { materialsForAirlift } from './paint.js'
import { buildShip, rotorGeometry, basketGeometry } from './hull.js'
import { dynamics } from './air.js'

const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const {sin,cos,PI}=Math

// Timelines are keyed to mission time, never display frame count. The same
// simulation state always yields the same position, even on a restart.
export function flightPose(sim,out) {
  const t=sim.time
  const pickup=sim.stage===2
  out.visible=sim.mode==='tdm'?t<9:sim.mode==='mission'&&(pickup||t<9)
  if(!out.visible)return out
  if(!pickup){
    // Pass overhead, leave the player sight line, then bank out to the west.
    const bank=ramp(-.15,3.11,t)
    out.x=-7.39-3.4*t-1.52*t*t
    out.y=10.82+t*.86+bank*1.77+.061*cos(3.6*t)
    out.z=.79-4.02*t+.596*t*t
    out.yaw=-2.35+.934*bank
    out.pitch=.081-.147*bank
    out.roll=.094+.302*sin(bank*PI)
    out.speed=Math.min(12,4.7+2.6*t)
    out.force=0;out.hoist=0
  }else{
    const u=sim.stageTime, k=clamp(u/5.75), end=sim.status==='won'?(sim.endTime??0):0
    const loiter=ramp(2.8,5.52,u)
    const hold=ramp(.002,.47,sim.progress)*loiter
    const lift=ramp(.03,1.8,end)
    const hovering=.132*sin(t*1.57)+.06*cos(t*2.73)
    out.x=-88*(1-k)*(1-k)+.31*loiter*sin(t*.683)+lift*2
    out.z=26.12-1.93*(1-loiter)+.27*loiter*cos(t*.749)-lift*1.5
    out.y=14.31+10.14*(1-k)*(1-k)-hold*4.3+hovering+lift*5
    out.yaw=PI*.5+1.56*ramp(2.34,5.77,u)+.036*sin(t*.79)
    out.pitch=.116-.209*ramp(.68,3.58,u)+.094*loiter+.017*sin(t*2)
    out.roll=-.186*sin(ramp(2.11,5.76,u)*PI)+.021*cos(t*1.56)
    out.speed=9*(1-k)
    out.force=loiter*(.57+.43*hold)*(1-lift)
    out.hoist=ramp(.052,.772,sim.progress)*loiter*(1-ramp(0,.91,end))
  }
  return out
}

export function createAirlift(scene) {
  const root=new Group()
  root.name='ASTRA / Mistral 07'
  root.visible=false
  scene.add(root)
  const kit=materialsForAirlift()
  const lights=buildShip(root,kit)
  const fans=new Group()
  root.add(fans)
  const [left,right]=rotorGeometry(kit,fans)
  const hoist=new Group()
  basketGeometry(kit,hoist)
  const cable=new Mesh(new CylinderGeometry(.024,.024,1,6),
    new MeshStandardMaterial({color:0x282d2f,metalness:.39,roughness:.37}))
  cable.name='Mistral / retrieval cable'
  root.add(hoist,cable)
  const air=dynamics(root,lights,kit.patina)
  const pose={},tmp=new Vector3(),yAxis=new Vector3(0,1,0)
  function update(_dt,sim){
    flightPose(sim,pose)
    root.visible=pose.visible
    if(!pose.visible)return
    const time=sim.time+(sim.endTime??0)
    root.position.set(pose.x,pose.y,pose.z)
    root.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ')
    left.rotation.y=time*17.9
    right.rotation.y=2.684-time*17.9
    air(time,sim.stage!==2,pose.speed,pose.force)
    const h=pose.hoist
    hoist.visible=cable.visible=h>.003
    if(hoist.visible) {
      const length=mix(.3,pose.y-4.43,h)
      // The line swings a little out of phase with the fuselage.
      tmp.set(.15*sin(time*1.853)*h,-length,.13*cos(time*2.23)*h)
      hoist.position.copy(tmp)
      hoist.position.y-=1.518
      hoist.rotation.set(.081*sin(time*1.48),.302*sin(time*1.05),-.085*cos(time*2.27))
      cable.position.copy(tmp).multiplyScalar(.5)
      cable.position.y-=1.306
      cable.scale.y=tmp.length()+.067
      cable.quaternion.setFromUnitVectors(yAxis,tmp.normalize())
    }
  }
  return {root,update,ready:kit.ready}
}
