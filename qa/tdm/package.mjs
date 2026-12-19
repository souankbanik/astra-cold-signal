import {PROTOCOL} from '../../src/net/protocol.js'
import {mkdtemp,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'astra-check-'))
try{
  execFileSync('python',['-m','zipfile','-e',resolve('release/ASTRA - Room Server.zip'),dir])
  const {gameServer}=await import(pathToFileURL(join(dir,'server/start.mjs')))
  const {server,stop}=gameServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  try{
    const port=server.address().port
    const base='http://127.0.0.1:'+port
    const html=await(await fetch(base)).text()
    assert.match(html,/Multiplayer/)
    const files=Array.from(html.matchAll(/(?:href|src)="((?:\.\/|\/)[^"]+)"/g))
    assert.ok(files.length>3,'Entry assets were not detected')
    for(const [,file] of files){
      const r=await fetch(new URL(file,base))
      assert.ok(r.ok,file)
      await r.body.cancel()
    }
    const socket=new WebSocket('ws://127.0.0.1:'+port+'/rooms')
    await once(socket,'open')
    socket.send(JSON.stringify({type:'create',protocol:PROTOCOL,name:'Host',size:4}))
    const room=JSON.parse((await once(socket,'message'))[0].data)
    assert.equal(room.seats.length,8)
    assert.equal(room.seats.filter(s=>s.bot).length,7)
    socket.close()
    console.log('Extracted package passed static loading and WebSocket room creation')
  }finally{stop()}
} finally {
  // Remove just the throwaway package test directory we created.
  if(dir.startsWith(join(tmpdir(),'astra-check-')))await rm(dir,{recursive:true,force:true})
}
