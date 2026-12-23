import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='release/review/rifle/'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 for(const touch of [true,false]){
  const p=await b.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:844,height:390}:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,230))})
  await p.addInitScript(()=>{
    new MutationObserver(()=>console.log('screen',document.body.dataset.state))
      .observe(document,{subtree:true,attributes:true,attributeFilter:['data-state']})
  })
  p.on('console',e=>{if(e.text().startsWith('screen '))console.log(e.text())})
  const act=s=>touch?p.tap(s):p.click(s)
  const aim=()=>touch?p.tap('.t-ads'):p.keyboard.press('x')
  const snap=name=>p.screenshot({path:dir+'compact-'+(touch?'phone-':'desktop-')+name+'.jpg',quality:94})
  await p.goto((process.env.ASTRA_URL||'http://127.0.0.1:5181')+'/?review')
  await act('#kit-preview')
  await act('#primaries button:nth-child(3)')
  await act('#equip')
  await act('#kit-back')
  await act('#deploy')
  await p.waitForFunction(()=>['error','paused'].includes(review.state)||review.state==='playing'&&!review.sim.countdown,null,{timeout:45000})
  assert.equal(await p.evaluate(()=>review.state),'playing',await p.textContent('#error p'))
  await p.waitForTimeout(600)
  await snap('hip')
  for(let i=0;i<3;i++){
   await aim()
   await p.waitForFunction(()=>review.sim.player.ads>.98,null,{timeout:5000})
   if(!i)await snap('aim')
   await aim()
   await p.waitForFunction(()=>review.sim.player.ads<.02,null,{timeout:5000})
  }
  assert.deepEqual(errors,[])
  console.log(touch?'Landscape phone':'Desktop','3 aim cycles passed')
  await p.close()
 }
}finally{await b.close()}
