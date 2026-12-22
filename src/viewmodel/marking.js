import * as T from 'three'

function canvas(w, h) {
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  const map = new T.CanvasTexture(image)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { c: image.getContext('2d'), map }
}

function line(c, width, color, ...pts) {
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let j = 2; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function text(c, message, x, y, height, color, font = 'Bahnschrift, Arial', style = 'bold') {
  c.fillStyle = color
  c.font = style + ' ' + height + 'px ' + font
  c.fillText(message, x, y)
}

// Each white, black or safety-orange transfer shares one atlas.
function transfers() {
  const { c, map } = canvas(1024, 1024)
  const rects = {}
  function paint(key, x, y, w, h, fn) {
    rects[key] = [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    fn(w, h)
    c.restore()
  }
  const black = '#1a1f22', orange = '#e75213', light = '#e5e6dc'
  paint('arcLogo', 0, 0, 728, 193, () => {
    line(c, 8, black, 1, 17, 28, 17, 28, 1)
    line(c, 8, black, 697, 185, 697, 168, 725, 168)
    line(c, 22, black, 23, 139, 100, 30, 178, 139)
    line(c, 19, orange, 70, 145, 103, 98, 130, 145)
    line(c, 8, black, 202, 14, 202, 168)
    text(c, 'ARC–7', 235, 142, 158, black, 'Bahnschrift, Arial', '900')
    text(c, 'A S T R A    /    F I E L D   S Y S T E M S', 242, 182, 20, black)
    c.fillStyle = orange
    c.fillRect(616, 166, 56, 14)
  })
  paint('danger', 744, 0, 264, 276, () => {
    c.lineJoin = 'round'
    c.fillStyle = black
    c.fillRect(0, 15, 264, 245)
    c.fillStyle = '#ff8412'
    c.fillRect(7, 22, 250, 170)
    line(c, 8, black, 68, 165, 132, 51, 196, 165, 68, 165)
    line(c, 9, black, 140, 80, 121, 120, 142, 114, 124, 151)
    text(c, 'HIGH FLUX', 37, 243, 39, light)
  })
  paint('prismName', 0, 211, 704, 97, () => {
    text(c, 'H E L I X', 0, 84, 93, light)
    line(c, 15, orange, 379, 9, 348, 94)
    text(c, 'P – 0 3', 429, 84, 89, light)
  })
  paint('unitCode', 0, 324, 660, 115, () => {
    for (let i = 0; i < 68; i++) {
      c.fillStyle = black
      c.fillRect(i * 4, 4, i % 4 === 0 ? 4 : i % 3 === 0 ? 3 : 1, 108)
    }
    text(c, 'N24-173-00863', 300, 56, 47, black, 'Consolas, monospace')
    text(c, 'OP.  //   KESTREL', 300, 100, 34, black)
  })
  paint('seal', 668, 311, 340, 340, () => {
    c.translate(170, 170)
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12)
      line(c, i % 6 ? 6 : 13, i % 6 ? light : orange, 0, -163, 0, i % 6 ? -139 : -120)
    }
    line(c, 15, light, -83, 40, 0, -89, 83, 40)
    line(c, 13, orange, -30, 38, 0, -8, 30, 38)
    text(c, 'ASTRA', -72, 88, 42, light)
  })
  paint('sleeve', 0, 462, 625, 188, () => {
    line(c, 18, light, 15, 152, 98, 21, 182, 152)
    line(c, 16, orange, 64, 152, 98, 95, 132, 152)
    line(c, 6, light, 206, 15, 206, 173)
    text(c, 'K E S T R E L', 242, 95, 64, light)
    text(c, 'M O U N T A I N   /   0 7', 245, 145, 34, '#a4abb0')
  })
  paint('tab', 0, 690, 402, 170, () => {
    text(c, 'A / 7', 42, 132, 146, black)
  })
  for(const [i,key,name] of [[0,'vex','VEX–9'],[1,'rail','KSTL / M4'],[2,'auto','S–12']]){
    paint(key,0,867+i*51,425,49,()=>{
      line(c,5,light,2,43,21,6,39,43)
      line(c,4,i===1?orange:'#78deeb',16,42,22,30,28,42)
      text(c,name,55,38,37,light)
      text(c,'KESTREL   /   07',287,30,14,light)
      c.fillStyle=i===1?orange:'#5adfed'
      c.fillRect(270,8,4,33)
    })
  }
  paint('snow', 433, 704, 574, 308, () => {
    text(c, 'A S T R A', 20, 239, 145, light)
    line(c, 20, orange, 24, 273, 529, 273)
  })
  // Irregular transfer ink, missing grains around the glyph edges.
  c.globalCompositeOperation = 'destination-out'
  let seed = 421
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  for (let i = 0; i < 16500; i++) {
    c.globalAlpha = random() * .87
    c.fillRect(random() * 1024, random() * 1024, random() * 4, random() * 2.6)
  }
  return { map, rects }
}

export function applyTransfers(parts, decals) {
  const { map, rects } = transfers()
  const mat = new T.MeshStandardMaterial({
    name: 'ARC / printed transfers', map, transparent: true, depthWrite: false,
    vertexColors: true, roughness: .58, metalness: .1, polygonOffset: true, polygonOffsetFactor: -1,
  })
  const records = {}
  for (const decal of decals) {
    const { part, id, matrix, w, h, tint, opacity } = decal
    const record = records[part] ||= { p: [], n: [], color: [], uv: [] }
    const transform = new T.Matrix4().fromArray(matrix)
    const normal = new T.Vector3(0, 0, 1).transformDirection(transform)
    const c = new T.Color(tint)
    const [u, v, uw, vh] = rects[id]
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      record.uv.push(u + x * uw, v + y * vh)
      record.p.push(...new T.Vector3((x - .5) * w, (y - .5) * h, 0).applyMatrix4(transform).toArray())
      record.n.push(...normal.toArray())
      record.color.push(c.r, c.g, c.b, opacity)
    }
  }
  for (const [part, b] of Object.entries(records)) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(b.color, 4))
    parts[part].add(new T.Mesh(g, mat))
  }
}

export function createReadout(body) {
  const { map, c } = canvas(384, 240)
  const mat = new T.MeshBasicMaterial({ name: 'ARC / telemetry', map, color: 0xb0c6cc })
  const panel = new T.Mesh(new T.PlaneGeometry(5.626, 3.535), mat)
  panel.rotation.x = -.918
  panel.position.set(0, 1.466, 6.6)
  panel.translateZ(.459)
  body.add(panel)
  let last = -1, status = ''
  return (ammo, reload) => {
    const n = Math.max(0, Math.min(ammo, 30))
    const current = reload ? 'SYNC' : n <= 6 ? 'LOW' : 'ARC'
    if (last === n && current === status) return
    last = n
    status = current
    c.fillStyle = '#07131a'
    c.fillRect(0, 0, 384, 240)
    const white = '#eafcff', orange = '#ff7a16', blue = '#6edee8'
    const tint = reload || n <= 6 ? orange : blue
    const grad = c.createLinearGradient(270, -25, 312, 300)
    grad.addColorStop(0, '#34444c')
    grad.addColorStop(.45, '#0c1e26')
    grad.addColorStop(1, '#061016')
    c.fillStyle = grad
    c.fillRect(0, 0, 384, 240)
    c.shadowColor = tint
    c.shadowBlur = 10
    text(c, String(n).padStart(2, '0'), 9, 169, 181, n <= 6 ? orange : white, 'Bahnschrift, Arial', '900')
    c.shadowBlur = 0
    line(c, 3, '#648893', 252, 20, 252, 166)
    text(c, current, 272, 155, 35, tint)
    line(c, 8, tint, 282, 91, 313, 42, 345, 91)
    line(c, 6, orange, 301, 91, 313, 72, 325, 91)
    for (let i = 0; i < 30; i++) {
      c.fillStyle = i < n ? tint : '#324044'
      c.fillRect(15 + i * 11.86, 191, 8, 28)
    }
    c.fillStyle = 'rgba(0,5,10,.18)'
    for (let j = 0; j < 240; j += 4) c.fillRect(0, j, 384, 1)
    map.needsUpdate = true
  }
}

// Paint all magazine states once. Automatic fire only steps the UVs, with
// no canvas work or texture uploads on the shot frame.
export function createVexGauge(body,capacity){
  const cols=6,rows=Math.ceil((capacity+1)/cols),w=144,h=48
  const {map,c}=canvas(w*cols,h*rows)
  for(let n=0;n<=capacity;n++){
    c.save()
    c.translate((n%cols)*w,Math.floor(n/cols)*h)
    c.fillStyle='#041018'
    c.fillRect(0,0,w,h)
    const low=n<=Math.ceil(capacity*.2)
    const ink=low?'#ff752a':'#72ebfb'
    text(c,String(n).padStart(2,'0'),7,38,39,low?ink:'#e1fcff','Arial','900')
    c.transform(1,0,-.25,1,9,0)
    for(let j=0;j<6;j++){
      c.fillStyle=n>j*capacity/6?ink:'#23404c'
      c.fillRect(58+j*12,12,8,24)
    }
    c.restore()
  }
  const mat=new T.MeshBasicMaterial({name:'VEX / telemetry',map,toneMapped:false})
  map.repeat.set(1/cols,1/rows)
  const mesh=new T.Mesh(new T.PlaneGeometry(3.464,1.137),mat)
  mesh.position.set(0,2.039,3.58)
  body.add(mesh)
  return n=>map.offset.set(n%cols/cols,1-(1+Math.floor(n/cols))/rows)
}
