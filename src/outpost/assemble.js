import { Group } from 'three'
import { createLayout } from './layout.js'
import { Workshop, PI } from './geometry.js'
import { createMaterials } from './materials.js'
import { contact } from './details.js'
import { building } from './buildings.js'
import { array, radome } from './array.js'
import { perimeter } from './perimeter.js'
import { atmosphere } from './atmosphere.js'
import { cover } from './cover.js'

export function createOutpost(scene) {
  const layout = createLayout()
  const group = new Group()
  group.name = 'Kestrel Ridge / Research Station 07'
  const { materials, signs, ready } = createMaterials()
  const shop = new Workshop(materials, signs)
  for (const item of layout.boxes) {
    const zone = (item.x < 0 ? 'W' : 'E') + (item.z < -10 ? 'N' : item.z > 10 ? 'S' : 'C')
    const g = shop.frame(zone).at(item.x,0,item.z,item.facing*PI/2)
    const { width, depth } = item
    if (item.kind === 'building') building(g,item)
    else cover(g,item)
    if (item.variant === 'comms') radome(g.at(.53,item.height,.311),3.56)
    contact(g,width,depth,item.kind === 'building' ? .97 : .52)
  }
  array(shop)
  perimeter(shop)
  shop.finish(group)
  const update = atmosphere(group,shop)
  scene.add(group)
  return { ...layout, group, ready, update }
}
