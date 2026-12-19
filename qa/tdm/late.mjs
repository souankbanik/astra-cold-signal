import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const url=pathToFileURL(resolve('release/ASTRA - Cold Signal.html')).href
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
const get=async()=>{
 const p=await b.newPage({viewport:{width:930,height:540}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await p.click('#multi')
 return p
}
const wait=(p,state,timeout=80000)=>p.waitForFunction(name=>document.body.dataset.state===name,state,{timeout})
const shot=(p,name)=>p.screenshot({path:'qa/review/late-'+name+'.jpg',quality:96})
let a,g
try{
 a=await get()
 await a.fill('#callsign','Winter')
 await a.selectOption('#goal','10')
 await a.selectOption('#bot-level',{label:'Veteran'})
 await a.click('#host-room')
 await a.waitForSelector('#code')
 const code=await a.textContent('#code')
 await a.click('#launch')
 await wait(a,'playing')
 console.log('Direct host entered with 7 bots')
 g=await get()
 await g.fill('#callsign','Pilot')
 await g.fill('#join-code',code)
 await g.click('#join-room')
 await g.waitForSelector('#code')
 await g.waitForFunction(()=>document.querySelector('#launch span').innerText.toLowerCase()==='enter match')
 await g.click('#launch')
 await wait(g,'playing')
 console.log('Late arrival entered')
 await g.keyboard.down('Tab')
 await g.waitForTimeout(400)
 await shot(g,'board')
 await g.keyboard.up('Tab')
 await g.waitForTimeout(1200)
 await shot(g,'combat')
 await Promise.all([a,g].map(p=>wait(p,'summary',155000)))
 await a.waitForTimeout(540)
 const result=await Promise.all([a,g].map(p=>p.evaluate(()=>[document.querySelector('#result').textContent,document.querySelector('#breakdown b').textContent])))
 console.log('Results',result)
 assert.notEqual(result[0][0],result[1][0])
 assert.equal(result[0][1],result[1][1].split(' – ').reverse().join(' – '))
 await shot(g,'result')
 await a.click('#retry')
 await g.waitForFunction(()=>document.body.dataset.state==='network'&&document.querySelector('#launch span').textContent==='Enter match')
 assert.equal(await g.textContent('#code'),code)
 console.log('Room retained for one-click rematch')
 await g.waitForFunction(()=>!document.querySelector('#launch').disabled)
 await g.click('#launch')
 await Promise.all([a,g].map(p=>wait(p,'playing')))
 await g.waitForTimeout(490);await shot(g,'second')
 assert.deepEqual(errors,[])
 console.log('Second round started')
} catch(e) {
 for(const p of [a,g])if(p)console.log(await p.evaluate(()=>[document.body.dataset.state,document.querySelector('#net-status').textContent]))
 throw e
}finally{await b.close()}
