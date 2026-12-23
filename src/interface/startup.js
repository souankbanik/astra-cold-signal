// Keep the static title in front of the hangar until the first real draw.
// The same gate is used if a long match has recycled the operator renderer.
export function createStartup(settings){
  const title=document.getElementById('startup')
  const game=document.getElementById('game')
  const operator=document.getElementById('operator-view')
  const track=title.querySelector('#boot-track')
  const percent=title.querySelector('#boot-percent')
  const step=title.querySelector('#boot-step')
  const retry=title.querySelector('button')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let active=false,failed=false,value=0,slow,fade
  title.dispatchEvent(new Event('booting'))
  function block(e){
    // Leave native focus and keyboard activation of the retry button intact.
    if(active)e.stopImmediatePropagation()
  }
  function progress(n,label){
    if(!active||failed||n<value||n===value&&label===step.textContent)return
    value=n
    percent.textContent=String(n).padStart(2,'0')
    step.textContent=label
    track.setAttribute('aria-valuenow',n)
    track.style.setProperty('--progress',n/100)
    retry.hidden=true
    clearTimeout(slow)
    if(n<100)slow=setTimeout(()=>{
      step.textContent='Still loading operator'
      retry.hidden=false
    },15000)
  }
  function start(){
    if(active||operator.classList.contains('ready'))return
    active=true
    value=0
    game.inert=true
    game.setAttribute('aria-busy','true')
    if(!title.isConnected)game.before(title)
    title.classList.toggle('still',settings.motion<.01)
    window.addEventListener('keydown',block,true)
    progress(4,'Preparing hangar')
  }
  function failure(error){
    if(!active||failed)return
    failed=true
    clearTimeout(slow)
    fade?.cancel()
    title.classList.remove('reveal')
    step.textContent=/WebGL|context/i.test(String(error))?'Graphics unavailable. Enable WebGL 2.':'Operator could not load'
    retry.hidden=false
  }
  function reveal(done){
    if(!active||failed)return
    progress(100,'Operator ready')
    // Cross a paint boundary before exposing the live model. Reduced motion
    // skips the crossfade but still waits for the completed operator frame.
    requestAnimationFrame(()=>{
      if(failed||!operator.classList.contains('ready'))return
      const finish=()=>{
        if(failed)return
        active=false
        game.inert=false
        game.removeAttribute('aria-busy')
        title.remove()
        title.classList.remove('reveal')
        window.removeEventListener('keydown',block,true)
        done()
      }
      if(reduced.matches||settings.motion<.01){finish();return}
      title.classList.add('reveal')
      fade=title.animate([{opacity:1},{opacity:0}],{duration:170,easing:'ease-out'})
      fade.onfinish=finish
    })
  }
  operator.addEventListener('webglcontextlost',()=>failure('WebGL context lost'))
  return {start,progress,failure,reveal,get active(){return active},get failed(){return failed}}
}
