// Deliberately freeze individual dependencies. Verify both visibility
// and the actual GL output before the menu becomes interactive.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const base=process.env.ASTRA_URL||'http://localhost:5182'
const dir='release/review/combat/'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const cases=process.argv.slice(2)
try{
  for(const name of cases.length?cases:['desktop','phone','missing']){
    const mobile=name==='phone',missing=name==='missing'
    const p=await b.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:844,height:390}:{width:1366,height:768},
      reducedMotion:missing?'reduce':'no-preference'})
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.text().slice(0,125))})
    const snap=s=>p.screenshot({path:dir+'boot-'+name+s+'.jpg',quality:95})
    await p.addInitScript(()=>{
      window.stages=[]
      window.firstSeen=null
      const check=()=>{
        const game=document.getElementById('game')
        const plate=document.getElementById('startup')
        const canvas=document.getElementById('operator-view')
        const track=document.getElementById('boot-track')
        const n=Number(track?.getAttribute('aria-valuenow'))
        if(track&&stages.at(-1)!==n)stages.push(n)
        if(game&&canvas&&!firstSeen&&!plate){
          window.firstSeen={ready:canvas.classList.contains('ready'),width:canvas.width,height:canvas.height,
            inert:game.inert,opacity:getComputedStyle(canvas).opacity,time:Math.round(performance.now())}
        }
      }
      new MutationObserver(check).observe(document,{subtree:true,attributes:true,childList:true})
    })
    try{
      const file=mobile?'viewmodel/arsenal.mesh':'art/rook.glb'
      let resume,requests=0
      const wait=new Promise(res=>{resume=res})
      await p.route('**/'+file,async route=>{
        requests++
        if(missing&&requests===1)return route.fulfill({status:404,body:'missing'})
        await wait
        await route.continue()
      })
      if(missing)resume()
      await p.goto(base+'/',{waitUntil:'domcontentloaded'})
      if(missing){
        await p.waitForSelector('#startup button:visible',{timeout:12000})
        await snap('')
        assert.match(await p.textContent('#boot-step'),/could not load/i)
        assert.equal(await p.isVisible('#deploy'),false)
        await p.click('#startup button')
      }else{
        await p.waitForFunction(()=>stages.at(-1)>=8)
        await p.waitForFunction(()=>document.querySelector('#startup img').naturalWidth>0)
        await p.waitForTimeout(510)
        await p.keyboard.press('Enter')
        await p.mouse.click(220,395)
        assert.equal(await p.isVisible('#deploy'),false)
        assert.equal(await p.getAttribute('body','data-state'),'menu')
        assert.ok(await p.evaluate(()=>document.querySelector('#game').inert&&!document.querySelector('#operator-view.ready')))
        assert.equal(requests,1)
        await snap('')
        resume()
      }
      await p.waitForFunction(()=>firstSeen,null,{timeout:30000})
      const {firstSeen,stages}=await p.evaluate(()=>({firstSeen,stages}))
      assert.ok(firstSeen.ready&&firstSeen.width>100&&firstSeen.height>100&&firstSeen.opacity==='1'&&!firstSeen.inert)
      assert.equal(stages.at(-1),100)
      assert.ok(stages.every((n,i)=>!i||n>stages[i-1]))
      assert.equal(await p.isVisible('#deploy'),true)
      assert.deepEqual(errors,[])
      await snap('-ready')
      console.log('PASS',name,JSON.stringify({firstSeen,stages,requests}))
    }finally{await p.close()}
  }
}finally{await b.close()}
