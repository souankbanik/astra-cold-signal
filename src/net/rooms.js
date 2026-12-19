import {validPrimary} from '../game/weapons.js'
import { Simulation } from '../game/simulation.js'
import { SIZES, settingsFor, cleanName, botSeat, TICK } from '../game/rules.js'
import { createLayout } from '../outpost/layout.js'
import { EDGES, decodeControl, makeCode, normalizeCode, snapshot, stringify, PROTOCOL } from './protocol.js'

const MAX_ROOMS=64
const MAX_LOADING=90
const MAX_IDLE=30*60
const MAX_LATE_LOAD=90
const MAX_LAG=12
const SIM_RATE=1/TICK
const reject=(c,message)=>c.send({type:'error',message})
function callSign(name,room){
  const base=cleanName(name,'Rook')
  const used=new Set(room.clients.map(c=>c.name.toLowerCase()))
  if(!used.has(base.toLowerCase()))return base
  for(let i=2;i<=9;i++){
    const next=Array.from(base).slice(0,11).join('')+' '+i
    if(!used.has(next.toLowerCase()))return next
  }
  return base
}
function openSeat(room){
  const n=room.options.size
  const counts=[0,0]
  for(const c of room.clients)counts[+(c.id>=n)]++
  const side=counts[0]<=counts[1]?0:1
  for(let id=side*n;id<side*n+n;id++)if(!room.clients.some(c=>c.id===id))return id
  return -1
}

class Room {
  constructor(code,opts,world){
    this.code=code
    this.world=world
    this.options=settingsFor(opts.size,opts)
    this.clients=[]
    this.phase='lobby'
    this.round=0
    this.elapsed=0
    this.reason=''
    this.idle=0
    this.match=null
    this.held=[]
  }
  get host(){return this.clients[0]}
  get size(){return this.options.size}
  get seats(){
    return Array.from({length:this.size*2},(_,id)=>{
      const c=this.clients.find(c=>c.id===id)
      if(c)return {id,team:+(c.id>=this.size),name:c.name,bot:false,ready:c.loaded,host:this.host===c}
      return botSeat(id,this.size)
    })
  }
  state(c,reason){
    return {type:'room',code:this.code,me:c.id,host:this.host.id,phase:this.phase,round:this.round,
      size:this.size,goal:this.options.goal,difficulty:this.options.difficulty,
      seats:this.seats,canStart:this.phase==='lobby',
      reason:reason||this.reason||'',late:!!c.late}
  }
  broadcast(reason=''){
    for(const target of this.clients)target.send(this.state(target,reason))
  }
  add(c,name){
    const id=openSeat(this)
    if(id<0)return reject(c,'This room is full.')
    if(this.phase==='loading'||this.phase==='results')
      return reject(c,'The match has already started. Try again in the lobby.')
    c.name=callSign(name,this)
    c.id=id;c.room=this;c.loaded=false;c.late=this.phase==='active'
    c.sequence=0;c.since=0
    this.clients.push(c)
    this.idle=0
    this.reason=''
    this.broadcast()
  }
  remove(c){
    const index=this.clients.indexOf(c)
    if(index<0)return
    this.clients.splice(index,1)
    c.room=null
    this.held[c.id]=null
    if(!this.clients.length)return
    let reason=c.name+' left the room.'
    if(this.phase==='loading'||this.phase==='active'){
      if(this.match&&!c.late){
        const bot=botSeat(c.id,this.size)
        this.match.swapSeat(bot)
        reason=c.name+' left. '+bot.name+' took over.'
      }
    }
    this.broadcast(reason)
    this.launchIfReady()
  }
  reset(message=''){
    this.phase='lobby';this.match=null;this.reason=message;this.idle=0;this.elapsed=0
    this.held=[]
    for(const c of this.clients){c.loaded=false;c.late=false;c.sequence=0;c.since=0}
    this.broadcast()
  }
  start(c){
    if(c!==this.host)return reject(c,'Only the host can start the match.')
    if(this.phase!=='lobby')return
    this.round++
    this.phase='loading';this.elapsed=0;this.reason=''
    for(const member of this.clients){member.loaded=false;member.late=false;member.since=0;member.sequence=0}
    this.broadcast()
  }
  launchIfReady(){
    if(this.phase!=='loading'||!this.clients.every(m=>m.loaded))return
    this.match=new Simulation(this.world,{...this.options,online:true,code:this.code,
      humans:this.clients.map(({id,name,primary})=>({id,name,primary}))})
    this.phase='active';this.elapsed=0;this.held=[]
    this.broadcast()
    this.sendFrame()
  }
  loaded(c,msg){
    if(c.loaded||msg.round!==this.round)return
    c.primary=validPrimary(msg.primary)
    if(this.phase==='active'&&c.late){
      c.late=false;c.loaded=true
      this.match.swapSeat({id:c.id,team:+(c.id>=this.size),name:c.name,bot:false,primary:c.primary})
      this.held[c.id]=null
      this.broadcast(c.name+' joined the match.')
      c.send(snapshot(this.match,this.round,false))
    }else if(this.phase==='loading'){
      c.loaded=true
      this.broadcast()
      this.launchIfReady()
    }
  }
  receive(c,msg){
    this.idle=0
    if(msg.type==='rematch'&&c===this.host&&this.phase==='results'){
      this.match=null;this.held=[];this.phase='lobby'
      return this.start(c)
    }
    if(msg.type==='start')return this.start(c)
    if(msg.type==='loaded')return this.loaded(c,msg)
    if(msg.type==='return'){
      if(c===this.host && (this.phase==='results'||this.phase==='loading'))this.reset()
      return
    }
    if(this.phase==='lobby'){
      if(msg.type==='team'){
        const team=msg.team
        if(team!==0&&team!==1)return
        if(team===+(c.id>=this.size))return
        const slot=this.seats.findIndex((s,id)=>+(id>=this.size)===team&&(!s||s.bot))
        if(slot===-1)return reject(c,'That team is full.')
        c.id=slot;this.broadcast()
      }
      if(msg.type==='swap' && c===this.host) {
        const a=this.clients.find(v=>v.id===msg.a),b=this.clients.find(v=>v.id===msg.b)
        if(!a||!b||a===b)return
        const prior=a.id;a.id=b.id;b.id=prior;this.broadcast()
      }
      if(msg.type==='options' && c===this.host){
        this.options=settingsFor(this.size,msg)
        this.broadcast()
      }
    }
    if(this.phase!=='active'||!c.loaded||msg.round!==this.round)return
    if(msg.type==='input'){
      const p=this.match.players[c.id]
      if(msg.seq<=c.sequence||msg.life!==p.life)return
      const input=decodeControl(msg,this.held[c.id])
      if(!input)return
      this.held[c.id]=input
      c.sequence=input.seq;c.since=0
    }
  }
  sendFrame(){
    const frame=snapshot(this.match,this.round)
    const payload=stringify(frame)
    for(const c of this.clients)if(c.loaded)c.sendRaw(payload)
  }
  advance(dt){
    this.elapsed+=dt;this.idle+=dt
    if(this.phase==='loading'&&this.elapsed>MAX_LOADING){
      this.reset('Loading timed out. Start again when everyone is ready.')
      return
    }
    if(this.phase==='results' && this.elapsed>24){this.reset();return}
    if(this.phase!=='active')return
    for(const c of [...this.clients]){
      c.since+=dt
      if(c.late&&c.since>MAX_LATE_LOAD){
        c.send({type:'closed',message:'Join timed out. Please enter the room again.'})
        this.remove(c)
        continue
      }
      if(!c.loaded)continue
      if(c.since>.29)this.held[c.id]=null
      this.match.lag[c.id]=Math.min(.16,c.latency*.0005+.033)
    }
    const sim=this.match
    sim.tick(this.held)
    for(const input of this.held)if(input)for(const k of EDGES)input[k]=false
    const done=sim.winner!==null
    if(sim.frame%3===0||done)this.sendFrame()
    if(done){
      this.phase='results';this.elapsed=0
      this.broadcast()
    }
  }
}

/** A host runs the same room code in Node or in the browser. Channels only
 * exchange gameplay messages, and a connection owns precisely one seat. */
export class RoomHub {
  constructor({fixedCode=null}={}){
    this.rooms=new Map()
    this.world=createLayout()
    this.fixedCode=fixedCode
    this.clients=new Set()
    this.clock=0;this.accumulator=0
  }
  connect(sendRaw,close=()=>{}){
    const c={
      sendRaw,send:msg=>sendRaw(JSON.stringify(msg)),terminate:close,
      room:null,age:0,latency:0,closed:false,
      receive:msg=>this.receive(c,msg),disconnect:()=>this.disconnect(c)
    }
    this.clients.add(c)
    return c
  }
  disconnect(c){
    if(c.closed)return
    c.closed=true
    this.leave(c)
    this.clients.delete(c)
  }
  leave(c){
    const room=c.room
    if(!room)return
    room.remove(c)
    if(!room.clients.length)this.rooms.delete(room.code)
  }
  receive(c,msg) {
    if(c.closed||!msg||typeof msg.type!=='string')return
    c.age=0
    if(msg.type==='ping'){
      c.latency=Number.isFinite(msg.ms)?Math.max(0,Math.min(msg.ms,500)):0
      c.send({type:'pong',n:Number.isFinite(msg.n)?msg.n:0})
      return
    }
    if(msg.type==='leave'){this.leave(c);c.send({type:'left'});return}
    if(c.room){c.room.receive(c,msg);return}
    if(msg.type!=='create'&&msg.type!=='join')return
    if(msg.protocol!==PROTOCOL)return reject(c,'Game versions differ. Open the same build as the host.')
    if(msg.type==='create'){
      if(!SIZES.includes(msg.size))return reject(c,'Select 1v1, 2v2 or 4v4.')
      if(this.rooms.size>=MAX_ROOMS||this.fixedCode&&this.rooms.size)return reject(c,'This host is full.')
      let code=this.fixedCode||makeCode()
      while(this.rooms.has(code))code=makeCode()
      this.rooms.set(code,new Room(code,msg,this.world))
      this.rooms.get(code).add(c,msg.name)
    }else{
      const room=this.rooms.get(normalizeCode(msg.code))
      if(!room)return reject(c,'Room not found. Check the code and that the host is still connected.')
      room.add(c,msg.name)
    }
  }
  advance(elapsed){
    this.clock+=elapsed
    for(const client of this.clients){
      client.age+=elapsed
      if(client.age>(client.room?client.room.phase==='loading'?100:60:20)){
        this.disconnect(client);client.terminate()
      }
    }
    this.accumulator+=Math.min(MAX_LAG/SIM_RATE,elapsed)
    while(this.accumulator>=TICK-1e-8){
      this.accumulator-=TICK
      for(const room of this.rooms.values()){
        room.advance(TICK)
        if(room.idle>MAX_IDLE||!room.clients.length){
          for(const c of [...room.clients]){
            c.send({type:'closed',message:'Room closed after inactivity.'})
            this.disconnect(c);c.terminate()
          }
          this.rooms.delete(room.code)
        }
      }
    }
  }
  run() {
    let prior=performance.now()
    const id=setInterval(()=>{
      const t=performance.now()
      this.advance((t-prior)/1000)
      prior=t
    },1000/90)
    id.unref?.()
    return ()=>clearInterval(id)
  }
}
