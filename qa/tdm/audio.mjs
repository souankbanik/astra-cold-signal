import {writeFileSync} from 'node:fs'
import {check} from '../browser.mjs'

await check('/?review',async page=>{
  await page.waitForFunction(()=>window.review)
  // Use the actual game routing and decoded game assets. The fixed seed makes
  // the pitch variations reproducible for comparing two renders.
  const data=await page.evaluate(async ({sniper,volume})=>{
   const {seededRandom}=await import('/src/game/math.js')
   Math.random=seededRandom(24787)
   const {Mixer}=await import('/src/audio/mixer.js')
   const {createPlayer}=await import('/src/game/player.js')
   const {comms}=await import('/src/game/rules.js')
   const {weapons}=await import('/src/game/weapons.js')
   const ac=new OfflineAudioContext(2,Math.round(44100*(sniper?4.85:17)),44100)
   window.AudioContext=function(){return ac}
   const mixer=new Mixer({...review.settings,volume,music:0,voice:.86,muted:false})
   mixer.startContext()
   await mixer.ready
   const p=Object.assign(createPlayer({x:0,z:0}),{death:-1,team:0,id:0})
   const sim={player:p,enemies:[],signal:{end:0},time:0}
   mixer.screen('playing')
   const timeline=[],cb=(t,e)=>timeline.push([t,e])
   const fire=(at,weapon,n)=>{
     for(let i=0;i<n;i++)cb(at+i*weapons[weapon].interval,{type:'fire',weapon})
   }
   for(let i=0;i<3;i++)cb(.2+.36*i,{type:'footstep',speed:4,power:1})
   fire(1.45,0,4);cb(1.59,{type:'hit'});cb(1.81,{type:'hit',critical:true,kill:true})
   cb(2.53,{type:'reload'});cb(2.83,{type:'cellOut'});cb(3.55,{type:'cellIn'});cb(3.91,{type:'rack'})
   cb(4.16,{type:'charged'})
   fire(4.78,1,7)
   cb(5.68,{type:'swap'});fire(5.95,3,2)
   cb(6.62,{type:'swing'});cb(6.73,{type:'hit',melee:true})
   // A second and third shot at the fastest legal cadence overlap the
   // longer Kestrel tail and the surrounding automatic fire.
   fire(7.61,2,3)
   cb(7.61,{type:'hit',weapon:2,critical:true,kill:true})
   cb(7.61+2*weapons[2].interval,{type:'hit',weapon:2,kill:true})
   for(let i=0;i<12;i++)cb(8.72+i*.12,{type:'remoteFire',actor:i%6,weapon:0,origin:{x:(i%2?1:-1)*(6+i*1.6),y:1.6,z:-3},friendly:i%4===1})
   cb(10.26,{type:'whiteout'})
   cb(12.57,{type:'pulse'})
   cb(14.08,{type:'signal',team:0})
   cb(11.52,{type:'weather'})
   cb(15.93,{type:'stop'})
   if(sniper){
     // Compare a miss, a torso kill and a headshot through the same mixer.
     timeline.length=0
     fire(.28,2,1)
     fire(1.7,2,1);cb(1.7,{type:'hit',weapon:2,kill:true})
     fire(3.15,2,1);cb(3.15,{type:'hit',weapon:2,kill:true,critical:true})
   }
   timeline.sort((a,b)=>a[0]-b[0])
   // A local hitscan can produce a shot and a fatal hit in the same tick.
   // Suspend once per audio block and dispatch both before resuming.
   const groups=Map.groupBy(timeline,([t])=>Math.floor(t*ac.sampleRate/128))
   const actions=Array.from(groups.values(),events=>ac.suspend(events[0][0]).then(()=>{
     const t=events[0][0]
     sim.time=t
     for(const [,e] of events){
       if(e.type==='whiteout')sim.signal.end=t+25
       if(e.type==='stop')mixer.screen('summary')
       else{
         if(Number.isInteger(e.weapon))p.weapon=e.weapon
         mixer.event(e,p)
       }
     }
     mixer.update(sim,.035)
     return ac.resume()
   }))
   const out=await ac.startRendering()
   await Promise.all(actions)
   const raw=new Int16Array(out.length*2)
   let peak=0,clip=0,sum=0
   for(let j=0;j<2;j++){
     const samples=out.getChannelData(j)
     for(let i=0;i<samples.length;i++){
       let sample=samples[i]*Math.min(1,(samples.length-i)/26000)
       peak=Math.max(peak,Math.abs(sample));sum+=sample*sample
       if(Math.abs(sample)>=1)clip++
       raw[i*2+j]=Math.round(Math.max(-1,Math.min(1,sample))*32767)
     }
   }
   const bytes=new Uint8Array(raw.buffer)
   let text=''
   for(let n=0;n<bytes.length;n+=8192)text+=String.fromCharCode(...bytes.subarray(n,n+8192))
   return {peak,clip,rms:Math.sqrt(sum/raw.length),clips:mixer.bank.size,draw:mixer.bank.get('radio-draw').duration,swap:mixer.bank.get('unholster').duration,radio:Object.keys(comms).every(key=>mixer.bank.has('radio-'+key)),bytes:btoa(text)}
  },{sniper:process.argv.includes('--sniper'),volume:process.argv.includes('--max')?1:.91})
  const {bytes,...results}=data
  console.log(results)
  if(process.env.ASTRA_PCM)writeFileSync(process.env.ASTRA_PCM,Buffer.from(bytes,'base64'))
  if(data.clip||!data.radio||data.clips<63||data.peak<.18||data.draw===data.swap)throw Error('check mix')
})
