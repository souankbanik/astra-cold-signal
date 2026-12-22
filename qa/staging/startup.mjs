// Timings on the production entry point. Each launch gets a clean Chrome
// profile. Record state changes in the page so RPC overhead isn't counted.
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base=process.env.ASTRA_URL||'http://localhost:5182'
const dir='release/review/vex/'
const label=process.argv[2]||'start'
const wait=Number(process.argv[3]||0)
const mobile=process.argv.includes('--phone')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('crash',()=>console.error('Renderer crashed'))
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,220))})
  await p.addInitScript(()=>{
    const times=window.startTimes=[],tasks=window.startTasks=[]
    const stamp=s=>times.push([s,Math.round(performance.now()),Math.round((performance.memory?.usedJSHeapSize||0)/1e6)])
    new PerformanceObserver(list=>{
      for(const e of list.getEntries())tasks.push([Math.round(e.startTime),Math.round(e.duration)])
    }).observe({entryTypes:['longtask']})
    addEventListener('click',e=>{if(e.target.closest('#deploy'))stamp('click')},true)
    let last='',prev='',ready=false
    const watch=new MutationObserver(()=>{
      if(!ready&&!document.getElementById('startup')&&document.getElementById('deploy')){
        ready=true;stamp('interactive')
      }
      const state=document.body?.dataset.state
      if(state&&state!==prev){
        prev=state;stamp(state)
        if(state==='playing')requestAnimationFrame(()=>requestAnimationFrame(()=>stamp('visible')))
      }
      const percent=document.getElementById('drop-percent')?.textContent
      if(state==='loading'&&percent!==last){last=percent;stamp(percent)}
    })
    watch.observe(document,{childList:true,attributes:true,attributeFilter:['data-state','class'],subtree:true})
  })
  await p.goto(base+'/',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#deploy:visible')
  if(wait)await p.waitForTimeout(wait)
  await p.click('#deploy')
  await Promise.race([
    p.waitForFunction(()=>startTimes.some(([s])=>s==='visible'||s==='error'),null,{timeout:45000}),
    p.waitForEvent('crash',{timeout:45000}).then(()=>{throw Error('Page crashed')}),
    p.waitForEvent('pageerror',{timeout:45000}).then(e=>{throw e}),
  ])
  const report=await p.evaluate(()=>{
    const value=k=>startTimes.find(([s])=>s===k)?.[1]
    const loads=performance.getEntriesByType('resource')
    const totalMB=loads.reduce((s,r)=>s+r.transferSize,0)/1e6
    return {times:startTimes,tasks:startTasks,menu:value('menu'),click:value('click'),deploy:value('visible')-value('click'),
      totalMB,totalRequests:loads.length,requests:loads.map(r=>[r.name.split('/').pop(),Math.round(r.startTime),Math.round(r.responseEnd),r.transferSize]),
      error:document.body.dataset.state==='error'?document.querySelector('#error p').textContent:null}
  })
  writeFileSync(dir+label+'.json',JSON.stringify(report))
  const {requests,...summary}=report
  console.log(JSON.stringify(summary))
  assert.ok(!report.error&&report.deploy>0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
