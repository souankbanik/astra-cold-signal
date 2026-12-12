import {check} from '../browser.mjs'
const views={
  spawn:[0,26,0,.08],
  move:[-1,20,-.16,.034],
  alpha:[-7.6,6,0,-.08],
  bravo:[4,-18,-Math.PI/2,-.05],
  cross:[-5,5,-1.25,0],
  south:[1,-22,Math.PI,.09],
  crate:[1.55,17.33,-.753,-.187],
  case:[-4.19,24.93,.568,-.15],
  barrier:[-2.49,20,.39,-.33],
  freight:[10.83,10.66,-.1,-.13],
  freight2:[10,-.5,Math.PI,.085],
  east:[21.66,-14.37,Math.PI,.055],
  west:[-21,22,0,.088],
  lab:[-12.5,5,.18,.12],
  power:[-7,22,.77,.26],
  ops:[1.1,19.5,-1.17,.18],
  dish:[3,-7,-.078,.39,1.65,60],
  map:[0,0,0,-Math.PI/2,53,63],
}
const requested=process.argv.slice(2)
await check('/qa/outpost/',async page=>{
  await page.waitForFunction(()=>window.ready,null,{timeout:40000})
  for (const id of requested.length?requested:Object.keys(views)) {
    if(!views[id]) throw new Error('Unknown view '+id)
    console.log(id,await page.evaluate(p=>window.snap(...p),views[id]))
    await page.screenshot({path:'qa/outpost/'+id+'.jpg',quality:95})
  }
}, Number(process.env.WIDTH)||1280, Number(process.env.HEIGHT)||720)
