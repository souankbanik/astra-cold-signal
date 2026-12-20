// Run against a Vite preview server, e.g. node qa/staging/bench.mjs before http://127.0.0.1:5182/
// Capture and timing use independent browser contexts. Draw sampling never reads pixels.
import {mkdirSync, writeFileSync} from 'node:fs'
import {cpus} from 'node:os'
import {chromium} from 'playwright-core'

const [, , label='after', url='http://127.0.0.1:5182/'] = process.argv
if (!/^[\w-]+$/.test(label)) throw Error('Invalid capture label')
const output='release/review/'+label
mkdirSync('release/review',{recursive:true})
const issues=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const viewport={width:1672,height:941}
function cpu() {
  let idle=0,total=0
  for(const {times} of cpus()){
    idle+=times.idle
    total+=Object.values(times).reduce((a,b)=>a+b)
  }
  return {idle,total}
}
function load(start){
  const end=cpu()
  return +(100*(1-(end.idle-start.idle)/(end.total-start.total))).toFixed(1)
}
async function openPage(trace){
  const page=await browser.newPage({viewport})
  page.on('pageerror', e=>issues.push(e.message))
  page.on('console', m=>{if(m.type()==='error')issues.push(m.text().slice(0,250))})
  if(trace)await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    let draws=0,triangles=0
    for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const fn=proto[key]
      proto[key]=function(...args){
        draws++
        if(args[0]===4)triangles+=args[key.includes('Elements')?1:2]/3*(key.includes('Instanced')?args.at(-1):1)
        return fn.apply(this,args)
      }
    }
    window.frameProbe=()=>{
      const frame={draws,triangles}
      draws=triangles=0
      return frame
    }
    window.states={}
    new MutationObserver(()=>{
      const state=document.body?.dataset.state
      if(state)states[state]??=performance.now()
      if(document.getElementById('operator-view')?.classList.contains('ready'))states.operator??=performance.now()
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-state','class']})
  })
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#deploy')
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForSelector('#operator-view.ready')
  await page.waitForTimeout(3200)
  return page
}
async function sample(page,duration){
  const before=cpu()
  const result=await page.evaluate(async duration=>{
    const tick=()=>new Promise(requestAnimationFrame)
    const start=await tick()
    frameProbe()
    let t=start,last=null,callbacks=0
    const draws=[],tris=[],intervals=[],widths=new Set(),longTasks=[]
    const observer=new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>e.duration)))
    observer.observe({type:'longtask'})
    do {
      t=await tick()
      callbacks++
      const frame=frameProbe()
      if(!frame.draws)continue
      if(last!==null)intervals.push(t-last)
      last=t
      draws.push(frame.draws)
      tris.push(frame.triangles)
      widths.add(document.body.dataset.state==='playing'
        ?Number(document.querySelector('#viewport').dataset.sceneWidth)
        :document.querySelector('#operator-view')?.width)
    }while(t-start<duration)
    observer.disconnect()
    for(const a of [intervals,draws,tris])a.sort((a,b)=>a-b)
    const q=(a,p)=>+a[Math.ceil(a.length*p)-1].toFixed(2)
    const output={state:document.body.dataset.state,callbacks,durationMs:Math.round(t-start),drawFrames:draws.length,
      longTasks,renderWidths:[...widths]}
    if(!intervals.length)return output
    const tail=intervals.slice(-Math.ceil(intervals.length/100))
    const fps=a=>+(1000*a.length/a.reduce((x,y)=>x+y)).toFixed(2)
    return {...output,avgFps:fps(intervals),onePctLow:fps(tail),medianMs:q(intervals,.5),p95Ms:q(intervals,.95),
      p99Ms:q(intervals,.99),worstMs:q(intervals,1),over33ms:intervals.filter(t=>t>33.4).length,
      medianDraws:q(draws,.5),medianTriangles:q(tris,.5)}
  },duration)
  return {...result,hostBusyPct:load(before)}
}
async function loadouts(page){
  await page.locator('[data-dialog="operator"]:visible').first().click()
  await page.mouse.move(2,2)
  await page.waitForTimeout(1700)
}
try{
  const shots=await openPage(false)
  await shots.screenshot({path:output+'-menu.png'})
  await loadouts(shots)
  await shots.screenshot({path:output+'-loadouts.png'})
  await shots.close()

  const page=await openPage(true)
  const report={label,viewport,chrome:browser.version(),cpu:cpus()[0].model,issues}
  report.menu=await sample(page,6000)
  await loadouts(page)
  report.loadouts=await sample(page,6000)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1100)
  await page.click('#deploy')
  await page.waitForSelector('body[data-state="playing"]',{timeout:60000})
  Object.assign(report,await page.evaluate(()=>{
    const gl=document.querySelector('#viewport').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',
      operatorMs:Math.round(states.operator),loadMs:Math.round(states.playing-states.loading),firstPaintMs:Math.round(performance.getEntriesByType('paint')[0]?.startTime)}
  }))
  await page.waitForTimeout(4500)
  report.solo=await sample(page,15000)
  console.log(report)
  writeFileSync(output+'-bench.json',JSON.stringify(report,null,2))
  if(!report.solo.drawFrames||report.solo.state!=='playing'||issues.length)throw Error('Invalid gameplay sample')
}finally{
  await browser.close()
}
