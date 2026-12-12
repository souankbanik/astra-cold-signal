// Run with the local dev server started. Verify the same Web Audio decoding
// and sample-rate conversion the game uses, without starting speaker playback.
import { check } from '../../qa/browser.mjs'
import assert from 'node:assert/strict'

await check('/qa/empty.html', async page => {
  await page.waitForLoadState('load')
  // Opt out of HMR while other assets are being baked.
  await page.route('**/qa/audio-inspect.html',route=>route.fulfill({
    status:200, contentType:'text/html',body:'<!doctype html><title>Audio QA</title>'
  }))
  await page.goto(new URL('/qa/audio-inspect.html',page.url()).href)
  const result = await page.evaluate(async()=>{
    const names = ['ice','contact','victory','defeat']
    const stats = []
    for(const rate of [48000,44100]){
      const context = new OfflineAudioContext(2, rate * 3, rate)
      for(const name of names){
        const response = await fetch('/score/'+name+'.ogg')
        if(!response.ok)throw Error(name + ' not available')
        const audio = await context.decodeAudioData(await response.arrayBuffer())
        const test = context.createBufferSource()
        test.buffer = audio
        test.loop = true
        test.connect(context.destination)
        test.start(0,audio.duration - 1.5)
        const seam = []
        for(let c=0;c<audio.numberOfChannels;c++){
          const s = audio.getChannelData(c)
          seam.push(Math.abs(s.at(-1)-s[0]))
        }
        stats.push({name,rate,duration:audio.duration,samples:audio.length,channels:audio.numberOfChannels,seam:Math.max(...seam)})
      }
      const rendered = await context.startRendering()
      if(!rendered.getChannelData(0).every(Number.isFinite))throw Error('Bad samples')
    }
    return stats
  })
  console.table(result)
  for(const row of result){
    const seconds = ['ice','contact'].includes(row.name)?80:7.5
    assert.equal(row.channels,2)
    assert(Math.abs(row.samples - row.rate*seconds)<=1)
    assert(row.seam<.01)
    if(row.name==='ice')assert.equal(row.samples,result.find(r=>r.name==='contact'&&r.rate===row.rate).samples)
  }
}, 320, 200)
