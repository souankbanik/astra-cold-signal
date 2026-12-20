// Lower-overhead capture of actual composited browser frames. Encode after play.
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const folder='release/review/'+(process.argv[3]||'field')
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const cdp=await p.context().newCDPSession(p)
const frames=[],events={},issues=[]
cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
  cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  frames.push({time:metadata.timestamp,image:Buffer.from(data,'base64')})
})
p.on('pageerror',e=>issues.push(e.message))
p.on('console',e=>{if(e.type()==='error')issues.push(e.text())})
const mark=async name=>{
  events[name]=await p.evaluate(()=>(performance.timeOrigin+performance.now())/1000)
  console.log(name,frames.length,'frames')
}
const press=k=>p.keyboard.press(k),wait=t=>p.waitForTimeout(t)
await p.addInitScript(()=>{
  window.stateLog=[]
  new MutationObserver(()=>{
    const state=document.body?.dataset.state
    if(state&&stateLog.at(-1)?.state!==state)stateLog.push({state,time:Math.round(performance.now()),focused:document.hasFocus()})
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-state']})
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
    if(args[0]===this.context.destination&&!window.rec){
      const dest=this.context.createMediaStreamDestination()
      connect.call(this,dest)
      window.rec=new MediaRecorder(dest.stream)
      window.clips=[]
      rec.ondataavailable=e=>clips.push(e.data)
      window.startSound=(performance.timeOrigin+performance.now())/1000
      rec.start()
    }
    return connect.apply(this,args)
  }
})

try{
  await p.goto(process.argv[2]||'http://127.0.0.1:5182/')
  await p.waitForSelector('#operator-view.ready')
  await wait(1100)
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:1280,maxHeight:720,everyNthFrame:2})
  await press('Space')
  await wait(2900)
  await mark('loadouts')
  await p.click('#sections [data-dialog=operator]')
  await p.mouse.move(12,130)
  await wait(1300)
  for(const [i,name] of ['ARC','VEX','Kestrel'].entries()){
    if(i){await press(String(i+1));await wait(1680)}
    await mark(name)
    await press('x');await wait(2650)
    await p.mouse.move(580,350);await p.mouse.down()
    await p.mouse.move(945,390,{steps:21});await p.mouse.up()
    await p.mouse.wheel(0,-40);await wait(600)
    await press('Escape');await wait(1120)
  }
  await mark('exit')
  await press('2');await wait(1300)
  await p.click('#equip');await p.click('#kit-back');await wait(970)
  await mark('deploy')
  await p.click('#deploy')
  await p.waitForFunction(()=>['playing','paused','error'].includes(document.body.dataset.state),null,{timeout:60000})
  const state=await p.evaluate(()=>document.body.dataset.state)
  if(state!=='playing')throw new Error('Deployment entered '+state)
  await mark('match')
  await wait(2750)
  await p.keyboard.down('w');await wait(1550);await p.keyboard.up('w')
  await p.keyboard.press('KeyE');await wait(1300)
  await cdp.send('Page.stopScreencast')
  const audio=await p.evaluate(()=>new Promise(resolve=>{
    rec.onstop=async()=>{
      const reader=new FileReader()
      reader.onload=()=>resolve({data:reader.result.split(',')[1],start:startSound,end:performance.now()})
      reader.readAsDataURL(new Blob(clips))
    }
    rec.stop()
  }))
  writeFileSync(folder+'/mix.webm',Buffer.from(audio.data,'base64'))

  const start=frames[0].time
  for(const k in events)events[k]=+(events[k]-start).toFixed(3)
  const gaps=frames.slice(1).map((f,i)=>Math.round((f.time-frames[i].time)*1000)).sort((a,b)=>b-a)
  const report={events,longestFrameGapsMs:gaps.slice(0,8),frames:frames.length,seconds:frames.at(-1).time-start,audioOffset:audio.start-start,issues}
  writeFileSync(folder+'/timeline.json',JSON.stringify(report,null,2))
  console.log(report)
  if(issues.length)throw Error('Browser issues')
  await p.close()
  const video=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-itsoffset',String(report.audioOffset),'-i',folder+'/mix.webm','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-c:a','aac','-b:a','160k','-movflags','+faststart',folder+'/run.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  let j=0
  for(let f=0;f/30<report.seconds;f++){
    while(j+1<frames.length && frames[j+1].time-start<=f/30)j++
    if(!video.stdin.write(frames[j].image))await once(video.stdin,'drain')
  }
  video.stdin.end()
  if((await once(video,'close'))[0])throw Error('Encoding failed')
}catch(error){
  if(!p.isClosed()){
    console.error(await p.evaluate(()=>({history:stateLog,progress:document.querySelector('#loading-line b').style.width,
      error:document.querySelector('#error p').textContent})).catch(()=>null),issues)
    await p.screenshot({path:folder+'/failure.jpg',timeout:6000}).catch(()=>{})
  }
  throw error
}finally{await browser.close()}
