// All distances are in metres. North is -Z. The same rectangles drive the
// render meshes, character movement, projectile tests and navigation.
export function createLayout() {
  const bounds = { minX: -24, maxX: 24, minZ: -30, maxZ: 30 }
  const start = { x: 0, z: 26 }
  const objectives = [{ x: -7, z: 6 }, { x: 6, z: -18 }]
  const boxes = []
  function place(kind, x, z, width, depth, height, facing = 0, variant = 0) {
    const w = (facing % 2 ? depth : width) / 2
    const d = (facing % 2 ? width : depth) / 2
    boxes.push({
      kind, x, z, width, depth, height, facing, variant,
      minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d, minY: 0, maxY: height,
      surface: (kind === 'building' || kind === 'barrier') ? 'concrete' : 'metal'
    })
  }

  // Front of each building, 0=south, 1=east, 2=north, 3=west.
  place('building', -14.5, 16.5, 8, 8, 5.3, 1, 'power')
  place('building', 13.5, 17, 12, 10, 7.2, 3, 'ops')
  place('building', -15, -4.5, 9, 8, 6.4, 0, 'lab')
  place('building', 14.5, -5, 11, 8, 5.6, 3, 'coolant')
  place('building', -2.2, -7.3, 6.6, 5.2, 3.25, 0, 'transfer')
  place('building', -13, -22.5, 10, 7, 4.8, 0, 'cargo')
  place('building', 19.5, -22, 8.8, 8.6, 7.5, 3, 'comms')

  place('relay', -7.4, 2.45, 2.4, 1.54, 2.22, 0, 'A')
  place('relay', 9.6, -18, 2.4, 1.54, 2.22, 3, 'B')

  // Cover, with staggered sightlines and several routes into both relays.
  const crate = (x, z, n, face = 0, color = 0) =>
    place('crate', x, z, 1.72, 1.36, n * 1.09, face, color)
  const freight = (x, z, face = 0, color = 0) =>
    place('freight', x, z, 5.9, 2.4, 2.6, face, color)
  const barrier = (x, z, face = 0, color = 0) =>
    place('barrier', x, z, 3.24, .8, 1.03, face, color)

  crate(-6.7, 23.2, 2, 2, 1)
  crate(-5.02, 23, 1, 1)
  barrier(5.5, 22, 1)
  barrier(-3.55, 17.8)
  crate(4.5, 15.1, 2, 0, 2)
  crate(2.75, 15.24, 1, 0, 1)
  freight(-17, 26.5, 2, 1)
  crate(-13.1, 26.75, 1)
  barrier(16.3, 26.3, 0, 1)
  crate(21.6, 23.2, 2, 3)
  crate(-22.55, 17, 2, 1, 2)
  barrier(22.8, 13.2, 3)

  freight(10.1, 6, 3, 1)
  barrier(-9.1, 9.6, 0, 1)
  barrier(.35, 9.1, 0, 1)
  crate(-15.7, 6.85, 1)
  crate(-15.75, 5.36, 2, 2, 1)
  barrier(-21.8, 3.25, 1)
  crate(17.45, 5.45, 1, 3, 2)
  crate(17.55, 7.22, 2, 3)
  barrier(3.75, 3, 1)
  crate(-2.2, 1.8, 2, 0)
  crate(-2.4, .36, 1, 2, 2)
  barrier(-8.3, -5.2, 1, 1)
  crate(7.3, -3.9, 1, 3)
  crate(7.27, -5.62, 2, 1, 1)
  crate(-22.6, -7.8, 1)
  crate(22.6, -3.2, 2, 3, 2)
  barrier(4, -10.6, 0)

  freight(-13.45, -13.5, 0, 2)
  crate(-17.36, -13.25, 1, 0, 1)
  barrier(-21.8, -20.4, 1)
  barrier(-3.7, -14.1, 0)
  crate(-2, -18.15, 2, 0, 2)
  crate(-.22, -18.3, 1)
  barrier(10.8, -13.95, 0, 1)
  crate(19.5, -14, 1, 3)
  barrier(5.15, -22, 2)
  freight(-2.25, -25.2, 0, 1)
  crate(11.44, -24.7, 2, 1, 1)
  crate(12.87, -24.3, 1, 3, 2)

  const spawns = [
    [-5, 15.7], [6.3, 13], [14.4, 8.1], [-17.8, 8.4],
    [-21.3, 10.5], [21.5, 4.2], [7.35, 3], [-13, 2],
    [1, -.55], [6, -7.4], [-9, -2.15], [-8.7, -9.8],
    [21.8, -10.8], [-21.6, -12.8], [10, -12], [2.5, -13.35],
    [-9, -15.5], [-6.4, -20], [1, -21], [13.4, -19],
    [4, -26], [-6.8, -25], [15.5, -27.7], [-21, -24],
    [-14.8, 24], [19.5, 25.5], [6.8, 19.6], [-8.8, 15.7]
  ].map(([x, z]) => ({ x, z }))
  return { boxes, spawns, objectives, start, bounds, extraction: { ...start } }
}
