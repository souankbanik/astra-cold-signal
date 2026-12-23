import {bindLoadouts,restoreKits} from './loadouts.js'
import {TEAMS,cleanName} from '../game/rules.js'
import {SCAN,HOLD,whiteoutScores} from '../game/signal.js'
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
  name:'Rook',primary:0,difficulty:1,quality:-1,fov:66,sensitivity:1,adsSensitivity:1,aimSlowdown:true,motion:prefersLess?0:.83,
  grain:true,subtitles:true,volume:.74,music:.6,voice:.84,muted:false,
  invert:false,aimToggle:matchMedia('(pointer:coarse)').matches,showFps:false,records:{},
}
export function preferences(){
  const clean={...defaults,records:{}}
  let state={}
  try {
    const value=state=JSON.parse(localStorage.getItem(storageKey))||{}
    clean.primary=validPrimary(value.primary)
    for(const key of Object.keys(defaults)) {
      if(typeof defaults[key]==='boolean' && typeof value[key]==='boolean')clean[key]=value[key]
    }
    for(const [key,lo,hi] of [['sensitivity',.2,3],['adsSensitivity',.4,1.6],['motion',0,1],['fov',52,88],['volume',0,1],['music',0,1],['voice',0,1]]){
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
  restoreKits(clean,state)
  return clean
}
export function remember(settings) {
  try {localStorage.setItem(storageKey, JSON.stringify(settings))} catch { $('storage-warning').hidden=false }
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
  const flakes=Array.from({length:90},()=>[rng(),rng(),rng(),rng()])
  let x=0,y=0,ax=0,ay=0,last=0
  window.addEventListener('pointermove',e=>{
    if(!$('home').hidden && e.pointerType==='mouse'){
      x=e.clientX/innerWidth-.5;y=e.clientY/innerHeight-.5
    }
  })
  return (time)=>{
    if(time-last<1000/30 || $('home').hidden)return
    last=time
    // Soft flakes need much less fill than the type or the operator.
    const W=Math.min(960,innerWidth),H=Math.round(W*innerHeight/innerWidth)
    if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    if(settings.motion<.01){
      if(!c.hidden){ctx.clearRect(0,0,W,H);c.hidden=true}
      return
    }
    c.hidden=false
    ctx.clearRect(0,0,W,H)
    ax+=(x-ax)*.075;ay+=(y-ay)*.075
    $('plate').style.translate=(ax*12).toFixed(1)+'px '+(ay*10).toFixed(1)+'px'
    ctx.lineCap='round'
    time=time*.001*settings.motion
    for(const [u,v,s,r] of flakes){
      const speed=.5+s*s*1.75
      const x=(u+speed*time*.033+ax*.012*speed)%1*W
      const y=(v+speed*time*.018+ay*.016*speed)%1*H
      const size=(.7+2*s*s)*(H/1000+.15)
      const fade=Math.min(1,Math.max(0,Math.sin(x/W*Math.PI)*1.8))
      ctx.strokeStyle='rgba(206,237,255,'+((.07+.27*r)*fade*(.6+.35*Math.sin(time*.87+s*121)))+')'
      ctx.lineWidth=Math.max(.6,size*.69)
      ctx.beginPath();ctx.moveTo(x,y)
      ctx.lineTo(x+size*(1.7+s*1.5),y+size*.97);ctx.stroke()
    }
  }
}

export function bindMenu(settings,actions) {
  engrave()
  const dialog=$('drawer'), container=$('dialog-content')
  let kits
  const refresh=()=>{
    kits?.update()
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
    input.oninput=()=>{change(key,Number(input.value));reflect();actions.cue('adjust')}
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
    s.onchange=()=>{change('quality',Number(s.value));actions.cue('select')}
    line.append(s)
  }
  function controls(){
    section('Team Deathmatch')
    desc('Score one point for each opposing player eliminated. Reach the score limit or lead when the eight-minute timer expires. Ties are draws. You respawn after three seconds.')
    desc('Solo gives you three AI teammates against four bots. Private 4v4 rooms fill vacant seats with bots. Bots also fill open seats in duels and doubles.',true)
    const entries=[
      ['Move','W A S D','Left stick'],['Look','Mouse','Right stick'],
      ['Fire','LMB','RT'],['Aim','RMB','LT'],['Toggle aim','X','–'],
      ['Reload','R','X'],['Melee','V / F','RB'],['Primary / sidearm','1 / 2 · wheel','Y'],['Respawn weapon','1 / 2 / 3','← ↓ →'],['Respawn preset','Q / E · wheel','LB / RB'],['Sprint','Shift','LS'],
      ['Jump / vault','Space','A'],['Crouch','C / Ctrl','B'],
      ['Slide','Sprint + C','Sprint + B'],['Cancel slide','C / Jump','B / Jump'],['Thermal pulse','Q / E','LB'],
      ['Scoreboard','Tab','View'],['Menu','Esc / P','Menu']
    ]
    section(coarse?'Touch controls':'Keyboard / Controller')
    if(coarse){
      const gestures=[
        ['Move','Drag left stick'],['Look','Drag right side'],['Sprint','Push stick fully in any direction'],
        ['Fire','Hold and drag Fire'],['Aim',settings.aimToggle?'Tap Aim':'Hold and drag Aim'],
        ['Jump / vault','Tap Jump near low cover'],
        ['Slide','Sprint and tap Slide'],['Cancel slide','Tap Slide again or jump'],['Crouch','Hold Slide'],['Reload','Tap Load'],
        ['Switch weapon','Tap Swap'],['Melee','Tap Strike'],['Scoreboard','Tap radar'],['Menu','Tap II']
      ]
      for(const [action,gesture] of gestures){
        const row=document.createElement('div')
        row.className='control-line gesture'
        row.innerHTML='<span>'+action+'</span><strong>'+gesture+'</strong>'
        container.append(row)
      }
      section('Keyboard / Controller')
    }
    for(const [txt,k,g] of entries){
      const line=document.createElement('div')
      line.className='control-line'
      line.innerHTML='<span>'+txt+'</span><div><kbd>'+k+'</kbd><kbd>'+g+'</kbd></div>'
      container.append(line)
    }
    section('Loadouts')
    if(coarse){
      desc('Tap a preset, then a weapon to preview it. Drag to rotate. Save updates the preset. Equip also selects it for the next match. During respawn, tap the arrows to change presets or a weapon to select it.')
    }else{
      desc('Choose a preset with Q / E or LB / RB. Preview a weapon with 1–3. Save updates the preset. Equip saves it and selects it for the next match. A shorter reload is faster.')
      desc('Drag to rotate. X inspects, Y compares, R edits presets and Enter equips. Use the right stick to rotate and the triggers to zoom during inspection. In respawn, cycle presets with the wheel, Q / E, LB / RB or the on-screen arrows.',true)
    }
    section('Field notes')
    desc('Keep sprinting to reach top speed for a short burst. Jump toward a low barrier or crate to vault it. Aim or fire at any point to bring your weapon up.')
    desc('Three eliminations in one life earn your team a nine-second radar sweep. Hollow diamonds show the last reported position. Each new sweep updates them every three seconds.',true)
    desc('Cyan markers identify teammates. Red markers appear when opponents fire. Pulse reveals enemies through cover for 4.5 seconds and disrupts nearby opponents in view. Whiteout starts earlier in shorter matches. During the storm, hold the cyan relay uncontested for four seconds. Earn three points, a fresh Pulse and ten seconds of faster fire and reloads. Attacking, using Pulse or entering a live relay ends spawn protection. Multiplayer continues while the menu is open.')
    if(!coarse)desc('Click the arena to recapture your mouse. If prompted, allow pointer lock. When capture is unavailable, drag or use the arrow keys to look and press G to fire.',true)
  }
  function options(){
    section('Gameplay')
    slider('sensitivity','Look sensitivity',.2,3,.05,v=>v.toFixed(2))
    slider('adsSensitivity','Aim sensitivity',.4,1.6,.05,v=>v.toFixed(2)+'x')
    toggle('aimSlowdown','Aim slowdown on touch and controller')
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
  function profile(){
    section('Callsign')
    const field=document.createElement('input')
    field.className='kit-input';field.maxLength=14;field.value=settings.name
    field.setAttribute('aria-label','Player callsign')
    const button=document.createElement('button')
    button.className='kit-option';button.textContent='Save profile'
    button.onclick=()=>{
      const name=cleanName(field.value)
      change('name',name);$('callsign').value=name
      dialog.close()
    }
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();button.click()}}
    container.append(field,button)
    section('Kestrel Division')
    desc('Your callsign appears in solo games and when joining a private room.')
    desc('Active primary · '+weapons[settings.primary].name,true)
  }
  function sidearm(){
    const w=weapons[3]
    section('S-12  /  '+w.role)
    desc(w.mag+' rounds · '+w.damage+' damage · '+Math.round(60/w.interval)+' RPM · '+w.reload+' s reload')
    desc('Standard issue with every primary. Swap weapons to interrupt a reload.',true)
  }
  function pulse(){
    section('Thermal Pulse')
    desc('Reveal enemies through cover for '+SCAN+' seconds and disrupt nearby opponents in sight.')
    desc('Hold a Whiteout relay uncontested for '+HOLD+' seconds to recharge Pulse.',true)
  }
  const views={settings:options,records,controls,profile,sidearm,pulse,presets:()=>kits.manage(container)}
  kits=bindLoadouts(settings,actions,remember,refresh,open)
  kits.update()
  function open(id){
    if(id==='operator')return kits.enter()
    set('page-title',id==='profile'?'Player profile':id)
    container.replaceChildren()
    dialog.dataset.view=id
    views[id]()
    if(id==='settings'||id==='controls'){
      const groups=[]
      for(const item of [...container.children]){
        if(item.tagName==='H3'){
          const group=document.createElement('section')
          groups.push(group)
          container.append(group)
        }
        groups.at(-1).append(item)
      }
      if(id==='controls'){
        const [brief,bindings,loadout,notes]=groups.filter((_,i)=>!coarse||i!==1)
        bindings.querySelector('h3').textContent=coarse?'Other inputs':'Action'
        const header=document.createElement('div')
        header.className='input-head'
        header.innerHTML='<span>Keyboard</span><span>Gamepad</span>'
        bindings.querySelector('h3').append(header)
        const guide=document.createElement('div')
        guide.append(brief,loadout,notes)
        if(coarse)guide.append(bindings)
        container.append(guide)
      }
    }
    actions.cue('open')
    dialog.showModal()
    container.scrollTop=0
    $('close').focus({preventScroll:true})
  }
  for(const button of document.querySelectorAll('[data-dialog]'))button.onclick=()=>open(button.dataset.dialog)
  dialog.addEventListener('close',()=>actions.cue('back'))
  $('close').onclick=$('go-back').onclick=()=>dialog.close()
  dialog.addEventListener('click',e=>{
    if(e.target===dialog && e.clientX>dialog.getBoundingClientRect().right)dialog.close()
  })
  for(const [id,callback] of Object.entries({deploy:actions.deploy,retry:actions.deploy,resume:actions.resume,
    restart:actions.deploy,leave:actions.home,return:actions.home,reconnect:()=>location.reload()}))$(id).onclick=callback
  document.addEventListener('pointerover',event=>{
    const button=event.target.closest('button:enabled')
    if(event.pointerType!=='touch'&&button&&button!==event.relatedTarget?.closest?.('button')&&!button.closest('#touch'))actions.cue('hover')
  })
  const draw=flakes(settings)
  return {refresh,open,draw(time){draw(time);kits.draw(time)},pad:kits.pad,screen:kits.screen,confirm:kits.confirm}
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
  $('summary').dataset.outcome=sim.status
  set('result',sim.status==='won'?'Victory':sim.status==='lost'?'Defeat':'Draw')
  set('debrief',(sim.online?key:'Solo 4v4')+' / Team Deathmatch')
  const ranking=[...sim.players].sort((a,b)=>b.stats.score-a.stats.score||b.stats.kills-a.stats.kills||a.stats.deaths-b.stats.deaths||a.id-b.id)
  const rank=ranking.indexOf(sim.player)+1
  set('rank',(rank===1&&s.score>0?'★   MVP':'RANK  '+rank+' / '+ranking.length)+'   ·   '+format(s.score)+' PTS')
  $('breakdown').replaceChildren()
  for(const [label,text] of [
    [TEAMS[team]+'   /   '+TEAMS[1-team],sim.score[team]+' – '+sim.score[1-team]],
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
  const percent=Math.round(clamp(amount)*100),size=room?.size??4,goal=room?.goal??40
  const line=$('loading-line')
  line.firstElementChild.style.width=percent+'%'
  line.setAttribute('aria-valuenow',percent)
  $('drop-plane').style.transform='translate('+(23+4.39*percent)+'px,25px)'
  set('drop-percent',percent+'%')
  set('drop-size',size+'v'+size)
  set('drop-goal','FIRST TO '+goal)
  set('drop-kit',settings.name+'  /  '+weapons[settings.primary].name)
  set('loading-text',amount<.1?'Approaching the ridge':amount<.18?'Loading terrain':amount<.27?'Equipping squad':
    amount<.6?'Preparing outpost':amount<.73?'Lighting the ridge':amount<.82?'Uploading textures':
    amount<.92?'Preparing shaders':amount<1?'Preparing arena':'Deploying')
  set('loading-tip','Whiteout at '+whiteoutScores(goal).join(' and ')+' points. Hold the relay for '+HOLD+' seconds to score +3.')
}
