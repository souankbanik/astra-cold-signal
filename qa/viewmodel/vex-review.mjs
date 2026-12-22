import {check} from '../browser.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir='release/review/vex/'
mkdirSync(dir,{recursive:true})
await check('/qa/viewmodel/',async p=>{
  await p.waitForFunction(()=>window.done)
  const poses={ready:{},sight:{ads:1},firing:{shot:.017,ammo:6},aimedShot:{shot:0,ads:1},
    sprint:{move:1,sprint:1,bob:1},slide:{slide:1,crouch:1},reload:{reload:.32},seated:{reload:.62}}
  for(const [name,state] of Object.entries(poses)){
    const stats=await p.evaluate(s=>window.paint({ammo:36,...s,weapon:1}),state)
    if(name==='ready'||name==='sight')console.log(name,stats)
    if(name==='sight')assert.ok(Math.abs(stats.tip[0])<1e-6)
    await p.screenshot({path:dir+name+'.jpg',quality:95})
  }
  await p.goto(new URL('catalog.html',p.url()).href)
  await p.waitForFunction(()=>window.atlas)
  await p.screenshot({path:dir+'profile.png',clip:{x:0,y:288,width:640,height:288}})
},1152,648)
