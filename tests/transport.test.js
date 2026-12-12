import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {gameServer} from '../server/start.mjs'
import {unpackFighter} from '../src/net/protocol.js'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function until(check){
  for(let i=0;i<400;i++) {
    if(check())return
    await wait(15)
  }
  throw Error('Timed out waiting for a room message: '+String(check))
}
test('private game server synchronizes 2, 4 and 8 separate WebSocket clients', {timeout:35000}, async()=>{
  const {server,hub,stop}=gameServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='ws://127.0.0.1:'+server.address().port+'/rooms'
  const sockets=[]
  async function open(message){
    const ws=new WebSocket(url)
    sockets.push(ws)
    ws.tx=obj=>ws.send(JSON.stringify(obj))
    ws.on('message',data=>{
      const msg=JSON.parse(data.toString())
      if(msg.type==='room')ws.room=msg
      if(msg.type==='frame'){ws.frame=msg;ws.actors=msg.players.map(unpackFighter)}
      if(msg.type==='error')ws.failed=msg.message
    })
    await once(ws,'open')
    ws.tx({protocol:1,...message})
    await until(()=>ws.room||ws.failed)
    return ws
  }
  try{
    const bad=await open({type:'join',code:'SXXXXX'})
    assert.match(bad.failed,/not found/)
    bad.close()
    for(const size of [1,2,4]){
      const host=await open({type:'create',size,name:'Rook'})
      const {code}=host.room
      const players=[host]
      const add=async()=>players.push(await open({type:'join',code,name:'Friend'+players.length}))
      const count=size===4?3:1
      while(players.length<count)await add()
      host.tx({type:'start'})
      await until(()=>players.every(p=>p.room.phase==='loading'))
      for(const p of players)p.tx({type:'loaded',round:p.room.round})
      await until(()=>players.every(p=>p.frame?.tick>=3))
      for(const p of players){
        assert.equal(p.actors.length,size*2)
        assert.equal(p.actors.filter(x=>x.bot).length,size*2-count)
        assert.deepEqual(p.actors.map(x=>x.name),host.actors.map(x=>x.name))
      }
      {
        while(players.length<size*2){
          await add()
          const guest=players.at(-1)
          assert.ok(guest.room.late)
          guest.tx({type:'loaded',round:guest.room.round})
          await until(()=>guest.frame)
        }
        await until(()=>players.every(p=>p.actors.every(x=>!x.bot)))
      }
      await until(()=>host.frame.countdown===0)
      const previous=host.actors[0].z
      host.tx({type:'input',seq:1,life:1,round:1,x:0,forward:1,yaw:.16,pitch:.01,flags:1})
      await until(()=>players.every(p=>p.actors[0].ammo<30 && p.actors[0].z<previous-.2))
      players.at(-1).close()
      await until(()=>host.actors.some(x=>x.bot))
      assert.equal(host.room.phase,'active')
      players.forEach(p=>p.close())
      await until(()=>hub.rooms.size===0)
    }
  }finally{
    sockets.forEach(s=>s.terminate())
    stop()
  }
})
