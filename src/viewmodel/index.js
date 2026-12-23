import * as T from 'three'
import {weapons,SIDEARM,reloadBeats} from '../game/weapons.js'
import {optics,frostlineEye} from './optics.js'
import {vexEye} from './vex.js'
import {displayedCharge} from '../game/player.js'
import { loadModel } from './finish.js'
import { applyTransfers, createReadout, createVexGauge } from './marking.js'
import { prism, pulseFX } from './effects.js'

const { PI, sin, cos, exp, max, min } = Math
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
const blend = T.MathUtils.lerp
const models=[['body','cassette','leafL','leafR'],['vex','vexCell'],['rail','railCell'],['auto','slide']]
const muzzleZ=[-48,-40.8,-79.0,-20.1]
const aimZ=[-32.7,-29.85,-31.9,-33.2]
const recoilScale=[1.49,1.06,2.36,1.94]
const recoilSpeed=[36,52,27,40]
const muzzleRise=[.042,.03,.037,.071]

// Dedicated centimetre-space pass. Draw after the world, with its depth cleared.
export function createViewmodel() {
  const scene = new T.Scene()
  scene.name = 'ARC-7'
  scene.environmentIntensity = .52
  const camera = new T.PerspectiveCamera(53, 16 / 9, .35, 260)
  const root = new T.Group()
  root.name = 'ARC / motion'
  scene.add(root)
  const parts = {}
  for (const key of [...models.flat(), 'left', 'right']) {
    const part = new T.Group()
    part.name = 'ARC / ' + key
    parts[key] = part
    root.add(part)
  }
  const muzzle = new T.Object3D()
  muzzle.name = 'ARC / origin'
  muzzle.position.set(0, -2.875, -48)
  root.add(muzzle)
  let equipped=-1
  const sight=optics(parts)
  const readout = createReadout(parts.body)
  const gauge = createVexGauge(parts.vex,weapons[1].mag)
  const flash = pulseFX(scene, muzzle)
  const key = new T.DirectionalLight(0xffdfb9, 3.45)
  const bounce = new T.DirectionalLight(0xd7f0ff, .86)
  const edge = new T.DirectionalLight(0xb9d9ff, 1.23)
  const sky = new T.HemisphereLight(0xd7e8ff, 0x93a5bd, 1.42)
  bounce.position.set(-.62, .54, .87)
  edge.position.set(1, .32, -.26)
  scene.add(sky, key, bounce, edge)
  const sun = new T.Vector3(-.62, .56, -.55).normalize()
  const axis = new T.Euler(0, 0, 0, 'YXZ')
  const inverse = new T.Quaternion()
  let lens, materials
  const ready = loadModel(parts).then(model => {
    materials = model.materials
    lens = prism(parts.body, materials.cerakote.userData.surface)
    applyTransfers(parts, model.decals)
  })

  // Grip coordinates refer to the centre of the left glove's closed fingers.
  // Rotate around that point, then carry it along the magazine's path.
  const palm=new T.Vector3(0,-3.54,-26.1)
  const pivot=new T.Vector3()
  function reloadVex(t){
    const {out,seat,rack}=reloadBeats
    const reach=smooth(t,.012,out)*(1-smooth(t,seat+.018,rack+.066))
    const remove=smooth(t,out,.35)*(1-smooth(t,.445,seat))
    const lock=smooth(t,seat-.044,seat)*(1-smooth(t,seat,seat+.063))
    const swing=sin(reach*PI)
    const cell=parts.vexCell,hand=parts.left
    cell.position.set(-3.15*remove,.51*lock-14.65*remove,1.24*remove)
    cell.rotation.z=-.12*remove
    hand.rotation.set(1.43*reach,-.13*swing,-.09*swing+cell.rotation.z,'ZXY')
    pivot.copy(palm).applyEuler(hand.rotation)
    hand.position.set(-4.53*swing,blend(palm.y,-13.85,reach)-3.13*swing,blend(palm.z,-9.61,reach))
      .applyEuler(cell.rotation).add(cell.position).sub(pivot)
  }

  let baseFov = 53
  function resize(aspect) {
    camera.aspect = max(.35, aspect)
    baseFov = 53 + 12 * max(0, 1.35 - aspect)
    camera.fov = baseFov
    camera.updateProjectionMatrix()
  }
  function update(dt, state = {}) {
    const {
      motion = 1, lateral = 0, landing = 0, ads:aim = 0, sprint = 0, move = 0, crouch = 0, reload = 0, shot = 5, equip = 1,
      swayX = 0, swayY = 0, bob = 0, jump = 0, ammo = 30, yaw = 0, pitch = 0, slide = 0, shade = 0,
    } = state
    const id=state.weapon??0,pistol=id===SIDEARM
    // Settle the housing gently. Magnification and shot accuracy use simulation time.
    const ads=id===2?aim*(1+.94*aim*(1-aim)):aim
    if(equipped!==id){
      for(let i=0;i<models.length;i++)for(const key of models[i])parts[key].visible=i===id
      muzzle.position.set(0,pistol?-1.74:-2.85,muzzleZ[id])
      equipped=id
    }
    const draw=smooth(state.draw||0,0,weapons[id].draw)
    const windup=(state.strike??0)>0?1-state.strike/.34:1
    const strike=smooth(windup,0,.28)*(1-smooth(windup,.32,1))
    const hip = 1 - ads
    const show = smooth(equip, 0, .86)
    const raised = smooth(reload, 0, .23) * (1 - smooth(reload, .73, 1))
    const vent = smooth(reload, .21, .36) * (1 - smooth(reload, .666, .817))
    const low = 1 - show
    const run = sprint * (1 - raised) * hip
    // Keep both hands anchored to the receiver through the high carry.
    // ADS and the first firing frame always win over the running pose.
    const freedom=hip*(1-raised)*(1-draw)*(1-strike)*show
    const vault=(state.vault||0)*freedom
    const rush=(state.rush||0)*run*(1-.4*vault)*(1-draw)*(1-strike)
    // Move the muzzle around the sight line during the high-to-low arc.
    const arc=rush*(1-rush)
    const rest = hip * (1 - raised) * (id===2?.72:1)
    const stride = move * (1-slide) * motion
    const walkX = sin(bob) * stride
    const walkY = cos(2 * bob) * stride
    const side = lateral * rest * motion
    const dip = (jump*.84+landing*1.69)*motion
    // Critically damped return evaluated from shot age, including short
    // automatic intervals. No accumulated offsets on a long burst.
    const u = max(0,shot)*recoilSpeed[id]
    const spring=u<12?exp(-u):0
    const recoil = (1+u)*spring*recoilScale[id]*(.38+.62*motion)
    // The stock moves first. The barrel rises a beat later, then drops
    // gently back onto the line of aim. Motion is derived from shot age.
    const liftKick=(.64+u-.18*u*u)*spring*recoilScale[id]*motion
    // Let the stock settle into the shoulder, then lift it back into
    // battery. Keep the eye over the glass through the whole cycle.
    const cycle=id===2?smooth(shot,.06,.21)*(1-smooth(shot,.25,.53))*motion*(1-raised)*(1-draw):0
    const cant=cycle*(.092*hip+.036)
    const pulse = shot < .12 ? exp(-max(0, shot) * 60) : 0
    const phase = (ammo % 7) * 2.374
    const fit = min(1, camera.aspect / 1.44)
    const wide = max(0, min(1, camera.aspect - 1.81))
    const shift = (walkX * (.37 + .91 * run) - .85 * swayX) * rest - .53*side
    const lift = (walkY * (.27 + .68 * run) - dip - .58 * swayY) * rest
    const x = blend(((pistol?11.2:id===1?13.95:15.1) + 2 * wide) * fit, 0, ads) + shift - 2.15 * run - 7.71 * raised + .91 * slide * rest
    const y = blend(pistol?-10.4:id===2?-17.2:id===1?-12.16:-13.8, pistol?-2.056:id===2?-frostlineEye.height:id===1?-vexEye.height:-6.8, ads) + lift + .49 * crouch * hip - 1.35 * run + 1.46 * raised - 27 * low
    const z = blend(pistol?-37.7:id===2?-44:id===1?-40.46:-42.8, aimZ[id], ads) + recoil * (1.58-.48*ads) - 5.325 * raised + 2.35 * run - 1.24 * dip * rest
    const roll = hip * (.048 - .018 * swayX - .011 * walkX + .145 * slide)
      - .56 * raised - .29 * run - .453 * low - .052 * side + .012*recoil*sin(phase)
    const vertical = hip * (.158 - .015 * swayY - .018 * dip + .006 * walkY - .061 * slide)
      + (muzzleRise[id]*hip+(pistol?.025:.011)*ads)*liftKick - .222 * run + .033 * raised - .74 * low
    const horizontal = hip * ((id===1?.189:.202) * fit + .011 * swayX + .006 * walkX) + .421 * run
      + .248 * raised + .395 * low + recoil * (.007-.005*ads) * sin(phase)
    root.position.set(x+draw*4.3-11*strike+(pistol?5.2:7.2)*rush+3.1*vault-frostlineEye.height*cant,
      y-19*draw+5.28*strike-1.15*rush-3.6*vault-cycle*(.18+.88*hip), z-13.2*strike+draw*3.1+1.95*rush+1.6*vault-.58*cycle)
    root.rotation.set(vertical-.48*draw+.07*strike+(id===2?.72:.91)*rush-.14*vault-.032*cycle*hip,
      horizontal+.31*draw-.73*strike-.61*rush-.35*arc+.21*vault,
      roll-.55*draw+.53*strike+.55*rush-.38*vault-cant, 'YXZ')
    const fov = baseFov - 4 * ads
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    parts.cassette.position.set(-.91 * vent, 0, 1.574 * vent)
    parts.leafL.position.set(-.644 * vent, .729 * vent, 0)
    parts.leafR.position.set(.644 * vent, .729 * vent, 0)
    const reach = smooth(reload, .09, .293) * (1 - smooth(reload, .744, .95))
    parts.left.rotation.set(0,0,0)
    if(id===1)reloadVex(reload)
    else if(pistol)parts.left.position.set(-.7-4*reach,-6.48-8*reach,22+reach*1.3)
    else parts.left.position.set(-2.423 * reach, 1.842 * reach, 10.925 * reach)
    if(id===0)readout(displayedCharge(ammo,reload),reload>0)
    if(id===1)gauge(displayedCharge(ammo,reload,weapons[1].mag))
    if(id===2){
      parts.railCell.position.set(-2.78*vent,-8.09*vent,1.22*vent)
      parts.railCell.rotation.z=-.22*vent
    }
    if(id===1||id===2)sight(id,camera.aspect,ads,pulse)
    if(pistol)parts.slide.position.z=1.65*recoil+2.12*vent
    if (lens) {
      lens.aspect.value = camera.aspect
      lens.ads.value = ads
      lens.angle.value.set(sin(yaw) * .55 + horizontal, pitch * .373 + vertical)
      lens.flash.value = pulse
      materials.led.color.setScalar(.947 + .86 * pulse + .95 * vent)
    }
    inverse.setFromEuler(axis.set(pitch, yaw, 0)).invert()
    key.position.copy(sun).applyQuaternion(inverse)
    key.intensity = 3.45 * (1 - .965 * shade)
    bounce.intensity = .86 * (1 - .42 * shade)
    edge.intensity = 1.23 * (1 - .51 * shade)
    sky.intensity = 1.42 * (1 - .23 * shade)
    scene.environmentIntensity = .52 * (1 - .39 * shade)
    sky.position.set(0, 1, 0).applyQuaternion(inverse)
    scene.environmentRotation.setFromQuaternion(inverse)
    flash(pulse, phase, ads)
  }
  update(0)
  return { scene, camera, muzzle, update, resize, ready }
}
