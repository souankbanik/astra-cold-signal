import {check} from '../browser.mjs'
await check('/qa/empty.html',async page=>{
  await page.evaluate(async()=>{
    const {Connection}=await import('/src/net/client.js')
    window.statuses=[]
    window.instances=[]
    window.connect=(opts)=>{
      let index=instances.length
      let client=new Connection(m=>{if(m.type==='frame')return;statuses.push([index,m.type,m.code,m.seats?.filter(v=>v&&!v.bot).length])},msg=>statuses.push([index,'error',msg]))
      instances.push(client)
      client.open(opts,true)
    }
    connect({type:'create',size:1,name:'Host'})
  })
  await page.waitForFunction(()=>statuses.length)
  console.log(await page.evaluate(()=>statuses))
  if(await page.evaluate(()=>statuses[0][1]==='room')){
    await page.evaluate(()=>connect({type:'join',name:'Guest',code:statuses[0][2]}))
    await page.waitForFunction(()=>statuses.some(v=>v[0]===1))
    console.log(await page.evaluate(()=>statuses))
  }
  await page.evaluate(()=>instances.forEach(i=>i.close()))
})
