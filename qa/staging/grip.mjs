// Observe the actual arm solver in the Vite development build. Instrument the
// response in this browser only. Do not change animation timing or joint data.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'

const url=new URL('?review',process.argv[2]||'http://127.0.0.1:5181/')
const dir='release/review/'+(process.argv[3]||'grip')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  await page.route('**/src/staging/rig.js*',async route=>{
    const response=await route.fetch()
    const text=await response.text()
    const anchor='shape(orientation,wrist,target,rotationGun,gun.scale.x,reach,pull,arc)'
    assert.ok(text.includes(anchor))
    const body=text.replace(anchor,anchor+'\nwindow.observeGrip({T,side,hand,lower,target,gun,bones,point})')
    await route.fulfill({response,body})
  })
  await page.addInitScript(()=>{
    window.pass='warmup'
    window.measurements={}
    window.observeGrip=({T,side,hand,lower,target,gun,bones,point})=>{
      const key=window.pass+'-'+side
      const sample=measurements[key]??={frames:0,maxWristDeg:0,maxErrorMm:0,tests:0,crossings:{}}
      const knuckle=point(bones[side+'HandMiddle1']),p=point(hand)
      const bend=knuckle.clone().sub(p).angleTo(p.clone().sub(point(lower)))*180/Math.PI
      const error=knuckle.distanceTo(target)*1000
      sample.frames++
      sample.maxWristDeg=Math.max(sample.maxWristDeg,bend)
      sample.maxErrorMm=Math.max(sample.maxErrorMm,error)
      if(window.pass==='warmup'||sample.frames%12!==1)return
      // A ray crossing is a warning about a possible deep penetration. No
      // crossing cannot establish that the skin clears all weapon surfaces.
      gun.updateWorldMatrix(true,true)
      const surfaces=[]
      gun.traverseVisible(o=>{
        if(o.isMesh&&!o.material.transparent&&o.material.isMeshStandardMaterial)surfaces.push(o)
      })
      sample.tests++
      const ray=new T.Raycaster()
      for(const digit of ['Index','Middle','Ring','Pinky','Thumb']){
        const joint=i=>point(bones[side+'Hand'+digit+i])
        for(let i=1;i<=3;i++){
          const start=joint(i),delta=joint(i+1).sub(start)
          ray.near=.0005
          ray.far=delta.length()-.0005
          ray.set(start,delta.normalize())
          const hit=ray.intersectObjects(surfaces,false)[0]
          if(hit){
            const label=digit+i+' / '+(hit.object.name||hit.object.parent.name||'hardware')
            sample.crossings[label]=(sample.crossings[label]||0)+1
          }
        }
      }
    }
  })
  await page.goto(url.href)
  await page.waitForSelector('#operator-view.ready')
  await page.click('#sections [data-dialog=operator]')
  await page.mouse.move(2,2)
  const mark=label=>page.evaluate(label=>window.pass=label,label)
  for(const [i,name] of ['ARC','VEX','Kestrel'].entries()){
    await mark('swap')
    await page.keyboard.press(String(i+1))
    await page.waitForTimeout(1600)
    await mark(name)
    await page.waitForTimeout(1250)
    await mark(name+'-check')
    await page.keyboard.press('x')
    await page.waitForTimeout(2350)
    await mark(name+'-return')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(1400)
  }
  const result=await page.evaluate(()=>measurements)
  writeFileSync(dir+'/grip.json',JSON.stringify({issues,result},null,2))
  assert.deepEqual(issues,[])
  assert.equal(Object.keys(result).length,22)
  for(const [name,s] of Object.entries(result)){
    console.log(name,s.frames,s.maxWristDeg.toFixed(2)+' deg',s.maxErrorMm.toFixed(2)+' mm',s.tests,JSON.stringify(s.crossings))
  }
  for(const s of Object.values(result)){
    assert.ok(s.maxWristDeg<=25,'Wrist flexion exceeded 25 degrees')
    assert.ok(s.maxErrorMm<1,'Missed knuckle target by at least 1 mm')
  }
}finally{await browser.close()}
