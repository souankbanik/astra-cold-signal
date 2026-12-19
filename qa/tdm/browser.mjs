import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const stand=process.argv.includes('portable')
const direct=stand||process.argv.includes('direct')
const size=Number(process.argv[2]||4)
const url=stand?pathToFileURL(resolve('release/ASTRA - Cold Signal.html')).href:(process.env.ASTRA_URL||'http://127.0.0.1:5173')+'/?review'
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
const pages=[]
const shot=(p,tag)=>p.screenshot({path:'qa/review/net-'+size+'-'+(stand?'file':direct?'p2p':'ws')+'-'+tag+'.jpg',quality:96})
const state=async p=>p.evaluate(()=>[document.body.dataset.state,document.querySelector('#net-status').textContent,window.review?.sim?.player?.id,window.review?.sim?.score,window.review?.sim?.time,window.review?.sim?.players?.map(u=>[u.name,u.bot,u.x.toFixed(1),u.z.toFixed(1)])])
try{
  for(let index=0;index<(size===2?4:2);index++){
    const p=await b.newPage({viewport:size===2?{width:660,height:380}:{width:896,height:504}})
    p.on('pageerror',e=>{errors.push(e.message);console.log(index,'error',e.message.slice(0,400))})
    p.on('console',e=>{if(e.type()==='error')console.log(index,e.text().slice(0,170))})
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await p.click('#multi')
    await p.fill('#callsign',['Scout','Comet','Aurora','Summit'][index])
    if(!stand)await p.evaluate(many=>{
      review.settings.quality=0;review.settings.muted=true
      if(many)review.sound.disabled=true // Four simultaneous clients on 8 GB
    },size===2)
    pages.push(p)
  }
  const [a,g]=pages
  await a.click('[data-size="'+size+'"]')
  if(!stand&&direct)await a.selectOption('#network','direct')
  await a.click('#host-room')
  await a.waitForSelector('#code',{timeout:22000})
  const code=await a.textContent('#code')
  console.log('creation OK',code[0],code.length)
  await g.fill('#join-code',code.toLowerCase())
  await g.click('#join-room')
  await g.waitForSelector('#code',{timeout:22000})
  await a.waitForFunction(()=>document.getElementById('lineup').textContent.includes('Comet'))
  if(size===2){
    assert.ok(await a.isEnabled('#launch'))
    for(const p of pages.slice(2)){
      await p.fill('#join-code',code)
      await p.click('#join-room')
      await p.waitForSelector('#code',{timeout:22000})
    }
    await a.waitForFunction(()=>!document.getElementById('launch').disabled)
    await a.locator('.team-row').filter({hasText:'Aurora'}).click()
    await a.locator('.team-row').filter({hasText:'Summit'}).click()
    await a.waitForFunction(()=>document.querySelector('.team-col').textContent.includes('Summit'))
  }
  await shot(a,'room')
  await a.click('#launch')
  await g.waitForFunction(()=>document.querySelector('#launch span').textContent==='Enter match')
  for(const [i,p] of pages.slice(1).entries()){
    if(size===2)await pages[i].waitForFunction(()=>review.lobby.room?.seats[review.lobby.room.me]?.ready,null,{timeout:45000})
    await p.click('#launch')
  }
  for(const p of pages)await p.waitForFunction(()=>['playing','paused','error'].includes(document.body.dataset.state),null,{timeout:80000})
  console.log('first',await Promise.all(pages.map(state)))
  await g.waitForTimeout(3800)
  await g.keyboard.down('w')
  await g.mouse.down()
  await g.waitForTimeout(1120)
  await g.mouse.up()
  await g.keyboard.up('w')
  await g.waitForTimeout(670)
  await shot(g,'game')
  const snapshots=await Promise.all(pages.map(state))
  console.log('game',JSON.stringify(snapshots))
  if(!stand){
    for(const page of pages)assert.equal(await page.evaluate(()=>review.gfx.vm.muzzle.matrixWorld.elements.every(Number.isFinite)),true)
    for(const s of snapshots)assert.equal(s[5].length,size*2)
    assert.ok(Math.abs(snapshots[0][4]-snapshots[1][4])<.5)
    assert.ok(snapshots[1][5][size][3]>-25)
  }
  await g.keyboard.press('p')
  await g.click('#leave')
  await a.waitForTimeout(890)
  console.log('departure',JSON.stringify(await state(a)))
  if(!stand)assert.equal((await state(a))[5].filter(s=>s[1]).length,size*2-pages.length+1)
  assert.deepEqual(errors,[])
} catch(e){
  for(const p of pages)console.log('failed',await state(p))
  throw e
}finally{await b.close()}
