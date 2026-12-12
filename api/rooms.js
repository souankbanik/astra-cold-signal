import {createServer} from 'node:http'
import {attachRooms} from '../server/ws.mjs'

// Vercel owns the listener. A plain GET is a probe, not a game connection.
const server=createServer((req,res)=>{
  res.writeHead(426,{'Upgrade':'websocket','Cache-Control':'no-store'})
  res.end('WebSocket upgrade required')
})
attachRooms(server,['/rooms','/api/rooms'])
export default server
