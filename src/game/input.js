import { clamp } from './math.js'
import { look } from './player.js'

const keys = new Set(['KeyW','KeyS','KeyA','KeyD','KeyC','KeyQ','KeyE','KeyV','KeyG','Digit1','Digit2','Digit3','KeyF','KeyR','KeyP','KeyX',
  'ArrowUp','ArrowDown','ArrowRight','ArrowLeft','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight'])
function stick(x,y,dz=.15) {
  const d=Math.hypot(x,y)
  if(d<=dz)return [0,0]
  const f=Math.min(1,(d-dz)/(1-dz))/d
  return [x*f,y*f]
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
      if(document.getElementById('drawer').open)return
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
      if(e.code==='KeyQ'||e.code==='KeyE')this.edge.pulse=true
      if(e.code==='KeyR')this.edge.reload=true
      if(e.code==='Space')this.edge.jump=true
      if(e.code==='KeyG')this.edge.pressed=true
      if(e.code==='KeyV'||e.code==='KeyF')this.edge.melee=true
      if(e.code==='Digit1')this.edge.primary=this.edge.load1=true
      if(e.code==='Digit2')this.edge.secondary=this.edge.load2=true
      if(e.code==='Digit3')this.edge.load3=true
      if(e.code==='KeyX')this.aimToggle=!this.aimToggle
      if(e.code==='KeyC'||e.code.startsWith('Control'))this.edge.duckPressed=true
    }
    window.addEventListener('keydown',down)
    let wheelAt=-Infinity
    window.addEventListener('wheel',e=>{
      if(!this.cb.active()||!e.deltaY||e.ctrlKey)return
      e.preventDefault()
      const now=performance.now()
      if(now-wheelAt>180)this.edge.swap=true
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
      if(e.button===2){
        if(this.settings.aimToggle)this.aimToggle=!this.aimToggle
        else this.right=true
      }
      if(e.button===1)this.edge.pulse=true
      e.preventDefault()
    })
    document.addEventListener('mouseup',e=>{
      if(e.button===0)this.left=false
      if(e.button===2)this.right=false
    })
    this.padPrevious=[]
    this.cursor=-1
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
      if(tap(6)&&this.settings.aimToggle)this.aimToggle=!this.aimToggle
      this.pad={x,forward:-z,lookX:h,lookY:v,run:flags[10]||z<-.95,aim:flags[6]&&!this.settings.aimToggle,fire:flags[7],crouch:flags[1]}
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
      if(tap(9))this.cb.pause()
    }else if(!this.cb.loading()){
      const dialog=document.getElementById('drawer')
      const target=dialog.open?dialog:document.getElementById('game')
      const list=[...target.querySelectorAll('button,input,select')].filter(b=>!b.disabled&&b.offsetWidth&&b.offsetHeight&&!b.closest('#touch'))
      let index=list.indexOf(document.activeElement)
      if(tap(9)||tap(0)){
        if(!dialog.open&&(index<0||tap(9)))this.cb.confirm()
        else if(index>=0)list[index].click()
      }
      if(tap(1)&&dialog.open)dialog.close()
      if(list.length && (tap(12)||tap(13))){
        index=index<0?0:(index+(tap(13)?1:-1)+list.length)%list.length
        list[index].focus()
      }
      if(index>=0&&(tap(14)||tap(15))){
        const n=list[index],sign=tap(15)?1:-1
        if(n.type==='range'){
          if(sign>0)n.stepUp(3);else n.stepDown(3)
          n.dispatchEvent(new Event('input'))
        }else if(n.nodeName==='SELECT'){
          n.selectedIndex=clamp(n.selectedIndex+sign,0,n.options.length-1)
          n.dispatchEvent(new Event('change'))
        }else if(n.classList.contains('cycle'))n.dispatchEvent(new KeyboardEvent('keydown',{key:sign===1?'ArrowRight':'ArrowLeft'}))
      }
    }
    this.padPrevious=flags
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
      if(!this.scoreboard&&box&&e.clientX>=box.x&&e.clientX<box.x+box.w&&e.clientY>=box.y&&e.clientY<=box.y+box.h){
        this.edge['load'+(1+Math.floor((e.clientX-box.x)*3/box.w))]=true
        return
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
        if(key==='ads' && this.settings.aimToggle)this.aimToggle=!this.aimToggle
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
      }else if(pt.type==='look'||pt.type==='fire'){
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
  read(p,dt) {
    const keys=this.keys,pad=this.pad
    const touch=this.touchMode?Array.from(this.touchMap.values()).map(t=>t.type):[]
    const key=(code)=>+keys.has(code)
    const hor=key('ArrowRight')-key('ArrowLeft'),ver=key('ArrowDown')-key('ArrowUp')
    const sensitivity=this.settings.sensitivity
    const curve=v=>v*Math.abs(v)
    const x=(this.dx*.00205+dt*(hor*1.76+curve(pad.lookX)*3.35))*sensitivity
    const y=(this.dy*.00205+dt*(ver*1.43+curve(pad.lookY)*2.45))*sensitivity
    this.dx=this.dy=0
    look(p,x,y*(this.settings.invert?-1:1))
    const input={
      ...this.edge,
      x:clamp(key('KeyD')-key('KeyA')+pad.x+this.touchPos.x,-1,1),
      forward:clamp(key('KeyW')-key('KeyS')+pad.forward-this.touchPos.y,-1,1),
      crouch:keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight')||pad.crouch||touch.includes('crouch'),
      run:keys.has('ShiftLeft')||keys.has('ShiftRight')||pad.run||this.touchPos.y<-.89,
      fire:this.left||keys.has('KeyG')||pad.fire||touch.includes('fire'),
      aim:this.right||this.aimToggle||pad.aim||(!this.settings.aimToggle&&touch.includes('ads'))
    }
    this.edge={}
    return input
  }
}
