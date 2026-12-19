import {asset} from '../assets.js'
import {weapons,validPrimary} from '../game/weapons.js'
import {rulesets} from '../game/simulation.js'
import {clamp, seededRandom} from '../game/math.js'

export const $ = id=>document.getElementById(id)
const set=(id,text)=>{$(id).textContent=text}
const icon=(id,name)=>$(id).querySelector('use').setAttribute('href','#'+name)
const storageKey='cold-signal.tdm.2'
export function clock(seconds) {
  return Math.floor(seconds/60).toString().padStart(2,'0')+':'+(Math.floor(seconds)%60).toString().padStart(2,'0')
}
export const format=n=>Math.round(n).toLocaleString('en-US')
export function accuracy(stats){return Math.round(stats.hits*100/Math.max(1,stats.shots))+'%'}
const prefersLess=window.matchMedia('(prefers-reduced-motion: reduce)').matches
const defaults = {
  name:'Rook',primary:0,difficulty:1,quality:-1,fov:66,sensitivity:1,motion:prefersLess?0:.83,
  grain:true,subtitles:true,volume:.74,music:.6,voice:.84,muted:false,
  invert:false,aimToggle:matchMedia('(pointer:coarse)').matches,showFps:false,records:{},
}
export function preferences(){
  const clean={...defaults,records:{}}
  try {
    const value=JSON.parse(localStorage.getItem(storageKey)||'{}')
    clean.primary=validPrimary(value.primary)
    for(const key of Object.keys(defaults)) {
      if(typeof defaults[key]==='boolean' && typeof value[key]==='boolean')clean[key]=value[key]
    }
    for(const [key,lo,hi] of [['sensitivity',.2,3],['motion',0,1],['fov',52,88],['volume',0,1],['music',0,1],['voice',0,1]]){
      if(Number.isFinite(value[key]))clean[key]=clamp(value[key],lo,hi)
    }
    if([0,1,2].includes(value.difficulty))clean.difficulty=value.difficulty
    if([-1,0,1,2,3].includes(value.quality))clean.quality=value.quality
    if(typeof value.name==='string')clean.name=value.name.slice(0,14)
    for(const name of ['solo','1v1','2v2','4v4']){
      const r=value.records?.[name]
      if(r&&[r.runs,r.wins,r.best,r.kills,r.deaths].every(n=>Number.isSafeInteger(n)&&n>=0))clean.records[name]=r
    }
  } catch { /* Use the local defaults when storage isn't available. */ }
  return clean
}
export function remember(settings) {
  try {localStorage.setItem(storageKey, JSON.stringify(settings))} catch { /* private sessions stay in memory */ }
}
export const coarse=matchMedia('(pointer: coarse)').matches

function engrave() {
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  const rng=seededRandom(11)
  c.width=424;c.height=220
  for(let i=0;i<6300;i++){
    ctx.fillStyle='rgba(0,0,0,'+Math.pow(rng(),2)*.87+')'
    ctx.fillRect(rng()*c.width,rng()*c.height,.5+rng()*3,rng()*2.1)
  }
  for(let i=0;i<32;i++){
    ctx.save()
    ctx.translate(rng()*c.width,rng()*c.height)
    ctx.rotate(rng()*3)
    ctx.globalAlpha=rng()*.48
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,rng()*25,.7+rng()*.65)
    ctx.restore()
  }
  $('grit').setAttribute('href',c.toDataURL())
}

function flakes(settings) {
  const c=$('flurry'),ctx=c.getContext('2d')
  const rng=seededRandom(3184)
  const flakes=Array.from({length:173},()=>[rng(),rng(),rng(),rng()])
  let x=0,y=0,ax=0,ay=0,last=0
  window.addEventListener('pointermove',e=>{
    if(!$('home').hidden && e.pointerType==='mouse'){
      x=e.clientX/innerWidth-.5;y=e.clientY/innerHeight-.5
    }
  })
  return (time)=>{
    if(time-last<1000/30 || $('home').hidden)return
    last=time
    const W=window.innerWidth,H=window.innerHeight
    if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    ctx.clearRect(0,0,W,H)
    if(settings.motion<.01)return
    ax+=(x-ax)*.075;ay+=(y-ay)*.075
    $('plate').style.translate=(ax*12)+'px '+(ay*10)+'px'
    ctx.lineCap='round'
    time=time*.001*settings.motion
    for(const [u,v,s,r] of flakes){
      const speed=.5+s*s*1.75
      const x=(u+speed*time*.115+ax*.012*speed)%1*W
      const y=(v+speed*time*.054+ay*.016*speed)%1*H
      const size=(.7+2*s*s)*(H/1000+.15)
      const fade=Math.min(1,Math.max(0,Math.sin(x/W*Math.PI)*1.8))
      ctx.strokeStyle='rgba(206,237,255,'+((.1+.44*r)*fade*(.6+.35*Math.sin(time*.87+s*121)))+')'
      ctx.lineWidth=Math.max(.6,size*.69)
      ctx.beginPath();ctx.moveTo(x,y)
      ctx.lineTo(x+size*(1.7+s*1.5),y+size*.97);ctx.stroke()
    }
  }
}

export function bindMenu(settings,actions) {
  engrave()
  const dialog=$('drawer'), container=$('dialog-content')
  const refresh=()=>{
    set('level-label',rulesets[settings.difficulty].name)
    set('kit-name',weapons[settings.primary].name)
    $('deploy').title="4v4 with AI • First to 40"
    $('difficulty').title=rulesets[settings.difficulty].name+' · Click to change difficulty'
    icon('mute',settings.muted?'quiet':'spk')
    $('mute').title=settings.muted?'Enable sound':'Mute sound'
    $('mute').setAttribute('aria-label',$('mute').title)
  }
  const change=(key,value)=>{
    settings[key]=value
    refresh()
    remember(settings)
    actions.change(key)
  }
  refresh()
  function cycle(key,order) {
    const b=$(key)
    const fn=delta=>change(key,order[(order.indexOf(settings[key])+delta+order.length)%order.length])
    b.onclick=()=>fn(1)
    b.oncontextmenu=e=>{e.preventDefault();fn(-1)}
    b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();fn(e.key==='ArrowRight'?1:-1)}}
  }
  $('multi').onclick=actions.multiplayer
  cycle('difficulty',[0,1,2])
  $('mute').onclick=()=>change('muted',!settings.muted)
  const full=$('fullscreen')
  const root=document.documentElement
  const request=root.requestFullscreen || root.webkitRequestFullscreen
  const exit=document.exitFullscreen || document.webkitExitFullscreen
  const active=()=>!!(document.fullscreenElement || document.webkitFullscreenElement)
  const landscape=matchMedia('(orientation: landscape) and (pointer: coarse)')
  const installed=()=>navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  let pending=false, optedOut=false, tried=false
  full.hidden=!request || !exit || (document.fullscreenEnabled ?? document.webkitFullscreenEnabled)===false
  async function enterFull(){
    if(pending || active() || full.hidden)return
    pending=true
    try{
      if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
      else await root.webkitRequestFullscreen()
    }catch{
      // Keep the manual button available after a denied automatic request.
    }finally{pending=false}
  }
  full.onclick=async()=>{
    if(active()){
      optedOut=true
      try{await exit.call(document)}catch{optedOut=false}
    }else{
      optedOut=false
      await enterFull()
    }
  }
  function syncFull(){
    const on=active()
    if(!on)optedOut=true
    icon('fullscreen',on?'shrink':'expand')
    full.title=on?'Exit full screen':'Full screen'
    full.setAttribute('aria-label',full.title)
  }
  document.addEventListener('fullscreenchange',syncFull)
  document.addEventListener('webkitfullscreenchange',syncFull)
  function autoFull(e){
    if(!landscape.matches || optedOut || tried || pending || active() || installed() || full.hidden)return
    if(e.target.closest?.('#fullscreen,input,select,textarea,label,a,[contenteditable]'))return
    if(navigator.userActivation && !navigator.userActivation.isActive)return
    tried=true
    enterFull()
  }
  // Use click for menus so resizing cannot move a button before the tap lands.
  document.addEventListener('click',autoFull,true)
  document.addEventListener('pointerup',e=>{
    if(e.pointerType==='touch' && document.body.dataset.state==='playing')autoFull(e)
  },true)
  landscape.addEventListener('change',e=>{
    tried=false
    if(e.matches && navigator.userActivation?.isActive)autoFull(e)
  })
  function section(title) {
    const el=document.createElement('h3')
    el.textContent=title
    container.append(el)
  }
  function desc(text,small=false) {
    const p=document.createElement('p')
    p.textContent=text
    if(small)p.className='note'
    container.append(p)
  }
  function row(name){
    const el=document.createElement('label')
    el.className='setting'
    const text=document.createElement('span');text.textContent=name
    el.append(text)
    container.append(el)
    return el
  }
  function slider(key,name,min,max,step,format=(x)=>Math.round(x*100)+'%'){
    const line=row(name)
    const wrap=document.createElement('div');wrap.className='slider'
    const input=document.createElement('input')
    Object.assign(input,{type:'range',min,max,step,value:settings[key]})
    input.setAttribute('aria-label',name)
    const output=document.createElement('output')
    function reflect(){
      output.textContent=format(settings[key])
      input.style.setProperty('--value',(settings[key]-min)/(max-min)*100+'%')
    }
    input.oninput=()=>{change(key,Number(input.value));reflect()}
    reflect()
    wrap.append(input,output);line.append(wrap)
  }
  function toggle(key,name){
    const line=row(name),button=document.createElement('button')
    button.className='toggle'
    button.setAttribute('role','switch')
    button.setAttribute('aria-label',name)
    function reflect(){button.textContent=settings[key]?'On':'Off'; button.setAttribute('aria-checked',String(settings[key]))}
    reflect()
    button.onclick=()=>{change(key,!settings[key]);reflect()}
    line.append(button)
  }
  function quality(){
    const line=row('Graphics')
    const s=document.createElement('select')
    ;['Auto','Performance','Balanced','High','Ultra'].forEach((v,i)=>s.add(new Option(v,String(i-1))))
    s.value=String(settings.quality)
    s.setAttribute('aria-label','Graphics')
    s.onchange=()=>change('quality',Number(s.value))
    line.append(s)
  }
  function controls(){
    section('Team Deathmatch')
    desc('Score one point for each opposing player eliminated. Reach the score limit or lead when the eight-minute timer expires. Ties are draws. You respawn after three seconds.')
    desc('Solo gives you three AI teammates against four bots. Private 4v4 rooms fill vacant seats with bots. Bots also fill open seats in duels and doubles.',true)
    const entries=[
      ['Move','W A S D','Left stick'],['Look','Mouse','Right stick'],
      ['Fire','LMB','RT'],['Aim','RMB','LT'],
      ['Reload','R','X'],['Melee','V / F','RB'],['Primary / sidearm','1 / 2 · wheel','Y'],['Respawn kit','1 / 2 / 3','← ↓ →'],['Sprint','Shift','LS'],
      ['Jump','Space','A'],['Crouch','C / Ctrl','B'],
      ['Slide','Sprint + C','Sprint + B'],['Thermal pulse','Q / E','LB'],
      ['Scoreboard','Tab','View'],['Menu','Esc / P','Menu']
    ]
    section(coarse?'Touch controls':'Keyboard / Controller')
    if(coarse) desc('Tap the radar to toggle scores. Drag on the left to move and on the right to look. Push the stick to its edge to sprint. Drag the fire button to aim as you shoot.')
    for(const [txt,k,g] of entries){
      const line=document.createElement('div')
      line.className='control-line'
      line.innerHTML='<span>'+txt+'</span><div><kbd>'+k+'</kbd><kbd>'+g+'</kbd></div>'
      container.append(line)
    }
    section('Field notes')
    desc('Cyan markers identify teammates. Red markers appear when opponents fire. Pulse reveals enemies through cover for 4.5 seconds and disrupts nearby opponents in view. At 12 and 26 points, hold the cyan relay uncontested for four seconds. Earn three points, a fresh Pulse and ten seconds of faster fire and reloads. Attacking, using Pulse or entering a live relay ends spawn protection. Multiplayer continues while the menu is open.')
    desc('Click the arena to recapture your mouse. If prompted, allow pointer lock. When capture is unavailable, drag or use the arrow keys to look and press G to fire.',true)
  }
  function options(){
    section('Gameplay')
    slider('sensitivity','Look sensitivity',.2,3,.05,v=>v.toFixed(2))
    slider('fov','Vertical FOV',52,88,1,x=>x+'°')
    toggle('aimToggle','Toggle aim')
    toggle('invert','Invert vertical look')
    section('Video')
    quality()
    slider('motion','Camera motion',0,1,.05)
    toggle('grain','Film grain')
    toggle('showFps','Show FPS')
    section('Audio')
    slider('volume','Master',0,1,.01)
    slider('music','Music',0,1,.01)
    slider('voice','Radio',0,1,.01)
    toggle('muted','Mute all')
    toggle('subtitles','Subtitles')
    desc('Auto adjusts resolution and effects to keep movement responsive. Higher presets increase shadow detail and edge smoothing.',true)
  }
  function records(){
    for(const key of ['solo','1v1','2v2','4v4']){
      const r=settings.records[key]
      section(key==='solo'?'Solo · 4v4 AI':'Private · '+key)
      if(!r){desc('No matches completed yet.',true);continue}
      for(const [name,value] of [['Wins / played',r.wins+' / '+r.runs],['Eliminations / deaths',r.kills+' / '+r.deaths],['Best score',format(r.best)]]){
        const line=document.createElement('div')
        line.className='record-line'
        line.textContent=name
        const b=document.createElement('b');b.textContent=value;line.append(b);container.append(line)
      }
    }
    desc('Completed matches are recorded in this browser.',true)
  }
  function operator(){
    section('Primary weapon')
    const catalog=asset('/art/arsenal.webp')
    function preview(node,id){
      const art=node.querySelector('i')
      art.style.backgroundImage='url("'+catalog+'")'
      art.style.backgroundPosition='center '+(100*id/3)+'%'
    }
    for(const [id,w] of weapons.slice(0,3).entries()){
      const button=document.createElement('button')
      button.className='armory'
      button.setAttribute('aria-pressed',String(settings.primary===id))
      button.innerHTML=`<i aria-hidden="true"></i>
        <span><b>${w.name}</b> ${w.role}<small>${w.description}</small>
        <em>${w.mag} RDS &nbsp; / &nbsp; ${Math.round(60/w.interval)} RPM &nbsp; / &nbsp; ${w.damage} DMG</em></span>`
      preview(button,id)
      button.onclick=()=>{
        change('primary',id)
        for(const node of container.querySelectorAll('button.armory'))node.setAttribute('aria-pressed',String(node===button))
      }
      container.append(button)
    }
    section('Secondary  /  Sidearm')
    const backup=document.createElement('div')
    backup.className='armory backup'
    backup.innerHTML='<i aria-hidden="true"></i><span><b>S–12</b> Pistol<small>Fast draw · 0.92 s reload</small><em>12 RDS &nbsp; / &nbsp; 364 RPM &nbsp; / &nbsp; 29 DMG</em></span>'
    preview(backup,3)
    container.append(backup)
    desc(coarse?'Tap Swap to draw your sidearm. Tap Strike to interrupt a reload and hit a close enemy.':'Press 2 or scroll to draw. Press 1 to return to your primary. V or F strikes even during a reload.',true)
    section('Field kit  /  Thermal pulse')
    desc((coarse?'Tap Pulse':'Press Q or E')+' to reveal enemies for 4.5 s. During Whiteout, hold the cyan relay uncontested for 4 s to earn +3 and overclock your squad.')
  }
  const views={settings:options,records,controls,operator}
  function open(id){
    set('page-title',id)
    container.replaceChildren()
    views[id]()
    dialog.showModal()
    container.scrollTop=0
    $('close').focus({preventScroll:true})
  }
  for(const button of document.querySelectorAll('[data-dialog]'))button.onclick=()=>open(button.dataset.dialog)
  $('close').onclick=$('go-back').onclick=()=>dialog.close()
  dialog.addEventListener('click',e=>{
    if(e.target===dialog && e.clientX>dialog.getBoundingClientRect().right)dialog.close()
  })
  for(const [id,callback] of Object.entries({deploy:actions.deploy,retry:actions.deploy,resume:actions.resume,
    restart:actions.deploy,leave:actions.home,return:actions.home,reconnect:()=>location.reload()}))$(id).onclick=callback
  document.addEventListener('pointerover',event=>{
    if(event.target.closest('button') && event.target.closest('button')!==event.relatedTarget?.closest?.('button'))actions.hover()
  })
  const draw=flakes(settings)
  return {refresh,draw,open}
}
export function recordRun(settings,sim) {
  const key=sim.online?sim.size+'v'+sim.size:'solo'
  const r=settings.records[key]??{runs:0,wins:0,best:0,kills:0,deaths:0}
  const s=sim.player.stats, team=sim.player.team
  r.runs++
  r.wins+=Number(sim.status==='won')
  r.best=Math.max(s.score,r.best)
  r.kills+=s.kills;r.deaths+=s.deaths
  settings.records[key]=r
  remember(settings)
  set('result',sim.status==='won'?'Victory':sim.status==='lost'?'Defeat':'Draw')
  set('debrief',(sim.online?key:'Solo 4v4')+' / Team Deathmatch')
  const ranking=[...sim.players].sort((a,b)=>b.stats.score-a.stats.score||b.stats.kills-a.stats.kills||a.stats.deaths-b.stats.deaths||a.id-b.id)
  const rank=ranking.indexOf(sim.player)+1
  set('rank',(rank===1&&s.score>0?'★   MVP':'RANK  '+rank+' / '+ranking.length)+'   ·   '+format(s.score)+' PTS')
  $('breakdown').replaceChildren()
  for(const [label,text] of [
    ['Team score',sim.score[team]+' – '+sim.score[1-team]],
    ['Kills / deaths / assists',s.kills+' / '+s.deaths+' / '+s.assists],
    ['Headshots',s.critical],['Signals captured',s.signals],
    ['Best streak / accuracy',s.combo+' / '+accuracy(s)],['Match time',clock(480-sim.remaining)],
  ]){
    const line=document.createElement('div')
    line.className='stat'
    line.innerHTML='<span>'+label+'</span><b>'+text+'</b>'
    $('breakdown').append(line)
  }
  $('retry').querySelector('span').textContent=sim.online&&sim.connection&&!sim.isHost?'Return to room':'Rematch'
}
export function setProgress(amount,settings,room){
  $('loading-line').firstElementChild.style.width=clamp(amount)*100+'%'
  set('loading-text',amount<.45?'Approaching Kestrel Ridge':amount<.9?'Preparing arena':'Team Deathmatch')
  set('loading-tip',(room?.size??4)+'v'+(room?.size??4)+'  /  First to '+(room?.goal??40)+' points. '+((room?.goal??40)>12?
    'Whiteout at 12'+((room?.goal??40)>26?' and 26':'')+'. Hold the relay for 4 s to score +3.':
    'Cyan markers identify teammates. Respawn in three seconds.'))
}
