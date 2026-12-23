/**
 * Packaged offline edition. Embed local compressed content without a service
 * worker, filesystem requests, an install or a running server. The document
 * owns all Blob URLs, so unloading it also releases its content.
 */
import {deliveryFile,deliveryPath} from './delivery-textures.mjs'
import { build } from 'vite'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {join,extname,relative} from 'node:path'
const root=process.cwd()
const result=await build({
  configFile:false,
  build:{
    target:'es2022',write:false,copyPublicDir:false,assetsInlineLimit:2000000,
    cssCodeSplit:false, modulePreload:false,chunkSizeWarningLimit:1100,
    rolldownOptions:{output:{codeSplitting:false}}
  },
  logLevel:'warn'
})
const {output}=Array.isArray(result)?result[0]:result
const loaded = name=>output.find(asset=>asset.fileName.endsWith(name))
if(output.filter(o=>o.type==='chunk').length!==1)throw Error('Expected a single inline code bundle')
const js=output.find(o=>o.type==='chunk').code
const css=loaded('.css').source
let html=String(loaded('index.html').source)
html=html.replace(/<script[^>]*\bsrc=[^>]*><\/script>/gi,'').replace(/<link[^>]*\brel="(?:stylesheet|preload|modulepreload|icon|manifest)"[^>]*>/gi,'')
const typeMap={'.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.ogg':'audio/ogg','.mesh':'application/octet-stream','.bin':'application/octet-stream','.svg':'image/svg+xml'}
const assets={}
const dir=join(root,'public')
for(const file of await readdir(dir,{recursive:true,withFileTypes:true})){
  const full=join(file.parentPath,file.name)
  const ext=extname(full).toLowerCase()
  if(!file.isFile()||!(ext in typeMap))continue
  const key='/'+relative(dir,full).split('\\').join('/')
  if(key.startsWith('/night/'))continue
  const outputKey='/'+deliveryPath(key.slice(1))
  assets[outputKey]=[typeMap[extname(outputKey)],(await deliveryFile(key.slice(1))).toString('base64')]
}
function dataUri(name){
 const [type,b64]=assets[name]
 delete assets[name]
 return 'data:'+type+';base64,'+b64
}
const style=String(css).replaceAll('/art/kestrel-hold.webp',()=>dataUri('/art/kestrel-hold.webp'))
html=html.replace('src="/art/cold-signal.webp"',()=>'src="'+dataUri('/art/cold-signal.webp')+'"')
if(/url\(["']?\/assets\//.test(style))throw Error('Unresolved CSS URL')
html=html.replace('</head>',()=>'<link rel="icon" href="'+dataUri('/art/mark.svg')+'"><style>'+style+'</style></head>')
const boot=`
window.ASTRA_ASSETS=Object.create(null)
for(const [name,entry] of Object.entries(${JSON.stringify(assets)})) {
  // Defer each decode until the corresponding asset is first needed.
  Object.defineProperty(window.ASTRA_ASSETS,name,{configurable:true,enumerable:true,get(){
    const [mime,b64]=entry
    let bytes
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(b64)
    else{
      const bin=atob(b64)
      bytes=new Uint8Array(bin.length)
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
    }
    const value=URL.createObjectURL(new Blob([bytes],{type:mime}))
    Object.defineProperty(window.ASTRA_ASSETS,name,{value,enumerable:true})
    return value
  }})
}
`
const escape=script=>script.replaceAll('</script','<\\/script')
html=html.replace('</body>',()=>'<script>'+escape(boot)+'</script>\n<script type="module">'+escape(js)+'</script></body>')
const notices=await readFile('public/NOTICES.txt','utf8').catch(()=>null)
if(notices)html=html.replace('</body>',()=>'<script type="text/plain" id="third-party-notices">'+escape(notices)+'</script></body>')
await mkdir('release',{recursive:true})
const dest='release/ASTRA - Cold Signal.html'
await writeFile(dest,html)
console.log('Offline document:',dest,Math.round(Buffer.byteLength(html)/1024/1024*10)/10+' MiB',Object.keys(assets).length,'blobs')
