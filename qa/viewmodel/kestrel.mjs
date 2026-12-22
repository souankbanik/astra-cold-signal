import {check} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
const dir='release/review/rifle/'
mkdirSync(dir,{recursive:true})
await check('/qa/viewmodel/',async p=>{
 await p.waitForFunction(()=>window.done)
 for(const [name,state] of Object.entries({hip:{},aim:{ads:1},reload:{reload:.58}})){
  await p.evaluate(s=>window.paint({...s,weapon:2,ammo:10}),state)
  await p.screenshot({path:dir+name+'.jpg',quality:93})
 }
},960,540)
