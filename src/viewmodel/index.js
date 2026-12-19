import * as T from 'three'
import {weapons,SIDEARM} from '../game/weapons.js'
import {optics} from './optics.js'
import {displayedCharge} from '../game/player.js'
import { loadModel } from './finish.js'
import { applyTransfers, createReadout } from './marking.js'
import { prism, pulseFX } from './effects.js'

const { PI, sin, cos, exp, max, min } = Math
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
const blend = T.MathUtils.lerp
const models=[['body','cassette','leafL','leafR'],['vex','vexCell'],['rail','railCell'],['auto','slide']]
const muzzleZ=[-48,-40.8,-63.2,-20.1]
const aimZ=[-32.7,-28.5,-30.25,-33.2]
const recoilScale=[1.16,.83,1.84,1.6]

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

  let baseFov = 53
  function resize(aspect) {
    camera.aspect = max(.35, aspect)
    baseFov = 53 + 12 * max(0, 1.35 - aspect)
    camera.fov = baseFov
    camera.updateProjectionMatrix()
  }
  function update(dt, state = {}) {
    const {
      time = 0, ads = 0, sprint = 0, move = 0, crouch = 0, reload = 0, shot = 5, equip = 1,
      swayX = 0, swayY = 0, bob = 0, jump = 0, ammo = 30, yaw = 0, pitch = 0, slide = 0, shade = 0,
    } = state
    const id=state.weapon??0,pistol=id===SIDEARM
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
    const rest = hip * (1 - raised)
    const walkX = sin(bob) * move
    const walkY = cos(2 * bob) * move
    const breath = sin(1.78 * time)
    const whorl = sin(time * .853 + .873)
    const recoil = exp(-max(0, shot) * 31)*recoilScale[id]
    const pulse = shot < .12 ? exp(-max(0, shot) * 60) : 0
    const phase = (ammo % 7) * 2.374
    const fit = min(1, camera.aspect / 1.44)
    const wide = max(0, min(1, camera.aspect - 1.81))
    const shift = (walkX * (.751 + 1.79 * run) + .156 * whorl - 1.34 * swayX) * rest
    const lift = (.218 * breath + walkY * (.457 + run * 1.413) - 1.27 * jump - .693 * swayY) * rest
    const x = blend(((pistol?11.2:15.1) + 2 * wide) * fit, 0, ads) + shift - 2.15 * run - 7.71 * raised + .91 * slide
    const y = blend(pistol?-10.4:-13.8, pistol?-2.056:-6.8, ads) + lift + .49 * crouch * hip - 1.35 * run + 1.46 * raised - 27 * low
    const z = blend(pistol?-37.7:-42.8, aimZ[id], ads) + recoil * 1.757 - 5.325 * raised + 2.93 * run - 1.85 * jump
    const roll = hip * (.048 - .023 * swayX - .015 * walkX + .117 * slide) - .56 * raised - .373 * run - .453 * low
    const vertical = hip * (.158 - .019 * swayY - .017 * jump + .0085 * walkY - .078 * slide)
      + (.037 - .017 * ads) * recoil - .31 * run + .033 * raised - .74 * low
    const horizontal = hip * (.202 * fit + .014 * swayX + .008 * walkX) + .62 * run
      + .248 * raised + .395 * low + recoil * .009 * sin(phase)
    root.position.set(x+draw*4.3-11*strike, y-19*draw+5.28*strike, z-13.2*strike+draw*3.1)
    root.rotation.set(vertical-.48*draw+.07*strike, horizontal+.31*draw-.73*strike, roll-.55*draw+.53*strike, 'YXZ')
    const fov = baseFov - 4 * ads
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    parts.cassette.position.set(-.91 * vent, 0, 1.574 * vent)
    parts.leafL.position.set(-.644 * vent, .729 * vent, 0)
    parts.leafR.position.set(.644 * vent, .729 * vent, 0)
    const reach = smooth(reload, .09, .293) * (1 - smooth(reload, .744, .95))
    if(pistol)parts.left.position.set(-.7-4*reach,-6.48-8*reach,22+reach*1.3)
    else parts.left.position.set(-2.423 * reach, 1.842 * reach, 10.925 * reach)
    if(id===0)readout(displayedCharge(ammo,reload),reload>0)
    if(id===1||id===2){
      const cell=id===1?parts.vexCell:parts.railCell
      cell.position.set(-2.78*vent,-8.09*vent,1.22*vent)
      cell.rotation.z=-.22*vent
      sight(id,camera.aspect,ads,pulse)
    }
    if(pistol)parts.slide.position.z=1.65*recoil+2.12*vent
    if (lens) {
      lens.aspect.value = camera.aspect
      lens.ads.value = ads
      lens.angle.value.set(sin(yaw) * .55 + horizontal, pitch * .373 + vertical)
      lens.flash.value = pulse
      materials.led.color.setScalar(.947 + .071 * sin(time * 3.52) + .86 * pulse + .95 * vent)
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
