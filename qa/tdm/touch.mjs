import {check} from '../browser.mjs'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir=resolve(process.env.ASTRA_QA_DIR||'qa/review')
mkdirSync(dir,{recursive:true})
await check('/?review',async page=>{
  const touch=await page.context().browser().newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true})
  const issues=[]
  touch.on('pageerror',e=>issues.push(e.message))
  touch.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  const snapTouch=async name=>touch.screenshot({path:resolve(dir,name+'.jpg'),quality:92,scale:'css'})
  const overflow=async()=>{
   const result=await touch.evaluate(()=>{
   const issues=[]
   const all=[...document.querySelectorAll('#touch button,#home button,#summary button')]
   const buttons=all.filter(b=>b.offsetWidth&&(b.closest('#touch')||b.closest('#summary')||document.body.dataset.state==='menu'))
   for(const b of buttons){
    const a=b.getBoundingClientRect()
    if(a.x<0||a.right>innerWidth+.1||a.top<0||a.bottom>innerHeight+.1||b.scrollWidth>b.clientWidth+4)issues.push([b.innerText,a.x,a.y,b.scrollWidth,b.clientWidth])
    for(const t of buttons){
     if(t===b||!b.closest('#touch')||!t.closest('#touch'))continue
     const o=t.getBoundingClientRect()
     if(Math.hypot(a.x+a.width/2-o.x-o.width/2,a.y+a.height/2-o.y-o.height/2)<(a.width+o.width)/2-1)issues.push('Overlap '+b.innerText+' '+t.innerText)
    }
   }
   return [innerWidth,innerHeight,issues]
   })
   assert.deepEqual(result[2],[])
   return result
  }
  await touch.goto(page.url(),{waitUntil:'domcontentloaded'})
  await touch.waitForFunction(()=>window.review)
  await touch.waitForTimeout(960)
  console.log('menu',await overflow())
  await snapTouch('mobmenu')
  await touch.tap('#home [data-dialog=operator]')
  await touch.locator('.armory').nth(1).tap()
  await touch.waitForSelector('#operator-view.ready')
  await touch.waitForTimeout(950);await snapTouch('mobload')
  await touch.locator('.sensor').evaluate(img=>img.decode())
  for(const [width,height] of [[320,568],[390,844],[640,360],[844,390]]){
    await touch.setViewportSize({width,height})
    await touch.waitForTimeout(400)
    console.log('loadouts',await overflow())
    await snapTouch('mobload'+width)
    await touch.tap('#inspect')
    console.log('inspection',await overflow())
    await touch.tap('#kit-back')
  }
  await touch.setViewportSize({width:390,height:844})
  await touch.tap('#equip')
  await touch.tap('#kit-back')
  await touch.evaluate(()=>{review.settings.quality=-1;review.setSeed(2)})
  await touch.tap('#deploy')
  await touch.waitForFunction(()=>review.state==='playing',null,{timeout:60000})
  await touch.evaluate(()=>{review.freeze();const {sim}=review;for(let i=0;i<255;i++)sim.tick();sim.score[0]=12;for(let i=0;i<170;i++)sim.tick();sim.events.length=0;review.step()})
  for(const [width,height] of [[390,844],[320,568],[844,390],[640,360]]){
   await touch.setViewportSize({width,height});await touch.waitForTimeout(140);await touch.evaluate(()=>review.step());await touch.waitForTimeout(90)
   console.log('control',await overflow(),await touch.evaluate(()=>[review.gfx.camera.aspect,document.querySelector('#viewport').width,document.querySelector('#hud').width]))
   await snapTouch('touch'+width)
  }
  await touch.tap('.t-swap')
  await touch.evaluate(()=>review.step())
  await touch.tap('.t-pulse');await touch.evaluate(()=>review.step())
  assert.deepEqual(await touch.evaluate(()=>[review.sim.player.weapon,review.sim.player.thermal]),[3,4.5])
  await touch.evaluate(()=>{const {sim}=review;sim.eliminate(sim.players[4],sim.player,false);review.step()})
  await snapTouch('touchdead')
  const choice=await touch.evaluate(()=>review.input.choice)
  await touch.touchscreen.tap(choice.x+choice.w*.88,choice.y+choice.h/2)
  await touch.evaluate(()=>review.step())
  assert.equal(await touch.evaluate(()=>review.sim.player.primary),2)
  await touch.evaluate(()=>{review.sim.finish(1);review.step();review.sim.endTime=3.1;review.step()})
  await touch.waitForTimeout(410)
  await snapTouch('mobend')
  console.log('results',await overflow())
  await touch.tap('#retry')
  await touch.waitForFunction(()=>review.state==='playing')
  assert.deepEqual(await touch.evaluate(()=>[review.state,review.sim.score,review.sim.player.weapon,review.gfx.vm.muzzle.matrixWorld.elements.every(Number.isFinite)]),['playing',[0,0],1,true])
  assert.deepEqual(issues,[])
  console.log('Touch swap, Pulse, respawn choice and rematch passed')
  await touch.close()
})
