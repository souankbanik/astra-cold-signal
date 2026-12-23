import './interface/style.css'
import './interface/touch.css'
import './interface/teams.css'
import './interface/staging.css'
import './interface/deployment.css'
import './interface/pause.css'
import './interface/armory.css'
import {asset} from './assets.js'
import {withDeadline} from './loading.js'
import {TEAMS,rulesets} from './game/rules.js'
import {weapons} from './game/weapons.js'
import { $,bindMenu,preferences,recordRun,setProgress,clock } from './interface/menu.js'
import { Lobby } from './interface/lobby.js'
import { Hud } from './interface/hud.js'
import {createStartup} from './interface/startup.js'
import { Mixer } from './audio/mixer.js'
import { Input } from './game/input.js'
import { Simulation,TICK } from './game/simulation.js'
import { RemoteMatch } from './net/remote.js'
import { EDGES, normalizeCode,VALID_CODE } from './net/protocol.js'

const settings=preferences()
const startup=createStartup(settings)
const sound=new Mixer(settings)
const canvas=$('viewport')
const layers=['home','online','loading','pause','summary','error','cover']
const visibility={
  menu:['home'],network:['home','online'],loading:['home','loading'],playing:[],paused:['cover','pause'],
  ending:[],summary:['cover','summary'],error:['cover','error'],
}
let entry,launchTime,progress=0,loadingError
let state='menu',sim,gfx,world,graphicsReady
let prev=0,accumulator=0,frozen=false,version=0,seed
const input=new Input(canvas,settings,{
  active:()=>state==='playing',match:()=>sim,loading:()=>state==='loading',pause,confirm,menuPad:pad=>menu.pad(pad),
  map:()=>hud.mapBounds,cancel:()=>lobby.room?lobby.leave():home()
})
const hud=new Hud($('hud'),settings,input)
const menu=bindMenu(settings,{
  resume,deploy:e=>deploy(e),home,section:show,foley:(...args)=>sound.staging(...args),multiplayer:()=>lobby.open(),
  cue:name=>sound.ui(name),
  stageProgress:startup.progress,
  stageFailure:startup.failure,
  stageReady(integrated){
    startup.reveal(()=>{
      if(!integrated&&!navigator.connection?.saveData&&!document.hidden)prepareArena().catch(()=>{})
    })
  },
  change(key){
    sound.configure()
    if(key==='quality')gfx?.configure()
    if(key==='aimToggle')input.cancelAim()
    if(key==='motion'&&!settings.motion)$('plate').style.translate='none'
  }
})
const lobby=new Lobby(settings,{show,cancel,home,prime,deploy:()=>deploy(null,true),snapshot})
function confirm(){
  if(startup.active||$('drawer').open||menu.confirm())return
  if(state==='menu'||state==='summary')deploy()
  else if(state==='paused')resume()
  else if(state==='network'&&lobby.room)lobby.launch()
}
function show(next){
  if(entry)skipEntry()
  if(next==='menu'||next==='network')startup.start()
  state=next
  if(next==='loading')$('loading').classList.toggle('still',settings.motion<.01)
  document.body.dataset.state=next
  for(const key of layers) $(key).hidden=!visibility[next].includes(key)
  input.touch.hidden=!(next==='playing'&&input.touchMode)
  $('hud').hidden=next!=='playing'&&next!=='ending'
  sound.screen(next)
  menu.screen(next)
  if(next!=='playing'&&next!=='loading')input.release()
  if(next==='loading'||next==='network')$('online').inert=next==='loading'
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
}
function failed(error){
  if(state==='error')return
  console.error(error)
  if(startup.active){startup.failure(error);return}
  cancel()
  lobby.reset()
  show('error')
  $('error').querySelector('h2').textContent='Deployment interrupted'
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
let pauseStamp=''
function updatePause(){
  const {stats,team,primary}=sim.player
  const seconds=Math.ceil(Math.max(0,sim.remaining))
  const stamp=[seconds,...sim.score,stats.score,stats.kills,stats.deaths,stats.assists,primary].join('/')
  if(stamp===pauseStamp)return
  pauseStamp=stamp
  $('pause-ally').textContent=TEAMS[team]
  $('pause-enemy').textContent=TEAMS[1-team]
  $('pause-a').textContent=sim.score[team]
  $('pause-b').textContent=sim.score[1-team]
  $('pause-time').textContent=clock(seconds)
  $('pause-goal').textContent='First to '+sim.goal
  for(const field of ['score','kills','deaths','assists'])$('pause-'+field).textContent=stats[field]
  $('pause-primary').textContent=weapons[primary].name
  $('pause-weapon').style.backgroundPosition='center '+(primary*100/3)+'%'
}
function pause(){
  if(state!=='playing')return
  $('pause-title').textContent=sim.online?'Match menu':'Paused'
  $('restart').hidden=sim.online
  $('leave').querySelector('span').textContent=sim.online?'Leave room':'Main menu'
  $('task').textContent=sim.online?'Match in progress · Room '+sim.roomCode:'Solo  /  '+rulesets[settings.difficulty].name
  $('pause-mode').textContent='Team Deathmatch   /   '+sim.size+'v'+sim.size
  $('pause-ridge').style.backgroundImage='url("'+asset('/terrain/north.webp')+'")'
  $('pause-weapon').style.backgroundImage='url("'+asset('/art/arsenal.webp')+'")'
  $('resume').querySelector('kbd').textContent=input.padPrevious.length?'A':'Enter'
  pauseStamp=''
  updatePause()
  show('paused')
  gfx.draw()
}
function prime(e){
  sound.enable()
  launchTime=performance.now()
  show('loading')
  input.capture(e?.pointerType)
  input.touch.hidden=true
  setProgress(Math.max(.06,progress),settings,lobby.room)
}
function resume(e){
  if(state!=='paused')return
  sound.enable()
  input.capture(e?.pointerType)
  accumulator=0
  prev=performance.now()
  show('playing')
}
function skipEntry(){
  if(!entry)return
  entry.cancel()
  entry=null
  $('home').hidden=$('skip-entry').hidden=true
  $('home').classList.remove('departing')
}
function playNow(){
  show('playing')
  // Finish the camera move over the live pre-round countdown. Inputs,
  // the simulation and the server never wait on this presentation.
  const remaining=Math.min(1650-(performance.now()-launchTime),sim.countdown*1000-1000)
  if(settings.motion>0 && remaining>320 && $('operator-view').classList.contains('ready')){
    $('home').hidden=$('skip-entry').hidden=false
    $('home').classList.add('departing')
    entry=$('home').animate([{opacity:1},{opacity:1,offset:.56},{opacity:0}],{duration:remaining,easing:'ease-in-out'})
    entry.onfinish=skipEntry
  }else if(settings.motion>0)canvas.animate([{filter:'brightness(1.67) saturate(.47)'},{filter:'none'}],{duration:240,easing:'ease-out'})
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
function report(n){
  progress=Math.max(progress,n)
  if(state==='loading')setProgress(progress,settings,lobby.room)
}
async function init(){
  const {Graphics}=await import('./world/graphics.js')
  const graphics=new Graphics(canvas,settings)
  const map=await graphics.init(report)
  // Exercise the rarely used shaders before the first visible frame. This
  // sample owns no active clock, scores, network connection or sound events.
  const sample=new Simulation(map,{primary:settings.primary,seed:7})
  graphics.sync(sample,TICK)
  report(.936)
  await graphics.warmUp(sample,report)
  graphics.draw()
  graphics.reset()
  graphics.reactive.onSound=({point,kind,power})=>{
    if(sim)sound.local(kind==='can'?'clang':'chip',{point},sim.player,.45*power)
  }
  if(loadingError)throw loadingError
  gfx=graphics
  world=map
  report(.99)
}
function prepareArena(){
  return graphicsReady??=withDeadline(init(),30000,'Arena preparation').catch(error=>{
    // A background failure must leave the menu and settings usable.
    loadingError=error
    throw error
  })
}
async function deploy(e,online=false){
  if(startup.active&&!online)return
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
    if(!gfx)await frameWait()
    if(loadingError)throw loadingError
    await prepareArena()
    if(ticket!==version)return
    gfx.configure();gfx.resize();gfx.reset()
    hud.clear();hud.reset()
    const start=new Simulation(world,{difficulty:settings.difficulty,name:settings.name,primary:settings.primary,seed})
    gfx.sync(start,TICK)
    gfx.draw()
    setProgress(1,settings,lobby.room)
    await frameWait()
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
    }else if(!background){
      // On high-refresh displays render mouse/touch travel immediately.
      // Discrete presses stay queued for the next authoritative step.
      input.applyLook(sim.player,0)
    }
  }else{
    sim.endTime+=Math.min(dt,.1)
    for(const p of sim.players){p.shot+=dt;p.hit+=dt;p.hurt+=dt;p.hitReact+=dt;if(p.death>=0)p.death+=dt}
  }
  if(background)updatePause()
  if(!background)gfx.sync(sim,Math.min(dt,.079))
  for(const e of sim.events){
    hud.event(e,sim.time)
    if(!e.confirmed&&(!background||e.type==='finish'))sound.event(e,sim.player)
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
    $('end-ridge').style.backgroundImage='url("'+asset('/terrain/north.webp')+'")'
    recordRun(settings,sim)
    show('summary')
  }
}
function frame(time){
  const dt=Math.max(0,(time-prev)*.001)
  prev=time
  try{
    renderFrame(time,dt)
  }catch(error){
    // Do not leave a frozen HUD if the renderer or a frame callback fails.
    failed(error)
  }
  if(state!=='error'&&!startup.failed)requestAnimationFrame(frame)
}
function renderFrame(time,dt){
  if(startup.active){
    if(!startup.failed)menu.draw(time)
    return
  }
  input.pollPad()
  if(entry){
    if(input.padPrevious.some(Boolean))skipEntry()
    else menu.draw(time)
  }
  if(!frozen){
    if(state==='playing'||state==='ending'||(state==='paused'&&sim?.online))play(dt)
    else if(state==='menu'||state==='network'||state==='loading')menu.draw(time)
  }
}
$('skip-entry').onclick=skipEntry
document.addEventListener('pointerdown',skipEntry,true)
document.addEventListener('keydown',e=>{
  if(!e.repeat)skipEntry()
  if(!e.repeat && ['menu','network','summary','paused'].includes(state))sound.enable()
},true)
document.addEventListener('click',e=>{
  const b=e.target.closest('button:enabled')
  if(!b||b.closest('#touch'))return
  sound.enable()
  if(b.matches('#deploy,#restart,#resume,#retry,#launch,#kit-preview,#lobby-kit,#kit-back,#close,#go-back,#manage,#inspect,#inspect-side,#quick-equip,#equip,[data-dialog],#primaries button,#kit-tabs button,#previous-kit,#next-kit'))return
  if(b.matches('#back-net,#leave,#return,#loading-cancel,#skip-entry'))sound.ui('back')
  else if(b.matches('#save-kit,.kit-option,#copy-code,#copy-link'))sound.ui('save')
  else if(b.matches('#multi,#host-room,#join-room'))sound.ui('open')
  else if(b.matches('[role=switch]'))sound.ui(b.getAttribute('aria-checked')==='true'?'off':'on')
  else sound.ui('press')
},true)
document.addEventListener('focusin',e=>{
  if(e.target.matches('button:focus-visible,[data-pad-focus]'))sound.ui('hover')
})
window.addEventListener('resize',()=>{
  hud.resize();gfx?.resize()
  if(gfx&&sim&&(state==='paused'||state==='summary'))gfx.draw()
})
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  loadingError=new Error('WebGL context lost')
  if(!['network','menu'].includes(state))failed(loadingError)
})
document.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.target.closest('button')&&!e.target.closest('#touch')){
    sound.enable()
  }
},true)
document.addEventListener('visibilitychange',()=>sound.configure())
$('loading-cancel').onclick=()=>lobby.room?lobby.leave():home()
window.addEventListener('pagehide',()=>lobby.reset())
show('menu')
const invite=normalizeCode(new URLSearchParams(location.search).get('join'))
if(VALID_CODE.test(invite))lobby.open(invite)
requestAnimationFrame(frame)
// The first input can take over the same preparation at any point.
const prepare=()=>{
  sound.preload()
  if(navigator.connection?.saveData||document.hidden||state==='error')return
  import('./world/graphics.js').then(module=>{
    if(!graphicsReady)module.prefetchArena()
  }).catch(()=>{})
}
// Start downloads early but keep the first two paints free for interaction.
requestAnimationFrame(()=>requestAnimationFrame(prepare))
if(import.meta.env.DEV && new URLSearchParams(location.search).has('review')){
  window.review={
    get sim(){return sim},get state(){return state},get gfx(){return gfx},
    sound,settings,hud,input,lobby,freeze(v=true){frozen=v},setSeed(n){seed=n},
    step(dt=TICK){play(dt)},pause,resume,deploy,home,
  }
}
