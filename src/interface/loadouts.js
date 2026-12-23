import {weapons,validPrimary} from '../game/weapons.js'
import {cleanName} from '../game/rules.js'
import {asset} from '../assets.js'

const defaults=['Assault','Rush','Recon']
const num=n=>String(n+1).padStart(2,'0')
const $=id=>document.getElementById(id)
const label=(id,s)=>$(id).textContent=s
const profile=(name,primary)=>({name,primary})
const initial=i=>profile(defaults[i]||'Custom '+num(i),i<3?i:0)
export function restoreKits(s,value){
  const items=Array.isArray(value.presets)?value.presets.slice(0,9):[]
  s.presets=Array.from({length:Math.max(3,items.length)},(_,i)=>{
    const item=items[i]
    return item?profile(cleanName(item.name,initial(i).name),validPrimary(item.primary)):initial(i)
  })
  s.equipped=Number.isInteger(value.equipped)&&s.presets[value.equipped]?value.equipped:s.primary
  s.preview=Number.isInteger(value.preview)&&s.presets[value.preview]?value.preview:s.equipped
}
const fields=[
  ['Damage',w=>w.damage],['Fire rate',w=>Math.round(60/w.interval)],
  ['Magazine',w=>w.mag],['Reload',w=>w.reload,true]
]
const atlas=(el,id)=>{
  const i=el.querySelector('i')
  i.style.backgroundImage='url("'+asset('/art/arsenal.webp')+'")'
  i.style.backgroundPosition='center '+(100*id/3)+'%'
}

export function bindLoadouts(settings,actions,save,refresh,open){
  let active=false,inspect=false,compare=true,index=settings.preview,id=settings.primary,stage
  let source,gamepad=false,failed=false,loading=false,recycle
  document.querySelector('.map-info i').style.backgroundImage='url("'+asset('/terrain/north.webp')+'")'
  const presets=settings.presets,home=$('home')
  const cards=weapons.slice(0,3).map((w,n)=>{
    const el=document.createElement('button')
    el.className='armory'
    el.dataset.slot=num(n)
    el.innerHTML='<span><b>'+w.name+'</b>'+w.role+'</span><i></i>'
    atlas(el,n)
    el.onclick=()=>preview(n)
    $('primaries').append(el)
    return el
  })
  atlas(document.querySelector('.backup'),3)
  document.querySelector('.sensor').src=asset('/art/pulse.webp')
  const bars=fields.map(([name,fn,invert])=>{
    const row=document.createElement('div')
    row.className='attribute'
    row.innerHTML='<span>'+name+'</span><b></b><em></em><div><i></i><u></u></div>'
    $('attributes').append(row)
    const max=Math.max(...weapons.slice(0,3).map(fn))
    return (weapon,base)=>{
      const value=fn(weapon),other=fn(base)
      const delta=+(value-other).toFixed(2)
      row.querySelector('b').textContent=invert?value.toFixed(2)+' s':value
      row.querySelector('em').textContent=compare&&delta?(delta>0?'+':'−')+Math.abs(delta)+(invert?' s':''):''
      row.classList.toggle('loss',invert?delta>0:delta<0)
      row.style.setProperty('--size',value/max*100+'%')
      row.style.setProperty('--base',other/max*100+'%')
      row.querySelector('u').hidden=!compare||!delta
    }
  })
  function update(){
    const kit=presets[settings.equipped]
    const same=kit.primary===settings.primary
    label('kit-title',num(settings.equipped)+'  '+kit.name)
    $('kit-preview').querySelector('small').textContent=same?'Equipped':'Edits pending'
    $('kit-preview').title=same?'Open loadouts':'Equipped with '+weapons[settings.primary].name+'. Equip the saved preset to apply changes.'
    label('lobby-kit','Loadouts   /   '+weapons[settings.primary].name)
    label('operator-name',settings.name)
    label('active-kit',presets[index].name)
    atlas($('kit-preview'),settings.primary)
    if(!active)return
    const tabs=$('kit-tabs')
    const focus=tabs.contains(document.activeElement)
    const key=JSON.stringify([index,presets])
    if(tabs.dataset.key!==key){
      tabs.dataset.key=key
      tabs.replaceChildren()
      const start=Math.min(presets.length-3,Math.max(0,index-1))
      presets.slice(start,start+3).forEach((k,j)=>{
        const b=document.createElement('button'),n=start+j
        b.textContent=num(n)+'  '+k.name
        b.title=k.name
        b.setAttribute('aria-pressed',String(n===index))
        b.onclick=()=>choose(n)
        tabs.append(b)
      })
      if(focus)tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
    cards.forEach((card,i)=>{
      card.setAttribute('aria-pressed',String(id===i))
      card.classList.toggle('equipped',settings.primary===i)
      card.setAttribute('aria-label',weapons[i].name+(settings.primary===i?', equipped':''))
    })
    const title=$('weapon-name')
    if(title.textContent!==weapons[id].name&&settings.motion>0){
      title.animate([{opacity:.4,translate:'0 .25em'},{opacity:1,translate:'none'}],{duration:210,easing:'ease-out'})
    }
    label('weapon-name',weapons[id].name)
    atlas($('schematic'),id)
    label('comparison',compare&&id!==settings.primary?'Compared to '+weapons[settings.primary].name:weapons[id].role)
    for(const change of bars)change(weapons[id],weapons[settings.primary])
    const equipped=settings.primary===id&&settings.equipped===index&&presets[index].primary===id
    $('equip').querySelector('span').textContent=equipped?'Equipped':'Equip'
    $('equip').disabled=equipped
    label('arm-status',equipped?'Active loadout':id===presets[index].primary?'Saved preset':'Weapon preview')
    $('spec').classList.toggle('active-kit',equipped)
    $('quick-equip').hidden=equipped
    $('inspect-side').disabled=failed
    $('save-kit').hidden=id===presets[index].primary
    $('compare').setAttribute('aria-pressed',String(compare))
    $('compare').hidden=id===settings.primary
    $('flight').classList.toggle('inspecting',inspect)
    $('inspect').lastChild.nodeValue=inspect?'Return':'Inspect'
    $('inspect').disabled=failed
  }
  function preview(n,entering=false){
    if(n!==id&&!entering)actions.cue('select')
    id=n
    stage?.select(id)
    update()
  }
  function choose(n,entering=false){
    if(inspect)toggle()
    index=(n+presets.length)%presets.length
    settings.preview=index
    save(settings)
    if(!entering&&id===presets[index].primary)actions.cue('select')
    preview(presets[index].primary,entering)
  }
  function enter(){
    if(active)return
    source=document.body.dataset.state
    if(source!=='menu')actions.section('menu')
    actions.cue('open')
    active=true
    home.classList.add('editing')
    $('sections').hidden=$('play-panel').hidden=$('play-tools').hidden=true
    $('kits').hidden=$('loadouts').hidden=$('kit-tools').hidden=false
    label('division','Loadouts')
    choose(settings.preview,true)
    stage?.reset()
    if(gamepad)cards[id].focus()
  }
  function back(){
    if(inspect){toggle();return}
    actions.cue('back')
    active=false
    home.classList.remove('editing')
    $('sections').hidden=$('play-panel').hidden=$('play-tools').hidden=false
    $('kits').hidden=$('loadouts').hidden=$('kit-tools').hidden=true
    label('division','Kestrel Division')
    stage?.reset()
    stage?.select(settings.primary)
    if(source!=='menu')actions.section(source)
    else if(gamepad)document.querySelector('#sections [data-dialog=operator]').focus()
  }
  function toggle(){
    inspect=!inspect
    actions.cue(inspect?'open':'back')
    if(!inspect&&settings.motion>0&&stage){
      $('loadouts').animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],{duration:520,easing:'ease-out'})
    }
    stage?.inspect(inspect)
    update()
  }
  function manage(container){
    const input=document.createElement('input')
    input.className='kit-input'
    input.maxLength=14
    input.value=presets[index].name
    input.setAttribute('aria-label','Preset name')
    container.append(input)
    function option(title,fn,disabled=false,keepPreview=false){
      const b=document.createElement('button')
      b.className='kit-option';b.textContent=title;b.disabled=disabled
      b.onclick=()=>{
        fn()
        $('drawer').close()
        if(keepPreview)save(settings)
        else choose(index)
        refresh()
      }
      container.append(b)
      return b
    }
    const rename=option('Save name',()=>{presets[index].name=cleanName(input.value,presets[index].name)},false,true)
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rename.click()}}
    function add(k){index=presets.push(k)-1}
    option('New preset',()=>add(initial(presets.length)),presets.length>=9)
    option('Duplicate preview',()=>add(profile(presets[index].name.slice(0,9)+' copy',id)),presets.length>=9)
    option('Reset this preset',()=>presets[index]=initial(index))
    if(index>=3)option(index===settings.equipped?'Equip another preset to delete':'Delete preset',()=>{
      presets.splice(index,1)
      if(index<settings.equipped)settings.equipped--
      index--
    },index===settings.equipped)
    const p=document.createElement('p')
    p.className='note';p.textContent='Save name only renames this preset. Use Save preset for weapon changes, or Equip to make the preview active. Up to nine presets.'
    container.append(p)
  }
  $('manage').onclick=()=>open('presets')
  $('kit-back').onclick=back
  $('kit-preview').onclick=$('lobby-kit').onclick=enter
  $('play-tab').onclick=()=>$('deploy').focus()
  $('previous-kit').onclick=()=>choose(index-1)
  $('next-kit').onclick=()=>choose(index+1)
  $('inspect').onclick=$('inspect-side').onclick=toggle
  $('quick-equip').onclick=()=>$('equip').click()
  $('inspect-less').onclick=()=>stage?.zoom(-.15)
  $('inspect-more').onclick=()=>stage?.zoom(.15)
  $('compare').onclick=()=>{compare=!compare;update()}
  $('save-kit').onclick=()=>{presets[index].primary=id;save(settings);update()}
  $('equip').onclick=()=>{
    settings.equipped=index
    settings.primary=presets[index].primary=id
    actions.cue('save')
    save(settings);refresh()
  }
  home.classList.toggle('fingers',matchMedia('(pointer:coarse)').matches)
  function prompt(pad){
    if(gamepad===pad)return
    gamepad=pad
    if(pad)home.classList.remove('fingers')
    for(const el of document.querySelectorAll('[data-pad]')){
      el.dataset.key??=el.textContent
      el.textContent=pad?el.dataset.pad:el.dataset.key
    }
    label('drag-hint',pad?'Right stick to rotate · LT / RT to zoom':'Drag to rotate · Scroll to zoom')
  }
  document.addEventListener('pointerdown',e=>{prompt(false);home.classList.toggle('fingers',e.pointerType==='touch')})
  document.addEventListener('keydown',e=>{
    prompt(false)
    home.classList.remove('fingers')
    if(!active||$('drawer').open||e.defaultPrevented||e.target.matches?.('input,textarea,select')||e.altKey||e.ctrlKey||e.metaKey)return
    if(['ArrowLeft','ArrowRight','Minus','Equal'].includes(e.code)){
      e.preventDefault()
      if(e.code.startsWith('Arrow'))stage?.turn(e.code==='ArrowRight'?.12:-.12,0)
      else stage?.zoom(e.code==='Equal'?.08:-.08)
      return
    }
    if(e.repeat)return
    if(e.code==='Enter'&&cards.includes(document.activeElement)){
      e.preventDefault()
      $('equip').click()
      return
    }
    const button=({KeyQ:'previous-kit',KeyE:'next-kit',KeyX:'inspect',KeyY:'compare',Escape:'kit-back',KeyR:'manage'})[e.code]
    if(button||/^Digit[123]$/.test(e.code)||e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault()
      if(button){if(!$(button).hidden)$(button).click()}
      else if(!inspect){
        preview(e.code.startsWith('Digit')?Number(e.code[5])-1:(id+(e.code==='ArrowUp'?2:1))%3)
        if(document.activeElement?.matches('button'))cards[id].focus({preventScroll:true})
      }
    }
  })
  function pad({tap,flags,x,z,h,v}){
    if(flags.some(Boolean)||Math.hypot(x,z,h,v)>.15)prompt(true)
    if(!active||$('drawer').open)return false
    if(h||v)stage?.turn(h*.045,v*.028)
    if(inspect)stage?.zoom((Number(!!flags[7])-Number(!!flags[6]))*.017)
    for(const [i,button] of [[1,'kit-back'],[2,'inspect'],[3,'compare'],[4,'previous-kit'],[5,'next-kit'],[9,'equip']]){
      if(tap(i)&&!$(button).hidden){$(button).click();return true}
    }
    return false
  }
  // A rematch can go directly to the arena without rebuilding the hangar.
  const previewNeeded=()=>!home.hidden&&document.body.dataset.state!=='loading'
  function draw(time){
    if(!stage&&!loading&&!failed&&previewNeeded()){
      loading=true
      label('stage-status','Preparing operator…')
      import('../staging/stage.js').then(m=>m.createStage(settings,actions.foley,previewNeeded,actions.stageProgress)).then(view=>{
        label('stage-status','')
        loading=false
        if(!view)return
        if(home.hidden){view.dispose();return}
        stage=view
        if(document.body.dataset.state==='loading')stage.deploy()
        stage.select(active?id:settings.primary,true)
        if(inspect)stage.inspect(true)
        update()
      }).catch(err=>{
        console.warn('Operator preview unavailable',err)
        failed=true;loading=false
        actions.stageFailure?.(err)
        label('stage-status','Operator preview unavailable')
        update()
      })
    }
    if(!stage)return
    stage.draw(time,active,home.classList.contains('departing')?'loading':document.body.dataset.state,$('drawer').open)
    if(!stage.presented&&$('operator-view').classList.contains('ready')){
      stage.presented=true
      actions.stageReady?.(stage.integrated)
    }
  }
  function screen(next){
    const visible=['menu','loading','network'].includes(next)
    $('flight').hidden=next!=='menu'
    if(active&&next!=='menu'){
      source='menu'
      if(inspect)toggle()
      back()
    }
    clearTimeout(recycle)
    if(!visible)recycle=setTimeout(()=>{if(home.hidden){stage?.dispose();stage=null}},stage?.integrated?1750:3500)
    if(next==='loading')stage?.deploy()
    else if(visible)stage?.cancel()
  }
  return {enter,manage,update,draw,pad,screen,confirm(){if(!active)return false;$('equip').click();return true}}
}
