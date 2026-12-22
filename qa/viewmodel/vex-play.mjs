// Run against the dev server. Hold browser inputs across known 60 Hz steps.
// Use a stationary opponent in an open section of the spawn lane for the
// hit/kill check. Performance measurements use an ordinary live round.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir='release/review/vex/'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  for(const touch of [false,true]){
    if(process.argv.includes(touch?'--desktop':'--phone'))continue
    const high=process.argv.includes('--high')
    const viewport=touch?{width:844,height:390}:high?{width:1536,height:864}:{width:1280,height:720}
    const p=await b.newPage({hasTouch:touch,isMobile:touch,viewport})
    const errors=[]
    p.on('crash',()=>console.error('Renderer process crashed'))
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack)})
    p.on('console',m=>{if(m.type()==='error'||m.text().includes('context lost'))console.error(m.text().slice(0,260))})
    const act=s=>touch?p.tap(s):p.click(s)
    const aim=()=>touch?p.tap('.t-ads'):p.keyboard.press('x')
    const mode=touch?'phone':'desktop'
    const snap=name=>p.screenshot({path:dir+mode+'-'+name+'.jpg',quality:95})
    const tick=n=>p.evaluate(n=>{
      for(let i=0;i<n;i++)review.step()
      const {shot,sprint,slide,sliding,ads,ammo,reload,stats,weapon,frag}=review.sim.player
      return {shot,sprint,slide,sliding,ads,ammo,reload,stats,weapon,frag}
    },n)
    await p.goto((process.env.ASTRA_URL||'http://127.0.0.1:5181')+'/?review')
    await p.waitForFunction(()=>window.review)
    await p.evaluate(level=>{review.setSeed(245);review.settings.quality=level},high?2:1)
    await act('#kit-preview')
    await act('#primaries button:nth-child(2)')
    await act('#equip')
    await p.waitForTimeout(1500)
    await snap('loadout')
    if(process.argv.includes('--inspect')){
      await act('#inspect')
      await p.waitForTimeout(4600)
      await snap('inspect')
      await act('#inspect')
    }
    await act('#kit-back')
    await act('#deploy')
    console.log(mode,'deploying')
    await Promise.race([
      p.waitForEvent('crash',{timeout:90000}).then(()=>{throw Error('Page crashed')}),
      p.waitForFunction(()=>review.state==='playing'&&!review.sim.countdown||review.state==='error',null,{timeout:90000}),
      p.waitForEvent('pageerror',{timeout:90000}).then(e=>{throw e}),
    ])
    assert.equal(await p.evaluate(()=>review.state),'playing')
    console.log(mode,'playing')
    await p.evaluate(()=>review.freeze())
    assert.equal((await tick(1)).weapon,1)
    await snap('hip')
    await aim()
    assert.ok((await tick(1)).ads>0,'aim responds on the first simulation step')
    assert.ok((await tick(9)).ads>.99)
    await snap('aim')
    await aim()
    assert.ok((await tick(8)).ads===0)
    if(touch){
      const session=await p.context().newCDPSession(p)
      const move=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
      const pos={x:126,y:246,id:1}
      await move('touchStart',[{...pos,x:181}])
      await move('touchMove',[pos])
      assert.ok((await tick(18)).sprint>.9,'full left stick sprints sideways')
      const bounds=await p.locator('.t-crouch').boundingBox()
      await move('touchStart',[pos,{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:2}])
      assert.ok((await tick(3)).sliding>0)
      await move('touchEnd',[])
      await snap('slide')
      await act('.t-crouch')
      assert.equal((await tick(1)).sliding,0)
      await act('.t-fire')
      assert.equal((await tick(6)).ammo,35)
      await act('.t-reload')
      assert.ok((await tick(10)).reload>0)
      await snap('reload')
    }else{
      await p.keyboard.down('w')
      await p.keyboard.down('Shift')
      assert.ok((await tick(20)).sprint>.9)
      await snap('sprint')
      await p.keyboard.press('c')
      assert.ok((await tick(9)).sliding>0)
      await snap('slide')
      await p.keyboard.press('c')
      assert.equal((await tick(1)).sliding,0)
      await tick(16)
      await p.keyboard.press('g')
      assert.equal((await tick(4)).ammo,35)
      await snap('fire')
      await p.keyboard.up('w')
      await p.keyboard.up('Shift')
      await tick(15)
      await p.keyboard.press('r')
      assert.ok((await tick(16)).reload>0)
      await snap('reload')
      assert.equal((await tick(68)).ammo,36)
      await p.evaluate(()=>{
        const s=review.sim,q=s.player
        const victim=s.players.find(v=>v.team!==q.team)
        for(const v of s.players) v.bot=false
        const d=4.5
        Object.assign(victim,{x:q.x-d*Math.sin(q.yaw),y:q.y,z:q.z-d*Math.cos(q.yaw),yaw:q.yaw+Math.PI,
          crouch:0,slide:0,sliding:0,shield:0,health:100,vx:0,vy:0,vz:0})
        q.pitch=-Math.atan2(.52,d)
      })
      await aim()
      await tick(11)
      await p.keyboard.down('g')
      const hit=await tick(1)
      await snap('hit')
      assert.ok(hit.stats.hits>0,'confirmed hit')
      const kill=await tick(12)
      await p.keyboard.up('g')
      await tick(2)
      await snap('kill')
      assert.ok(kill.frag&&kill.stats.kills>0,'four hits eliminate in 200 ms')
    }
    console.log(mode,await tick(1),errors)
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await b.close()}
