import * as T from 'three'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import {asset} from '../assets.js'

// Reuse the station's HDR reflection instead of rendering the entire outpost
// six extra times on every cold start. Regenerate with qa/bake-probe.mjs.
export async function loadReflection() {
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('bake'))return null
  const response=await fetch(asset('/terrain/ridge.bin'))
  if(!response.ok)return null
  const raw=new Uint8Array(await response.arrayBuffer())
  const bytes=raw[0]===31&&raw[1]===139?gunzipSync(raw):raw
  const lut=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat(Math.expm1(i/34)/30))
  const faces=Array.from({length:6},()=>({width:256,height:256,mipmaps:[]}))
  let offset=0
  for(let size=256;size>=8;size>>=1){
    for(const face of faces){
      const data=new Uint16Array(size*size*4)
      for(let j=0;j<data.length;j+=4){
        data[j]=lut[bytes[offset++]]
        data[j+1]=lut[bytes[offset++]]
        data[j+2]=lut[bytes[offset++]]
        data[j+3]=0x3c00
      }
      face.mipmaps.push({data,width:size,height:size})
    }
  }
  if(offset!==bytes.length)return null
  const texture=new T.CompressedCubeTexture(faces,T.RGBAFormat,T.HalfFloatType)
  texture.name='Kestrel Ridge / prefiltered reflection'
  texture.colorSpace=T.LinearSRGBColorSpace
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.isPMREMTexture=true
  texture.needsUpdate=true
  return {texture}
}