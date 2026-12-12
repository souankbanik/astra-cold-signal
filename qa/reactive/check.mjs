import {check} from '../browser.mjs'
const views={
  spawn:[[0,1.63,26],[0,2.5,0]],
  generator:[[-4.76,1.46,21.63],[-6.66,.68,18.53],53],
  cans:[[-6.98,.58,19.02],[-6.42,.18,18.08],53],
  pole:[[-5.48,.97,19.63],[-5.86,.34,18.65],49],
  coolant:[[5.88,1.42,.96],[7.16,.36,-1.52],55],
  ops:[[2.9,1.63,20.03],[7.22,3.85,16.57],49],
  lab:[[-10.67,1.65,4.91],[-13.6,3.75,.85],52],
  air:[[-4.76,1.46,21.63],[-6.66,.68,18.53],53,'wake'],
  rest:[[-5.23,1.85,22.64],[-6.6,.42,17.68],62,'rest'],
}
const args=process.argv.slice(2)
await check('/qa/reactive/',async page=>{
  await page.waitForFunction(()=>window.ready,null,{timeout:65000})
  for(const name of args.length?args:Object.keys(views)){
    console.log(name,await page.evaluate(args=>window.snap(...args),views[name]))
    await page.screenshot({path:'qa/reactive/'+name+'.jpg',quality:95})
  }
},1200,675)
