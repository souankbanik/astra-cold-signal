import {check} from '../browser.mjs'
import assert from 'node:assert/strict'
await check('/?review',async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const image=tag=>page.screenshot({path:'qa/review/match-'+tag+'.jpg',quality:95})
 await page.evaluate(()=>{review.settings.quality=1;review.setSeed(347);review.freeze()})
 await page.click('#deploy')
 await page.waitForFunction(()=>review.state==='playing',null,{timeout:70000})
 const progress=async kind=>page.evaluate(kind=>{
   const {sim}=review
   const due=()=>kind==='respawn'?sim.player.death>.5:kind==='return'?sim.player.life>1&&sim.player.shield>0:sim.status!=='playing'
   // Fast-forward actual rules with bot controls in the local seat. No
   // arbitrary changes to health, timers, scores or match results.
   sim.player.bot=true
   for(let i=0;i<30000&&!due()&&sim.status==='playing';i++){
     sim.tick()
     if(i%10===0 && !due())sim.events.length=0
   }
   sim.player.bot=false
   review.step(1/60)
   return [sim.time,sim.player.life,sim.player.death,sim.score,sim.status,review.state]
 },kind)
 const death=await progress('respawn')
 assert.ok(death[2]>.49)
 await image('respawn')
 const active=await progress('return')
 assert.ok(active[1]>1&&active[2]<0)
 await image('shield')
 const end=await progress('finish')
 console.log({death,active,end})
 assert.equal(end[5],'ending')
 await page.evaluate(()=>review.step(.09))
 await image('finish')
 await page.evaluate(()=>review.freeze(false))
 await page.waitForSelector('#summary')
 await page.waitForTimeout(430)
 await image('summary')
 await page.click('#retry')
 await page.waitForFunction(()=>review.state==='playing')
 assert.deepEqual(await page.evaluate(()=>review.sim.score),[0,0])
 assert.equal(await page.evaluate(()=>review.settings.records.solo.runs),1)
 assert.deepEqual(errors,[])
})
