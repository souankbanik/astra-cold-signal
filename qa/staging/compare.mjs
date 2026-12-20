// Contact sheet from unaltered, equal-resolution production screenshots.
import sharp from 'sharp'
const base='release/review/'
const tiles=[]
for(const [r,page] of ['menu','loadouts'].entries()){
  for(const [c,version] of ['before','after'].entries()){
    const path=base+(c?(process.argv[2]||'after'):version)+'-'+page+'.png'
    const info=await sharp(path).metadata()
    if(info.width!==1672||info.height!==941)throw Error('Frame size '+path)
    tiles.push({input:path,left:32+1696*c,top:120+965*r})
  }
}
const header=Buffer.from(`<svg width="3432" height="112" xmlns="http://www.w3.org/2000/svg"><g font-family="Arial, sans-serif" font-size="37" fill="#e9eee7" font-weight="bold">
    <text x="32" y="76">BEFORE</text>
    <text x="1728" y="76" fill="#ff8a40">AFTER</text>
    <text text-anchor="end" x="3400" y="76" font-size="32">ASTRA   /   COLD SIGNAL</text>
</g></svg>`)
tiles.push({input:header,left:0,top:0})
await sharp({create:{width:3432,height:2058,channels:3,background:'#0a1517'}})
  .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(base+'before-after.jpg')
