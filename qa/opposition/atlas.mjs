// Rebuild with node qa/opposition/atlas.mjs. All the markings, weaves and
// camouflage here are generated locally. No external art is used.
import sharp from 'sharp'
import { surface as S, grid } from '../../src/opposition/surfaces.js'

const n = 320
const width = grid * n
const dst = 'public/opposition/'
const clamp = x => Math.max(0, Math.min(255, Math.round(x)))
const hash = (x, y) => {
  let k = Math.imul(x, 0x9E3779B1) + Math.imul(y, 0x6D2B79F5)
  k = Math.imul(k ^ (k >>> 16), 0x7FEB352D)
  k = Math.imul(k ^ (k >>> 15), 0x846CA68B)
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296
}
const lerp = (a, b, t) => a * (1-t) + b * t
function noise(x,y,size) {
  x /= size
  y /= size
  const X = Math.floor(x), Y = Math.floor(y)
  const u = x-X, v = y-Y
  return lerp(lerp(hash(X,Y), hash(X+1,Y), u), lerp(hash(X,Y+1),hash(X+1,Y+1),u),v)
}

const config = [
  // albedo, roughness, metalness
  [0xbcc4c4, 202, 8], [0x414a52, 193, 8], [0x282f33, 206, 4], [0x4c5355, 225, 4], [0x535d60, 218, 10],
  [0xd4d5ca, 147, 33], [0x393f45, 125, 79], [0x1f2328, 185, 7], [0xd13824, 151, 44], [0x919b9d, 115, 154],
  [0x363b3c, 208, 4], [0x515960, 140, 68], [0x161e27, 55, 105], [0x525c5d, 212, 6], [0x8e9899, 165, 42],
  [0xd7d8cb, 147, 35], [0x3b4248, 135, 70], [0x33353a, 157, 61], [0x232c30, 89, 112], [0x9a1122, 71, 5],
  [0x3e4447, 142, 44], [0x31373e, 198, 8], [0x7e827f, 187, 12], [0x545e63, 159, 88], [0x3b444a, 157, 49],
]
const { sin, cos, PI, abs, max, min } = Math
const make = () => new Uint8Array(width * width * 3)
const albedo = make(), orm = make(), normal = make()
const z = new Float32Array(width * width)
const pen = '#2b3035', white = '#d8dccc', red = '#ee3d27'
function box(x,y,w,h,c=pen,r=0) {
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
}
function path(d,c=pen) { return '<path d="'+d+'" fill="'+c+'"/>' }
function font(msg,x,y,size,fill=pen,spacing=0,weight=800) {
  return '<text font-family="Arial" x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" letter-spacing="'+spacing+'" font-weight="'+weight+'">'+msg+'</text>'
}
function crest(x,y,scale,color,accent) {
  return '<g transform="translate('+x+' '+y+') scale('+scale+')">'+
    path('M-73,-58 -28,-58 0,-24 28,-58 73,-58 73,-36 45,-36 0,20 -45,-36 -73,-36 Z', color) +
    path('M-72,-19 -50,-19 0,42 50,-19 72,-19 0,70 Z', color) +
    path('M-17,-65 17,-65 0,-44 Z', accent) + '</g>'
}
function hatching(x,y,num,w,h,color) {
  let data = ''
  for(let i=0;i<num;i++) data += '<g transform="translate('+(x+i*w)+' '+y+') skewX(-27)">'+box(0,0,w*.55,h,color)+'</g>'
  return data
}
function serial(elite) {
  const c = elite ? white : pen, a = red
  return box(0,0,66,320,a) + box(73,0,5,320,a) + crest(122,89,.44,c,a) +
    box(171,60,100,4,c) + font('KORVA',173,92,23,c,1) + hatching(178,103,9,11,12,c) +
    font(elite?'H-09':'S-06',91,209,78,c,-1.2,900) + box(93,223,175,3,c) +
    font('PATROL  /  A6',95,253,16,c,4) + box(94,265,174,2,c)
}
function markings(id) {
  switch(id) {
    case S.serial: return serial(false)
    case S.heavySerial: return serial(true)
    case S.warning: return hatching(0,50,11,45,64,'#ef6027')+box(0,128,320,5,white)+font('CAUTION',46,201,48,white,2)+font('H I G H   E N E R G Y',50,248,20,white,1)
    case S.monitor: {
      let content = box(20,20,280,280,'#101619',15)+font('K / LINK',44,75,32,white,7)+box(45,90,230,3,white)
      for(let i=0;i<10;i++) content+= box(49+23*i,116,13,25,i<8?'#df4b32':'#33424b')
      return content + font('08',40,250,106,'#dcdfcd')+crest(216,212,.6,'#be4831',red)+box(45,266,230,3,white)
    }
    case S.brow: return box(0,0,25,320,red)+box(35,0,10,320,red)+crest(109,133,.57,white,red)+font('24',171,183,87,white,-4)+box(80,218,185,5,white)+font('KORVA',77,264,30,white,10)
    case S.insignia: return box(20,20,280,280,'#717a7a',38)+box(26,26,268,268,'#272f32',37)+crest(161,132,1.1,white,red)+font('K O R V A',78,260,34,white,2)
    case S.vent: {
      let data = box(18,17,284,286,'#282e33',16)
      for(let i=0;i<6;i++) {
        data+=box(35,36+i*42,250,32,'#0f1216',7)+box(38,56+i*42,244,12,'#4d565b',5)+box(42,57+i*42,238,2,'#d2d2c9',1)
      }
      return data
    }
    case S.tag: {
      let code = ''
      for(let i=0;i<57;i++) if(hash(i,2)>.3) code+=box(45+i*4,145,1+hash(i,9)*4,72,pen)
      return box(24,31,272,260,'#b8c1bc',8)+font('UNIT  //  07',46,100,34,pen,2)+box(45,119,226,4,pen)+code+font('094  8451  0604',48,257,25,pen,1)
    }
    default: return ''
  }
}

for (let id=0; id<grid*grid; id++) {
  const [color, r, m] = config[id]
  const base = [color>>16,(color>>8)&255,color&255]
  let svg = markings(id)
  const fabric = id<=S.eclipse || [S.webbing,S.pouch,S.insignia,S.cord].includes(id)
  const glass = [S.lens,S.monitor,S.diode].includes(id)
  // Screen-printed marks, stitching and frayed paint.
  if(id===S.pouch || id===S.webbing || id===S.cord) {
    const xs = id===S.pouch?[22,35,285,298]:[30,290]
    for(const x of xs) {
      svg+=box(x-4,0,9,n,'#25282a')
      for(let y=0;y<n;y+=12) svg+=box(x-2,y,4,8,'#868983',1.5)
    }
    if(id===S.pouch) {
      for(const y of [26,294]) {
        svg+=box(0,y-4,n,9,'#272a2a')
        for(let x=0;x<n;x+=12) svg+=box(x,y-2,8,4,'#868983',1.5)
      }
    }
  }
  if(!fabric && !glass) for (let i=0; i<122; i++) {
    const px = hash(i,id+128)*n,py = hash(i+1,id+329)*n
    const edge = min(px,py,n-px,n-py)
    const size = hash(i+5,id)*(edge<40?1.4:.55)
    svg+='<g transform="translate('+px+' '+py+') rotate('+hash(i,143)*180+')" opacity="'+(.12+hash(i,71)*.54)+'">'+
      box(0,0,1+hash(i,143)*size*29,size+.4,hash(i,233)>.4?'#d7d9cd':'#282e30')+'</g>'
  }
  const decal = svg.length?await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320">'+svg+'</svg>')).ensureAlpha().raw().toBuffer():null
  for (let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const u = id%grid*n+x, v = Math.floor(id/grid)*n+y
    const off = (v*width+u)*3, tex = (y*n+x)*4
    const alpha = decal ? decal[tex+3]/255 : 0
    const fine = hash(u,v)-.5
    const meso = noise(u,v,4)-.5
    const macro = noise(u,v,19)-.5
    const low = noise(u,v,62)-.5
    const grain = fine*13 + meso*9 + macro*10 + low*10
    let value = grain, height = fine*.11 + meso*.14, roughness = r + grain*1.7, metalness=m
    if(fabric) {
      const twill = sin(x*PI*.7)*cos(y*PI*.9)+sin((x+y)*PI*.5)*.42
      const stitching = x%13===0 || y%13===0 ? 1 : 0
      const wrinkle = sin((x+3*y)*.085 + noise(u,v,54)*14)*.55 + sin(y*.26+noise(u,v,26)*7)*.35
      const crease = (abs(sin(y*.055+x*.014+noise(u,v,57)*6))**11-.17)*noise(v,u,46)
      value += twill*5 + wrinkle*7 + stitching*6 - crease*22
      height += twill*.145 + wrinkle*.78 + stitching*.125 - crease*1.8
      if(id===S.drift || id===S.eclipse) {
        const X = Math.floor(u/3)*3, Y = Math.floor(v/3)*3
        const density = .48*noise(X,Y,33) + .32*noise(X,Y*1.7,13) + .2*noise(X,Y,5)
        value += (density>.69?-55:density>.61?-29:density>.5?-9:density>.37?4:18)
      }
      if(id===S.liner || id===S.webbing) {
        const rib = sin((id===S.liner?y:x)*1.44)
        height += rib * .18
        value += rib * 7
      }
    } else if(!glass) {
      const border = min(x,y,n-x,n-y)
      const scars = low*25+macro*15+meso*8+fine*8
      const damage = max(0,1-border/34)
      if (scars+damage*15>18) {
        value -= 48
        height-=.28
        metalness+=84
      }
      if (border<16+macro*6) value+=12
    } else if (id===S.lens) {
      const strip = max(0,1-abs(y-70+17*sin((x+125)/137))/80)
      value = fine*4 + strip*strip*112 + max(0,y-220)*.48
      height *= .08
    } else if (id===S.diode) {
      value=0
      height=0
    }
    for(let c=0;c<3;c++) albedo[off+c] = clamp(lerp(base[c],alpha?decal[tex+c]:0,alpha) + value*(alpha>0?.5:1))
    z[off/3] = height+alpha*(fabric?.24:.075)
    orm[off] = 255
    orm[off+1] = clamp(roughness)
    orm[off+2] = clamp(metalness)
  }
}
for(let i=0; i<z.length; i++) {
  const x = ((z[i-1]||0)-(z[i+1]||0))*.55
  const y = ((z[i+width]||0)-(z[i-width]||0))*.55
  const k = 127.5/Math.hypot(x,y,1)
  normal[i*3] = clamp(127.5+x*k)
  normal[i*3+1] = clamp(127.5+y*k)
  normal[i*3+2] = clamp(127.5+k)
}
for (const [name,pixels,quality] of [['base',albedo,89],['surface',orm,64],['detail',normal,66]]) {
  const info = await sharp(Buffer.from(pixels),{raw:{width,height:width,channels:3}}).webp({quality}).toFile(dst+'korva-'+name+'.webp')
  console.log(name,info.size)
}
