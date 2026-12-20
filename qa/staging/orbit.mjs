import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1440,height:810}})
const base='qa/review/'+(process.argv[2]||'orbit')
mkdirSync(base,{recursive:true})
p.on('pageerror',e=>console.log(e.stack))
p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.text().slice(0,200))})
const snap=async(name,t=1100)=>{
  await p.waitForTimeout(t)
  await p.screenshot({path:base+'/'+name+'.jpg',quality:94})
}
try{
await p.goto(process.argv[3]||'http://127.0.0.1:5181/?review')
await p.waitForSelector('#operator-view.ready')
await p.click('#sections [data-dialog=operator]')
await p.mouse.move(1,2)
await snap('arc')
await p.keyboard.press('3')
await snap('recon',1800)
await p.keyboard.press('2')
await snap('vex',1700)
const tiles=[]
for(let i=0;i<8;i++){
  if(i>0){
    await p.mouse.move(670,420)
    await p.mouse.down()
    await p.mouse.move(757.27,420,{steps:4})
    await p.mouse.up()
  }
  await p.waitForTimeout(460)
  const input=await sharp(await p.screenshot({clip:{x:440,y:40,width:670,height:700}})).resize(320,336).png().toBuffer()
  tiles.push({input,left:(i%4)*320,top:Math.floor(i/4)*336})
}
await sharp({create:{width:1280,height:672,channels:3,background:'black'}}).composite(tiles).jpeg({quality:94}).toFile(base+'/turn.jpg')
await p.keyboard.press('x')
await snap('vex-inspect',2900)
await p.keyboard.press('Escape')
await p.keyboard.press('Escape')
await p.click('#multi')
await snap('multi')
await p.click('#back-net')
for(const d of ['settings','records','profile','controls']){
 await p.click('#home [data-dialog='+d+']');await snap(d,650)
 await p.keyboard.press('Escape')
}
}finally{await browser.close()}
