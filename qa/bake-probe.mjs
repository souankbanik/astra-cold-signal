// Run against the dev server after changing Kestrel Ridge or the sky.
// Save the actual six-sided prefiltered HDR reflection in a tiny log encoding.
import {check} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

export function packProbe(raw,sizes){
  const packed=Buffer.alloc(raw.length/4*3)
  let start=0,k=0
  for(const n of sizes){
    for(let i=0;i<6;i++){
      // Cube texture coordinates in Three invert X for loaded files.
      const face=i<2?1-i:i
      for(let y=0;y<n;y++)for(let x=n-1;x>=0;x--){
        const pixel=(start+(face*n+y)*n+x)*4
        for(let j=0;j<3;j++)packed[k++]=Math.min(255,Math.round(Math.log1p(Math.max(0,raw[pixel+j])*30)*34))
      }
    }
    start+=n*n*6
  }
  if(k!==packed.length)throw Error('Unexpected probe dimensions')
  const encoded=gzipSync(packed,{level:9,mtime:0})
  console.log('Reflection',sizes,encoded.length,'bytes')
  writeFileSync('public/terrain/'+(process.argv.includes('--hangar')?'hangar':'ridge')+'.bin',encoded)
}
if(process.argv.includes('--bake')||process.argv.includes('--hangar')){
  const hangar=process.argv.includes('--hangar')
  await check(hangar?'/qa/viewmodel/catalog.html':'/?review&bake',async page=>{
    if(hangar){
      await page.waitForFunction(()=>window.atlas)
      await page.evaluate(async()=>{
        const T=await import('/node_modules/three/build/three.module.js')
        const {environment}=await import('/src/staging/stage.js')
        const renderer=new T.WebGLRenderer()
        const pmrem=new T.PMREMGenerator(renderer)
        const reflections=pmrem.fromEquirectangular(environment())
        window.review={freeze(){},gfx:{renderer,reflections}}
      })
    }else{
    await page.waitForFunction(()=>window.review)
    await page.evaluate(()=>{review.setSeed(3);review.settings.quality=0})
    await page.click('#deploy')
    await page.waitForFunction(()=>review.state==='playing',null,{timeout:60000})
    }
    const result=await page.evaluate(()=>{
      review.freeze()
      const {renderer:r,reflections:a}=review.gfx
      const gl=r.getContext(),sizes=a.texture.mipmaps.map(m=>m.width)
      let data=''
      for(const [lod,n] of sizes.entries())for(let face=0;face<6;face++){
        r.setRenderTarget(a,face,lod)
        const values=new Float32Array(n*n*4)
        gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,values)
        if(gl.getError())throw Error('Reading the HDR cube requires floating point colour buffers')
        const bytes=new Uint8Array(values.buffer)
        for(let j=0;j<bytes.length;j+=8192)data+=String.fromCharCode(...bytes.subarray(j,j+8192))
      }
      r.setRenderTarget(null)
      return {sizes,data:btoa(data)}
    })
    const raw=Buffer.from(result.data,'base64')
    packProbe(new Float32Array(raw.buffer,raw.byteOffset,raw.length/4),result.sizes)
  })
}