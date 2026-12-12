import { check } from '../browser.mjs'
import assert from 'node:assert/strict'
const views={desk:[1440,810],small:[844,390],phone:[390,844],tiny:[320,568],mini:[568,320],wide:[1680,720],squarish:[1024,768]}
const selected=process.argv.slice(2)
const testNames=selected.length?selected:Object.keys(views)
const phases=['fight','board','clear','death','countdown','end','duel','doubles']
await check('/qa/tdmhud/',async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.waitForFunction(()=>window.sample)
  for(const name of testNames){
    const [width,height]=views[name]
    await page.setViewportSize({width,height})
    for(const label of phases){
      const touch=width<=844
      const size=label==='duel'?1:label==='doubles'?2:4
      const phase=size===4?label:'board'
      const localId=label==='doubles'?2:0
      const rect=await page.evaluate(params=>window.sample(...params),[phase,touch,size,localId])
      assert.ok(rect.x>0&&rect.x+rect.w<width&&rect.y+rect.h<height)
      await page.screenshot({path:'qa/tdmhud/'+name+'-'+label+'.jpg',quality:93})
    }
    console.log('HUD',width,height,phases.length,'captures')
  }
  assert.deepEqual(errors,[])
})
