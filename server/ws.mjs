import {WebSocketServer,WebSocket} from 'ws'
import {RoomHub} from '../src/net/rooms.js'

export function attachRooms(httpServer,paths=['/rooms']) {
  const hub=new RoomHub()
  let stop
  const sockets=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false})
  const upgrade=(req,socket,head)=>{
    if(!paths.includes(req.url.split('?')[0]))return
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws,req))
  }
  httpServer.on('upgrade',upgrade)
  sockets.on('connection',socket=>{
    stop??=hub.run()
    const client=hub.connect(text=>{
      if(socket.readyState!==WebSocket.OPEN)return
      if(socket.bufferedAmount>512*1024){socket.close(1013,'Network too slow');return}
      socket.send(text)
    },()=>socket.close())
    socket.on('close',()=>{
      client.disconnect()
      if(!hub.clients.size){
        stop?.()
        stop=null
      }
    })
    socket.on('error',()=>{client.disconnect();socket.terminate()})
    socket.on('message',(buffer,isBinary)=>{
      if(isBinary||client.closed)return
      let msg
      try {msg=JSON.parse(buffer.toString())}catch{return}
      client.receive(msg)
    })
  })
  const close=()=>{
    stop?.()
    httpServer.off('upgrade',upgrade)
    for(const socket of sockets.clients)socket.terminate()
    sockets.close()
  }
  httpServer.once('close',close)
  return {hub,close}
}
