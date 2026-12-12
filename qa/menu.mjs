import {check} from './browser.mjs'
await check('/',async page=>{
  await page.evaluate(async()=>{await document.fonts.ready})
  const shot=name=>page.screenshot({path:'qa/review/'+name+'.jpg',quality:94})
  for(const [width,height] of [[1440,810],[1024,768],[390,844],[844,390],[1680,1050]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(850)
    await shot('menu-'+width)
  }
  for(const name of ['controls','settings','records']){
    await page.locator('#home [data-dialog="'+name+'"]').click()
    await page.waitForTimeout(350)
    await shot(name)
    await page.keyboard.press('Escape')
  }
})
