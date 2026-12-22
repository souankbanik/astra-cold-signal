import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const touch=process.argv.includes('--touch')
const dir='release/review/pause'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:844,height:390}:{width:1907,height:832}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 const activate=selector=>touch?p.tap(selector):p.click(selector)
 await p.goto('http://127.0.0.1:5181/?review')
 await activate('#deploy')
 await p.waitForFunction(()=>review.state==='playing',null,{timeout:60000})
 await p.evaluate(()=>{
   const {sim}=review
   sim.score=[28,29]
   sim.remaining=378
   sim.frame=105*60
   Object.assign(sim.player.stats,{score:1325,kills:11,deaths:6,assists:4,signals:1,critical:3,combo:4,shots:130,hits:54})
 })
 if(touch)await p.tap('.t-pause')
 else await p.keyboard.press('p')
 await p.waitForSelector('#pause')
 const snap=async(name,w)=>{
  await p.waitForTimeout(320)
  await p.screenshot({path:dir+'/'+(touch?'touch-':'')+name+w+'.jpg',quality:93})
  const clipped=await p.evaluate(()=>[...document.querySelectorAll('#pause button,#summary button,#dialog-content .setting,#dialog-content .control-line,#pause-title,.pause-score,.stat,#pause,#summary')].filter(e=>e.offsetWidth&&((!e.matches('.primary')&&e.scrollWidth>e.clientWidth+2)||(getComputedStyle(e).overflowY!=='visible'&&!e.matches('.primary')&&e.scrollHeight>e.clientHeight+2)||e.getBoundingClientRect().left< -1||e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.id||e.innerText))
  if(clipped.length)errors.push({w,name,clipped})
 }
 const dims=touch?[[844,390],[640,360],[568,320]]:[[1907,832],[1280,720],[844,390],[640,360],[390,844],[320,568],[768,1024]]
 for(const [width,height] of dims){
  await p.setViewportSize({width,height})
  await snap('pause',width)
  if(touch||[1907,320,640,390].includes(width))for(const tab of ['settings','controls']){
    await activate('#pause [data-dialog='+tab+']')
    await snap(tab,width)
    await activate('#go-back')
  }
 }
 await activate('#resume')
 await p.waitForFunction(()=>review.state==='playing')
 await p.evaluate(()=>{const {sim}=review;review.freeze();sim.score=[40,36];sim.remaining=51;sim.finish(0);review.step();sim.endTime=3.1;review.step()})
 await p.waitForSelector('#summary')
 for(const [width,height] of dims){
   await p.setViewportSize({width,height})
   await snap('result',width)
 }
 await activate('#return')
 await p.waitForSelector('#deploy')
 assert.deepEqual(errors,[])
 console.log('Pause, settings, controls, resume, results and menu passed')
}finally{await b.close()}
