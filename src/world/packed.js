import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import {asset} from '../assets.js'
import {loadFile} from '../loading.js'

// Servers may already decode a .mesh or .bin transfer. Check the signature
// before inflating and let the browser move large gzip jobs off the UI thread.
export async function packedBytes(path){
  const file=await loadFile(asset(path))
  const magic=new Uint8Array(await file.slice(0,2).arrayBuffer())
  const packed=magic[0]===31&&magic[1]===139
  if(packed&&typeof DecompressionStream!=='undefined'){
    const stream=file.stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const bytes=new Uint8Array(await file.arrayBuffer())
  return packed?gunzipSync(bytes):bytes
}
