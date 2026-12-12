import { modeler } from './modeler.js'
import { helmet } from './helmet.js'
import { torso } from './torso.js'
import { legs } from './legs.js'
import { arms } from './arms.js'
import { focus } from './focus.js'

export function buildSuit(rest,heavy) {
  const g=modeler(rest)
  helmet(g,heavy)
  torso(g,heavy)
  legs(g,heavy)
  arms(g,heavy)
  focus(g,heavy)
  return g.finish()
}
