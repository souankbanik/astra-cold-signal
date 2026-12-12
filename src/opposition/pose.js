import { Euler, Quaternion, Vector3 } from 'three'
import { sides, thigh, shin, arm, forearm, spineHeight, wrist, emitter } from './rig.js'

const { PI, sin, cos, exp, min, max, abs, sqrt } = Math
const tau = 2*PI
const down = new Vector3(0,-1,0)
const up = new Vector3(0,1,0)
const clamp = (v, a, b) => min(b,max(a,v))
const mix = (a,b,t) => a+(b-a)*t
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
const euler=new Euler(0,0,0,'YXZ')
function orient(q,x,y,z,roll=0) {
  q.setFromEuler(euler.set(x,y,z))
  if (roll) q.multiply(twist.setFromAxisAngle(up,roll))
  return q
}

// The IK works in actor coordinates, so turning or moving the whole patrol
// never changes the distances between the hands, the emitter and its cradle.
const axis=new Vector3(), delta=new Vector3(), bend=new Vector3(), joint=new Vector3()
const upper=new Quaternion(), lower=new Quaternion(), inverse=new Quaternion()
const spin=new Quaternion(), twist=new Quaternion()
function limb(a,b,end,parentRotation,base,target,pole,finish,l1,l2,yaw) {
  axis.subVectors(target,base)
  const d=clamp(axis.length(),.008,l1+l2-.0001)
  axis.normalize()
  const offset=(d*d+l1*l1-l2*l2)/(2*d)
  const radius=sqrt(max(0,l1*l1-offset*offset))
  bend.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize()
  joint.copy(base).addScaledVector(axis,offset).addScaledVector(bend,radius)
  spin.setFromAxisAngle(up,yaw)
  upper.setFromUnitVectors(down,delta.subVectors(joint,base).normalize()).multiply(spin)
  lower.setFromUnitVectors(down,delta.copy(base).addScaledVector(axis,d).sub(joint).normalize()).multiply(spin)
  a.quaternion.copy(parentRotation).invert().multiply(upper)
  b.quaternion.copy(upper).invert().multiply(lower)
  end.quaternion.copy(lower).invert().multiply(finish)
}

const spineP=new Vector3(), focusP=new Vector3(), target=new Vector3(), pole=new Vector3()
const start=new Vector3(), endP=new Vector3(), dropped=new Vector3()
const spineQ=new Quaternion(), focusQ=new Quaternion(), q=new Quaternion(), q2=new Quaternion()
const footQ=new Quaternion(), handQ=new Quaternion()

// One cycle covers 2.28 m at full stride. During contact the sole translates
// linearly backwards. Its return path arcs up and pivots around the ankle.
function gait(t,move,side,forward,s,collapse,fallSide,crouch,skid,sprint,airborne,jump) {
  const ground=.345+.16*(1-move)
  const air=clamp((t-ground)/(1-ground),0,1)
  const stride=ground*2.28*move
  const reach=t<ground ? .5-t/ground : -.5+air*air*(3-2*air)-.08*sin(tau*air)
  const slide=reach*stride
  const width=.175-.042*move
  const lane=s*width
  const pitch=(.263*sin(tau*air)+.193*sin(PI*air))*move
  const lift=((.15+.15*sprint)*sin(PI*air)**1.3+.021*max(0,sin(tau*air)))*move
  const yaw=s*(.25-.16*move)+side*.93*move
  target.set(
    lane*(1-.47*abs(side)*move)+side*slide,
    .097+lift,
    s*(.116*(1-move)-.144*side*move)+forward*slide-.025,
  )
  orient(footQ,pitch,yaw,0)
  pole.set(s*.27+.93*side*move,.09,1-.45*abs(side)*move)
  if(crouch>0) {
    // A low asymmetric squat keeps the rear knee out of the torso. Each foot
    // still traces a contact path when the player shuffles along cover.
    const front=s>0
    target.lerp(endP.set(s*.231+.38*side*slide,.097+.35*lift,
      (front?.012:-.157)+forward*slide*.32),crouch)
    pole.lerp(endP.set(s*(front?.78:.93),front?1.31:.91,1),crouch)
    footQ.slerp(orient(q,pitch*.35,s*(front?.28:.52),0),crouch)
  }
  if(skid>0) {
    const longLeg=s<0
    target.lerp(endP.set(s*(longLeg?.205:.237),.127,longLeg?1.095:.77),skid)
    pole.lerp(endP.set(s*(longLeg?.28:.67),1,.84),skid)
    footQ.slerp(orient(q,longLeg?-1.17:-.57,s*.2,s*.15),skid)
  }
  if(airborne>0) {
    // The lead knee tucks while the trailing leg extends at takeoff. Avoid
    // snapping to a single running frame while the body is in the air.
    const lead=s>0
    const apex=1-abs(jump)
    target.lerp(endP.set(s*.169,lead?.247+apex*.19:.18+apex*.105,
      lead?.128+jump*.094:-.391+jump*.104),airborne)
    pole.lerp(endP.set(s*.46,.39,.97),airborne)
    footQ.slerp(orient(q,lead?.13:.74,s*.17,s*.06),airborne)
  }
  if(collapse>0) {
    target.lerp(endP.set(s*(.267+.035*fallSide),.099,.263+s*fallSide*.083),collapse)
    footQ.slerp(orient(q,-1.27+s*.12,s*.48,s*.28),collapse)
    pole.lerp(endP.set(s*.85,1,.18),collapse)
  }
}

export function animate(b, heavy, state, stun, contacts) {
  const {
    time=0, move=0, strafe=0, forward=0, phase=0, aim=0, alert=0,
    shot=99, hit=99, death=-1, crouch=0, slide=0, sprint=0, ads=0, reload=0,
    jump=0,grounded=true,
  }=state
  const rising=grounded?0:clamp((state.y??.35)*5+max(0,jump)*.47,0,1)
  const landing=grounded?Math.max(0,-jump):0
  const skid=clamp(slide,0,1)*(1-rising)
  const squat=clamp(crouch,0,1)*(1-skid)
  const run=sprint*(1-ads)*(1-crouch)*(1-rising)*(1-stun)
  const open=smooth(.02,.22,reload)*(1-smooth(.732,.984,reload))*(1-stun)
  const charge=smooth(.112,.358,reload)*(1-smooth(.705,.923,reload))*(1-stun)
  const press=exp(-((reload-.65)**2)*504)*open
  const pitch=clamp(aim,-1.1,1.1)*(1-stun)
  const walking=clamp(move,0,1)*(1-stun)*(1-skid)*(1-rising)
  const scan=1-alert
  const dir=Math.hypot(strafe,forward)
  const dx=dir>.001?strafe/dir:0, dz=dir>.001?forward/dir:1
  const side=heavy?-1:1
  const tremor=stun*(.58*sin(56*time+side)+.42*sin(79*time-.3))
  const breathe=sin(time*2.47+.36*side)
  const lean=cos(phase-1.12)*walking
  const bob=-cos(2*phase-2.2)*walking
  const shock=hit<.66?exp(-8.7*hit)*cos(19*hit):0
  const kick=shot<.35?exp(-16*shot)*sin(shot*46+.47):0
  const kneel=smooth(.028,.55,death)
  const topple=smooth(.219,.806,death)
  const release=smooth(.103,.69,death)
  const collapse=smooth(.295,.97,death)
  const bounce=death<0?0:max(0,sin((death-.553)*19))*exp(-6*abs(death-.553))
  const arrest=death<0?0:exp(-4.4*death)*sin(13*death)
  const settle=death<0?0:max(0,sin((death-.811)*23))*exp(-6*abs(death-.811))

  const hips=b.hips
  const hipYaw=-.121+.165*lean+.88*dx*walking-.086*squat+.205*skid
  const upright=.929-.008*alert-.036*walking+.016*bob+.004*breathe-.021*shock-.047*stun+.003*tremor
  const y=max(.148,upright-.624*squat-.765*skid-.068*landing+.035*rising+.011*run)
  hips.position.set(
    mix(.044-.022*lean-.153*skid+.039*squat,.056*side,kneel),
    mix(y,.191,kneel)+.059*bounce,
    mix(-.063-.009*bob-.234*squat+.352*skid-.038*run,-.535,kneel)-.066*arrest,
  )
  orient(hips.quaternion,
    mix(.037+.044*walking+.14*squat-.49*skid,-.68,topple)-.12*arrest,
    mix(hipYaw,-.13*side,kneel),
    mix(.046*lean,-.045*side,kneel),
  )
  spineP.set(0,spineHeight,0).applyQuaternion(hips.quaternion).add(hips.position)
  const bodyYaw=-.36+.104*scan-.101*lean+.059*shock+.064*dx*walking+.175*open+.139*run+.132*squat+.15*skid
  orient(spineQ,
    mix(.122+.04*alert+.059*walking-.112*pitch-.16*shock-.045*kick+.211*stun+.018*tremor
      +.53*squat-.912*skid+.16*run+.10*landing+.055*rising,-1.453,topple)-.38*arrest+.127*settle,
    mix(bodyYaw,.044*side,topple),
    mix(.023+.031*alert-.053*lean-.114*walking*dx+.123*side*shock+.079*side*stun+.024*tremor
      -.22*skid-.046*open,.095*side,topple),
    .192*side*topple,
  )
  b.spine.quaternion.copy(hips.quaternion).invert().multiply(spineQ)
  inverse.copy(spineQ).invert()
  orient(q,
    mix(-pitch+.037+.041*walking-.31*shock-.028*kick+.68*stun+.054*tremor+.304*open+.043*run,-2.06,topple)-.42*arrest+.182*settle,
    mix(-.024+scan*sin(time*1.17)*.38+.19*shock,-.183*side,topple),
    mix(.042*lean+.155*side*shock+.082*alert+.354*side*stun+.041*tremor,.095*side,topple),
    -.407*side*topple,
  )
  b.neck.quaternion.copy(inverse).multiply(q)
  contacts[0].copy(hips.position)
  contacts[1].copy(spineP)
  contacts[2].set(0,.359,0).applyQuaternion(spineQ).add(spineP)
  contacts[3].set(0,.12,.013).applyQuaternion(q)
    .add(endP.copy(b.neck.position).applyQuaternion(spineQ)).add(spineP)

  // The emitter and both hands are solved against the same moving frame.
  const low=scan*(.49+.21*walking)*(1-stun)+.647*stun+.032*tremor+.36*run+.11*rising
  const angle=clamp(-pitch*(1-.85*open)+low+.034*lean-.128*kick-.23*shock-.182*open+.12*press,-.95,.97-.37*skid-.17*squat)
  focusP.set(
    -.096+.036*scan+.009*lean+.009*tremor+.069*ads-.021*run+.024*open-.04*skid,
    .453-.113*scan-.018*walking+.005*breathe-.021*shock-.119*stun+.062*ads-.069*open-.067*run+.017*bob*run-.041*skid+.033*squat,
    .073-.033*kick-.052*shock+.029*walking+.026*stun+.031*run+.124*skid+.093*open+.028*squat,
  ).applyQuaternion(spineQ).add(spineP)
  orient(focusQ,angle,.031+.149*scan+.017*lean+.091*shock+.51*run+.208*open,
    -.072+.051*lean-.174*scan-.36*run+.72*open-.16*skid)
  if(release>0) {
    focusP.lerp(dropped.set(-.627,.068,-.736),release)
    focusP.y+=sin(release*PI)*.17+.026*settle
    focusQ.slerp(orient(q,.002,-.504,1.57),release)
  }
  b.focus.position.subVectors(focusP,spineP).applyQuaternion(inverse)
  b.focus.quaternion.copy(inverse).multiply(focusQ)
  contacts[4].copy(focusP)
  contacts[5].fromArray(emitter).applyQuaternion(focusQ).add(focusP)

  for(let i=0;i<2;i++) {
    const s=sides[i], a=b['arm'+s], f=b['thigh'+s]
    start.copy(a.position).applyQuaternion(spineQ).add(spineP)
    target.fromArray(wrist[i])
    if(charge>0&&s>0) {
      const arc=sin(PI*charge)
      target.x+=charge*.029+arc*.058
      target.y+=charge*.104-.059*arc-.024*press
      target.z-=charge*.199
    }
    target.applyQuaternion(focusQ).add(focusP)
    pole.set(s*(.61+.18*alert+.69*squat+.92*skid+.27*open),-1,-.22)
    handQ.copy(focusQ)
    if(release>0) {
      target.lerp(endP.set(s*.55,.094,-.694+s*.023),release)
      pole.lerp(endP.set(s*.87,-.28,-.47),release)
      handQ.slerp(orient(q2,.18,s*.26,-s*1.31),release)
    }
    limb(a,b['elbow'+s],b['palm'+s],spineQ,start,target,pole,handQ,arm,forearm,
      mix(-.097+s*.13,s*.83,release))
    const p=6+7*i
    contacts[p].copy(start)
    contacts[p+1].copy(joint)
    contacts[p+2].copy(target)
    const t=((phase/tau+i*.5)%1+1)%1
    gait(t,walking,dx,dz,s,collapse,side,crouch,skid,run,rising,jump)
    start.copy(f.position).applyQuaternion(hips.quaternion).add(hips.position)
    limb(f,b['calf'+s],b['boot'+s],hips.quaternion,start,target,pole,footQ,thigh,shin,
      mix(.11*s+dx*.78*walking,.28*s,collapse))
    contacts[p+3].copy(start)
    contacts[p+4].copy(joint)
    contacts[p+5].set(0,-.043,-.032).applyQuaternion(footQ).add(target)
    contacts[p+6].set(0,-.046,.172).applyQuaternion(footQ).add(target)
  }
}
