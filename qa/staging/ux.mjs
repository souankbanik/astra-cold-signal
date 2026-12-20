// Run against Vite: node qa/staging/ux.mjs http://127.0.0.1:5173/
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {weapons} from '../../src/game/weapons.js'

const dest=resolve(process.env.ASTRA_QA_DIR||'qa/review')
mkdirSync(dest,{recursive:true})
const url=new URL('?review',process.argv[2]||'http://127.0.0.1:5173/')
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:1672,height:941}})
const issues=[]
page.on('pageerror',e=>issues.push(e.stack))
page.on('console',m=>{if(m.type()==='error'||/Operator preview unavailable/.test(m.text()))issues.push(m.text().slice(0,200))})
page.setDefaultTimeout(10000)
const shot=name=>page.screenshot({path:resolve(dest,'ux-'+name+'.jpg'),quality:94})
const press=key=>page.keyboard.press(key)
const click=selector=>page.click(selector)
const settings=()=>page.evaluate(()=>review.settings)
const wait=()=>page.waitForFunction(()=>window.review&&review.state==='menu')
const manage=async name=>{
  await click('#manage')
  await page.getByRole('button',{name,exact:true}).click()
}
// A synthetic, standard-mapped pad exercises the real rAF polling, edge
// detection, focus and game actions. This cannot establish physical latency.
const pad=(button,axes=[0,0,0,0])=>page.evaluate(async([button,axes])=>{
  const frame=()=>new Promise(r=>requestAnimationFrame(r))
  const buttons=Array.from({length:17},(_,i)=>({pressed:i===button,value:Number(i===button)}))
  const mock={connected:true,mapping:'standard',axes,buttons}
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[mock]})
  await frame()
  mock.axes=[0,0,0,0]
  mock.buttons=buttons.map(()=>({pressed:false,value:0}))
  await frame()
},[button,axes])

try{
  // Start with the old schema and verify the new presets do not erase progress.
  const old={name:'Altair',primary:2,difficulty:0,volume:.25,muted:true,motion:0,
    records:{solo:{runs:2,wins:1,best:400,kills:4,deaths:5}}}
  await page.addInitScript(data=>{
    if(!localStorage.getItem('cold-signal.tdm.2'))localStorage.setItem('cold-signal.tdm.2',JSON.stringify(data))
  },old)
  await page.goto(url.href)
  await wait()
  const initial=await settings()
  for(const [key,value] of Object.entries(old))assert.deepEqual(initial[key],value)
  assert.deepEqual(initial.presets.map(p=>p.primary),[0,1,2])
  assert.equal(initial.equipped,2)
  await click('#home [data-dialog=operator]')
  await page.locator('#kit-tabs button').nth(1).focus()
  await press('Enter')
  assert.equal((await settings()).preview,1)
  assert.ok(await page.evaluate(()=>document.activeElement.matches('#kit-tabs [aria-pressed=true]')))
  await press('e')
  await press('e')
  assert.equal((await settings()).preview,0)
  assert.ok(await page.evaluate(()=>document.activeElement.matches('#kit-tabs [aria-pressed=true]')))
  for(let i=0;i<3;i++){
    await press(String(i+1))
    const w=weapons[i]
    assert.equal(await page.textContent('#weapon-name'),w.name)
    assert.deepEqual(await page.locator('#attributes b').allTextContents(),
      [String(w.damage),String(Math.round(60/w.interval)),String(w.mag),w.reload.toFixed(2)+' s'])
    assert.equal((await settings()).primary,2)
  }
  await press('2')
  assert.equal(await page.textContent('#weapon-name'),weapons[1].name)
  await press('y')
  assert.equal(await page.getAttribute('#compare','aria-pressed'),'false')
  await press('y')
  await press('x')
  assert.ok(await page.isVisible('#flight.inspecting'))
  await press('Escape')
  // The wrapper has no box; its positioned children are the visible UI.
  await page.waitForSelector('#weapon-name')
  assert.ok(!await page.isVisible('#flight.inspecting'))
  await manage('Duplicate preview')
  assert.equal((await settings()).presets[3].primary,1)
  await press('3')
  await press('r')
  await page.getByLabel('Preset name').fill('Storm')
  await press('Enter')
  assert.deepEqual((await settings()).presets[3],{name:'Storm',primary:1})
  assert.equal((await settings()).equipped,2)
  assert.equal(await page.textContent('#weapon-name'),weapons[2].name)
  await press('2')
  await click('#equip')
  await press('1')
  await click('#save-kit')
  assert.equal((await settings()).primary,1)
  assert.equal((await settings()).presets[3].primary,0)
  await manage('New preset')
  assert.equal((await settings()).presets.length,5)
  await press('3')
  await click('#save-kit')
  await manage('Reset this preset')
  assert.equal((await settings()).presets[4].primary,0)
  await manage('Delete preset')
  await press('Escape')
  await page.reload()
  await wait()
  const saved=await settings()
  assert.deepEqual(saved.presets[3],{name:'Storm',primary:0})
  assert.deepEqual([saved.presets.length,saved.primary,saved.equipped,saved.preview],[4,1,3,3])
  assert.deepEqual(saved.records,old.records)
  assert.equal(await page.textContent('#kit-name'),weapons[1].name)
  console.log('Preference migration, comparison, keyboard shortcuts, preview, save, equip and preset editing passed')

  await click('#home [data-dialog=settings]')
  await pad(-1,[0,.95,0,0])
  assert.ok(await page.evaluate(()=>document.activeElement.type==='range'))
  const prev=(await settings()).sensitivity
  await pad(15)
  assert.ok((await settings()).sensitivity>prev)
  await pad(1)
  await page.waitForSelector('#drawer',{state:'hidden'})
  await click('#multi')
  await pad(13)
  assert.ok(await page.evaluate(()=>!!document.activeElement.closest('#online')))
  await click('#lobby-kit')
  await pad(5)
  assert.equal((await settings()).preview,0)
  await pad(2)
  assert.ok(await page.isVisible('#flight.inspecting'))
  await pad(1)
  await pad(1)
  assert.ok(await page.isVisible('#online'))
  await pad(1)
  assert.equal(await page.evaluate(()=>review.state),'menu')
  console.log('Simulated pad focus, settings, multiplayer return, preset and inspection shortcuts passed')

  await click('#deploy')
  await page.waitForFunction(()=>review.state==='playing',null,{timeout:60000})
  await page.evaluate(()=>{
    review.freeze()
    const {sim}=review
    while(sim.countdown>0)sim.tick()
    sim.eliminate(sim.players[4],sim.player,false)
    review.step()
  })
  const choice=()=>page.evaluate(()=>{
    review.step()
    return [review.input.respawn.index,review.sim.player.primary]
  })
  assert.deepEqual(await choice(),[1,1])
  await press('e')
  assert.deepEqual(await choice(),[2,2])
  await pad(5)
  assert.deepEqual(await choice(),[3,0])
  await shot('respawn')
  await pad(13)
  assert.deepEqual(await choice(),[1,1])
  await press('3')
  assert.deepEqual(await choice(),[2,2])
  await page.keyboard.down('Tab')
  await page.evaluate(()=>review.step())
  await shot('scores')
  await page.keyboard.up('Tab')
  const next=await page.evaluate(()=>{
    const {sim}=review
    for(let i=0;i<182&&sim.player.death>=0;i++)sim.tick()
    return [sim.player.weapon,review.settings.primary,sim.player.death<0]
  })
  assert.deepEqual(next,[2,1,true])
  assert.deepEqual(issues,[])
  console.log('Respawn cycling, direct primaries, scoreboard and next-life weapon passed')
}catch(e){
  await shot('failure').catch(()=>{})
  console.error(issues)
  throw e
}finally{
  await browser.close()
}
