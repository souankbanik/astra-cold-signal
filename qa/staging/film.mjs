// Real-time browser recording. Tap Web Audio immediately after the game limiter.
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
const [, ,label='pass1',url='http://127.0.0.1:5181/']=process.argv
if(!/^\w+$/.test(label))throw Error('Use a short capture name')
const folder='release/review/'+label
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const viewport={width:1672,height:941}
const context=await browser.newContext({viewport,recordVideo:{dir:folder,size:{width:1280,height:720}}})
const p=await context.newPage()
const raw=p.video()
const wait=t=>p.waitForTimeout(t)
const shot=name=>p.screenshot({path:folder+'/'+name+'.png'})
p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,300))})
p.on('pageerror',e=>console.log(e.stack))
await p.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
    if(args[0]===this.context.destination&&!window.rec){
      const dest=this.context.createMediaStreamDestination()
      connect.call(this,dest)
      window.rec=new MediaRecorder(dest.stream)
      window.clips=[]
      rec.ondataavailable=e=>clips.push(e.data)
      window.startSound=performance.now()
      rec.start()
    }
    return connect.apply(this,args)
  }
})
try{
  await p.goto(url)
  await p.waitForSelector('#operator-view.ready')
  await p.mouse.move(15,133)
  await p.keyboard.press('Space')
  await wait(3200)
  await shot('play')
  await p.click('#sections [data-dialog=operator]')
  await p.mouse.move(5,220)
  await wait(1850);await shot('loadouts')
  for(const n of ['3','2']){
    await p.keyboard.press(n);await wait(1550)
    await shot('preview'+n)
  }
  await p.keyboard.press('x');await wait(2900)
  await shot('inspection')
  await p.mouse.move(690,510);await p.mouse.down()
  await p.mouse.move(1150,555,{steps:28});await p.mouse.up()
  await p.mouse.wheel(0,-70);await wait(850)
  await p.keyboard.press('Escape');await wait(1300)
  await p.click('#equip');await p.click('#kit-back');await wait(950)
  await p.click('#deploy')
  await p.waitForSelector('body[data-state=playing]',{timeout:65000})
  await p.keyboard.down('w');await wait(1900);await p.keyboard.up('w')
  await shot('match');await wait(1500)
  const audio=await p.evaluate(()=>new Promise(resolve=>{
    rec.onstop=async()=>{
      const reader=new FileReader()
      reader.onload=()=>resolve({data:reader.result.split(',')[1],start:startSound,end:performance.now()})
      reader.readAsDataURL(new Blob(clips))
    }
    rec.stop()
  }))
  writeFileSync(folder+'/mix.webm',Buffer.from(audio.data,'base64'))
  await p.close()
  await raw.saveAs(folder+'/raw.webm');await raw.delete()
  const length=Number(execFileSync('ffprobe',['-v','quiet','-show_entries','format=duration','-of','csv=p=0',folder+'/raw.webm']))
  const offset=Math.max(0,length-(audio.end-audio.start)/1000)
  console.log({length,offset})
  execFileSync('ffmpeg',['-v','error','-y','-i',folder+'/raw.webm','-itsoffset',String(offset),'-i',folder+'/mix.webm','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',folder+'/run.mp4'])
}finally{await browser.close()}
