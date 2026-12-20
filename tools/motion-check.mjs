// Exercise the actual mixer bindings, including loop wraps and weapon changes.
import assert from 'node:assert/strict'
import { AnimationMixer, Bone, Group, MathUtils, Quaternion } from 'three'
import { createIdleClip } from '../src/staging/motion.js'

const group = new Group()
const bones = ['Spine', 'Head', 'LeftShoulder', 'RightShoulder'].map(name => {
  const bone = new Bone()
  bone.name = name
  group.add(bone)
  return bone
})
const mixer = new AnimationMixer(group)
const actions = [0, 1, 2].map(i => {
  const clip = createIdleClip(i)
  assert(clip.validate())
  for (const track of clip.tracks) {
    const stride = track.getValueSize()
    assert.deepEqual(track.values.slice(0, stride), track.values.slice(-stride))
  }
  return mixer.clipAction(clip)
})

function sample(seconds) {
  const frameCount = Math.round(60 * seconds)
  let peakTravel = 0, peakStep = 0, lastStep = 0
  for (let frame = 0; frame < frameCount; frame++) {
    const old = bones.map(b => b.quaternion.clone().normalize())
    mixer.update(1 / 60)
    peakTravel = Math.max(peakTravel, bones[0].position.length() * 1000)
    lastStep = Math.max(...bones.map((bone, i) => {
      const q = bone.quaternion
      assert(Math.abs(q.length() - 1) < 1e-6, bone.name)
      const current = q.clone().normalize()
      assert(MathUtils.radToDeg(current.angleTo(new Quaternion())) < (i === 1 ? 15 : 3))
      return MathUtils.radToDeg(old[i].angleTo(current))
    }))
    peakStep = Math.max(peakStep, lastStep)
  }
  assert(peakTravel > 0 && peakTravel < 12)
  assert(peakStep > 0 && peakStep < 1)
  return { peakTravel, peakStep, lastStep }
}

for (const action of actions) {
  const clip = action.getClip()
  action.reset().play()
  mixer.update(0)
  const { peakTravel, peakStep, lastStep } = sample(clip.duration * 2)
  console.log(clip.name, { peakTravel, peakStep, lastStep })
  assert(lastStep < .2)
  action.stop()
}

let previous = actions[0].reset().play()
mixer.update(0)
for (const i of [1, 2, 0, 2, 1, 0]) {
  const next = actions[i].reset().play()
  next.crossFadeFrom(previous, .6, false)
  sample(1.25)
  previous.stop()
  previous = next
}
