import { BufferGeometry, Float32BufferAttribute, CanvasTexture, SRGBColorSpace, MeshStandardMaterial, DoubleSide } from 'three'
import { seededRandom, PI2 } from '../game/math.js'

// Atlas shared across all maintenance props, authored once on initialization.
// The top half wraps around the cones. The lower left wraps the primer cans.
function markings(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=768
  const c=canvas.getContext('2d'), rnd=seededRandom(0x7aa2)
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  function text(str,x,y,w,h,color){
    c.font='900 74px Arial'
    c.save()
    c.translate(x,y)
    c.scale(w/c.measureText(str).width,h/56)
    c.fillStyle=color
    c.fillText(str,0,0)
    c.restore()
  }
  const ice='#f5f4e5', ink='#1b2a36', orange='#f04b10'
  const gradient=c.createLinearGradient(0,0,0,384)
  for(const [s,color]of [[0,'#eb390b'],[.55,'#ff581a'],[.93,'#de3714'],[1,'#68251a']])gradient.addColorStop(s,color)
  rect(0,0,768,768,ice)
  rect(0,0,768,384,gradient)
  for(const [y,h] of [[76,45],[168,61]]){
    rect(0,y-2,768,h+5,'#963623')
    rect(0,y,768,h,ice)
    rect(0,y+h-2,768,2,'#d3d7cc')
    for(let i=-2;i<98;i++){
      c.beginPath()
      c.moveTo(i*8,y);c.lineTo(i*8+15,y+h)
      c.strokeStyle='#adb4b346';c.lineWidth=1;c.stroke()
    }
  }
  for(const x of [100,484]){
    rect(x-56,281,112,23,'#8f2d13')
    text('KR  •  07',x-49,298,98,12,ice)
  }
  for(let i=0;i<58;i++){
    rect(rnd()*768,331+rnd()*40,1+rnd()*7,16+rnd()*18,'#34241b39')
  }
  // Lifted enamel around a rolled steel rim, a worn product label, and drips.
  rect(0,384,512,384,ink)
  rect(0,408,512,328,ice)
  rect(0,426,512,113,'#d44110')
  rect(0,706,512,18,'#eeb741')
  for(const x of [128,384]){
    text('K–12',x-69,506,138,54,ice)
    text('ALPINE PRIMER',x-81,580,162,23,ink)
    text('SALT GUARD',x-79,620,110,14,ink)
    text('09   /   OXIDE',x-79,647,113,10,ink)
    for(let i=0;i<23;i++)rect(x-80+4*i,662,1+rnd()*2.55,28,ink)
    rect(x+46,603,39,68,ink)
    rect(x+49,607,33,61,orange)
    for(let i=0;i<4;i++)rect(x+52,680+i*3,30,1,ink)
  }
  for(let i=0;i<14;i++){
    const x=rnd()*510, d=rnd()**2*147
    rect(x,384,2+rnd()*4,d,orange)
  }
  // Shared neutral swatch for rubber and exposed metal.
  rect(512,384,256,384,'#f2f2ef')
  // Wind pennants, striped in faded rescue orange.
  rect(534,420,202,322,'#ef511a')
  rect(534,444,202,44,ice)
  rect(534,555,202,35,ice)
  rect(534,597,202,5,ice)
  for(let i=0;i<170;i++)rect(534,420+1.85*i,202,.58,'#81210e66')
  rect(534,420,11,320,'#af2c12')
  rect(725,420,11,320,'#af2c12')
  text('07',569,714,132,84,'#eddfbb')
  for(let i=0;i<32000;i++){
    const x=rnd()*768,y=rnd()*768
    const s=.45+rnd()*2
    c.globalAlpha=.03+rnd()**4*.44
    rect(x,y,s,s,i%3===0?ice:ink)
    if(i%35===0)rect(x,y,rnd()*28,.75,ice)
    if(y>248&&y<384&&i%6===0)rect(x,y,rnd()*6,2+rnd()*13,'#52341d')
  }
  c.globalAlpha=1
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace; map.anisotropy=4
  return map
}

export function finish(){
  const material=new MeshStandardMaterial({
    map:markings(),vertexColors:true,side:DoubleSide,roughness:.62,metalness:.17
  })
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 surface; varying vec2 finish;\n'+s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfinish=surface;')
    s.fragmentShader='varying vec2 finish;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=finish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=finish.y;')
  }
  material.customProgramCacheKey=()=> 'maintenance-surfaces'
  return material
}

const steel=[.41,.46,.49],rubber=[.03,.036,.044],orange=[.76,.112,.014],white=[1,1,1]
class Lathe {
  constructor(center) {
    this.center=center;this.p=[];this.c=[];this.u=[];this.i=[];this.f=[]
  }
  ring(y,r,n,color,rough=.56,metal=.07,band=null,join=true,shape){
    const start=this.p.length/3
    for(let j=0;j<=n;j++){
      const a=j/n*PI2
      let x=r*Math.sin(a),z=r*Math.cos(a)
      if(shape==='base'){
        const k=.995/Math.max(.75,Math.abs(Math.sin(a)),Math.abs(Math.cos(a)))
        x*=k;z*=k
      }else if(shape==='tin'){
        const dent=Math.pow(Math.max(0,Math.cos(a-.57)),10)*Math.sin((y-.014)/.295*Math.PI)
        x*=1-.108*dent;z*=1-.168*dent
      }
      this.p.push(x,y-this.center,z)
      this.c.push(...color)
      this.f.push(rough,metal)
      this.u.push(...(band?[ (band[0]+band[1]*j/n)/768,1-band[2]/768 ]:[(554+j/n*175)/768,1-(393+y*24)/768]))
      if(j&&join){
        const k=start+j
        this.i.push(k-n-2,k-n-1,k, k-n-2,k,k-1)
      }
    }
  }
  finish(){
    const geo=new BufferGeometry()
    geo.setIndex(this.i)
    for(const [key,array,size] of [['position',this.p,3],['color',this.c,3],['uv',this.u,2],['surface',this.f,2]]){
      geo.setAttribute(key,new Float32BufferAttribute(array,size))
    }
    geo.computeVertexNormals()
    const n=geo.attributes.normal
    for(let i=0;i<this.p.length/3;i+=17){
      if(i+16>=this.p.length/3)break
      const x=n.getX(i)+n.getX(i+16),y=n.getY(i)+n.getY(i+16),z=n.getZ(i)+n.getZ(i+16)
      const scale=1/Math.max(.01,Math.hypot(x,y,z))
      for(const j of [i,i+16])n.setXYZ(j,x*scale,y*scale,z*scale)
    }
    return geo
  }
}

export function coneGeometry(){
  const g=new Lathe(.174)
  const base=(y,r,c=rubber,join=true)=>g.ring(y,r,16,c,.87,.03,null,join,'base')
  base(.007,.002,rubber,false);base(.006,.19);base(.016,.212);base(.053,.208);base(.064,.196);base(.064,.10)
  const band=(y,r,s,join=true)=>g.ring(y,r,16,white,.487,.09,[1,766,s],join)
  band(.062,.153,381,false)
  band(.081,.15,367)
  band(.419,.086,172)
  band(.641,.041,42)
  band(.698,.035,3)
  g.ring(.704,.032,16,orange,.42,.09)
  g.ring(.702,.021,16,orange,.42,.11)
  g.ring(.603,.023,16,[.052,.013,.005],.82,.04)
  g.ring(.595,.001,16,[.009,.004,.004],.91,.03)
  return g.finish()
}

export function canGeometry(){
  const g=new Lathe(.16)
  const rim=(y,r,c=steel,join=true)=>g.ring(y,r,16,c,.32,.74,null,join)
  const panel=(y,s,join=true)=>g.ring(y,.134,16,white,.56,.22,[2,506,s],join,'tin')
  rim(.009,.001,steel,false)
  rim(.009,.114);rim(.001,.118);rim(.001,.138);rim(.015,.139)
  panel(.014,764)
  panel(.165,566)
  panel(.307,386)
  rim(.306,.138);rim(.318,.139);rim(.321,.129);rim(.313,.113)
  rim(.311,.109,orange)
  rim(.312,.003,[.55,.078,.019])
  return g.finish()
}
