// Production UI regression. Count WebGL program links separately from draw
// calls so a change of quality cannot silently recompile every stage shader.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const url=process.argv[2]||'http://127.0.0.1:5182/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/preview unavailable/i.test(m.text()))errors.push(m.text().slice(0,240))})
  await page.addInitScript(()=>{
    localStorage.setItem('cold-signal.tdm.2',JSON.stringify({quality:0,muted:true}))
    const proto=WebGL2RenderingContext.prototype
    window.links=0
    window.calls=0
    for(const key of ['linkProgram','drawElements','drawArrays']){
      const fn=proto[key]
      proto[key]=function(...args){
        if(this.canvas.id==='operator-view'){
          if(key==='linkProgram')window.links++
          else window.calls++
        }
        return fn.apply(this,args)
      }
    }
  })
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#operator-view.ready')
  await page.click('#sections [data-dialog=settings]')
  const control=page.getByLabel('Graphics',{exact:true})
  assert.equal(await control.inputValue(),'0')
  const samples=[]
  for(const tier of ['0','2','0','1','3','0','2']){
    await control.selectOption(tier)
    await page.waitForTimeout(580)
    const sample=await page.evaluate(async()=>{
      const canvas=document.getElementById('operator-view')
      const gl=canvas.getContext('webgl2')
      const before=calls
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
      return {links,height:canvas.height,error:gl.getError(),drawsPerFrame:(calls-before)/5}
    })
    console.log({tier,...sample})
    samples.push(sample)
    assert.equal(sample.error,0)
    assert.ok(sample.drawsPerFrame>0)
  }
  assert.deepEqual(samples.map(s=>s.height),[468,720,468,597,864,468,720])
  assert.ok(samples[1].drawsPerFrame>samples[2].drawsPerFrame)
  // Cold performance mode may compile depth materials on its first upgrade.
  assert.ok(samples.slice(1).every(s=>s.links===samples[1].links))
  assert.deepEqual(errors,[])
  console.log('Cold performance mode, live graphics settings and shader reuse passed')
}finally{await browser.close()}
