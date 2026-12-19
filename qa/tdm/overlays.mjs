import {check} from '../browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'

// Exercise the real canvases on the development server at fixed simulation time.
const dir=resolve(process.env.ASTRA_QA_DIR||'qa/review')
mkdirSync(dir,{recursive:true})
await check('/?review',async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const run=fn=>page.evaluate(fn)
  const snap=name=>page.screenshot({path:resolve(dir,name+'.jpg'),quality:94})
  await page.waitForFunction(()=>window.review)
  await run(()=>review.setSeed(6))
  await page.click('#deploy')
  await page.waitForFunction(()=>review.state==='playing',null,{timeout:60000})
  await run(()=>{review.freeze();for(let i=0;i<233;i++)review.sim.tick();review.step()})

  const tested=await run(()=>{
    const {gfx,sim}=review
    gfx.slow=true
    gfx.setLevel(0)
    gfx.scale=1;gfx.frame=0;gfx.elapsed=0
    gfx.sync(sim,0);gfx.draw()
    const target=gfx.grade.world,gl=gfx.renderer.getContext()
    let disposed=0
    target.addEventListener('dispose',()=>disposed++)
    const w=gfx.canvas.width,h=gfx.canvas.height
    const pixels=new Uint8Array(4*w*h)
    function sample(){
      gfx.draw()
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let dark=0,checks=0
      // A stale or unscaled render target shows up as a black top/right border.
      for(let k=0;k<w+h;k++){
        const ix=4*(k<w?w*(h-1)+k:(k-w)*w+w-1)
        if(pixels[ix]+pixels[ix+1]+pixels[ix+2]<9)dark++
        checks++
      }
      return [gfx.grade.width,gfx.grade.height,+((dark/checks)*100).toFixed(2)]
    }
    const steps=[sample()]
    const tick=(fps,seconds)=>{for(let i=0;i<fps*seconds;i++)gfx.adaptive(1/fps)}
    tick(30,2)
    steps.push(sample())
    for(let j=0;j<5;j++){
      tick(60,4.5)
      steps.push(sample())
    }
    return {steps,disposed,scale:gfx.scale,dimensions:[w,h,gfx.canvas.width,gfx.canvas.height],error:gl.getError()}
  })
  console.log('World viewport and dark edge percent',JSON.stringify(tested))
  assert.equal(tested.disposed,0)
  assert.equal(tested.error,0)
  assert.equal(tested.scale,1)
  assert.ok(tested.steps[1][0]<tested.steps[0][0])
  assert.ok(tested.steps.every(step=>step[2]<1))
  assert.deepEqual(tested.dimensions.slice(0,2),tested.dimensions.slice(2))
  await run(()=>{review.gfx.grade.setScale(.82);review.gfx.draw()})
  await snap('scaled-scene')
  await run(()=>{review.gfx.grade.setScale(1);review.gfx.draw()})
  // Measure every round in both Path2D masks at each supported magazine count.
  for(const [width,height] of [[1280,720],[390,844],[852,393]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(130)
    const result=await run(async()=>{
      const {weapons}=await import('/src/game/weapons.js')
      const {hud,sim,gfx}=review,p=sim.player,c=hud.c
      const original=c.fill
      let fills=0,lit=-1,empty=-1
      const range=[]
      for(const [id,weapon] of weapons.entries()){
        const tick=105/weapon.mag
        c.fill=function(path){
          if(path&&this.getTransform().e>this.canvas.width*.9&&this.getTransform().f>this.canvas.height*.90){
            const tr=this.getTransform()
            let count=0
            for(let i=0;i<weapon.mag;i++){
              const x=tr.e+tr.a*(-104+i*tick+(tick-1)/2),y=tr.f+tr.d*(-3.5)
              if(this.isPointInPath(path,x,y))count++
            }
            if(fills++%2) lit=count
            else empty=count
          }
          return original.apply(this,arguments)
        }
        Object.assign(p,{weapon:id,ammo:0,health:100,reload:0,death:-1})
        for(let i=0;i<=weapon.mag;i++){
          p.ammo=i;p.health=100*i/weapon.mag
          fills=0;lit=empty=-1
          hud.render(sim,gfx.camera,1/60)
          if(fills!==2||lit!==i||empty!==weapon.mag-i)
            throw Error(JSON.stringify({id,i,lit,empty,fills}))
        }
        c.fill=original
        range.push(weapon.mag+1)
      }
      Object.assign(p,{weapon:1,ammo:12,reload:0,health:57,hit:.09,critical:true,frag:true})
      hud.render(sim,gfx.camera,1/60)
      return {counts:range,checked:range.reduce((a,b)=>a+b,0)}
    })
    console.log(width,height,JSON.stringify(result))
    await snap('meter'+width)
  }

  assert.deepEqual(errors,[])
  console.log('Dynamic viewport and ammo masks passed')
},1280,720)
