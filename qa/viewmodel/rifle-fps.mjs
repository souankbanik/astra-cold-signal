// Run on the Vite dev server with ASTRA_URL set to its origin.
// node qa/viewmodel/rifle-fps.mjs <run-name> [--high | --auto] [--vex]
// Wall-clock requestAnimationFrame intervals, excluding startup and screenshots.
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const vex=process.argv.includes('--vex'),weapon=vex?1:2
const dir=vex?'release/review/vex/':'release/review/rifle/'
const label=process.argv[2]||(vex?'vex':'frostline')
mkdirSync(dir,{recursive:true})
const auto=process.argv.includes('--auto'),high=auto||process.argv.includes('--high')
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-background-timer-throttling']})
try{
 const p=await b.newPage({viewport:high?{width:1920,height:1080}:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto((process.env.ASTRA_URL||'http://127.0.0.1:5181')+'/?review')
 await p.waitForFunction(()=>window.review)
 await p.evaluate(q=>{review.settings.quality=q;review.setSeed(245)},auto?-1:high?2:1)
 await p.click('#kit-preview')
 await p.click('#primaries button:nth-child('+(weapon+1)+')')
 await p.click('#equip')
 await p.click('#kit-back')
 await p.click('#deploy')
 await p.waitForFunction(()=>review.state==='playing',null,{timeout:90000})
 const info=await p.evaluate(()=>{
  const c=document.querySelector('#viewport'),gl=c.getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info')
  return [e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown',c.width,c.height,review.gfx.level,review.sim.player.weapon]
 })
 console.log(info)
 assert.equal(info[4],weapon)
 await p.keyboard.down('w')
 await p.waitForTimeout(3500)
 await p.keyboard.up('w')
 await p.evaluate(()=>{
  const a=window.samples=[]
  function frame(t){
   const q=review.sim.player
   a.push([t,q.ads,q.reload,q.stats.shots,q.stats.deaths,q.weapon,review.state])
   requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
 })
 for(let i=0;i<4;i++){
  const key=i%2?'a':'d'
  await p.keyboard.down(key)
  await p.keyboard.down('g')
  await p.waitForTimeout(1400)
  await p.keyboard.press('x')
  await p.waitForTimeout(2000)
  await p.keyboard.up('g')
  await p.keyboard.up(key)
  await p.keyboard.press('x')
  await p.keyboard.press('r')
  await p.waitForTimeout(2600)
 }
 const data=await p.evaluate(()=>samples)
 const times=data.slice(1).map((r,i)=>r[0]-data[i][0]).sort((a,b)=>a-b)
 const duration=(data.at(-1)[0]-data[0][0])/1000
 const end=await p.evaluate(()=>[review.gfx.level,review.gfx.grade.width,review.gfx.grade.height])
 const stats={info,end,duration,fps:times.length/duration,p95ms:times[Math.floor(times.length*.95)],frames:times.length,scoped:data.filter(r=>r[1]>.85).length,reloading:data.filter(r=>r[2]>0).length,shots:data.at(-1)[3],deaths:data.at(-1)[4],errors}
 console.log(stats)
 writeFileSync(dir+label+'.json',JSON.stringify({stats,data}))
 await p.screenshot({path:dir+label+'-play.jpg',quality:94})
 await p.keyboard.press('x')
 await p.waitForTimeout(600)
 await p.screenshot({path:dir+label+'-ads.jpg',quality:94})
 assert.ok(stats.scoped&&stats.reloading&&stats.shots&&!errors.length)
}finally{await b.close()}
