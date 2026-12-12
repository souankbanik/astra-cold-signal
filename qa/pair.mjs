import sharp from 'sharp'
import {randomInt} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import fs from 'node:fs/promises'
const dir=join(tmpdir(),'astra-frame-review')
const round=process.argv[2]||'01'
const pairs=process.argv[3]?JSON.parse(process.argv[3]):[['main-intro.jpg','22-13'],['main-ads.jpg','19-13'],['main-shot.jpg','20-13']]
const width=1104,height=621
const key=[]
for(const [i,[local,ref]] of pairs.entries()){
  const files=['qa/review/'+local,join(dir,'frame-'+ref+'.png')]
  const side=randomInt(2)
  if(side===1)files.reverse()
  const layers=[]
  for(const [n,file] of files.entries()){
    // Match dimensions and mask both corners identically to hide overlays.
    const left=(width+8)*n
    const normalized=await sharp(file).resize(width,height).png().toBuffer()
    const mask=Buffer.from('<svg width="1104" height="621"><path fill="#0d1013" d="M0 483H304V621H0zM987 460h117v161H987z"/></svg>')
    const img=await sharp(normalized).composite([{input:mask}]).png().toBuffer()
    layers.push({input:img,top:0,left})
  }
  const name='comparison-'+round+'-'+String.fromCharCode(97+i)+'.png'
  await sharp({create:{width:2*width+8,height,channels:3,background:'#0d1013'}}).composite(layers).png({compressionLevel:4}).toFile(join(dir,name))
  key.push({name,local,ref,side:side?'right':'left'})
}
await fs.writeFile(join(dir,'review-key-'+round+'.json'),JSON.stringify(key,null,2))
console.log(key.map(k=>k.name))
