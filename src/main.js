import './interface/style.css'
import './interface/touch.css'
import './interface/teams.css'
import { $,bindMenu,preferences,recordRun,setProgress } from './interface/menu.js'
import { Lobby } from './interface/lobby.js'
import { Hud } from './interface/hud.js'
import { Mixer } from './audio/mixer.js'
import { Input } from './game/input.js'
import { Simulation,TICK } from './game/simulation.js'
import { RemoteMatch } from './net/remote.js'
import { EDGES, normalizeCode,VALID_CODE } from './net/protocol.js'

const settings=preferences()
const sound=new Mixer(settings)
const canvas=$('viewport')
const layers=['home','online','loading','pause','summary','error','cover']
const visibility={
  menu:['home'],network:['home','online'],loading:['home','loading'],playing:[],paused:['cover','pause'],
  ending:[],summary:['cover','summary'],error:['cover','error'],
}
let state='menu',sim,gfx,world,graphicsReady
let prev=0,accumulator=0,frozen=false,version=0,seed
const input=new Input(canvas,settings,{
  active:()=>state==='playing',loading:()=>state==='loading',pause,confirm,
  map:()=>hud.mapBounds,cancel:()=>lobby.room?lobby.leave():home()
})
const hud=new Hud($('hud'),settings,input)
const menu=bindMenu(settings,{
  resume,deploy:e=>deploy(e),home,multiplayer:()=>lobby.open(),
  hover(){sound.ui('hover')},
  change(key){
    sound.configure()
    if(key==='quality')gfx?.configure()
    if(key==='aimToggle')input.aimToggle=false
    if(key==='motion'&&!settings.motion)$('plate').style.translate='none'
  }
})
const lobby=new Lobby(settings,{show,cancel,home,prime,deploy:()=>deploy(null,true),snapshot})
function confirm(){
  if($('drawer').open)return
  if(state==='menu'||state==='summary')deploy()
  else if(state==='paused')resume()
  else if(state==='network'&&lobby.room)lobby.launch()
}
function show(next){
  state=next
  document.body.dataset.state=next
  for(const key of layers) $(key).hidden=!visibility[next].includes(key)
  input.touch.hidden=!(next==='playing'&&input.touchMode)
  $('hud').hidden=next!=='playing'&&next!=='ending'
  sound.screen(next)
  if(next!=='playing'&&next!=='loading')input.release()
  if(next==='loading'||next==='network')$('online').inert=next==='loading'
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
}
function failed(error){
  console.error(error)
  lobby.reset()
  show('error')
  const message=String(error.message||error)
  $('error').querySelector('p').textContent=/WebGL|context/i.test(message)?
    'WebGL 2 is unavailable. Enable graphics acceleration in a current browser, then try again.':
    'The arena could not load. '+message
}
function cancel(){
  version++;sim=null;accumulator=0
  hud.clear()
  if($('drawer').open)$('drawer').close()
}
function home(){
  cancel();lobby.reset()
  show('menu');menu.refresh()
}
function pause(){
  if(state!=='playing')return
  $('pause-title').textContent=sim.online?'Match menu':'Paused'
  $('restart').hidden=sim.online
  $('leave').textContent=sim.online?'Leave room':'Main menu'
  $('task').textContent=sim.online?'Room '+sim.roomCode+'  /  '+sim.size+'v'+sim.size+'\nThe match continues while this menu is open.':
    'Solo 4v4  /  First to '+sim.goal+' points. Hold Tab for the team scoreboard.'
  show('paused')
  gfx.draw()
}
function prime(e){
  sound.enable()
  show('loading')
  input.capture(e?.pointerType)
  input.touch.hidden=true
  setProgress(.06,settings,lobby.room)
}
function resume(e){
  if(state!=='paused')return
  prime(e)
  accumulator=0
  prev=performance.now()
  show('playing')
}
function playNow(){
  show('playing')
  if(!input.touchMode && document.pointerLockElement!==canvas)input.fallback()
  prev=performance.now();accumulator=0
  if(document.hidden||!document.hasFocus())pause()
}
function snapshot(msg){
  const room=lobby.room
  if(!room||room.late||msg.round!==room.round||!world)return
  if(!sim&&state==='loading'){
    sim=new RemoteMatch(world,room,lobby.connection)
    sim.apply(msg)
    playNow()
  }else if(sim?.online)sim.apply(msg)
}
const frameWait=()=>new Promise(r=>requestAnimationFrame(r))
async function init(){
  const {Graphics}=await import('./world/graphics.js')
  gfx=new Graphics(canvas,settings)
  world=await gfx.init(n=>setProgress(n,settings,lobby.room))
  gfx.reactive.onSound=({point,kind,power})=>{
    if(sim)sound.local(kind==='can'?'clang':'chip',{point},sim.player,.45*power)
  }
}
async function deploy(e,online=false){
  if(!online&&state==='summary'&&lobby.room){
    cancel()
    if(lobby.room.host===lobby.room.me&&lobby.room.phase==='results'){
      prime(e)
      lobby.launched=true
      lobby.connection.send({type:'rematch'})
      return
    }
    show('network')
    lobby.view()
    return
  }
  if(!online&&!['menu','summary','paused'].includes(state))return
  const ticket=++version
  sim=null
  try{
    if(!online)prime(e)
    await frameWait()
    await (graphicsReady??=init())
    if(ticket!==version)return
    gfx.configure();gfx.resize();gfx.reset()
    hud.clear();hud.reset()
    const start=new Simulation(world,{difficulty:settings.difficulty,name:settings.name,primary:settings.primary,seed})
    setProgress(.96,settings,lobby.room)
    gfx.sync(start,TICK);gfx.warmUp(start);gfx.draw()
    setProgress(1,settings,lobby.room)
    await frameWait();await frameWait()
    if(ticket!==version)return
    if(online){
      $('loading-text').textContent='Waiting for players'
      $('loading-tip').textContent='Room '+lobby.room.code+'  /  The countdown starts when everyone has entered.'
      lobby.connection.send({type:'loaded',primary:settings.primary,round:lobby.room.round})
    }else{
      sim=start
      playNow()
    }
  }catch(err){if(ticket===version)failed(err)}
}
function play(dt){
  if(!sim)return
  const background=state==='paused'
  if(state!=='ending'){
    if(!background)gfx.adaptive(dt)
    accumulator+=Math.min(.125,dt)
    if(accumulator>=TICK){
      const held=background?{}:input.read(sim.player,Math.floor(accumulator/TICK)*TICK)
      while(accumulator>=TICK){
        sim.tick(held)
        accumulator-=TICK
        for(const key of EDGES)held[key]=false
      }
    }
  }else{
    sim.endTime+=Math.min(dt,.1)
    for(const p of sim.players){p.shot+=dt;p.hit+=dt;p.hurt+=dt;p.hitReact+=dt;if(p.death>=0)p.death+=dt}
  }
  if(!background)gfx.sync(sim,Math.min(dt,.079))
  for(const e of sim.events){
    hud.event(e,sim.time)
    if(!background||e.type==='finish')sound.event(e,sim.player)
  }
  sim.events.length=0
  if(!background){
    sound.update(sim,dt,gfx.airlift.root)
    gfx.draw()
    hud.render(sim,gfx.camera,dt)
  }
  if(sim.status!=='playing'&&state!=='ending'){
    if($('drawer').open)$('drawer').close()
    sim.endTime=0
    show('ending')
  }
  if(state==='ending' && sim.endTime>=3){
    sim.isHost=!!lobby.room&&lobby.room.me===lobby.room.host
    recordRun(settings,sim)
    show('summary')
  }
}
function frame(time){
  const dt=Math.max(0,(time-prev)*.001)
  prev=time
  input.pollPad()
  if(!frozen){
    if(state==='playing'||state==='ending'||(state==='paused'&&sim?.online))play(dt)
    else if(state==='menu'||state==='network'||state==='loading')menu.draw(time)
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',()=>{
  hud.resize();gfx?.resize()
  if(gfx&&sim&&(state==='paused'||state==='summary'))gfx.draw()
})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed(new Error('WebGL context lost'))})
document.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.target.closest('button')&&!e.target.closest('#touch')){
    sound.enable();sound.ui('ui')
  }
},true)
document.addEventListener('visibilitychange',()=>sound.configure())
$('loading-cancel').onclick=()=>lobby.room?lobby.leave():home()
window.addEventListener('pagehide',()=>lobby.reset())
show('menu')
const invite=normalizeCode(new URLSearchParams(location.search).get('join'))
if(VALID_CODE.test(invite))lobby.open(invite)
requestAnimationFrame(frame)
const prepare=()=>{sound.preload();import('./world/graphics.js').catch(()=>{})}
if('requestIdleCallback' in window)window.requestIdleCallback(prepare,{timeout:1400})
else setTimeout(prepare,650)
if(import.meta.env.DEV && new URLSearchParams(location.search).has('review')){
  window.review={
    get sim(){return sim},get state(){return state},get gfx(){return gfx},
    sound,settings,hud,input,lobby,freeze(v=true){frozen=v},setSeed(n){seed=n},
    step(dt=TICK){play(dt)},pause,resume,deploy,home,
  }
}
