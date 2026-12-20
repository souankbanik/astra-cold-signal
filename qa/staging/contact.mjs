// Capture the in-hand part of each inspection. No animation clock overrides.
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const label=process.argv[3]||'contact'
assert.match(label,/^[a-z0-9_-]+$/i)
const dir='release/review/'+label
const weapons=['ARC','VEX','Kestrel']
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:1672,height:941}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
const press=k=>page.keyboard.press(k)
const snap=async(name,ms)=>{
  await page.waitForTimeout(ms)
  await page.screenshot({path:dir+'/'+name+'.jpg',quality:97})
}
try{
  await page.goto(process.argv[2]||'http://127.0.0.1:5182/')
  await page.waitForSelector('#operator-view.ready')
  await page.waitForTimeout(800)
  await page.click('#sections [data-dialog=operator]')
  await page.mouse.move(1,180)
  for(const [i,name] of weapons.entries()){
    await press(String(i+1))
    await snap(name,1700)
    await press('x')
    await snap(name+'-check',910)
    await snap(name+'-right',1570)
    await page.mouse.move(740,490)
    await page.mouse.down()
    await page.mouse.move(1089,490,{steps:9})
    await page.mouse.up()
    await snap(name+'-left',480)
    await press('Escape')
    await page.waitForTimeout(1300)
  }
  for(const ms of [240,715,1060,1530,1900,2250]){
    await press('x')
    await page.waitForTimeout(ms)
    await press('Escape')
    await press('e')
    await page.waitForTimeout(1450)
    assert.ok(await page.isVisible('#weapon-name'))
  }
  await snap('returned',300)
  assert.deepEqual(errors,[])
  const tiles=[]
  for(const [row,name] of weapons.entries()){
    for(const [col,side] of ['check','right','left'].entries()){
      const input=await sharp(dir+'/'+name+'-'+side+'.jpg').resize(640,360).toBuffer()
      tiles.push({input,left:640*col,top:360*row})
    }
  }
  await sharp({create:{width:1920,height:1080,channels:3,background:'black'}})
    .composite(tiles).jpeg({quality:94}).toFile(dir+'/inspections.jpg')
  console.log('Three inspection paths, both sides, six interruptions and rapid preset changes passed without browser errors')
}finally{await browser.close()}
