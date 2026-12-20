import {check} from '../browser.mjs'
import {writeFileSync} from 'node:fs'
await check('/qa/viewmodel/catalog.html',async page=>{
  await page.waitForFunction(()=>window.atlas,{},{timeout:45000})
  const img=await page.evaluate(()=>window.atlas)
  if(!img.startsWith('data:image/webp;base64,'))throw Error('WebP render unavailable')
  const pulse=await page.evaluate(()=>window.pulse)
  writeFileSync('public/art/pulse.webp',Buffer.from(pulse.split(',')[1],'base64'))
  const data=Buffer.from(img.split(',')[1],'base64')
  writeFileSync('public/art/arsenal.webp',data)
  console.log('Loadout thumbnails',data.length,'bytes')
})
