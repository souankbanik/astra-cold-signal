import {check} from '../browser.mjs'
import {mkdir} from 'node:fs/promises'
const tags={
  front:{},
  rear:{yaw:Math.PI},
  cover:{states:[{crouch:1},{crouch:1},{crouch:1,slide:1},{crouch:1,slide:1}],turns:[0,1.55,.15,-1.55],height:.57,y:.83,dist:5.1,fov:30},
  kneel:{states:[{crouch:1},{crouch:1},{crouch:1,slide:1},{crouch:1,slide:1}],turns:[.52,-.52,-.93,.7],height:.71,y:1.71,dist:4.8,fov:31},
  crouch:{count:2,base:{crouch:1},turns:[1.22,-.03],friendship:[true,false],height:.61,y:.62,dist:3.12,fov:27},
  prone:{count:2,base:{crouch:1,slide:1},turns:[-1.36,-.03],friendship:[true,false],spacing:1.31,height:.57,y:.5,dist:3.66,fov:29},
  side:{count:2,spacing:1.3,turns:[-1.56,1.56],friendship:[true,false],height:1.3,y:1.41,dist:3.43,fov:25,states:[{reload:.61},{ads:1}]},
  angles:{count:4,spacing:1.14,turns:[1.2,.03,.6,-1],height:1.,y:1.21,dist:5.3,fov:31,states:[{aim:.85},{aim:-.6},{aim:.73,crouch:1},{aim:-.58,crouch:1,slide:1}]},
  close:{count:2,spacing:.92,friendship:[true,false],dist:2.26,height:1.369,y:1.51,fov:30},
  aim:{count:2,spacing:1.18,friendship:[true,false],dist:2.66,height:1.34,y:1.49,fov:31,base:{ads:1},turns:[.29,-1.37]},
  sprint:{turns:[0,1.55,1.55,.4],base:{move:1,sprint:1,forward:1},states:[{phase:.42},{phase:.17},{phase:2.54},{phase:4.71}]},
  strafe:{turns:[0,0,0,0],base:{move:1,strafe:1},states:[{phase:.42},{phase:.17},{phase:2.54},{phase:4.71}]},
  jump:{base:{y:.88,jump:.243,grounded:false},height:1.35,y:1.25,turns:[0,1.57,1.2,.4],fov:36,states:[{jump:.99,y:.32},{jump:.25,y:1.19},{jump:-.6,y:.654},{jump:-.71,grounded:true,y:0}]},
  recharge:{states:[{reload:.12},{reload:.4},{reload:.65},{reload:.86}],turns:[0,.7,-.3,-.68],height:1.17},
  shield:{states:[{shield:2},{shield:1.3},{shield:.7},{stun:3}]},
  stun:{states:[{stun:3},{stun:3,crouch:1},{death:.56},{death:1.7}],turns:[.19,-1,.65,-.6]},
  range:{z:12.56,spacing:1.9,count:4,base:{move:1,forward:1},turns:[0,Math.PI/2,0,Math.PI],height:1.39,y:1.65,fov:57,dist:12},
  sun:{sunDir:[-.6,.52,.44],turns:[0,1.38,.72,-.42]},
}
const dir='qa/teamvisual/'+(process.env.REVISION||'latest')
await mkdir(dir,{recursive:true})
await check('/qa/teamvisual/',async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,570))})
  await page.waitForFunction(()=>window.complete===true&&window.stage,null,{timeout:48000})
  const keys=process.argv.slice(2)
  for(const name of keys.length?keys:Object.keys(tags)) {
    const report=await page.evaluate(opts=>window.stage(opts),tags[name])
    if(errors.length)throw Error(errors.join('\n'))
    console.log(name,report.triangles,report.calls,report.elements.map(set=>set[0][1]))
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
  }
},1280,720)
