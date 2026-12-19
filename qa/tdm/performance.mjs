// Measure an entire 25 s storm in the production WebSocket build.
// The QA server advances the scoreboard once. All subsequent play, network
// traffic, audio and rendering use the same code as a regular 4v4 match.
import {once} from 'node:events'
import {cpus} from 'node:os'
import {existsSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {gameServer} from '../../server/start.mjs'

// Aggregate CPU time includes the browser, host and other activity. Sample
// outside the frame loop so recording load does not interfere with play.
function cpuTime(){
  let total=0,idle=0
  for(const {times} of cpus()){
    for(const t of Object.values(times))total+=t
    idle+=times.idle
  }
  return {total,idle}
}
function busy(start){
  const now=cpuTime(),elapsed=now.total-start.total
  return elapsed?+(100*(1-(now.idle-start.idle)/elapsed)).toFixed(1):null
}
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
const game=gameServer()
game.server.listen(0,'127.0.0.1')
await once(game.server,'listening')
const b=await chromium.launch({executablePath:chrome,headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const page=await b.newPage({viewport:{width:1280,height:720}})
const issues=[]
page.on('pageerror',e=>issues.push(e.message))
page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,500))})
try{
  const session=await page.context().newCDPSession(page)
  await page.addInitScript(()=>{
    window.times={}
    new MutationObserver(()=>{
      const state=document.body.dataset.state
      times[state]??=performance.now()
    }).observe(document,{attributes:true,subtree:true,attributeFilter:['data-state']})
  })
  await page.goto('http://127.0.0.1:'+game.server.address().port+'/',{waitUntil:'domcontentloaded'})
  await page.click('#multi');await page.click('#host-room')
  await page.waitForSelector('#code')
  const room=game.hub.rooms.get(await page.textContent('#code'))
  const loadCPU=cpuTime()
  await page.click('#launch')
  await page.waitForFunction(()=>document.body.dataset.state==='playing',null,{timeout:45000})
  const report=await page.evaluate(()=>{
    const canvas=document.querySelector('#viewport'),gl=canvas.getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unavailable',
      viewport:[innerWidth,innerHeight],loadMs:Math.round(times.playing-times.loading),
      firstPaintMs:Math.round(performance.getEntriesByType('paint')[0].startTime)}
  })
  report.loadCpuBusyPct=busy(loadCPU)
  console.log('ready',report)
  await page.waitForTimeout(4500)
  let main
  const trace=[]
  session.on('Tracing.dataCollected',({value})=>{
    for(const e of value){
      if(e.name==='StormStart')main=e
      if(e.dur&&['MajorGC','MinorGC','V8.GCScavenger','V8.GCFinalizeMC'].includes(e.name))trace.push(e)
    }
  })
  await session.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,v8',transferMode:'ReportEvents'})
  const sim=room.match
  sim.score[0]=12
  const pulses=[]
  let maxTemp=0,scan=false
  const observe=setInterval(()=>{
    const p=sim.player
    if(p.thermal>0&&!scan)pulses.push(+sim.time.toFixed(2))
    if(p.thermal>maxTemp)maxTemp=p.thermal
    scan=p.thermal>0
  },50)
  const matchCPU=cpuTime()
  const timings=await page.evaluate(async()=>{
    const next=()=>new Promise(requestAnimationFrame)
    let start=await next(),last=start,wall=performance.now(),frames=[],overruns=[],widths=new Set(),actions=0
    performance.mark('StormStart')
    const keys=[[2550,'KeyQ'],[8500,'Digit2'],[9660,'Digit1'],[11400,'KeyF'],[19100,'KeyE']]
    while(last-start<25000){
      if(actions<keys.length&&last-start>=keys[actions][0]){
        const code=keys[actions++][1]
        for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))
      }
      const t=await next(),now=performance.now()
      widths.add(Number(document.getElementById('viewport').dataset.sceneWidth))
      if(t-last>=24)overruns.push([Math.round(t-start),Math.round(t-last),Math.round(now-wall)])
      frames.push(t-last)
      last=t;wall=now
    }
    frames.sort((a,b)=>a-b)
    const q=p=>+frames[Math.floor((frames.length-1)*p)].toFixed(2)
    return {durationMs:Math.round(last-start),frames:frames.length,fps:+(frames.length*1000/(last-start)).toFixed(2),
      medianMs:q(.5),p95Ms:q(.95),p99Ms:q(.99),maxMs:q(1),longFrames:overruns.length,
      overrunExamples:overruns.slice(0,12),renderWidths:[...widths]}
  })
  timings.matchCpuBusyPct=busy(matchCPU)
  clearInterval(observe)
  const done=new Promise(ok=>session.once('Tracing.tracingComplete',ok))
  await session.send('Tracing.end');await done
  const gc=trace.filter(e=>e.tid===main?.tid&&e.ts>main.ts)
  const result={...report,...timings,peakGCms:Math.max(0,...gc.map(e=>e.dur/1000)),gcOverFrameBudget:gc.filter(e=>e.dur>16667).length,
    pulses,peakScanSeconds:maxTemp,storm:sim.signal.wave,score:sim.score,bots:sim.players.filter(p=>p.bot).length,issues}
  console.log(JSON.stringify(result))
  if(process.env.ASTRA_METRICS)writeFileSync(process.env.ASTRA_METRICS,JSON.stringify(result,null,2))
  if(!pulses.length||result.bots!==7||!result.storm||issues.length||!main)throw Error('Invalid performance run')
}finally{game.stop();await b.close()}