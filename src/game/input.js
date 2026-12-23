import { clamp } from './math.js'
import { look } from './player.js'
import { precisionGain } from './precision.js'

const keys = new Set(['KeyW','KeyS','KeyA','KeyD','KeyC','KeyQ','KeyE','KeyV','KeyG','Digit1','Digit2','Digit3','KeyF','KeyR','KeyP','KeyX',
  'ArrowUp','ArrowDown','ArrowRight','ArrowLeft','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight'])
function stick(x,y,dz=.15) {
  const d=Math.hypot(x,y)
  if(d<=dz)return [0,0]
  const f=Math.min(1,(d-dz)/(1-dz))/d
  return [x*f,y*f]
}

// Prefer the adjacent row/column. Measure from the edges so a wide card is
// easy to reach even when its centre is far from the current control.
function neighbour(list,from,direction){
  const horizontal=Math.abs(direction)===1,sign=Math.sign(direction)
  const a=from.getBoundingClientRect()
  let best=Infinity,target
  for(const node of list){
    if(node===from)continue
    const b=node.getBoundingClientRect()
    const dx=(b.left+b.right-a.left-a.right)/2,dy=(b.top+b.bottom-a.top-a.bottom)/2
    const forward=sign*(horizontal?dx:dy)
    if(forward<=2)continue
    const side=Math.abs(horizontal?dy:dx)
    const gap=forward-(horizontal?a.width+b.width:a.height+b.height)*.5
    const offset=Math.max(0,side-(horizontal?a.height+b.height:a.width+b.width)*.5)
    const cost=Math.max(0,gap)+offset*3+side*.23+forward*.12
    if(cost<best){best=cost;target=node}
  }
  return target
}

function adjust(node,sign){
  if(node.type==='range'||node.type==='number'){
    if(sign>0)node.stepUp()
    else node.stepDown()
    node.dispatchEvent(new Event('input',{bubbles:true}))
  }else if(node.tagName==='SELECT'){
    node.selectedIndex=clamp(node.selectedIndex+sign,0,node.options.length-1)
    node.dispatchEvent(new Event('change',{bubbles:true}))
  }else if(node.classList.contains('cycle')){
    node.dispatchEvent(new KeyboardEvent('keydown',{key:sign>0?'ArrowRight':'ArrowLeft'}))
  }else return false
  return true
}

export class Input {
  constructor(canvas,settings,callbacks) {
    this.canvas=canvas
    this.settings=settings
    this.cb=callbacks
    this.keys=new Set()
    this.touchMode=matchMedia('(pointer: coarse)').matches
    this.dragMode=false
    this.lockSerial=0
    this.lockPending=false
    this.lockDenied=false
    this.lastLock=-Infinity
    this.touchMap=new Map()
    this.touch=document.getElementById('touch')
    this.setupTouch()
    this.clear()
    const down=e=>{
      if(document.querySelector('dialog[open]'))return
      if(e.target.matches?.('input,select,textarea'))return
      if(e.code==='Tab'&&this.cb.active()){this.scoreboard=true;e.preventDefault();return}
      if(e.code==='Escape' || e.code==='KeyP'){
        if(!e.repeat && this.cb.active()){e.preventDefault();this.cb.pause()}
        else if(e.code==='Escape'&&!e.repeat&&this.cb.loading())this.cb.cancel?.()
        return
      }
      if(e.code==='Enter'&&!this.cb.active() && !e.repeat){
        if(document.activeElement?.tagName!=='BUTTON'){
          e.preventDefault()
          this.cb.confirm()
        }
        return
      }
      if(!this.cb.active())return
      if(!keys.has(e.code))return
      e.preventDefault()
      if(e.repeat || this.keys.has(e.code))return
      this.keys.add(e.code)
      if(this.respawn){
        if(e.code==='KeyQ'||e.code==='KeyE')this.cyclePreset(e.code==='KeyQ'?-1:1)
        if(/^Digit[123]$/.test(e.code))this.choosePrimary(Number(e.code[5])-1)
        return
      }
      if(e.code==='KeyQ'||e.code==='KeyE')this.edge.pulse=true
      if(e.code==='KeyR')this.edge.reload=true
      if(e.code==='Space')this.edge.jump=true
      if(e.code==='KeyG')this.edge.pressed=true
      if(e.code==='KeyV'||e.code==='KeyF')this.edge.melee=true
      if(e.code==='Digit1')this.edge.primary=this.edge.load1=true
      if(e.code==='Digit2')this.edge.secondary=this.edge.load2=true
      if(e.code==='Digit3')this.edge.load3=true
      if(e.code==='KeyX')this.toggleAim()
      if(e.code==='ShiftLeft'||e.code==='ShiftRight')this.cancelAim()
      if(e.code==='KeyC'||e.code.startsWith('Control'))this.edge.duckPressed=true
    }
    window.addEventListener('keydown',down)
    let wheelAt=-Infinity
    window.addEventListener('wheel',e=>{
      if(!this.cb.active()||!e.deltaY||e.ctrlKey)return
      e.preventDefault()
      const now=performance.now()
      if(now-wheelAt>180){
        if(this.respawn)this.cyclePreset(Math.sign(e.deltaY))
        else this.edge.swap=true
      }
      wheelAt=now
    },{passive:false})
    window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='Tab')this.scoreboard=false})
    window.addEventListener('blur',()=>{
      this.clear()
      if(this.cb.active())this.cb.pause()
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.cb.active())this.cb.pause()
    })
    document.addEventListener('pointerlockchange',()=>{
      if(document.pointerLockElement===canvas) {
        if(!this.cb.active()&&!this.cb.loading()) {this.release();return}
        this.locked()
      } else if(!this.touchMode){
        if(this.cb.loading())this.fallback()
        else if(this.cb.active()&&!this.dragMode&&!this.lockPending)this.cb.pause()
      }
    })
    document.addEventListener('pointerlockerror',()=>{
      if(this.lockPending)this.fallback(true)
    })
    document.addEventListener('contextmenu',e=>{if(this.cb.active())e.preventDefault()})
    document.addEventListener('mousemove',e=>{
      if(!this.cb.active() || this.touchMode)return
      // Some browsers drop mouseup when focus or pointer capture changes.
      // Reconcile the held state from the next trusted mouse movement.
      if(e.isTrusted&&!(e.buttons&2))this.right=false
      if(e.isTrusted&&!(e.buttons&1))this.left=false
      if(document.pointerLockElement===canvas||(this.dragMode&&e.buttons)){
        if(performance.now()-this.lastLock<36)return
        this.dx+=clamp(e.movementX,-900,900)
        this.dy+=clamp(e.movementY,-650,650)
      }
    })
    document.addEventListener('mousedown',e=>{
      if(!this.cb.active() || this.touchMode)return
      // A trusted mouse gesture is required again if the browser dropped
      // capture during loading or rejected a quick resume after Escape.
      if(document.pointerLockElement!==canvas && e.button===0){
        e.preventDefault()
        this.requestLock()
        return
      }
      if(e.button===0){this.left=true;this.edge.pressed=true}
      if(e.button===2&&!this.respawn){
        if(this.settings.aimToggle)this.toggleAim()
        else {
          // X is an independent keyboard toggle. A normal mouse aim cycle
          // takes ownership so release always returns to hip fire.
          this.cancelAim()
          this.right=true
        }
      }
      if(e.button===1)this.edge.pulse=true
      e.preventDefault()
    })
    window.addEventListener('pointercancel',e=>{
      if(e.pointerType==='mouse'){this.right=false;this.left=false}
    })
    window.addEventListener('mouseup',e=>{
      if(e.button===0)this.left=false
      if(e.button===2)this.right=false
    },true)
    this.padPrevious=[]
    document.addEventListener('focusout',e=>e.target.removeAttribute?.('data-pad-focus'))
    document.addEventListener('pointerdown',()=>document.activeElement?.removeAttribute('data-pad-focus'),true)
  }
  fallback(denied=false){
    if(this.touchMode||document.pointerLockElement===this.canvas||(!this.cb.active()&&!this.cb.loading()))return
    this.lockPending=false
    this.lockDenied=denied||this.lockDenied
    this.left=this.right=false
    this.edge.pressed=false
    this.dragMode=true
    document.body.classList.add('free-look')
  }
  capture(pointerType) {
    this.clear()
    this.touchMode=pointerType==='touch'||(!pointerType&&matchMedia('(pointer:coarse)').matches)
    this.touch.hidden=!this.touchMode
    this.dragMode=false
    this.lockDenied=false
    document.body.classList.remove('free-look')
    if(this.touchMode)return
    this.requestLock()
  }
  locked(){
    this.lockPending=false
    this.lockDenied=false
    this.dx=this.dy=0
    this.dragMode=false
    document.body.classList.remove('free-look')
    this.lastLock=performance.now()
  }
  requestLock(){
    if(this.touchMode||document.pointerLockElement===this.canvas)return
    const serial=++this.lockSerial
    this.lockPending=true
    const failed=()=>{
      if(serial===this.lockSerial&&this.lockPending)this.fallback(true)
    }
    try{
      this.canvas.focus({preventScroll:true})
      const promise=this.canvas.requestPointerLock()
      // The lock can be released again before either change event is
      // delivered. Record a successful request as soon as the promise settles.
      if(promise)promise.then(()=>{
        if(serial!==this.lockSerial||!this.lockPending)return
        this.locked()
        if(document.pointerLockElement!==this.canvas&&this.cb.active())this.cb.pause()
      },failed)
      // Older browsers may return void and deliver no error event.
      setTimeout(failed,1500)
    }catch{failed()}
  }
  release(){
    this.lockSerial++
    this.lockPending=false
    this.dragMode=false
    this.lockDenied=false
    this.touch.hidden=true
    this.clear()
    document.body.classList.remove('free-look')
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
  }
  cancelAim(){
    this.aimToggle=this.right=false
    this.touch.querySelector('[data-touch="ads"]')?.classList.remove('held')
  }
  toggleAim(){
    if(this.aimToggle||this.right)this.cancelAim()
    else this.aimToggle=true
  }
  clear(){
    this.scoreboard=false
    this.touch.classList.remove('showScores')
    this.edge={}
    this.keys.clear()
    this.dx=this.dy=0
    this.touchMap.clear()
    this.aimToggle=this.left=this.right=false
    this.touchPos={x:0,y:0}
    this.pad={x:0,forward:0,lookX:0,lookY:0,run:false,fire:false,aim:false,crouch:false}
    this.joystick.style.transform=''
    this.joystick.parentElement.classList.remove('active')
    this.touch.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
  }
  // Presets are local. Only the existing weapon choice crosses the wire.
  trackRespawn(player){
    this.choice=null
    if(!player)this.roundPreset=this.settings.equipped
    if(!player||player.death<0){this.respawn=null;return}
    if(this.respawn&&this.respawn.life===player.life)return
    this.cancelAim()
    this.respawn={life:player.life}
    this.choosePrimary(player.primary,this.roundPreset,false)
  }
  choosePrimary(primary,index,send=true){
    const slots=this.settings.presets||[]
    if(slots[index]?.primary!==primary)index=slots.findIndex(p=>p.primary===primary)
    this.roundPreset=index
    this.respawn.index=index
    this.respawn.primary=primary
    if(send){
      for(let i=0;i<3;i++)this.edge['load'+(i+1)]=i===primary
    }
  }
  cyclePreset(step){
    const slots=this.settings.presets
    if(!slots?.length)return
    const previous=this.respawn.index
    const index=previous<0?(step>0?0:slots.length-1):(previous+step+slots.length)%slots.length
    this.choosePrimary(slots[index].primary,index)
  }
  pollPad() {
    if(this.gamepadDisabled)return
    let pad
    try{
      pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected&&p.mapping==='standard')
    } catch {
      this.gamepadDisabled=true
      this.padPrevious=[]
      this.pad={x:0,forward:0,lookX:0,lookY:0}
      return
    }
    if(!pad) {
      if(this.padPrevious.length){this.padPrevious=[];this.pad={x:0,forward:0,lookX:0,lookY:0}}
      return
    }
    const flags=pad.buttons.map(b=>b.pressed||b.value>.5)
    const tap=i=>flags[i]&&!this.padPrevious[i]
    const [x,z]=stick(pad.axes[0]||0,pad.axes[1]||0)
    const [h,v]=stick(pad.axes[2]||0,pad.axes[3]||0)
    if(this.cb.active()) {
      if(flags[8]||this.padPrevious[8])this.scoreboard=!!flags[8]
      this.pad={x,forward:-z,lookX:h,lookY:v,run:flags[10]||Math.hypot(x,z)>.95,aim:flags[6]&&!this.settings.aimToggle,fire:flags[7],crouch:flags[1]}
      if(tap(9))this.cb.pause()
      else if(this.respawn){
        if(tap(4)||tap(5))this.cyclePreset(tap(4)?-1:1)
        if(tap(14))this.choosePrimary(0)
        if(tap(13))this.choosePrimary(1)
        if(tap(15))this.choosePrimary(2)
      }else{
        if(tap(6)){
          if(this.settings.aimToggle)this.toggleAim()
          else this.cancelAim()
        }
        if(tap(10))this.cancelAim()
        if(tap(7))this.edge.pressed=true
        if(tap(0))this.edge.jump=true
        if(tap(2))this.edge.reload=true
        if(tap(1))this.edge.duckPressed=true
        if(tap(4))this.edge.pulse=true
        if(tap(5))this.edge.melee=true
        if(tap(3))this.edge.swap=true
        if(tap(14))this.edge.load1=true
        if(tap(13))this.edge.load2=true
        if(tap(15))this.edge.load3=true
      }
    }else if(!this.cb.menuPad?.({tap,flags,x,z,h,v})){
      if(Math.abs(v)>.12)document.querySelector('#drawer[open] #dialog-content')?.scrollBy(0,16*v)
      this.navigatePad(tap,flags,x,z)
    }
    this.padPrevious=flags
  }
  navigatePad(tap,flags,x,z){
    // Horizontal directions are ±1, vertical directions ±2.
    const direction=flags[12]?-2:flags[13]?2:flags[14]?-1:flags[15]?1:
      Math.max(Math.abs(x),Math.abs(z))<.48?0:Math.abs(x)>Math.abs(z)?Math.sign(x):Math.sign(z)*2
    const now=performance.now(),changed=direction!==this.padDirection
    this.padDirection=direction
    const move=direction&&(changed||now>=this.padRepeat)
    if(!move&&!tap(0)&&!tap(9)&&!tap(1))return
    if(move)this.padRepeat=now+(changed?350:135)
    const dialog=document.querySelector('dialog[open]')
    const state=document.body.dataset.state
    if(tap(1)){
      if(dialog){
        if(dialog.requestClose)dialog.requestClose()
        else dialog.close()
      }else if(this.cb.loading())this.cb.cancel?.()
      else if(state==='paused')this.cb.confirm()
      else if(state==='network')document.getElementById('back-net').click()
      else if(state==='summary')document.getElementById('return').click()
      return
    }
    const target=dialog||document.getElementById(state==='network'?'home':this.cb.loading()?'loading':'game')
    const list=[...target.querySelectorAll('button,input,select,textarea')].filter(b=>
      !b.disabled&&b.offsetWidth&&b.offsetHeight&&!b.closest('#touch,[inert],[hidden],[aria-hidden=true]')&&getComputedStyle(b).visibility==='visible')
    const current=list.includes(document.activeElement)?document.activeElement:null
    if(tap(9)&&!dialog&&!this.cb.loading()){this.cb.confirm();return}
    if((tap(0)||tap(9))&&current){
      if(current.tagName==='SELECT')adjust(current,current.selectedIndex===current.options.length-1?-current.selectedIndex:1)
      else current.click()
      return
    }
    if(current&&Math.abs(direction)===1&&adjust(current,direction))return
    // A long settings sheet can extend underneath the pinned footer.
    // Move in document order there so every offscreen slider remains reachable.
    const sequence=dialog?.id==='drawer'&&Math.abs(direction)===2
    const next=!current?list.find(n=>n.classList.contains('primary'))||list[0]:
      sequence?list[list.indexOf(current)+Math.sign(direction)]:neighbour(list,current,direction)
    if(next){
      next.focus({preventScroll:true})
      next.setAttribute('data-pad-focus','')
      next.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  }
  setupTouch(){
    this.touch.innerHTML='<div class="stick"><i></i></div>'
    const names={pause:'Ⅱ',fire:'Fire',ads:'Aim',jump:'Jump',crouch:'Slide',pulse:'Pulse',reload:'Load',melee:'Strike',swap:'Swap'}
    for(const [key,label] of Object.entries(names)){
      const button=document.createElement('button')
      button.dataset.touch=key;button.className='t-'+key;button.textContent=label
      this.touch.append(button)
    }
    this.joystick=this.touch.querySelector('i')
    this.touch.addEventListener('pointerdown',e=>{
      if(!this.cb.active())return
      e.preventDefault()
      const key=e.target.dataset.touch
      const box=this.choice
      if(!this.scoreboard&&box&&e.clientX>=box.x&&e.clientX<box.x+box.w){
        const fraction=(e.clientX-box.x)/box.w
        if(e.clientY>=box.y&&e.clientY<=box.y+box.h){
          this.choosePrimary(Math.floor(fraction*3))
          return
        }
        if(e.clientY>=box.top&&e.clientY<box.y){
          this.cyclePreset(fraction<.5?-1:1)
          return
        }
      }
      const rect=this.cb.map()
      if(this.scoreboard||(!key&&rect&&e.clientX<=rect.x+rect.w&&e.clientY<=rect.y+rect.h)){
        const opening=!this.scoreboard
        this.clear()
        this.scoreboard=opening
        this.touch.classList.toggle('showScores',opening)
        return
      }
      if(key==='pause'){this.cb.pause();return}
      const type=key||((e.clientX<innerWidth*.46)?'move':'look')
      this.touch.setPointerCapture(e.pointerId)
      const point={x:e.clientX,y:e.clientY,type,button:key?e.target:null}
      this.touchMap.set(e.pointerId,point)
      if(type==='move'){
        const base=this.joystick.parentElement
        base.style.left=e.clientX+'px';base.style.top=e.clientY+'px';base.classList.add('active')
      }
      if(key){
        e.target.classList.add('held')
        if(key==='fire')this.edge.pressed=true
        if(key==='ads'&&!this.respawn){
          if(this.settings.aimToggle)this.toggleAim()
          else this.aimToggle=false
        }
        if(key==='crouch')this.edge.duckPressed=true
        if(['jump','pulse','reload','swap','melee'].includes(key))this.edge[key]=true
      }
    })
    this.touch.addEventListener('pointermove',e=>{
      const pt=this.touchMap.get(e.pointerId)
      if(!pt)return
      const dx=e.clientX-pt.x,dy=e.clientY-pt.y
      if(pt.type==='move'){
        const rad=clamp(Math.min(innerWidth,innerHeight)*.105,39,75)
        const [x,y]=stick(dx/rad,dy/rad,.085)
        this.touchPos={x,y}
        this.joystick.style.transform='translate('+x*rad+'px,'+y*rad+'px)'
      }else if(pt.type==='look'||pt.type==='fire'||pt.type==='ads'){
        this.dx+=dx*2.14;this.dy+=dy*2.14
        pt.x=e.clientX;pt.y=e.clientY
      }
    })
    const up=e=>{
      const pt=this.touchMap.get(e.pointerId)
      if(!pt)return
      if(pt.type==='move'){
        this.touchPos={x:0,y:0}
        this.joystick.parentElement.classList.remove('active')
        this.joystick.style.transform=''
      }
      this.touchMap.delete(e.pointerId)
      if(pt.button && (pt.type!=='ads'||!this.aimToggle))pt.button.classList.remove('held')
    }
    for(const key of ['pointerup','pointercancel','lostpointercapture'])this.touch.addEventListener(key,up)
  }
  applyLook(p,dt) {
    const keys=this.keys,pad=this.pad
    const key=(code)=>+keys.has(code)
    const hor=key('ArrowRight')-key('ArrowLeft'),ver=key('ArrowDown')-key('ArrowUp')
    const sensitivity=this.settings.sensitivity*(1+((this.settings.adsSensitivity??1)-1)*p.ads)
    const curve=v=>v*(.21+.79*Math.abs(v))
    const touch=this.touchMode&&(this.dx||this.dy)
    const stick=dt&&(pad.lookX||pad.lookY)
    const gain=this.settings.aimSlowdown&&(touch||stick)?precisionGain(this.cb.match?.(),p):1
    // Keep mouse counts and keyboard turns independent of a connected pad.
    const factor=this.touchMode?.00205*gain:.00205
    const x=(this.dx*factor+dt*(hor*1.76+curve(pad.lookX)*3.94*gain))*sensitivity
    const y=(this.dy*factor+dt*(ver*1.43+curve(pad.lookY)*2.72*gain))*sensitivity
    this.dx=this.dy=0
    look(p,x,y*(this.settings.invert?-1:1))
  }
  read(p,dt) {
    this.applyLook(p,dt)
    const keys=this.keys,pad=this.pad
    const touch=this.touchMode?Array.from(this.touchMap.values()).map(t=>t.type):[]
    const input={
      ...this.edge,
      x:clamp(keys.has('KeyD')-keys.has('KeyA')+pad.x+this.touchPos.x,-1,1),
      forward:clamp(keys.has('KeyW')-keys.has('KeyS')+pad.forward-this.touchPos.y,-1,1),
      crouch:keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight')||pad.crouch||touch.includes('crouch'),
      run:keys.has('ShiftLeft')||keys.has('ShiftRight')||pad.run||Math.hypot(this.touchPos.x,this.touchPos.y)>.89,
      fire:this.left||keys.has('KeyG')||pad.fire||touch.includes('fire'),
      aim:this.right||this.aimToggle||pad.aim||(!this.settings.aimToggle&&touch.includes('ads'))
    }
    this.edge={}
    return input
  }
}
