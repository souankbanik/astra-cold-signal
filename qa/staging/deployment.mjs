// Hold one real arena request in the test browser to review the briefing
// across sizes. Production never waits for this test or adds a timer.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'

const base=process.argv[2]||'http://127.0.0.1:5181/'
const dir='release/review/deployment'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await b.newPage({viewport:{width:1672,height:941}})
const issues=[]
p.on('pageerror',e=>issues.push(e.message))
p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))})
let release
const gate=new Promise(resolve=>release=resolve)
await p.route('**/terrain/ridge.bin',async r=>{await gate;await r.continue()})
await p.addInitScript(()=>{
  localStorage.setItem('cold-signal.tdm.2',JSON.stringify({primary:1,quality:1,aimToggle:false}))
  window.stages=[]
  new MutationObserver(()=>stages.push(document.getElementById('loading-line').getAttribute('aria-valuenow')))
    .observe(document,{subtree:true,attributes:true,attributeFilter:['aria-valuenow']})
})
const wait=ms=>p.waitForTimeout(ms)
const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:95})
try{
  await p.goto(new URL('?review',base).href)
  await p.waitForSelector('#operator-view.ready')
  await p.click('#deploy')
  await p.waitForSelector('#loading-line[aria-valuenow="46"]')
  await p.evaluate(()=>document.fonts.ready)
  assert.match(await p.textContent('#drop-kit'),/VEX-9/)
  for(const [width,height] of [[1672,941],[1912,872],[844,390],[320,568],[390,844],[1280,720]]){
    await p.setViewportSize({width,height})
    await wait(600)
    await shot('loading-'+width)
    const errors=await p.evaluate(()=>{
      const visible=['.drop-header','.drop-brief','.drop-footer','#loading-cancel','#loading-tip','#drop-percent']
      return visible.filter(s=>{
        const r=document.querySelector(s).getBoundingClientRect()
        return r.top<0||r.left<0||r.bottom>innerHeight+.1||r.right>innerWidth+.1
      })
    })
    console.log(width,height,errors)
    assert.deepEqual(errors,[])
  }
  release()
  await p.waitForSelector('body[data-state=playing]',{timeout:60000})
  const stages=await p.evaluate(()=>stages)
  console.log('Progress',stages)
  assert.ok(stages.includes('100'))
  assert.ok(await p.isHidden('#loading'))
  if(await p.evaluate(()=>!!window.review)){
    await p.waitForFunction(()=>!review.sim.countdown)
    assert.equal(await p.evaluate(()=>review.sim.player.weapon),1)
    const aimed=value=>p.waitForFunction(v=>v?review.sim.player.ads>.92:review.sim.player.ads<.04,value,{timeout:4500})
    const right=action=>p.mouse[action]({button:'right'})
    // Recreate the late whiteout and active weapon from the reported match.
    await p.evaluate(()=>{
      const s=review.sim
      s.score=[28,29]
      Object.assign(s.signal,{wave:2,site:2,owner:1,end:s.time+18})
    })
    await p.keyboard.press('x');await aimed(true)
    await wait(2600)
    await shot('scope')
    await right('down');await right('up');await aimed(false)
    await right('down');await aimed(true)
    await p.mouse.move(655,342)
    await wait(100)
    assert.ok(await p.evaluate(()=>review.input.right))
    await right('up');await aimed(false)
    // Emulate a missed mouseup, then let a real no-buttons movement repair it.
    await p.evaluate(()=>review.input.right=true)
    await aimed(true)
    await p.mouse.move(680,355)
    await aimed(false)
    await p.keyboard.press('x');await aimed(true)
    await p.keyboard.press('Shift');await aimed(false)
    await p.evaluate(()=>review.settings.aimToggle=true)
    await p.mouse.click(620,345,{button:'right'});await aimed(true)
    await p.mouse.click(620,345,{button:'right'});await aimed(false)
    await shot('unscoped')
    await p.keyboard.press('x');await aimed(true)
    await p.evaluate(()=>{const s=review.sim;s.eliminate(s.players[4],s.player,false)})
    await p.waitForFunction(()=>!review.input.aimToggle&&review.sim.player.death<0)
    await aimed(false)
    console.log('VEX-9 hold, keyboard toggle, right-click recovery, sprint, toggle setting and respawn passed')
  }
  assert.deepEqual(issues,[])
}finally{release();console.log('Issues',issues);await b.close()}
