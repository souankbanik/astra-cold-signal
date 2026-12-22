import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='release/review/armory/'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 for(const touch of [false,true]){
 const p=await b.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:844,height:390}:{width:1917,height:867}})
 const act=s=>touch?p.tap(s):p.click(s)
 await p.goto('http://127.0.0.1:5181/?review')
 await act('#kit-preview')
 await p.waitForSelector('#primaries button')
 await act('#primaries button:nth-child(3)')
 await p.waitForTimeout(1600)
 for(const [width,height] of touch?[[844,390],[640,360],[568,320],[915,412]]:[[1917,867],[1280,720],[1024,768]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(410)
 await p.screenshot({path:dir+width+'.jpg',quality:92})
 const clipped=await p.evaluate(()=>[...document.querySelectorAll('#rack,#spec,#rack button,#spec button,.attribute,.attribute span,#kit-tabs button')].filter(e=>e.offsetWidth&&(e.getBoundingClientRect().bottom>innerHeight*.91||e.getBoundingClientRect().top<innerHeight*.095&&!e.closest('#kit-tabs')||e.scrollWidth>e.clientWidth+3&&!e.matches('.primary'))).map(e=>e.id||e.innerText))
 assert.deepEqual(clipped,[],String(width))
 }
 await p.setViewportSize(touch?{width:844,height:390}:{width:1917,height:867})
 await act('#equip')
 assert.equal(await p.innerText('#equip span'),'EQUIPPED')
 await p.waitForTimeout(400)
 await p.screenshot({path:dir+(touch?'mobile':'desktop')+'.jpg',quality:92})
 if(!touch){
   const box=await p.locator('#operator-view').boundingBox()
   const x=box.x+box.width/2,y=box.y+box.height/2
   await p.mouse.move(x,y)
   await p.mouse.down()
   for(const dx of [-58,58]){
     await p.mouse.move(x+dx,y,{steps:6})
     await p.waitForTimeout(550)
     await p.screenshot({path:dir+'angle'+dx+'.jpg',quality:92})
   }
   await p.mouse.up()
 }
 await p.close()
 console.log(touch?'Landscape touch passed':'Desktop passed')
 }
}finally{await b.close()}
