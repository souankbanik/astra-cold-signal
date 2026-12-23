export function rendererId(renderer){
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
}
export function integratedGraphics(id){
  return /(?:U?HD) Graphics|swiftshader|llvmpipe|Mali|Adreno|PowerVR/i.test(id)
    ||matchMedia('(pointer: coarse)').matches
}

// Keep HUD text at display resolution. Only scale the 3D scene.
export function initialLevel(quality,slow){
  return quality<0?(slow?0:2):quality
}

export function pixelBudget(level,slow,automatic){
  if(!level&&slow&&automatic)return 415000
  return [795000,1450000,2370000,3690000][level]
}

// Drop quickly when frames are late. Recover more slowly so reallocating
// the render targets doesn't itself create a cycle of missed frames.
export function adjustQuality(level,scale,rate,slow){
  if(rate<49&&level>0)return [rate<32?0:level-1,1]
  const floor=slow?.82:.67
  if(rate<54&&scale>floor)return [level,Math.max(floor,scale*(rate<36?.82:.91))]
  if(rate>58&&scale<1)return [level,Math.min(1,scale+.04)]
  return [level,scale]
}
