import {
  BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, Vector3
} from 'three'

export const PI = Math.PI
export const TAU = Math.PI * 2
export const vec = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const point = a => a.isVector3 ? a.clone() : vec(...a)
const UP = vec(0, 1, 0)
const X = vec(1, 0, 0)
const palette = new Map()
function rgb(hex) {
  if (hex.isColor) return hex
  if (!palette.has(hex)) palette.set(hex, new Color(hex))
  return palette.get(hex)
}
export const tone = (hex, amount) => rgb(hex).clone().multiplyScalar(amount)

export function randomStream(seed = 764121) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

// A builder writes directly into shared buffers per zone and material. Even
// small handrails, cables and fasteners don't turn into one draw per primitive.
class Batch {
  constructor(kind) {
    this.kind = kind
    this.positions = []
    this.normals = []
    this.colors = []
    this.uvs = []
    this.indices = []
    this.alpha = kind === 'shadow'
    this.panel = ['alloy','detail','concrete','glass'].includes(kind) ? [] : null
    this.ao = !['shadow', 'light', 'beacon', 'glass'].includes(kind)
  }
  vertex(p, n, col, weight = 1, uv, corner, width, height) {
    const { x, y, z } = p
    const c = rgb(col)
    let ao = this.alpha ? 1 : weight
    if (this.ao) {
      // Contact darkening and blue bounced light on undersides.
      ao *= 1 - .40 * Math.max(0, 1 - Math.max(y, 0) / .68)
      ao *= 1 + .21 * Math.min(n.y, 0)
    }
    this.positions.push(x, y, z)
    this.normals.push(n.x, n.y, n.z)
    this.colors.push(c.r * ao, c.g * ao, c.b * ao)
    if (this.alpha) this.colors.push(weight)
    if (this.panel) {
      // Panel coordinates in millimetres for chipped-edge wear and grime.
      if (width && height) {
        this.panel.push(corner===1||corner===2?width:0,corner>=2?height:0,width,height)
      } else this.panel.push(1000,1000,2000,2000)
    }
    if (uv) this.uvs.push(uv[0], uv[1])
    else {
      // Planar metre-scale UVs in world space, including around curved ends.
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z)
      if (ay > Math.max(ax, az)) this.uvs.push(x, n.y > 0 ? -z : z)
      else if (ax > az) this.uvs.push(n.x > 0 ? -z : z, y)
      else this.uvs.push(n.z > 0 ? x : -x, y)
    }
  }
  get count() { return this.positions.length / 3 }
  finish(material) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geo.setAttribute('normal', new BufferAttribute(new Int16Array(this.normals.map(n => Math.round(32767 * n))), 3, true))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), this.alpha ? 4 : 3))
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2))
    if (this.panel) geo.setAttribute('panelCoord', new BufferAttribute(new Uint16Array(this.panel),4))
    geo.setIndex(this.indices)
    geo.computeBoundingSphere()
    const mesh = new Mesh(geo, material)
    mesh.castShadow = ['alloy', 'concrete', 'snow'].includes(this.kind)
    mesh.receiveShadow = !['shadow', 'light', 'beacon'].includes(this.kind)
    return mesh
  }
}

export class Workshop {
  constructor(materials, signs) {
    this.materials = materials
    this.signs = signs
    this.batches = new Map()
    this.random = randomStream()
    this.vents = []
    this.lights = []
  }
  frame(zone = 'yard') { return new Frame(this, zone, new Matrix4()) }
  finish(parent) {
    for(const _ of this.finishBatches(parent)){ /* synchronous tool path */ }
  }
  *finishBatches(parent) {
    for (const [name, batch] of this.batches) {
      const mesh = batch.finish(this.materials[batch.kind])
      mesh.name = 'Outpost / ' + name
      parent.add(mesh)
      this.batches.delete(name)
      yield
    }
  }
}

// Flat sections and one-step bevels on hero objects. Reuse the face topology
// across the map instead of building and merging thousands of BoxGeometries.
const cube = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]]
const corners = [
  [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
  [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]
]
const bevelFaces = []
for (let axis = 0; axis < 3; axis++) {
  const a = (axis + 1) % 3, b = (axis + 2) % 3
  for (const sign of [-1, 1]) {
    const f = cube[axis === 0 ? (sign < 0 ? 2 : 3) : axis === 1 ? (sign < 0 ? 4 : 5) : (sign < 0 ? 0 : 1)]
    bevelFaces.push(f.map(i => i * 3 + axis))
  }
  for (let i = 0; i < 8; i++) {
    if (corners[i][axis] === 1) continue
    const j = corners.findIndex(c => c[axis] === 1 && c[a] === corners[i][a] && c[b] === corners[i][b])
    const f = [i*3+a, j*3+a, j*3+b, i*3+b]
    if (corners[i][a] === corners[i][b]) f.reverse()
    bevelFaces.push(f)
  }
}
corners.forEach(([x,y,z], i) => {
  const f = [i*3,i*3+1,i*3+2]
  if (x*y*z < 0) f.reverse()
  bevelFaces.push(f)
})

const a = vec(), b = vec()

export class Frame {
  constructor(workshop, zone, matrix) {
    this.shop = workshop
    this.zone = zone
    this.matrix = matrix
    this.random = workshop.random
  }
  batch(kind) {
    const key = this.zone + ' / ' + kind
    const batches = this.shop.batches
    if (!batches.has(key)) batches.set(key, new Batch(kind))
    return batches.get(key)
  }
  at(x, y, z, yaw = 0, pitch = 0, roll = 0) {
    const m = new Matrix4().makeRotationY(yaw)
    if (pitch) m.multiply(new Matrix4().makeRotationX(pitch))
    if (roll) m.multiply(new Matrix4().makeRotationZ(roll))
    return new Frame(this.shop, this.zone, m.setPosition(x, y, z).premultiply(this.matrix))
  }
  pt(x, y, z) { return vec(x, y, z).applyMatrix4(this.matrix) }
  // Counter-clockwise triangles and quads. UVs optional, default metre scale.
  face(points, color, kind = 'alloy', weights, uvs) {
    this.polygon(points.map(p => point(p).applyMatrix4(this.matrix)), color, this.batch(kind), weights, uvs)
  }
  polygon(points, color, batch, weights, uvs) {
    const n = a.subVectors(points[1], points[0]).cross(b.subVectors(points[2], points[0])).normalize()
    const start = batch.count
    const quad=batch.panel&&points.length===4
    const w=quad?points[0].distanceTo(points[1])*1000:0
    const h=quad?points[0].distanceTo(points[3])*1000:0
    for (let i = 0; i < points.length; i++) batch.vertex(points[i], n, color, weights?.[i], uvs?.[i],i,w,h)
    for (let i = 2; i < points.length; i++) batch.indices.push(start, start + i - 1, start + i)
  }
  box(x, y, z, w, h, d, color, kind = 'alloy', bevel = 0) {
    const batch = this.batch(kind)
    if (bevel > 0) {
      const s = Math.min(bevel, w * .46, h * .46, d * .46)
      const p = []
      for (const [i,j,k] of corners) {
        p.push(this.pt(x+i*w*.5,y+j*(h*.5-s),z+k*(d*.5-s)),
               this.pt(x+i*(w*.5-s),y+j*h*.5,z+k*(d*.5-s)),
               this.pt(x+i*(w*.5-s),y+j*(h*.5-s),z+k*d*.5))
      }
      const edge = tone(color, 1.16)
      for (let i = 0; i < bevelFaces.length; i++)
        this.polygon(bevelFaces[i].map(j => p[j]), i < 18 && i % 6 <= 1 ? color : edge, batch)
    } else {
      const p = corners.map(([i,j,k]) => this.pt(x+i*w*.5, y+j*h*.5, z+k*d*.5))
      for (const f of cube) this.polygon(f.map(i => p[i]), color, batch)
    }
  }
  plate(x, y, z, w, h, color, kind = 'detail', uv, weights) {
    this.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]], color, kind, weights, uv)
  }
  label(key, x, y, z, w, h, color = 0xffffff) {
    this.plate(x, y, z, w, h, color, 'label', this.shop.signs[key])
  }
  beam(p1, p2, width, depth, color, kind = 'alloy') {
    const start = point(p1), end = point(p2)
    const y = end.clone().sub(start)
    const len = y.length()
    y.normalize()
    const z = vec().crossVectors(Math.abs(y.y) > .98 ? X : UP, y).normalize()
    const x = vec().crossVectors(y, z)
    const m = new Matrix4().makeBasis(x,y,z).setPosition(start.lerp(end, .5)).premultiply(this.matrix)
    new Frame(this.shop, this.zone, m).box(0, 0, 0, width, len, depth, color, kind)
  }
  rod(p1, p2, radius, color, sides = 8, kind = 'detail', caps = true, radius2 = radius) {
    this.tube([p1,p2], radius, color, sides, kind, caps, radius2)
  }
  tube(path, radius, color, sides = 6, kind = 'detail', caps = false, radius2 = radius) {
    const batch = this.batch(kind)
    const pts = path.map(p => point(p).applyMatrix4(this.matrix))
    const count = pts.length, base = batch.count
    let tangent, travelled = 0, startcap
    for (let i = 0; i < count; i++) {
      const d = pts[Math.min(count-1, i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
      const r = radius + (radius2 - radius) * i / (count-1)
      if (!tangent) tangent = Math.abs(d.y) > .95 ? X : UP
      const bitangent = d.clone().cross(tangent).normalize()
      tangent = bitangent.clone().cross(d)
      if (i) travelled += pts[i-1].distanceTo(pts[i])
      const edge = base + i * sides
      const endcap = []
      for (let j = 0; j < sides; j++) {
        const angle = TAU * j / sides
        const n = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent, Math.sin(angle))
        const p = pts[i].clone().addScaledVector(n,r)
        batch.vertex(p, n, color, 1, [r*angle, travelled])
        if (caps && (i === 0 || i === count - 1)) endcap.push(p)
        if (i) {
          const index = edge + j, next = edge + (j+1)%sides
          batch.indices.push(index-sides, next-sides, next, index-sides, next, index)
        }
      }
      if (endcap.length) {
        // Cap vertices are appended after all rings to keep tube indices trivial.
        if (i === 0) startcap = endcap.reverse()
        else {
          this.polygon(startcap, color, batch)
          this.polygon(endcap, color, batch)
        }
      }
    }
  }
  wire(p1, p2, sag, radius, color, segments = 10) {
    const pts = []
    const start = point(p1), end = point(p2)
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const p = start.clone().lerp(end,t)
      p.y -= sag * 4 * t * (1-t)
      pts.push(p)
    }
    this.tube(pts, radius, color, 5)
  }
}
