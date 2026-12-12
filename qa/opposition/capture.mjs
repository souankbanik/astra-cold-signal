import {chromium} from 'playwright-core'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const dir=fileURLToPath(new URL('.',import.meta.url))
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-first-run','--disable-extensions'],
})
try {
  const width=Number(process.env.W||1280),height=Number(process.env.H||900)
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>console.error(e))
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text())})
  await page.goto((process.env.HOST||'http://127.0.0.1:5173')+'/qa/opposition/?auto'+(process.env.WORLD?'&world':''))
  await page.waitForFunction(()=>window.ready)
  const jobs=process.argv[2]?JSON.parse(process.argv[2]):{
    front:{}, high:{mode:'detail',yaw:.49}, back:{yaw:Math.PI-.23},
    rush:{pose:'run',time:.118,yaw:.47}, impact:{mode:'fallen',pose:'collapse',time:1.5},
  }
  for(const [name,job] of Object.entries(jobs)) {
    const data=await page.evaluate(o=>{
      const points=window.qa.configure(o)
      return [points,window.qa.renderer.info.render.calls,window.qa.renderer.info.render.triangles]
    },job)
    await page.screenshot({path:join(dir,name+'.png')})
    console.log(name,data[1],data[2])
  }
} finally {await browser.close()}
