import {createServer} from 'node:http'
import {createReadStream,existsSync,statSync} from 'node:fs'
import {join,extname,resolve,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {networkInterfaces} from 'node:os'
import {attachRooms} from './ws.mjs'

const dist=fileURLToPath(new URL('../dist/',import.meta.url))
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.woff':'font/woff',
  '.woff2':'font/woff2','.ogg':'audio/ogg','.webp':'image/webp','.svg':'image/svg+xml',
  '.png':'image/png','.jpg':'image/jpeg','.txt':'text/plain','.md':'text/plain'}
export function gameServer(){
  const server=createServer((req,res)=>{
    const fail=status=>{res.writeHead(status,{'Content-Type':'text/plain'});res.end('Unavailable')}
    if(!['HEAD','GET'].includes(req.method))return fail(405)
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://local/').pathname)
      const full=resolve(dist,'.'+(pathname==='/'?'/index.html':pathname))
      const key=relative(dist,full)
      if(key.startsWith('..')||key.includes(':')||key.startsWith(sep)||!existsSync(full))return fail(404)
      const stat=statSync(full)
      if(!stat.isFile())return fail(404)
      const tag='W/"'+stat.size+'-'+Math.floor(stat.mtimeMs)+'"'
      if(req.headers['if-none-match']===tag){res.writeHead(304);res.end();return}
      res.writeHead(200,{'Content-Type':mime[extname(full)]||'application/octet-stream',
        'Content-Length':stat.size,'Cache-Control':key.startsWith('assets'+sep)?'public,max-age=31536000,immutable':'no-cache',ETag:tag})
      if(req.method==='HEAD'){res.end();return}
      createReadStream(full).on('error',()=>res.destroy()).pipe(res)
    }catch{fail(400)}
  })
  const {hub,close}=attachRooms(server)
  return {server,hub,stop(){close();server.close()}}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(!existsSync(join(dist,'index.html')))throw new Error('Run npm run build once before starting the server.')
  const {server}=gameServer()
  const host=process.env.HOST||'0.0.0.0'
  const port=Number(process.env.PORT??4173)
  server.listen(port,host,()=>{
    console.log('ASTRA | Team Deathmatch')
    console.log('On this computer    http://127.0.0.1:'+server.address().port)
    if(host==='0.0.0.0')for(const values of Object.values(networkInterfaces()))for(const net of values??[]){
      if(!net.internal && net.family==='IPv4')console.log('On this network     http://'+net.address+':'+server.address().port)
    }
    console.log('Keep this window open during play. Press Ctrl+C to quit.')
  })
}
