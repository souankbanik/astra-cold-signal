import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomHub} from '../src/net/rooms.js'
import {PROTOCOL,decodeControl,encodeControl,packFighter,unpackFighter} from '../src/net/protocol.js'
import {Simulation} from '../src/game/simulation.js'
import {seatsFor,TIME_LIMIT,TICK,COUNTDOWN} from '../src/game/rules.js'
import {createLayout} from '../src/outpost/layout.js'
import {RemoteMatch} from '../src/net/remote.js'
import {eye} from '../src/game/player.js'
import {stormStrength,whiteoutScores,DURATION} from '../src/game/signal.js'

const map=createLayout()
function create(size) {
 const hub=new RoomHub()
 const join=(name,request)=>{
   const messages=[]
   const c=hub.connect(raw=>messages.push(JSON.parse(raw)))
   c.receive({...request,protocol:PROTOCOL,name})
   c.last=type=>messages.filter(m=>m.type===type).at(-1)
   return c
 }
 const host=join('Host',{type:'create',size})
 const room=host.room
 const add=()=>join('Guest',{type:'join',code:room.code.toLowerCase()})
 const play=()=>{
   room.host.receive({type:'start'})
   for(const c of room.clients)c.receive({type:'loaded',round:room.round})
   assert.equal(room.phase,'active')
   return room.match
 }
 return {hub,host,room,add,play}
}
for(const size of [1,2])test(size+'v'+size+' fills both sides, accepts late players and restores bots',()=>{
 const {host,room,add,play,hub}=create(size)
 assert.equal(host.last('room').canStart,true)
 assert.equal(room.seats.filter(s=>s.bot).length,2*size-1)
 host.receive({type:'options',difficulty:2})
 const sim=play()
 assert.equal(sim.difficulty,2)
 assert.equal(sim.players.filter(p=>p.bot).length,2*size-1)
 for(const p of sim.players)assert.equal(p.team,+(p.id>=size))
 for(let i=0;i<300;i++)hub.advance(TICK)
 const guest=add()
 assert.equal(guest.id,size)
 assert.ok(sim.players[guest.id].bot)
 guest.receive({type:'loaded',round:room.round})
 assert.equal(sim.players[size].team,1)
 assert.equal(sim.players[size].bot,false)
 while(room.clients.length<2*size)add().receive({type:'loaded',round:room.round})
 assert.ok(sim.players.every(p=>!p.bot))
 assert.match(add().last('error').message,/full/)
 guest.disconnect()
 assert.equal(room.phase,'active')
 assert.equal(room.match,sim)
 assert.ok(sim.players[size].bot)
 assert.equal(sim.players[size].team,1)
 const next=add()
 next.receive({type:'loaded',round:room.round})
 host.disconnect()
 assert.ok(sim.players[0].bot)
 assert.equal(room.phase,'active')
 assert.notEqual(room.host,host)
})
test('Whiteout thresholds follow the selected score limit',()=>{
 for(const [goal,first,second] of [[10,3,7],[20,6,13],[30,9,20],[40,12,26],[50,12,26]]){
   assert.deepEqual(whiteoutScores(goal),[first,second])
 }
})
for(const [size,first,second] of [[1,3,7],[2,6,13],[4,12,26]])test(size+'v'+size+' sends both Whiteouts to every seat',()=>{
 const {room,hub,add,play}=create(size)
 while(room.clients.length<size*2)add()
 const sim=play()
 const clients=room.clients.map(c=>new RemoteMatch(map,c.last('room'),{}))
 function advance(ticks){
   for(let i=0;i<ticks;i++)hub.advance(TICK)
   clients.forEach((client,i)=>client.apply(room.clients[i].last('frame')))
 }
 advance(COUNTDOWN/TICK)
 sim.score[1]=first-1
 advance(3)
 for(const client of clients)assert.equal(client.signal.wave,0)
 sim.eliminate(sim.players[size],sim.players[0],false)
 advance(3)
 for(const client of clients){
   assert.equal(client.signal.wave,1)
   assert.ok(client.events.some(e=>e.type==='whiteout'))
 }
 advance(180)
 for(const client of clients)assert.equal(stormStrength(client),1)
 advance(DURATION/TICK-180)
 for(const client of clients)assert.equal(stormStrength(client),0)
 sim.score[0]=second-1
 advance(3)
 assert.equal(sim.signal.wave,1)
 sim.eliminate(sim.players[0],sim.players[size],false)
 advance(3)
 advance(180)
 for(const client of clients){
   assert.equal(client.signal.wave,2)
   assert.equal(stormStrength(client),1)
   assert.equal(client.events.filter(e=>e.type==='whiteout').length,2)
 }
})
test('2v2 can start with teammates on one side and a guest leaving during loading',()=>{
 const {host,room,add}=create(2)
 const guest=add()
 guest.receive({type:'team',team:0})
 assert.deepEqual(room.seats.map(s=>s.bot),[false,false,true,true])
 host.receive({type:'start'})
 host.receive({type:'loaded',round:room.round})
 guest.disconnect()
 assert.equal(room.phase,'active')
 assert.deepEqual(room.match.players.map(p=>p.bot),[false,true,true,true])
})
test('4v4 bot count, side selection, late joins, capacity, leaves, and host transfer',()=>{
 const {host,room,hub,add,play}=create(4)
 assert.equal(room.seats.filter(s=>s.bot).length,7)
 const friend=add()
 friend.receive({type:'team',team:0})
 assert.equal(friend.id,1)
 const sim=play()
 assert.equal(sim.players.filter(p=>p.bot).length,6)
 const guests=[]
 for(let i=0;i<6;i++){
   const g=add();guests.push(g)
   assert.ok(sim.players[g.id].bot)
   g.receive({type:'loaded',round:room.round})
   assert.equal(sim.players[g.id].bot,false)
 }
 assert.equal(sim.players.filter(p=>p.bot).length,0)
 assert.match(add().last('error').message,/full/)
 host.disconnect()
 assert.equal(room.host,friend)
 assert.ok(sim.players[0].bot)
 assert.equal(sim.players.length,8)
 guests.forEach(c=>c.disconnect())
 assert.equal(sim.players.filter(p=>p.bot).length,7)
 friend.disconnect()
 assert.equal(hub.rooms.size,0)
})
test('active room input drives real damage, remote score, respawn, final point and rematch',()=>{
 const {hub,host,room,add,play}=create(1)
 const other=add()
 const sim=play()
 const client=new RemoteMatch(map,other.last('room'),{ping:10,send(){}})
 client.apply(other.last('frame'))
 for(let i=0;i<180;i++)hub.advance(TICK)
 client.apply(other.last('frame'))
 client.tick({forward:1})
 hub.advance(TICK*3)
 client.apply(other.last('frame'))
 for(const key of ['x','y','z','yaw','pitch','swayX','swayY','jump','move'])assert.ok(Number.isFinite(client.player[key]),key)
 Object.assign(sim.players[0],{x:0,z:24,yaw:0,pitch:-.06})
 Object.assign(sim.players[1],{x:0,z:19})
 // Fill the position history before testing a stationary exchange.
 for(let i=0;i<12;i++)hub.advance(TICK)
 host.receive({...encodeControl(sim.players[0],{fire:true,pressed:true},1),round:1})
 for(let i=0;i<15;i++)hub.advance(TICK)
 host.receive({...encodeControl(sim.players[0],{fire:true},2),round:1})
 for(let i=0;i<9;i++)hub.advance(TICK)
 client.apply(other.last('frame'))
 assert.deepEqual(sim.score,[1,0])
 assert.equal(client.player.stats.deaths,1)
 assert.equal(client.enemies[0].stats.kills,1)
 assert.ok(client.player.death>=0)
 for(let i=0;i<185;i++)hub.advance(TICK)
 assert.equal(sim.players[1].life,2)
 assert.equal(sim.players[1].health,100)
 assert.ok(sim.players[1].shield>0)
 sim.score[0]=sim.goal-1
 sim.eliminate(sim.players[0],sim.players[1],false)
 hub.advance(TICK)
 client.apply(other.last('frame'))
 assert.equal(client.status,'lost')
 assert.deepEqual(client.score,[10,0])
 assert.equal(room.phase,'results')
 other.receive({type:'return'})
 assert.equal(room.phase,'results')
 host.receive({type:'return'})
 const next=play()
 assert.deepEqual(next.score,[0,0])
 assert.equal(room.round,2)
})
test('neutral physics, team damage, timer and packed state',()=>{
 const sim=new Simulation(map,{seed:27})
 const a=sim.players[0],b=sim.players[1]
 Object.assign(b,{x:a.x,z:a.z-2})
 sim.fire(a,eye(a),{x:0,y:0,z:-1})
 assert.equal(b.health,100)
 sim.overload(a)
 assert.equal(b.stun,0)
 const data=unpackFighter(JSON.parse(JSON.stringify(packFighter(a))))
 assert.equal(data.id,a.id)
 for(const key of Object.keys(data))assert.notEqual(data[key],null,key)
 assert.equal(decodeControl({life:1,seq:1,flags:0,x:Infinity,yaw:1,forward:0,pitch:0}),null)
 sim.frame=(TIME_LIMIT+COUNTDOWN)/TICK-1
 sim.tick()
 assert.equal(sim.status,'draw')
})
test('bot-only 4v4 ends and team totals include opposing deaths and relay points',()=>{
 const sim=new Simulation(map,{seed:6,goal:10})
 sim.player.bot=true
 const bonus=[0,0]
 for(let n=0;n<30000&&sim.status==='playing';n++){
  sim.tick()
  for(const e of sim.events)if(e.type==='signal')bonus[e.team]+=3
  sim.events.length=0
 }
 assert.equal(Math.max(...sim.score),10)
 for(const team of [0,1]) {
   const deaths=sim.players.filter(p=>p.team!==team).reduce((s,p)=>s+p.stats.deaths,0)
   assert.equal(sim.score[team],Math.min(sim.goal,deaths+bonus[team]))
 }
})

test('only host can rematch, with fresh kits, room and seats preserved',()=>{
  const {room,host,add,play,hub}=create(4)
  const guest=add(),sim=play()
  const previous=room.round,code=room.code
  sim.finish(0)
  for(let n=0;n<4;n++)hub.advance(TICK)
  assert.equal(room.phase,'results')
  guest.receive({type:'rematch'})
  assert.equal(room.phase,'results')
  host.receive({type:'rematch'})
  assert.equal(room.phase,'loading')
  assert.equal(room.round,previous+1)
  guest.receive({type:'loaded',round:previous,primary:1})
  assert.equal(guest.loaded,false)
  guest.receive({type:'loaded',round:room.round,primary:2})
  host.receive({type:'loaded',round:room.round,primary:99})
  assert.equal(room.phase,'active')
  assert.equal(room.code,code)
  assert.equal(room.match.players[guest.id].weapon,2)
  assert.equal(room.match.players[host.id].weapon,0)
  assert.deepEqual(room.match.score,[0,0])
  assert.equal(room.match.signal.wave,0)
})

test('a guest still loading at match point starts the rematch as a full member',()=>{
  const {room,host,add,play,hub}=create(4)
  const sim=play(),guest=add()
  assert.equal(guest.late,true)
  sim.finish(0)
  hub.advance(TICK)
  assert.equal(room.phase,'results')
  host.receive({type:'rematch'})
  assert.equal(guest.last('room').late,false)
  for(const c of room.clients)c.receive({type:'loaded',round:room.round,primary:1})
  assert.equal(room.phase,'active')
  const seat=room.match.players[guest.id]
  assert.equal(seat.bot,false)
  assert.equal(seat.weapon,1)
  guest.disconnect()
  assert.equal(room.match.players[guest.id].bot,true)
})
