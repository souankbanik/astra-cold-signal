// End-to-end production checks. The normal server owns the simulation.
// Put the authority at specific thresholds, never inject client-side state.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {gameServer} from '../../server/start.mjs'
import {COUNTDOWN,TICK,TIME_LIMIT} from '../../src/game/rules.js'
import {objective} from '../../src/game/signal.js'

const output=resolve(process.env.ASTRA_QA_DIR||'qa/review')
mkdirSync(output,{recursive:true})
const executablePath=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
const b=await chromium.launch({executablePath,headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const game=gameServer()
game.server.listen(0,'127.0.0.1')
await once(game.server,'listening')
const root='http://127.0.0.1:'+game.server.address().port+'/'
const issues=[]
const watch=async (width,height,options={})=>{
  const page=await b.newPage({viewport:{width,height},...options})
  page.on('pageerror',e=>issues.push(e.stack))
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/audio|webgl|shader/i.test(m.text()))issues.push(m.text().slice(0,500))})
  page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))issues.push(r.url().slice(0,120))})
  await page.addInitScript(()=>{
    window.timings={}
    new MutationObserver(()=>{
      const state=document.body.dataset.state
      if(!timings[state])timings[state]=performance.now()
    }).observe(document,{attributes:true,subtree:true,attributeFilter:['data-state']})
  })
  return page
}
const shot=(p,n)=>p.screenshot({path:resolve(output,n+'.jpg'),quality:94})
const state=(page,name)=>page.waitForFunction(n=>document.body.dataset.state===n,name,{timeout:45000})
const lock=p=>p.waitForFunction(()=>document.pointerLockElement===document.querySelector('#viewport'),null,{timeout:4000})
const elapsed=async p=>p.evaluate(()=>Math.round(timings.playing-timings.loading))
const waitUntil=async (condition,seconds=6)=>{
  const start=performance.now()
  while(!condition()){
    if(performance.now()-start>seconds*1000)throw Error('Timeout waiting for '+condition)
    await new Promise(resolve=>setTimeout(resolve,30))
  }
}
async function choose(p,index){
  await p.click('#home [data-dialog=operator]')
  const button=p.locator('button.armory').nth(index)
  await p.waitForFunction(()=>document.querySelectorAll('.armory i').length===4)
  await p.evaluate(async()=>{
    const img=new Image()
    img.src=document.querySelector('.armory i').style.backgroundImage.slice(5,-2)
    await img.decode()
    const pulse=document.querySelector('.sensor')
    await pulse.decode()
    if(pulse.naturalWidth!==512||pulse.naturalHeight!==352)throw Error('Invalid Pulse render')
    if(img.naturalWidth!==640||img.naturalHeight!==1152)throw Error('Invalid equipment atlas')
  })
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await p.click('#equip')
  await p.click('#kit-back')
}
async function offline(){
  const p=await watch(1280,720)
  await p.context().setOffline(true)
  const external=[]
  p.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())})
  await p.goto(pathToFileURL(resolve('release/ASTRA - Cold Signal.html')).href,{waitUntil:'domcontentloaded'})
  await p.click('#multi');await p.click('#host-room')
  assert.match(await p.textContent('#net-status'),/Offline/)
  await p.click('#back-net')
  await choose(p,2)
  await p.click('#deploy')
  await state(p,'playing');await lock(p)
  console.log('Offline match loaded in',await elapsed(p),'ms')
  await p.waitForTimeout(3140)
  await p.mouse.down({button:'right'});await p.waitForTimeout(820)
  await shot(p,'offline-kestrel')
  await p.mouse.up({button:'right'})
  await p.keyboard.press('2');await p.waitForTimeout(430)
  await p.keyboard.press('e');await p.waitForTimeout(250)
  await shot(p,'offline-scan')
  assert.deepEqual(external,[])
  await p.close()
}
async function solo(){
  const p=await watch(1280,720)
  await p.goto(root,{waitUntil:'domcontentloaded'})
  await p.click('#deploy')
  await state(p,'playing');await lock(p)
  console.log('Solo loaded in',await elapsed(p),'ms')
  assert.equal(await p.evaluate(()=>typeof window.review),'undefined')
  await p.waitForTimeout(3200)
  await shot(p,'kestrel-ridge')
  for(const [width,height] of [[1440,900],[1024,600],[852,393],[390,844],[320,568],[1280,720]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(145)
    const metrics=await p.evaluate(()=>{
      const v=document.querySelector('#viewport'),hud=document.querySelector('#hud'),b=hud.getBoundingClientRect()
      return [document.body.scrollWidth,document.body.scrollHeight,b.width,b.height,v.width/v.height]
    })
    assert.deepEqual(metrics.slice(0,4),[width,height,width,height])
    assert.ok(Math.abs(metrics[4]-width/height)<.012)
  }
  for(let i=0;i<8;i++){
    console.log('Lock cycle',i+1,await p.evaluate(()=>[document.body.dataset.state,document.pointerLockElement?.id]))
    await p.keyboard.down('w');await p.mouse.down()
    if(i%3===0)await p.evaluate(()=>document.exitPointerLock())
    else await p.keyboard.press(i%2?'Escape':'p')
    await p.waitForFunction(()=>document.body.dataset.state==='paused',null,{timeout:5000})
    await p.waitForFunction(()=>!document.pointerLockElement,null,{timeout:4000})
    await p.mouse.up();await p.keyboard.up('w')
    await p.click('#resume');await state(p,'playing');await lock(p)
  }
  // Reproduce a release between a successful promise and pointerlockchange.
  // Chromium queues both events, so neither event sees a locked element.
  await p.keyboard.press('p')
  await state(p,'paused')
  await p.evaluate(()=>{
    const canvas=document.getElementById('viewport')
    canvas.requestPointerLock=function(){
      const lock=Element.prototype.requestPointerLock.call(this)
      delete this.requestPointerLock
      lock.then(()=>document.exitPointerLock())
      return lock
    }
  })
  await p.click('#resume')
  await p.waitForFunction(()=>document.body.dataset.state==='paused'&&!document.pointerLockElement,null,{timeout:4000})
  await p.click('#resume');await state(p,'playing');await lock(p)
  console.log('Solo passed six resizes, eight pointer-lock cycles and an immediate lock loss')
  await p.close()
}
async function room(){
  const host=await watch(960,540),guest=await watch(960,540)
  const both=[host,guest]
  for(const [index,p] of both.entries()){
    await p.goto(root,{waitUntil:'domcontentloaded'})
    await choose(p,index+1)
    await p.click('#multi')
    await p.fill('#callsign',index?'Comet':'Scout')
  }
  await host.click('[data-size="4"]')
  await host.click('#host-room')
  await host.waitForSelector('#code')
  const code=await host.textContent('#code')
  await guest.fill('#join-code',code.toLowerCase());await guest.click('#join-room')
  await guest.waitForSelector('#code')
  await host.waitForFunction(()=>document.getElementById('lineup').textContent.includes('Comet'))
  const room=game.hub.rooms.get(code)
  const enter=async()=>{
    await guest.waitForFunction(()=>document.querySelector('#launch span').textContent==='Enter match')
    await guest.click('#launch')
    await Promise.all(both.map(p=>state(p,'playing')))
    assert.equal(room.phase,'active')
    const players=room.match.players
    assert.equal(players[0].weapon,1)
    assert.equal(players[4].weapon,2)
    assert.equal(players.filter(p=>p.bot).length,6)
    return room.match
  }
  // A guest browsing presets when the host launches must see the ready prompt.
  await guest.click('#lobby-kit')
  await guest.waitForSelector('#weapon-name')
  await host.click('#launch')
  const sim=await enter()
  await waitUntil(()=>!sim.countdown)
  const player=sim.players[4]
  await guest.keyboard.press('2')
  await waitUntil(()=>player.weapon===3)
  await guest.waitForTimeout(230)
  await guest.keyboard.press('f')
  await waitUntil(()=>player.strike>0)
  sim.score[0]=12
  await waitUntil(()=>!!objective(sim))
  await guest.waitForTimeout(650)
  await guest.keyboard.press('q')
  await waitUntil(()=>player.thermal>0)
  await guest.waitForTimeout(1430)
  await shot(guest,'room-scan')
  console.log('4v4 room validated distinct player kits, sidearm, melee, storm and Pulse')
  sim.score[0]=sim.goal-1
  // Let the next authoritative tick end the match. An out-of-tick kill
  // can reuse the last broadcast tick, which clients correctly discard.
  sim.frame=Math.ceil((COUNTDOWN+TIME_LIMIT)/TICK)-1
  await waitUntil(()=>room.phase==='results')
  assert.equal(sim.winner,0)
  await Promise.all(both.map(p=>state(p,'summary')))
  assert.match(await host.innerText('#rank'),/MVP|RANK/)
  assert.match(await host.innerText('#breakdown'),/signals captured/i)
  assert.match(await host.innerText('#retry'),/rematch/i)
  await host.click('#retry')
  const next=await enter()
  assert.equal(room.round,2)
  assert.equal(room.code,code)
  assert.deepEqual(next.score,[0,0])
  assert.equal(next.signal.wave,0)
  await guest.keyboard.press('p');await guest.click('#leave')
  await waitUntil(()=>next.players[4].bot)
  console.log('One-click host rematch, guest re-entry and bot replacement passed')
  await Promise.all(both.map(p=>p.close()))
}
try{
  const checks=process.argv.slice(2)
  for(const [key,fn] of Object.entries({solo,offline,room}))if(!checks.length||checks.includes(key))await fn()
  assert.deepEqual(issues,[])
} finally{
  console.log('Browser issues',issues)
  game.stop()
  await b.close()
}