import {readFile,writeFile,unlink} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import sharp from 'sharp'

// The authoring maps stay intact. Reduce bandwidth and GPU memory for the
// shipped game only. The terrain alpha channel is an independent height
// field, so resample it independently of the three material channels.
const sizes={
  'terrain/weather.png':1024,
  'terrain/slab-nrh.png':768,
  'terrain/snow-nrh.png':768,
  'opposition/korva-base.webp':1024,
  'opposition/korva-detail.webp':800,
  'opposition/korva-surface.webp':800,
  'outpost/concrete_wall_009_arm_1k.jpg':768,
  'outpost/concrete_wall_009_nor_gl_1k.jpg':768,
  'outpost/concrete_wall_009_diff_1k.jpg':896,
  'outpost/snow_02_diff_1k.jpg':768,
  'outpost/snow_02_nor_gl_1k.jpg':768
}
// The three data textures contain independent channels, including height
// in alpha. Lossless WebP transfers fewer bytes at identical channel values.
export const deliveryPath=path=>sizes[path]&&path.endsWith('.png')?path.slice(0,-4)+'.webp':path
export async function deliveryFile(path){
  const size=sizes[path]
  const src=join('public',path)
  if(!size)return readFile(src)
  const bytes=await readFile(src)
  if(path.endsWith('.png')){
    const [color,alpha]=await Promise.all([
      sharp(bytes).removeAlpha().resize(size).raw().toBuffer(),
      sharp(bytes).extractChannel(3).resize(size).raw().toBuffer()
    ])
    const pixels=await sharp(color,{raw:{width:size,height:size,channels:3}})
      .joinChannel(alpha,{raw:{width:size,height:size,channels:1}}).raw().toBuffer()
    const data=await sharp(pixels,{raw:{width:size,height:size,channels:4}})
      .webp({lossless:true,effort:3}).toBuffer()
    const decoded=await sharp(data).ensureAlpha().raw().toBuffer()
    if(!decoded.equals(pixels))throw Error('Terrain channels changed in '+path)
    return data
  }
  const image=sharp(bytes).resize(size)
  if(path.endsWith('.webp'))return image.webp({quality:88,smartSubsample:true}).toBuffer()
  return image.jpeg({quality:89,chromaSubsampling:'4:4:4'}).toBuffer()
}

export function deliveryTextures(){
  return {
    name:'astra-delivery-textures',apply:'build',
    async writeBundle({dir}){
      const root=dir||'dist'
      await Promise.all(Object.keys(sizes).map(async path=>{
        const data=await deliveryFile(path)
        const name=deliveryPath(path)
        await writeFile(join(root,name),data)
        if(name!==path&&resolve(root)===resolve('dist'))await unlink(join(root,path))
      }))
    }
  }
}