import { chromium } from 'playwright-core'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir=dirname(fileURLToPath(import.meta.url))
const width=Number(process.env.VM_WIDTH??1366)
const height=Number(process.env.VM_HEIGHT??768)
const cases={
  idle:{},
  ads:{ads:1},
  transition:{ads:.6},
  run:{sprint:1,move:1,bob:1.3},
  reload:{reload:.58},
  flash:{shot:.002,ammo:17},
  slide:{slide:1},
  left:{pos:[7,-2,-65],rot:[.2,.94,-.26],fov:47},
  right:{pos:[-5,-2,-64],rot:[.1,-.81,.23],fov:47},
  profile:{pos:[10,3,-78],rot:[0,Math.PI*.5,0],fov:44},
  top:{pos:[4,-4,-68],rot:[.84,.22,0],fov:54},
  close:{pos:[14,-6,-26],rot:[.16,.43,-.11],fov:53},
  dark:{yaw:-1.72,pitch:-.675},
  bright:{yaw:2.681,pitch:.48},
}
const browser=await chromium.launch({
  headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking'],
})
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('console',msg=>{ if(msg.type()!=='debug')console.log('Console',msg.type(),msg.text())})
  page.on('pageerror',err=>console.error('Script',err))
  await page.goto('http://127.0.0.1:5173/qa/viewmodel/'+(process.env.VM_NOAA?'?noaa':''),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.done,null,{timeout:35000})
  for(const key of process.argv.slice(2)) {
    const [name,data] = key.split('=')
    const state=data?JSON.parse(data):cases[name]||{}
    const result=await page.evaluate(s=>window.paint(s),state)
    console.log(name,result)
    await page.screenshot({path:resolve(dir,name+'.local.png'),timeout:20000})
  }
} finally {
  await browser.close()
}
