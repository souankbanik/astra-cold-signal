import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1672,height:941}})
p.on('console',m=>console.log(m.type(),m.text().slice(0,800)))
p.on('pageerror',e=>console.log(e.stack))
const base='qa/review/'+(process.argv[2]||'dev')
mkdirSync(base,{recursive:true})
const snap=async(name,t=1100)=>{await p.waitForTimeout(t);await p.screenshot({path:base+'/'+name+'.jpg',quality:94})}
try{
await p.goto(process.argv[3]||'http://127.0.0.1:5181/?review')
await p.waitForSelector('#operator-view.ready',{timeout:8500}).catch(()=>{})
await p.mouse.move(2,2)
await snap('play',900)
await p.click('#sections [data-dialog=operator]')
await p.mouse.move(2,2)
await p.keyboard.press('2')
await snap('kit',1700)
await p.keyboard.press('x')
await snap('inspect',2600)
await p.keyboard.press('Escape')
await p.keyboard.press('3')
await snap('recon',1500)
for(const [width,height] of [[844,390],[390,844],[1280,720]]){
 await p.setViewportSize({width,height});await snap('kit'+width,440)
 await p.click('#kit-back');await snap('play'+width,680);await p.click('#sections [data-dialog=operator]')
}
}finally{await browser.close()}
