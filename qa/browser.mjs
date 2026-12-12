import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
const url = process.env.ASTRA_URL || 'http://127.0.0.1:5173'
const executablePath = [process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe',
 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
export async function check(path, fn, width=1440, height=810) {
  const browser=await chromium.launch({executablePath, headless:true,args:['--disable-background-timer-throttling']})
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('console',msg=>{if(msg.type()!=='debug')console.log(msg.type(),msg.text().slice(0,2500))})
    page.on('requestfailed',r=>console.log('failed:',r.url(),r.failure()))
    page.on('pageerror',e=>console.log('page error:',e.message,e.stack))
    await page.goto(url+path,{waitUntil:'domcontentloaded'})
    await fn(page)
  } finally {await browser.close()}
}
