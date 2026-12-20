import {RoomHub} from './rooms.js'
import {PROTOCOL,makeCode} from './protocol.js'
const address=code=>'astra-cold-tdm-v'+PROTOCOL+'-'+code
export const roomServer=import.meta.env.VITE_ROOM_SERVER

// Both transports carry the same rooms protocol. Direct games have a single
// authority in the host browser. WebSocket games run on the shared server.
export class Connection {
  constructor(onMessage,onFailure){
    this.onMessage=onMessage
    this.onFailure=onFailure
    this.closed=false
    this.ping=0
    this.links=new Set()
  }
  fail(message){
    if(this.closed)return
    this.close()
    this.onFailure(message)
  }
  close(){
    if(this.closed)return
    this.closed=true
    if(this.peer && this.request?.type==='create'){
      for(const link of this.links)if(link.open)link.send(JSON.stringify({type:'closed',message:'The host closed the Direct room.'}))
    }
    clearTimeout(this.watch);clearTimeout(this.retry);clearInterval(this.heartbeat)
    this.stop?.()
    this.local?.disconnect()
    this.socket?.close()
    for(const link of this.links)link.close()
    this.peer?.destroy()
  }
  send(msg){
    if(!this.closed)this.write?.(JSON.stringify(msg))
  }
  receive(text){
    if(this.closed)return
    let msg
    try{msg=JSON.parse(text)}catch{return}
    if(!msg)return
    this.heard=performance.now()
    if(msg.type==='pong'){
      this.ping=Math.round(this.heard-msg.n)
      return
    }
    if(msg.type==='room'){
      clearTimeout(this.watch)
      this.connected=true
      this.loading=msg.phase==='loading'||msg.late
    }
    if(msg.type==='closed'||msg.type==='error'&&!this.connected)return this.fail(msg.message)
    this.onMessage(msg)
  }
  begin(write){
    this.write=write
    this.heard=performance.now()
    this.heartbeat=setInterval(()=>{
      const now=performance.now()
      // Compiling an arena can stall a low-memory device long enough to
      // delay timer callbacks. Check on the next ping before disconnecting.
      if(now-this.heard>(this.loading?90000:16500)){
        if(this.lastMiss && now-this.lastMiss>2200)return this.fail('The host stopped responding. Join again to reconnect.')
        this.lastMiss??=now
      }else this.lastMiss=null
      this.send({type:'ping',n:now,ms:this.ping})
    },1800)
    this.send({...this.request,protocol:PROTOCOL})
  }
  async open(request,direct){
    this.request=request
    const offline=roomServer?'Room server unavailable. Try again or use Direct.':'No room server at this address. Use Direct or open the shared game server.'
    this.watch=setTimeout(()=>this.fail(direct?'Direct connection timed out. Check your connection and room code.':offline),direct?18500:roomServer?105000:7000)
    try{
      if(!direct){
        if(!location.host)return this.fail('Open the same server link as your friend to join this room.')
        const url=new URL('/rooms',roomServer||location.origin)
        url.protocol=url.protocol==='https:'?'wss:':'ws:'
        const connect=()=>{
          if(this.closed)return
          let socket
          try{socket=this.socket=new WebSocket(url.href)}catch{return this.fail(offline)}
          socket.onmessage=e=>this.receive(e.data)
          socket.onclose=()=>{
            if(this.closed)return
            // Sleepy hosts can reject upgrades until the Node process is ready.
            // Never replay a create/join once it has been sent.
            if(roomServer&&!this.write){this.retry=setTimeout(connect,3500);return}
            this.fail(this.connected?'Connection lost. Rejoin with your room code.':offline)
          }
          socket.onopen=()=>this.begin(text=>{if(socket.readyState===1)socket.send(text)})
        }
        connect()
        return
      }
      const {Peer}=await import('peerjs')
      if(this.closed)return
      const host=request.type==='create'
      const code=host?makeCode('P'):request.code
      const node=this.peer=new Peer(host?address(code):'astra-guest-'+crypto.getRandomValues(new Uint32Array(3)).join('-'),
        {secure:true,debug:0})
      node.on('error',err=>{
        if(host&&this.connected&&err.type==='peer-unavailable')return
        if(this.connected&&['network','disconnected','socket-error','socket-closed'].includes(err.type))return
        this.fail(err.type==='peer-unavailable'?'Room unavailable. Check the code and keep the host window open.':
          'Direct connection unavailable. Check your connection and try again.')
      })
      node.on('disconnected',()=>{
        if(!this.closed&&this.connected&&host)setTimeout(()=>{
          if(!this.closed&&!node.destroyed&&node.disconnected)node.reconnect()
        },1600)
      })
      node.on('open',()=>{
        if(this.closed||this.write)return
        if(host){
          const hub=new RoomHub({fixedCode:code})
          this.stop=hub.run()
          this.local=hub.connect(text=>queueMicrotask(()=>this.receive(text)),()=>this.fail('Room expired.'))
          this.begin(text=>this.local.receive(JSON.parse(text)))
          node.on('connection',link=>{
            if(this.links.size>=10){link.close();return}
            this.links.add(link)
            const c=hub.connect(text=>{if(link.open)link.send(text)},()=>link.close())
            link.on('data',data=>{
              if(typeof data!=='string'||data.length>4096)return
              let msg
              try{msg=JSON.parse(data)}catch{return}
              if(msg?.type!=='create')c.receive(msg)
            })
            const gone=()=>{c.disconnect();this.links.delete(link)}
            link.on('close',gone);link.on('error',gone)
          })
        }else{
          const link=node.connect(address(code),{serialization:'raw',reliable:true})
          this.links.add(link)
          link.on('open',()=>this.begin(text=>{if(link.open)link.send(text)}))
          link.on('data',data=>this.receive(data))
          link.on('error',()=>this.fail('Direct connection failed. Check that the host is online and try again.'))
          link.on('close',()=>this.fail('The host closed the room or the connection was lost.'))
        }
      })
    }catch{this.fail(direct?'Direct play requires WebRTC in a current browser.':offline)}
  }
}
