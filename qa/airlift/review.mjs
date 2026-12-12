import {check} from '../browser.mjs'
const shots={
 fly0:{t:.09},
 fly1:{t:.95},
 fly2:{t:2},
 approach:{t:23.48,cam:[6,1.61,-16],look:[-1,9,24],play:true},
 first:{t:25.4,cam:[5,1.61,-16],look:[0,5,26],play:true},
 runway:{t:27.5,cam:[-3,1.61,5],look:[0,10,26],play:true},
 hero:{t:27.5,cam:[-7.9,12,19.5]},
 side:{t:27.5,cam:[-11.2,14,26]},
 canopy:{t:27.5,cam:[-2.65,15.1,20.9],look:[0,14.75,23.5]},
 belly:{t:28.9,phase:.76,cam:[1.1,1.65,23.8]},
 nose:{t:28.9,phase:.7,cam:[-3.28,6,16.8]},
 pickup:{t:29,phase:.8,cam:[1.282,1.65,17],look:[0,5,26],play:true},
 hoist:{t:30,phase:.91,cam:[1.1,1.635,24.3],look:[0,2.69,26],play:true},
 overhead:{t:27.5,cam:[-4,21,30]},
}
await check('/qa/airlift/',async page=>{
  await page.waitForFunction(()=>window.ready,null,{timeout:60000})
  console.log('clearance',await page.evaluate(()=>window.clearance()))
  for(const name of (process.argv.length>2?process.argv.slice(2):Object.keys(shots))){
    console.log(name,await page.evaluate(s=>window.draw(s),shots[name]))
    await page.screenshot({path:'qa/airlift/'+name+'.jpg',quality:96})
  }
},1280,720)
