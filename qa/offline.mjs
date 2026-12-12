import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const file=pathToFileURL(resolve('release/ASTRA - Cold Signal.html')).href
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const mode=process.argv[2]||'desktop',touch=mode==='touch'
try{
  const page=await browser.newPage({
    isMobile:touch,hasTouch:touch,offline:true,viewport:touch?{width:844,height:390}:{width:1366,height:768}
  })
  const errors=[],remote=[]
  page.on('request',r=>{if(r.url().startsWith('http'))remote.push(r.url())})
  page.on('requestfailed',r=>errors.push([r.url().slice(0,97),r.failure()]))
  page.on('pageerror',e=>errors.push(e.message.slice(0,420)))
  page.on('console',e=>{if(['error','warning'].includes(e.type()))errors.push(e.text().slice(0,340))})
  const shot=(name)=>page.screenshot({path:'qa/review/'+mode+'-offline-'+name+'.jpg',quality:97})
  await page.goto(file,{waitUntil:'domcontentloaded',timeout:60000})
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(825)
  console.log('loaded',await page.title(),'review API?',await page.evaluate(()=>!!window.review),errors)
  await shot('lobby')
  if(touch)await page.locator('#deploy').tap()
  else await page.click('#deploy')
  await page.waitForFunction(()=>['playing','error'].includes(document.body.dataset.state),null,{timeout:80000})
  await page.waitForTimeout(1250)
  console.log('step',await page.evaluate(()=>[document.body.dataset.state,document.pointerLockElement?.id,document.getElementById('touch').hidden,document.getElementById('viewport').width]),errors)
  await shot('play')
  assert.equal(await page.getAttribute('body','data-state'),'playing')
  if(touch){
    await page.locator('.t-fire').tap()
    await page.locator('.t-pulse').tap()
    await page.locator('.t-ads').tap()
    await page.waitForTimeout(510)
    await shot('focus')
    await page.setViewportSize({width:390,height:844})
    await page.waitForTimeout(570)
    await shot('portrait')
    await page.locator('.t-pause').tap()
  }else {
    await page.keyboard.down('w')
    await page.waitForTimeout(433)
    await page.keyboard.up('w')
    await page.mouse.down()
    await page.waitForTimeout(300)
    await page.mouse.up()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    if(await page.getAttribute('body','data-state')==='playing')await page.keyboard.press('p')
  }
  await page.waitForSelector('#pause',{timeout:8000})
  await page.waitForTimeout(550)
  await shot('paused')
  await page.click('#leave')
  console.log('external requests',remote,'errors',errors)
  assert.deepEqual(remote,[])
  assert.deepEqual(errors,[])
  assert.equal(await page.getAttribute('body','data-state'),'menu')
}finally{await browser.close()}
