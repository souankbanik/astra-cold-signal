/**
 * Internal visual comparison. Play the public publisher's video in Chrome and
 * capture an unmodified viewport for review. Nothing from this tool ships.
 * https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-next-highlights-multiplayer-gameplay-systems
 */
import {check} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=join(tmpdir(),'astra-frame-review')
await mkdir(dir,{recursive:true})
console.log(dir)
const clips=(process.argv[2]||'13,15,18,21').split(',').map(Number)
await check('/qa/empty.html',async page=>{
  page.on('response',r=>{if(r.url().includes('.mp4'))console.log('media',r.status())})
  for(const id of clips){
    const src='https://www.callofduty.com/cdn/blog/blogs/MW4/Deep-Dive/MW4-MP-DEEP-DIVE-'+String(id).padStart(3,'0')+'.mp4'
    // Resolve byte ranges from the publisher's public, downloadable clips in
    // memory. Chrome's streaming preloader can stall on repeated seeks.
    const response=await fetch(src,{signal:AbortSignal.timeout(60000)})
    if(!response.ok){console.log(response.status);continue}
    const bytes=Buffer.from(await response.arrayBuffer())
    console.log(id,bytes.length)
    await page.route(src,route=>{
      const range=route.request().headers().range
      if(!range)return route.fulfill({status:200,contentType:'video/mp4',body:bytes})
      const [a,b]=range.slice(6).split('-')
      const end=b?Number(b):bytes.length-1
      return route.fulfill({status:206,contentType:'video/mp4',body:bytes.subarray(Number(a),end+1),
        headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+end+'/'+bytes.length}})
    })
    await page.setContent('<body style="margin:0;background:black"><video autoplay muted playsinline preload="auto" style="width:100vw;height:100vh" src="'+src+'"></video></body>',{waitUntil:'domcontentloaded'})
    try{
      await page.waitForFunction(()=>document.querySelector('video').readyState>=2 || document.querySelector('video').error,null,{timeout:12000})
      const [duration,error,width]=await page.evaluate(()=>{const v=document.querySelector('video');v.pause();return [v.duration,v.error?.message,v.videoWidth]})
      console.log(id,duration,width,error)
      if(error||!duration)continue
      for(const progress of [.13,.47,.76]){
        await page.evaluate(t=>{document.querySelector('video').currentTime=t},duration*progress)
        await page.waitForFunction(()=>!document.querySelector('video').seeking,null,{timeout:13500})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await page.screenshot({path:join(dir,'frame-'+id+'-'+Math.round(progress*100)+'.png')})
      }
    }catch(e){console.log(e.message)} finally {await page.unroute(src)}
  }
},1440,810)
