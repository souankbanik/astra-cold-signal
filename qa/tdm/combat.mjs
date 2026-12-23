// Active game controls with a deterministic fixed clock. Use fresh browser
// contexts so bindings, presets and input modes do not leak between runs.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='release/review/combat/'
mkdirSync(dir,{recursive:true})
const url=(process.env.ASTRA_URL||'http://127.0.0.1:5181')+'/?review'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const id=Number(process.argv[2]||1)
const touch=process.argv.includes('--touch')
const width=touch?844:1280,height=touch?390:720
const tag=(touch?'touch':'keys')+id+'-'
try{
  const page=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const issues=[]
  page.on('pageerror',e=>{issues.push(String(e));console.log(e.message,e.stack)})
  page.on('crash',()=>console.error('Renderer crashed'))
  page.on('console',m=>{if(/error|webgl.*lost/i.test(m.type()+' '+m.text()))console.error(m.text().slice(0,180))})
  await page.goto(url)
  await page.waitForFunction(()=>window.review)
  await page.evaluate(id=>{
    review.settings.primary=id
    review.setSeed(245)
    review.settings.quality=1
  },id)
  const snap=name=>page.screenshot({path:dir+tag+name+'.jpg',quality:95})
  const act=sel=>touch?page.tap(sel):page.click(sel)
  await act('#deploy')
  await page.waitForFunction(()=>review.state==='playing'||review.state==='error')
  assert.equal(await page.evaluate(()=>review.state),'playing')
  // The opening run is unobstructed by actors. Keep real map geometry,
  // normal recoil, collision, health and all input handling.
  await page.evaluate(()=>{
    review.freeze()
    for(const q of review.sim.players)q.bot=false
    while(review.sim.countdown)review.sim.tick()
    review.step()
  })
  const step=(frames)=>page.evaluate(n=>{
    for(let i=0;i<n;i++)review.step()
    const p=review.sim.player
    const {x,y,z,rush,vault,shot,streak,ammo,weapon,ads,health,sliding,vx,vz,grounded}=p
    return {x,y,z,rush,vault,shot,streak,ammo,weapon,ads,health,sliding,speed:Math.hypot(vx,vz),grounded}
  },frames)
  const session=await page.context().newCDPSession(page)
  const drive=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const stick={id:1,x:154,y:201}
  const tap=async name=>{
    const box=await page.locator('.t-'+name).boundingBox()
    await drive('touchStart',[stick,{id:2,x:box.x+box.width/2,y:box.y+box.height/2}])
    // CDP ends the entire gesture on touchEnd. Release after the game samples both pointers.
    assert.ok(await page.evaluate(()=>review.input.touchMap.size===2))
  }
  if(touch){
    await drive('touchStart',[{...stick,y:283}])
    await drive('touchMove',[stick])
  }else{
    await page.keyboard.down('w')
    await page.keyboard.down('Shift')
  }
  const base=await step(30)
  assert.equal(base.weapon,id)
  await snap('sprint')
  const fast=await step(52)
  assert.ok(fast.rush>.98&&fast.speed>1.15*base.speed)
  await snap('rush')
  let a=fast,n=0
  while(a.z>10.72&&++n<100)a=await step(1)
  assert.ok(a.z>10&&a.z<10.72,'approached centre cover')
  if(touch)await tap('jump')
  else await page.keyboard.press('Space')
  a=await step(12)
  console.log(tag,'speed',base.speed,fast.speed,'above cover',a.y,'vault',a.vault)
  assert.ok(a.vault>0&&a.y>1.03)
  await snap('vault')
  a=await step(37)
  assert.ok(a.grounded&&a.z<8.25&&a.y===0,'cleared barrier')
  if(touch){
    await drive('touchEnd')
    await drive('touchStart',[{...stick,y:283}])
    await drive('touchMove',[stick])
    await tap('crouch')
  }
  else await page.keyboard.press('c')
  a=await step(7)
  assert.ok(a.sliding>0)
  await snap('slide')
  if(touch){await drive('touchEnd');await act('.t-crouch')}
  else{await page.keyboard.press('c');await page.keyboard.up('w');await page.keyboard.up('Shift')}
  assert.equal((await step(1)).sliding,0)
  await step(20)
  if(touch)await act('.t-ads')
  else await page.keyboard.press('x')
  assert.ok((await step(19)).ads>.999)
  await snap('ads')
  assert.deepEqual(issues,[])
  console.log(tag,'sprint, vault, slide, cancel and aim passed')
}finally{await b.close()}
