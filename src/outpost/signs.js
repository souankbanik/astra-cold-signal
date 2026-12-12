import { CanvasTexture, SRGBColorSpace } from 'three'
import { randomStream } from './geometry.js'

const chalk = '#fff9e9', ink = '#161b20', yellow = '#ffbc31', orange = '#f25b22'
const emblem = 'M0 72L48 0H60L108 72H91L54 16L17 72Z M25 72L54 29L83 72H66L54 54L42 72Z M48 72L54 63L60 72Z'

// One mipmapped decal sheet. Artwork is built at load time without relying on
// downloaded fonts. A separate inset around each cell prevents colour bleed.
export function signsAtlas() {
  const size = 2048, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  const signs = {}, random = randomStream(31942)
  function cell(key, x, y, w, h, draw) {
    const pad = 4
    c.save()
    c.translate(x+pad, y+pad)
    c.scale((w-2*pad)/w, (h-2*pad)/h)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    draw(w,h)
    c.restore()
    const u = (x+pad)/size, v = 1-(y+pad)/size, s = (x+w-pad)/size, t = 1-(y+h-pad)/size
    signs[key] = [[u,t],[s,t],[s,v],[u,v]]
  }
  function rect(x,y,w,h,col = chalk) {
    c.fillStyle = col
    c.fillRect(x,y,w,h)
  }
  function path(d, col = chalk) {
    c.fillStyle = col
    c.fill(new Path2D(d))
  }
  function logo(x,y,h,col) {
    c.save()
    c.translate(x,y)
    c.scale(h/72,h/72)
    path(emblem, col)
    c.restore()
  }
  // Widths are explicit so an alternate platform font cannot overflow a sign.
  function type(text, x,y,w,h,col = chalk, font = '900 96px Arial, sans-serif') {
    c.save()
    c.font = font
    c.textBaseline = 'alphabetic'
    c.fillStyle = col
    const m = c.measureText(text)
    c.translate(x,y+h)
    c.scale(w/(m.width||1),h/(m.actualBoundingBoxAscent||70))
    c.fillText(text,0,0)
    c.restore()
  }
  function bars(x,y,w,h,col=ink) {
    for (let i=0; i<w; i+=2+Math.floor(random()*6)) rect(x+i,y,1+Math.floor(random()*4),h,col)
  }
  for (let i=0; i<7; i++) {
    cell('0'+(i+1), i*256,0,256,256, () => {
      type('0'+(i+1),-4,8,264,236)
      c.clearRect(62,0,6,256)
      if (i!==0) c.clearRect(194,0,6,256)
    })
  }
  cell('mark',1792,0,256,256,()=>logo(0,43,170))
  cell('station',0,256,1024,256,()=>{
    logo(0,32,188)
    type('A S T R A',329,14,686,150)
    rect(325,188,696,5)
    type('K E S T R E L    R I D G E      / /      S T A T I O N   0 7',328,210,688,28)
  })
  cell('word',1024,256,512,128,()=>{
    logo(0,10,103)
    type('ASTRA',179,16,332,94)
  })
  cell('serial',1536,256,512,128,()=>{
    type('ASRU  038472  /  7',4,5,486,61)
    type('45 R1    •    KESTREL  462',6,84,385,35)
    bars(412,82,94,39,chalk)
  })
  cell('stripe',1024,384,1024,128,(w,h)=>{
    rect(0,0,w,h,ink)
    for (let i=-128;i<w;i+=128) {
      c.save()
      c.translate(i,0)
      path('M0 128L70 0H134L64 128Z',yellow)
      c.restore()
    }
  })
  const titles = ['OPERATIONS','GENERATOR','CRYOGENICS','RESEARCH','TRANSFER','FREIGHT','UPLINK']
  titles.forEach((name,i)=>cell(name,i%4*512,512+Math.floor(i/4)*128,512,128,()=>{
    type(name,3,2,500,77)
    rect(4,95,502,3)
    type('KR   /   RESEARCH    STATION   07',4,108,289,17)
    type('SECTOR   0'+(i+1),376,108,130,17)
  }))
  cell('clear',1536,640,512,128,()=>{
    type('KEEP  CLEAR',0,22,510,84)
    rect(0,3,512,6)
    rect(0,119,512,6)
  })
  for (let i=0; i<2; i++) {
    const id = i ? 'B' : 'A'
    const text = i ? 'BRAVO' : 'ALPHA'
    cell(id,i*256,768,256,256,()=>{
      type(id,10,5,237,193)
      type('R E L A Y    / /    '+text,14,218,221,29)
    })
    for (let d=0; d<2; d++) {
      cell(id+(d?'R':'L'),512+d*512,768+i*128,512,128,(w,h)=>{
        rect(0,0,w,h,ink)
        rect(4,4,w-8,h-8,chalk)
        rect(6,6,w-12,h-12,ink)
        rect(7,7,116,114,orange)
        type(id,24,17,80,92)
        type('R E L A Y',144,20,116,21)
        type(text,143,53,223,55)
        path(d?'M393 50H448L427 27H456L493 64L456 101H427L448 78H393Z':
          'M490 50H435L456 27H427L390 64L427 101H456L435 78H490Z')
      })
    }
  }
  cell('voltage',1536,768,256,256,()=>{
    path('M128 0L256 235H0Z',ink)
    path('M128 19L240 226H16Z',yellow)
    path('M130 55H168L126 130L167 119L112 211L124 158L90 165Z',ink)
  })
  cell('bio',1792,768,256,256,()=>{
    rect(0,0,256,256,chalk)
    rect(8,8,240,80,'#b72009')
    type('WARNING',19,22,216,52)
    type('LOW TEMP',14,104,225,35,ink)
    type('AUTHORISED',14,151,225,30,ink)
    type('ACCESS ONLY',14,188,225,30,ink)
    bars(16,228,219,18)
  })
  cell('manifest',0,1024,512,256,(w,h)=>{
    rect(0,0,w,h,'#dbdcd0')
    logo(15,8,52,ink)
    type('K R    +    0 7',104,13,154,26,ink)
    type('SCIENCE  &  LOGISTICS',104,46,150,13,ink)
    rect(279,8,218,52,ink)
    type('A 1  -  8 0 1  /  2',294,18,187,30)
    rect(13,72,486,3,ink)
    type('FREIGHT   MANIFEST',16,87,267,23,ink)
    type('CNTR  00145 – 0007',16,124,265,28,ink)
    type('STOW   UPRIGHT',322,87,166,22,ink)
    type('TOTAL    0420 KG',322,128,166,19,ink)
    bars(16,169,352,55)
    type('9 4 3 6 8 4 5 1 5 3 8 5 0 9 1 1 6 5 4 4',16,230,347,15,ink)
    path('M401 214V190H386L414 159L442 190H427V214ZM461 214V190H446L474 159L502 190H487V214Z',ink)
    rect(389,220,110,13,ink)
  })
  cell('arrows',512,1024,256,256,()=>{
    path('M34 203V78H0L54 0L108 78H74V203ZM182 203V78H148L202 0L256 78H222V203Z')
    rect(0,218,256,38)
  })
  cell('fragile',768,1024,256,256,()=>{
    path('M35 0H221V64Q221 142 143 142V213H208V249H48V213H113V142Q35 142 35 64Z')
    c.globalCompositeOperation='destination-out'
    path('M142 0H173L116 60L151 48L97 121L111 77L86 81Z')
  })
  cell('lcd',1024,1024,512,256,(w,h)=>{
    rect(0,0,w,h,'#0c222f')
    const ice = '#7ffbff'
    type('K R  -  0 7    >    U P L I N K',14,14,301,23,ice)
    type('94.6',420,14,72,23,yellow)
    rect(16,48,476,2,ice)
    for(let i=0;i<40;i++) {
      const h = 5+random()*111
      rect(18+i*12,127-h/2,8,h,i>31?yellow:ice)
    }
    type('S I G N A L     A C Q U I S I T I O N',16,210,306,19,ice)
    bars(404,207,85,25,ice)
  })
  cell('danger',1536,1024,512,256,(w,h)=>{
    rect(0,0,w,h,ink)
    rect(8,8,496,102,'#bd2108')
    type('D A N G E R',27,26,449,63)
    type('HIGH  VOLTAGE',20,130,472,67,yellow)
    type('ISOLATE   BEFORE   SERVICING',22,212,468,25)
  })
  cell('ridge',0,1280,1024,256,()=>{
    type('KESTREL RIDGE',0,1,1014,176)
    type('A S T R A     / /     R E S E A R C H    S T A T I O N    0 7',5,206,1012,44)
  })
  cell('extract',1024,1280,512,128,()=>{
    type('EXTRACTION',0,0,508,87)
    type('K R     / /    L A N D I N G    Z O N E',6,102,498,22)
  })
  cell('restricted',1536,1280,512,128,()=>{
    rect(0,0,512,128,'#9a260d')
    type('RESTRICTED',13,12,485,64)
    type('A U T H O R I S E D    A C C E S S    O N L Y',14,91,480,23)
  })
  cell('vent',1024,1408,1024,128,(w,h)=>{
    rect(0,0,w,h,'#181d22')
    for (let i=0;i<w;i+=16) {
      rect(i+5,0,6,h,'#374049')
      rect(i+5,0,2,h,'#69737b')
    }
  })
  cell('ventGrid',0,1536,512,512,()=>{
    rect(0,0,512,512,'#10171a')
    for (let i=0; i<512; i+=16) {
      rect(0,i,512,11,'#353f43')
      rect(0,i,512,4,'#727f8a')
      rect(0,i+6,512,6,'#21282c')
    }
    for (let i=4; i<=512; i+=126) {
      rect(i-4,0,8,512,'#161a1e')
      rect(i-1,0,6,512,'#4a565f')
    }
  })
  cell('fan',512,1536,512,512,()=>{
    rect(0,0,512,512,'#252d33')
    c.translate(256,256)
    c.fillStyle=ink
    c.beginPath()
    c.arc(0,0,235,0,Math.PI*2)
    c.fill()
    for(let i=0;i<7;i++){
      c.rotate(2*Math.PI/7)
      path('M0 -36Q-21 -92 34 -200Q72 -222 132 -167Q116 -98 23 -12Z','#687379')
    }
    for(let i=0; i<28; i++){
      c.rotate(Math.PI/14)
      rect(-2,0,4,238,'#202429')
    }
    for(let i=40;i<=240;i+=15){
      c.strokeStyle='#181d23'
      c.lineWidth=8
      c.beginPath()
      c.arc(0,0,i,0,Math.PI*2)
      c.stroke()
      c.strokeStyle='#7d898f'
      c.lineWidth=3
      c.stroke()
    }
    c.fillStyle='#3c4347'
    c.beginPath()
    c.arc(0,0,43,0,Math.PI*2)
    c.fill()
  })
  cell('insulator',1024,1536,512,512,(w,h)=>{
    rect(0,0,w,h,ink)
    for(let j=0;j<32;j++) for(let i=0;i<26;i++) {
      c.save()
      c.translate(i*20+(j%2)*10,j*16)
      path('M-7 -3L0 -7L7 -3V4L0 8L-7 4Z','#313b42')
      path('M-7 -3L0 -7L7 -3V-1L0 -5L-7 -1Z','#6d767e')
      c.restore()
    }
  })
  cell('supply',1536,1536,512,224,()=>{
    path('M57 40H114V83H156V139H114V181H57V139H15V83H57Z')
    type('RELIEF',187,29,310,93)
    rect(191,137,302,6)
    type('H I G H   A L T I T U D E',193,155,301,29)
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.name = 'Kestrel / sign paint and equipment labels'
  return { texture, signs }
}
