// Exercise the real input path and the rendered kit, with stationary opponents
// on a clear lane of the shipped arena. Normal map cover and damage rules apply.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const dir='release/review/combat/'
mkdirSync(dir,{recursive:true})
const mobile=process.argv.includes('--touch')
const width=mobile?844:1280,height=mobile?390:720
const tag=mobile?'phone-kestrel-':'kestrel-'
const base=process.env.ASTRA_URL||'http://127.0.0.1:5181'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const page=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  const errors=[]
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,150))})
  await page.addInitScript(()=>localStorage.setItem('cold-signal.tdm.2',JSON.stringify({primary:2,quality:-1,muted:false,music:0,volume:.3})))
  await page.goto(base+'/?review')
  await page.waitForFunction(()=>window.review&&!document.getElementById('startup'))
  const snap=name=>page.screenshot({path:dir+tag+name+'.jpg',quality:95})
  const step=frames=>page.evaluate(count=>{
    for(let i=0;i<count;i++)review.step()
    const {sim,gfx}=review,p=sim.player
    return {ammo:p.ammo,kills:sim.stats.kills,hits:sim.stats.hits,ads:p.ads,critical:p.critical,
      pitch:p.kick,fov:gfx.camera.fov,delay:p.delay,health:sim.players[4].health}
  },frames)
  await page.evaluate(()=>{review.freeze();review.setSeed(212)})
  if(mobile)await page.tap('#deploy')
  else await page.click('#deploy')
  await page.waitForFunction(()=>['playing','error','paused'].includes(review.state),null,{timeout:50000})
  assert.equal(await page.evaluate(()=>review.state),'playing',await page.textContent('#error p'))
  const setup=await page.evaluate(async()=>{
    const {sim,gfx,sound}=review,p=sim.player
    await sound.ready
    const play=sound.play.bind(sound)
    review.played=[]
    sound.play=(name,...args)=>{
      const source=play(name,...args)
      if(source&&['lance','resolve','tag','crit'].includes(name))review.played.push(name)
      return source
    }
    for(const q of sim.players)q.bot=false
    while(sim.countdown)sim.tick()
    sim.events.length=0
    Object.assign(p,{x:2,z:25,yaw:0,pitch:0})
    Object.assign(sim.players[4],{x:2,z:6,yaw:Math.PI,pitch:0})
    Object.assign(sim.players[5],{x:2,z:-9,yaw:Math.PI,pitch:0})
    gfx.sync(sim,1/60)
    const q=sim.players[4].pose.chest
    p.pitch=Math.atan2(q.y-1.635,p.z-q.z)
    p.yaw=Math.atan2(p.x-q.x,p.z-q.z)
    review.step()
    return {weapon:p.weapon,lock:!!document.pointerLockElement,chest:q.toArray(),frame:sim.frame}
  })
  console.log(tag,setup)
  assert.equal(setup.weapon,2)
  await snap('hip')
  if(mobile)await page.tap('.t-ads')
  else await page.mouse.down({button:'right'})
  let report
  for(const n of [3,6,9,12,15]){
    report=await step(3)
    await snap('aim'+n)
  }
  assert.equal(report.ads,1)
  const shoot=async()=>{
    if(mobile)await page.tap('.t-fire')
    else if(setup.lock){await page.mouse.down();await page.mouse.up()}
    else await page.keyboard.press('g')
  }
  await shoot()
  report=await step(1)
  await snap('hit')
  console.log('19m shot',report)
  assert.equal(report.ammo,9)
  assert.equal(report.kills,1)
  assert.equal(report.critical,false)
  await step(10)
  await snap('cycle')
  await step(23)
  await snap('return')
  await page.evaluate(()=>{
    const {sim}=review,p=sim.player,q=sim.players[5].pose.chest
    p.pitch=Math.atan2(q.y-1.635,p.z-q.z)
    p.yaw=Math.atan2(p.x-q.x,p.z-q.z)
  })
  assert.equal((await step(11)).ammo,9)
  await snap('far')
  await shoot()
  report=await step(1)
  console.log('34m shot',report)
  await snap('hit2')
  assert.equal(report.ammo,8)
  assert.equal(report.kills,2)
  const played=await page.evaluate(()=>review.played)
  console.log('Played',played)
  assert.deepEqual(played,['lance','resolve','lance','resolve'])
  if(mobile)await page.tap('.t-ads')
  else await page.mouse.up({button:'right'})
  assert.equal((await step(13)).ads,0)
  await page.waitForFunction(()=>!document.getElementById('operator-view').classList.contains('ready'),null,{timeout:8000})
  await page.evaluate(()=>review.home())
  await page.waitForFunction(()=>!document.getElementById('startup')&&document.querySelector('#operator-view.ready'))
  assert.deepEqual(errors,[])
  console.log('PASS',tag,'centred hits, release aim and return to the hangar')
}finally{await b.close()}
