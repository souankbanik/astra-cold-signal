// Run on a production preview. Each case isolates cache and renderer state.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const base=process.env.ASTRA_URL||'http://localhost:5182'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
async function visit(name,test){
  const p=await b.newPage({viewport:{width:1024,height:576}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('crash',()=>errors.push('page crashed'))
  const wait=state=>p.waitForFunction(s=>document.body.dataset.state===s,state,{timeout:52000})
  const open=()=>p.goto(base+'/',{waitUntil:'domcontentloaded'})
  try{
    await test({p,wait,open})
    assert.deepEqual(errors,[])
    console.log('passed',name)
  }finally{await p.close()}
}
try{
  await visit('entry module failure exposes reload',async({p,open})=>{
    await p.route('**/assets/index-*.js',route=>route.abort('failed'),{times:1})
    await open()
    await p.locator('#startup button').waitFor({state:'visible',timeout:4000})
    await p.click('#startup button')
    await p.waitForSelector('#deploy:visible')
  })
  await visit('stalled transfer is retried and percent never falls',async({p,wait,open})=>{
    let attempts=0
    await p.route('**/terrain/snow.webp',async route=>{
      if(++attempts===1)return
      await route.continue()
    })
    await p.addInitScript(()=>{
      window.readings=[]
      new MutationObserver(records=>{
        for(const r of records)if(r.target.id==='loading-line')readings.push(+r.target.getAttribute('aria-valuenow'))
      }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-valuenow']})
    })
    await open()
    await p.click('#deploy')
    await wait('playing')
    assert.equal(attempts,2)
    const readings=await p.evaluate(()=>window.readings)
    assert.ok(readings.every((v,i)=>!i||v>=readings[i-1]))
    assert.equal(readings.at(-1),100)
  })
  await visit('missing resource, player retry, cancel and re-enter',async({p,wait,open})=>{
    await p.route('**/terrain/slab.webp',route=>route.fulfill({status:404,body:'missing'}),{times:1})
    await open()
    await p.click('#deploy')
    await wait('error')
    assert.match(await p.textContent('#error p'),/slab.webp/)
    await p.click('#reconnect')
    await p.waitForSelector('#deploy:visible')
    await p.click('#deploy')
    await p.keyboard.press('Escape')
    await wait('menu')
    await p.click('#deploy')
    await wait('playing')
  })
}finally{await b.close()}
