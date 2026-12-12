import {check} from './browser.mjs'
await check('/qa/study.html', async page=>{
 await page.waitForFunction(()=>window.ready,null,{timeout:45000})
 for(const [name,...params] of [['a',0,26,0,.08],['b',-5,5,-1.25,0],['c',-2,24,-.2,-.53],['d',1,-23,Math.PI,.09]]){
   console.log(name,await page.evaluate(args=>window.snap(...args),params))
   await page.screenshot({path:'qa/review/study-'+name+'.jpg',quality:94})
 }
})
