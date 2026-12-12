import {createServer} from 'node:http'
import {attachRooms} from './ws.mjs'

// Serve only the simulation. Static files and downloads stay on the game site.
const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  if(req.url==='/healthz'){
    res.writeHead(200,{'Content-Type':'text/plain'})
    return res.end('ASTRA rooms ready')
  }
  res.writeHead(404)
  res.end()
})
attachRooms(server)
server.listen(Number(process.env.PORT||4174),'0.0.0.0',()=>console.log('ASTRA room server ready'))
