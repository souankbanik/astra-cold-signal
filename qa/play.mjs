import {check} from './browser.mjs'
await check('/qa/play.html', async page=>{
 await page.waitForFunction(()=>window.loaded,null,{timeout:80000})
 const shot=async(name)=>page.screenshot({path:'qa/review/main-'+name+'.jpg',quality:97})
 await shot('intro')
 console.log(await page.evaluate(()=>window.doFrame(100)))
 await shot('engage')
 await page.evaluate(()=>{window.sim.player.yaw=.38;window.sim.player.pitch=-.022;window.doFrame(36,{aim:true})})
 await shot('ads')
 await page.evaluate(()=>{window.sim.player.yaw=-.24;window.sim.player.pitch=-.07;window.doFrame(38,{forward:1});window.doFrame(2,{fire:true})})
 await shot('shot')
 for(const level of [2,1,0]) {
   const result=await page.evaluate(async (level)=>{
    window.g.setLevel(level)
    window.doFrame()
    const times=[]
    for(let i=0;i<42;i++){
      const t=performance.now()
      window.doFrame(2)
      await new Promise(requestAnimationFrame)
      if(i>5)times.push(performance.now()-t)
    }
    return [level,window.g.canvas.width,window.g.canvas.height,Math.round(1000*times.length/times.reduce((a,b)=>a+b)),window.g.renderer.info.render]
   },level)
   console.log('benchmark',result)
   await shot('q'+level)
 }
})
