import {check} from '../browser.mjs'
import assert from 'node:assert/strict'
await check('/?review',async p=>{
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.waitForFunction(()=>window.review)
 await p.click('#difficulty')
 await p.evaluate(async()=>{
   const s=review.sound
   await s.ready
   window.heard=[]
   const play=s.play.bind(s)
   s.play=(name,...rest)=>{
     const v=play(name,...rest)
     if(v&&rest[3]===s.master)heard.push(name)
     return v
   }
 })
 const click=async sel=>{await p.click(sel);await p.waitForTimeout(200)}
 await click('#difficulty')
 await click('#home [data-dialog=settings]')
 await click('.toggle')
 await click('#go-back')
 await click('#multi')
 await click('#back-net')
 await click('#kit-preview')
 await click('#primaries button:nth-child(3)')
 await click('#equip')
 await click('#kit-back')
 await click('#deploy')
 await p.waitForFunction(()=>review.state==='playing',null,{timeout:90000})
 await p.keyboard.press('p')
 await click('#pause [data-dialog=controls]')
 await click('#go-back')
 await click('#resume')
 await p.evaluate(()=>{const {sim}=review;review.freeze();sim.finish(0);review.step();sim.endTime=3.1;review.step()})
 await click('#return')
 const clips=await p.evaluate(()=>[...new Set(heard)])
 console.log(clips)
 for(const name of ['kitCloth','kitSling','kitTick','kitLatch','kitRail','kitVex','kitArc'])assert.ok(clips.includes(name),name)
 assert.deepEqual(errors,[])
 console.log('Menu clips played through the master bus')
})
