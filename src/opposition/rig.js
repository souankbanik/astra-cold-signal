import { Bone, Skeleton, Vector3 } from 'three'

export const sides = [-1, 1]
export const thigh = .436, shin = .435, arm = .296, forearm = .282
export const hipWidth = .102, shoulderWidth = .221
export const spineHeight = .125, shoulderHeight = .398, neckHeight = .48
export const headHeight = .119, chestHeight = .249
export const emitter = [0, -.03, .579]
export const wrist = [[-.036,-.14,.19],[.042,-.119,.422]]

export function makeRig(heavy) {
  const bones = [], byName = {}, rest = {}
  function joint(name, parent, x, y, z) {
    const bone = new Bone()
    bone.name = name
    bone.position.set(x,y,z)
    const origin = new Vector3(x,y,z)
    if (parent) {
      byName[parent].add(bone)
      origin.add(rest[parent].origin)
    }
    rest[name] = { origin, index: bones.length }
    byName[name] = bone
    bones.push(bone)
  }
  joint('hips', null, 0, .93, 0)
  joint('spine', 'hips', 0, spineHeight, 0)
  joint('neck', 'spine', 0, neckHeight, 0)
  joint('focus', 'spine', -.119, .407, .018)
  for (const s of sides) {
    joint('thigh'+s,'hips',s * hipWidth,0,0)
    joint('calf'+s,'thigh'+s,0,-thigh,0)
    joint('boot'+s,'calf'+s,0,-shin,0)
    joint('arm'+s,'spine',s * (shoulderWidth + (heavy ? .016 : 0)),shoulderHeight,-.007)
    joint('elbow'+s,'arm'+s,0,-arm,0)
    joint('palm'+s,'elbow'+s,0,-forearm,0)
  }
  return { skeleton: new Skeleton(bones), bones: byName, rest }
}
