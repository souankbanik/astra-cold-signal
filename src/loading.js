// Keep transfer deadlines separate from match time. An active download can
// take as long as it needs. A silent connection gets one fresh request.
const paused=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let received=0

async function download(url,idle,attempt,onProgress){
  const controller=new AbortController()
  let timer
  const heartbeat=()=>{
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),idle)
  }
  heartbeat()
  try{
    const response=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'})
    if(!response.ok){
      const error=Error('Request failed ('+response.status+')')
      error.permanent=response.status<500&&![408,429].includes(response.status)
      throw error
    }
    if(!response.body)return await response.blob()
    const reader=response.body.getReader(),chunks=[]
    const length=Number(response.headers.get('Content-Length'))
    let bytes=0
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      heartbeat()
      received+=value.byteLength
      bytes+=value.byteLength
      if(onProgress&&length>0)onProgress(Math.min(1,bytes/length))
      chunks.push(value)
    }
    if(!chunks.length)throw Error('Empty asset')
    return new Blob(chunks,{type:response.headers.get('Content-Type')||''})
  }finally{clearTimeout(timer)}
}

// Hold the compressed responses only until their real consumers arrive.
// This lets small GPUs download the map while the operator is visible
// without keeping two fully uploaded WebGL scenes alive in the menu.
const ahead=new Map()
export function prefetchFile(url){
  if(ahead.has(url)||url.startsWith('blob:'))return
  const job=loadFile(url)
  ahead.set(url,job)
  job.catch(()=>{if(ahead.get(url)===job)ahead.delete(url)})
}
export async function loadFile(url,idle=9000,onProgress){
  if(ahead.has(url)){
    const job=ahead.get(url)
    ahead.delete(url)
    return job
  }
  for(let attempt=0;attempt<2;attempt++){
    try{return await download(url,idle,attempt,onProgress)}
    catch(error){
      if(attempt||error.permanent){
        const label=url.startsWith('blob:')?'offline asset':url.split('/').pop().split('?')[0]
        const reason=error.name==='AbortError'?'Download stalled':error.message
        throw Error(reason+' Â· '+label)
      }
      await paused(250)
    }
  }
}

// A stuck GPU link or decode must not leave a permanent spinner. Only count
// time in the foreground. Network transfers use their own byte deadline.
export function withDeadline(job,ms,label){
  let timer
  const timeout=new Promise((_,reject)=>{
    let previous=performance.now(),remaining=ms,last=received
    timer=setInterval(()=>{
      const now=performance.now()
      if(received!==last){remaining=ms;last=received}
      else if(!document.hidden)remaining-=now-previous
      previous=now
      if(remaining<=0)reject(Error(label+' stopped responding. Please try again.'))
    },500)
  })
  return Promise.race([job,timeout]).finally(()=>clearInterval(timer))
}

// Tasks started together may fail before the main thread reaches their
// join point. Report the original error there, never as a detached rejection.
export function pending(job){
  job.catch(()=>{})
  return job
}
