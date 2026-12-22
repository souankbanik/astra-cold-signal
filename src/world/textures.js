import {Texture} from 'three'
import {asset} from '../assets.js'
import {loadFile,pending} from '../loading.js'

// Share decoded image data between the menu and game, but keep separate
// texture settings and lifetimes in the two WebGL renderers.
const images=new Map()
async function decode(path){
  const file=await loadFile(asset(path))
  const image=new Image()
  const url=URL.createObjectURL(file)
  try{
    image.src=url
    await image.decode()
    return image
  }finally{URL.revokeObjectURL(url)}
}
export function requestTexture(path,jobs,onLoad){
  const key=asset(path)
  if(!images.has(key)){
    const task=decode(path).catch(error=>{images.delete(key);throw error})
    images.set(key,task)
  }
  const texture=new Texture()
  jobs.push(pending(images.get(key).then(image=>{
    texture.image=image
    texture.needsUpdate=true
    onLoad?.(texture)
  })))
  return texture
}
export async function textureFile(path){
  const jobs=[]
  const texture=requestTexture(path,jobs)
  await jobs[0]
  return texture
}
