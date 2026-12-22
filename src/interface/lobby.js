import {$,remember} from './menu.js'
import {DEFAULT_GOALS,cleanName,TEAMS,rulesets} from '../game/rules.js'
import {whiteoutScores} from '../game/signal.js'
import {VALID_CODE,CODE_ERROR,normalizeCode} from '../net/protocol.js'
import {Connection,roomServer} from '../net/client.js'
import {directOnlyHost} from '../net/hosting.js'

export class Lobby {
  constructor(settings,actions){
    this.settings=settings;this.actions=actions;this.size=4
    $('callsign').value=settings.name
    $('bot-level').selectedIndex=settings.difficulty
    const standalone=location.protocol==='file:'
    this.vercel=!standalone&&!roomServer&&(import.meta.env.ASTRA_VERCEL||location.hostname.endsWith('.vercel.app'))
    if(this.vercel){
      $('network').value='direct'
      $('network').querySelector('[value=server]').textContent='Server (5 min)'
    }
    const local=/^(localhost|127\.0\.0\.1|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)
    this.directOnly=directOnlyHost(location,roomServer)
    if(!local&&!roomServer)$('network').value='direct'
    if(this.directOnly){
      $('network').value='direct'
      $('network').disabled=true
      $('transport').hidden=true
    }
    $('network').onchange=()=>this.tip()
    this.tip()
    for(const button of document.querySelectorAll('[data-size]')){
      button.onclick=()=>this.format(+button.dataset.size)
    }
    $('goal').onchange=()=>this.formatInfo()
    this.format(4)
    $('back-net').onclick=()=>{if(this.connection)this.leave();else actions.home()}
    $('host-room').onclick=()=>this.connect(true)
    $('join-room').onclick=()=>this.connect(false)
    $('join-code').oninput=()=>{$('join-code').value=normalizeCode($('join-code').value)}
    $('join-code').onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();this.connect(false)}}
    $('callsign').onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();$('callsign').blur()}}
    $('launch').onclick=e=>this.launch(e)
    $('switch-side').onclick=()=>this.connection?.send({type:'team',team:+(this.room.me<this.room.size)})
    $('copy-code').onclick=()=>this.copy(this.room.code)
    $('copy-link').onclick=()=>{
      const url=new URL(location.href)
      url.search='?join='+this.room.code
      url.hash=''
      this.copy(url.href)
    }
    $('copy-link').hidden=standalone||['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  }
  format(size){
    this.size=size
    $('goal').value=DEFAULT_GOALS[size]
    for(const button of document.querySelectorAll('[data-size]'))
      button.setAttribute('aria-pressed',String(+button.dataset.size===size))
    this.formatInfo()
  }
  formatInfo(){
    const points=whiteoutScores(Number($('goal').value))
    $('format-info').textContent='Whiteout at '+points.join(' and ')+' points. Bots fill open seats until friends join.'
  }
  tip(){
    $('net-tip').textContent=$('network').value==='direct'?
      'Direct uses PeerJS to connect browsers. Share the code and keep the host tab open.':
      this.vercel?'Short test rooms only. Connections end after 5 minutes. Use Direct for full matches.':
      roomServer?'Dedicated server. The first room after a break may take a minute to open.':
      'Friends open this game on the same server and enter your room code.'
  }
  async copy(text){
    try{
      if(!navigator.clipboard)throw Error()
      await navigator.clipboard.writeText(text)
    }catch{
      const field=document.createElement('textarea')
      field.value=text;document.body.append(field);field.select()
      const ok=document.execCommand('copy');field.remove()
      if(!ok){this.note('Copy this manually — '+text);return}
    }
    this.note(text===this.room?.code?'Room code copied.':'Invite link copied.')
  }
  note(message){$('net-status').textContent=message||''}
  open(code){
    this.actions.show('network')
    this.view()
    $('online').scrollTop=0
    this.note('')
    if(code){$('join-code').value=code;$('callsign').select()}
  }
  reset(){
    this.connection?.close()
    this.connection=null;this.room=null
    this.launched=false
  }
  leave(message=''){
    this.reset()
    this.actions.cancel()
    this.actions.show('network')
    this.view()
    this.note(message)
  }
  connect(host){
    if(this.connection)return
    const code=normalizeCode($('join-code').value)
    if(!host&&!VALID_CODE.test(code)){this.note(CODE_ERROR);return}
    if(this.directOnly&&!host&&code.startsWith('S')){
      this.note('This version uses Direct rooms. Ask the host for a code starting with P.')
      return
    }
    const direct=this.directOnly||(host?$('network').value==='direct':code.startsWith('P'))
    if(navigator.onLine===false&&(direct||roomServer||location.protocol==='file:')){
      this.note('Offline. Reconnect for Private Rooms or play Solo.')
      return
    }
    const name=cleanName($('callsign').value)
    this.settings.name=name
    remember(this.settings)
    $('callsign').value=name
    const conn=this.connection=new Connection(m=>this.message(m),msg=>this.leave(msg))
    this.view()
    this.note(host?'Creating room…':'Connecting to '+code+'…')
    if(roomServer&&!direct)this.note('Connecting to server… Allow about a minute if it was asleep.')
    conn.open(host?{type:'create',name,size:this.size,goal:Number($('goal').value),difficulty:$('bot-level').selectedIndex}:
      {type:'join',code,name},direct)
  }
  message(m){
    if(m.type==='error'){
      if(this.launched&&this.room?.phase==='lobby'){
        this.launched=false;this.actions.cancel();this.actions.show('network')
      }
      this.note(m.message);return
    }
    if(m.type==='frame'){this.actions.snapshot(m);return}
    if(m.type!=='room')return
    const previous=this.room
    this.room=m
    this.swapFrom=null
    if(m.phase==='loading'&&['lobby','results'].includes(previous?.phase)&&m.me!==m.host){
      this.launched=false
      this.actions.cancel()
      this.actions.show('network')
    }
    if(m.phase==='lobby'){
      if(previous && previous.phase!=='lobby'){
        this.actions.cancel();this.actions.show('network')
      }
      this.launched=false
    }
    if(m.phase==='results'&&previous?.late){
      this.launched=false
      this.actions.cancel();this.actions.show('network')
    }
    this.view()
    if(!previous)$('online').scrollTop=0
    if(m.phase==='loading'&&!this.launched)$('launch').scrollIntoView({block:'nearest'})
    this.note(m.reason)
    if(m.phase==='loading'&&this.launched&&m.seats[m.me]?.ready){
      const wait=m.seats.filter(s=>s&&!s.bot&&!s.ready).map(s=>s.name)
      $('loading-tip').textContent=wait.length?'Waiting for '+wait.join(', '):'All players ready.'
    }
    if(m.phase==='loading'&&this.launched && !previous?.late && (previous?.phase==='lobby'||previous?.phase==='results'))this.actions.deploy()
  }
  launch(e){
    const room=this.room
    if(!room||$('launch').disabled)return
    if(room.phase==='lobby'&&!this.launched){
      this.launched=true
      this.actions.prime(e)
      this.connection.send({type:'start'})
    }else if(room.phase==='results'){
      this.connection.send({type:'return'})
    }else if(!this.launched){
      this.launched=true
      this.actions.prime(e)
      this.actions.deploy()
    }
  }
  view(){
    const r=this.room, connecting=!!this.connection&&!r
    $('setup').hidden=!!r
    $('room').hidden=!r
    $('back-net').lastChild.nodeValue=r?'Leave room':connecting?'Cancel':'Back'
    for(const node of $('setup').querySelectorAll('button,input,select'))node.disabled=connecting
    if(!r)return
    const owner=r.me===r.host,n=r.size,roster=$('lineup')
    const total=r.seats.filter(s=>s&&!s.bot).length
    $('room-size').textContent=n+'v'+n
    $('code').textContent=r.code
    $('lobby-info').textContent=(r.code[0]==='P'?'DIRECT':'SERVER')+'  /  FIRST TO '+r.goal+'  /  '+(total<2*n?rulesets[r.difficulty].name+' AI':'FULL TEAMS')
    roster.replaceChildren()
    for(const team of [0,1]){
      const col=document.createElement('div')
      col.className='team-col'
      const head=document.createElement('h3')
      head.textContent=TEAMS[team]
      col.append(head)
      for(let i=team*n;i<(team+1)*n;i++){
        const s=r.seats[i],mine=i===r.me
        const allowSwap=owner&&s&&!s.bot&&total>1&&n>1&&r.phase==='lobby'
        const row=document.createElement(allowSwap?'button':'div')
        row.className='team-row'+(mine?' mine':'')+(!s||s.bot?' vacant':'')
        if(allowSwap){
          row.title='Select a player on each team to swap their places.'
          row.setAttribute('aria-pressed',String(i===this.swapFrom))
          row.onclick=()=>{
            if(this.swapFrom!=null && (this.swapFrom<n)!==(i<n)){
              this.connection.send({type:'swap',a:this.swapFrom,b:i})
              this.swapFrom=null
              return
            }
            this.swapFrom=this.swapFrom===i?null:i
            this.view()
          }
        }
        const text=document.createElement('b'),tag=document.createElement('small')
        text.textContent=s?.name||'Waiting…'
        tag.textContent=mine?'You':!s?'':s.bot?'AI':s.host?'Host':s.ready?'Ready':'Player'
        if(mine&&owner)tag.textContent='Host · You'
        row.append(text,tag)
        col.append(row)
      }
      roster.append(col)
    }
    $('switch-side').hidden=r.phase!=='lobby'
    const canSwitch=r.seats.some((s,i)=>+(i<n)!==+(r.me<n)&&(!s||s.bot))
    $('switch-side').disabled=!canSwitch
    const start=$('launch')
    let line='',label='',disabled=false
    if(r.phase==='lobby'){
      label=owner?'Start match':'Waiting for host'
      disabled=!owner||!r.canStart
      const missing=2*n-total
      line=missing?total+' human'+(total===1?'':'s')+' · '+missing+' AI  /  Friends may join during play.':
        'Both teams are full. Ready to play.'
      if(owner&&n>1&&r.seats.some(s=>s&&!s.bot&&s.team===1)&&r.seats.some(s=>s&&!s.bot&&s.team===0)){
        line+=this.swapFrom==null?' Select two names to swap teams.':' Select a player on the opposite team.'
      }
    }else if(r.phase==='results'){
      label=owner?'Reopen lobby':'Waiting for host'
      disabled=!owner;line='Match complete. Stay for another round.'
    }else{
      label='Enter match';line=r.late?'Join an active match in place of a bot.':'The host has started the match. Enter to load the arena.'
    }
    $('waiting').textContent=line
    start.querySelector('span').textContent=label
    start.disabled=disabled
  }
}
