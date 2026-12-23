// A deterministic firing lane. Stationary opponents, normal health,
// normal collisions, the actual input path, mixer, renderer and scoring.
// The dev-only review clock advances once per recorded 60 Hz frame.
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const hash=createHash('sha256')
for(const file of readdirSync('src',{recursive:true}).filter(f=>/\.(js|css)$/.test(f)).sort())hash.update(readFileSync('src/'+file))
for(const file of readdirSync('public/sound').filter(f=>f.endsWith('.ogg')).sort())hash.update(readFileSync('public/sound/'+file))
hash.update(readFileSync('qa/tdm/combat-take.mjs'))
const sniper=process.argv.includes('--sniper')
hash.update(sniper?'kestrel':'vex')
const build=hash.digest('hex').slice(0,12)
const probe=process.argv.includes('--probe')
const frames=probe?1:sniper?300:420
const dir='release/review/combat/'+build+(probe?'-proof/':'/')
mkdirSync(dir,{recursive:true})
const url=(process.env.ASTRA_URL||'http://127.0.0.1:5181')+'/?review'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-background-timer-throttling']})
const manifest={build,frames,rate:60,seed:245,quality:1,scenario:'Stationary training lane on Kestrel Ridge',samples:[]}
console.log(dir)
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('crash',()=>console.error('Renderer crashed'))
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
  await page.addInitScript(()=>{
    let s=245
    Math.random=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}
  })
  await page.goto(url)
  await page.waitForFunction(()=>window.review)
  await page.evaluate(({frames,sniper})=>{
    window.ac=new OfflineAudioContext(2,(frames+2)*800,48000)
    window.AudioContext=function(){return ac}
    review.freeze()
    review.setSeed(245)
    Object.assign(review.settings,{primary:sniper?2:1,quality:1,subtitles:false})
  },{frames,sniper})
  await page.click('#deploy')
  await page.waitForFunction(()=>review.state==='playing'||review.state==='error')
  manifest.info=await page.evaluate(async sniper=>{
    await Promise.all([review.sound.ready,document.fonts.ready])
    const {sim,gfx}=review
    for(const q of sim.players)q.bot=false
    while(sim.countdown)sim.tick()
    sim.events.length=0
    if(sniper)Object.assign(sim.player,{x:2,z:25,yaw:-.12,pitch:-.045})
    const lane=sniper?[[2,6],[5.36,-9]]:[[0,-.05],[2.55,-2.2],[-.85,-3.2],[6.4,-1.2]]
    lane.forEach(([x,z],i)=>Object.assign(sim.players[i+4],{x,z,yaw:Math.atan2(x-(sniper?2:0),z-(sniper?25:5)),pitch:0}))
    const c=document.createElement('canvas')
    c.width=1280;c.height=720
    window.ctx=c.getContext('2d',{alpha:false,willReadFrequently:true})
    const start=ac.suspend(0)
    window.mixed=ac.startRendering()
    await start
    return {gpu:gfx.gpu,level:gfx.level,base:sim.frame,bank:review.sound.bank.size,
      view:[gfx.canvas.width,gfx.canvas.height],ready:gfx.warmed,phase:review.state}
  },sniper)
  console.log(manifest.info)
  assert.ok(manifest.info.ready&&manifest.info.bank>60&&manifest.info.phase==='playing')
  const ks=page.keyboard
  for(let i=0;i<frames;i++){
    if(sniper){
      if(i===22||i===250)await ks.press('x')
      if([56,135,219].includes(i))await ks.press('g')
    }else{
      if(!i){await ks.down('w');await ks.down('Shift')}
      if(i===119)await ks.press('Space')
      if(i===159||i===173)await ks.press('c')
      if(i===171||i===298)await ks.press('x')
      if(i===173){await ks.up('w');await ks.up('Shift')}
      if([189,230,275].includes(i))await ks.down('g')
      if([202,243,288].includes(i))await ks.up('g')
      if(i===306)await ks.press('r')
    }
    const [photo,sample]=await page.evaluate(async ({i,sniper})=>{
      const {input,sim,gfx,hud}=review,p=sim.player
      // Fixed input deltas from the same route on each run, without
      // querying the opponent poses or changing shot outcomes.
      const ease=(a,b)=>{
        const u=Math.max(0,Math.min(1,(i-a)/(b-a)))
        return u*u*(3-2*u)
      }
      const yaw=sniper?-.12+.072*ease(4,43)+.048*ease(78,123)-.0985*ease(162,205)
        :-.375*ease(209,226)+.488*ease(248,269)-.37*ease(307,397)
      const pitch=sniper?-.045+.032*ease(4,43)-.005*ease(78,123)+.018*ease(162,205)
        :.042-.071*ease(0,26)+.066*ease(151,168)-.129*ease(170,186)
        +.025*ease(209,226)+.004*ease(248,269)+.038*ease(315,391)
      const mult=.00205*(1-(sniper?.67:.305)*p.ads)
      input.dx=(p.yaw-yaw)/mult
      input.dy=(p.pitch-pitch)/mult
      review.step()
      ctx.drawImage(gfx.canvas,0,0,1280,720)
      ctx.drawImage(hud.canvas,0,0,1280,720)
      if(i===0){
        const bytes=ctx.getImageData(0,0,1280,720).data
        let bright=0
        for(let j=0;j<bytes.length;j+=512)bright+=bytes[j]
        if(bright<70000)throw Error('Empty frame')
      }
      const jpeg=ctx.canvas.toDataURL('image/jpeg',.951).split(',')[1]
      const point=gfx.vm.muzzle.getWorldPosition(gfx.eye.clone()).project(gfx.vm.camera)
      const sample={frame:sim.frame,time:sim.time,alive:p.death<0,life:p.life,shots:p.stats.shots,kills:p.stats.kills,
        ammo:p.ammo,critical:p.stats.critical,ads:p.ads,rush:p.rush,vault:p.vault,slide:p.slide,reload:p.reload,
        camera:gfx.camera.position.toArray(),muzzle:[point.x,point.y],recon:!!sim.recon[p.team]}
      const stop=ac.suspend((i+1)/60)
      await ac.resume()
      await stop
      return [jpeg,sample]
    },{i,sniper})
    assert.equal(sample.frame,manifest.info.base+i+1)
    assert.ok(sample.alive&&sample.life===1)
    manifest.samples.push(sample)
    writeFileSync(dir+String(i).padStart(3,'0')+'.jpg',Buffer.from(photo,'base64'))
    if(i%60===0)console.log(i,sample.shots,sample.kills)
  }
  const audio=await page.evaluate(async()=>{
    await ac.resume()
    const buffer=await mixed
    const out=new Int16Array(buffer.length*2)
    for(let k=0;k<2;k++){
      const ch=buffer.getChannelData(k)
      for(let i=0;i<ch.length;i++)out[2*i+k]=Math.round(32767*Math.max(-1,Math.min(1,ch[i])))
    }
    const data=new Uint8Array(out.buffer)
    let binary=''
    for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192))
    return btoa(binary)
  })
  writeFileSync(dir+'mix.pcm',Buffer.from(audio,'base64'))
  writeFileSync(dir+'manifest.json',JSON.stringify(manifest))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
if(!probe){
  const last=manifest.samples.at(-1)
  if(sniper){
    assert.equal(last.shots,3)
    assert.deepEqual([56,135,219].map(i=>manifest.samples[i].kills),[0,1,2])
    assert.deepEqual([56,135,219].map(i=>manifest.samples[i].critical),[0,0,1])
  }else{
    assert.equal(last.kills,3)
    assert.ok(last.recon&&last.ammo===36)
  }
  const ff=spawnSync('ffmpeg',['-v','error','-y','-framerate','60','-i',dir+'%03d.jpg','-f','s16le','-ar','48000','-ac','2',
    '-i',dir+'mix.pcm','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-threads','3','-preset','fast',
    '-crf','16','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',dir+'run.mp4'],{encoding:'utf8'})
  assert.equal(ff.status,0,ff.stderr)
  console.log('60 Hz capture, '+last.shots+' shots, '+last.kills+' kills, '+last.critical+' critical hits')
}
