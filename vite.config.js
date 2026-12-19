import {deliveryTextures} from './tools/delivery-textures.mjs'
import {defineConfig} from 'vite'
import {attachRooms} from './server/ws.mjs'
const serveRooms=server=>{if(server.httpServer)attachRooms(server.httpServer)}
export default defineConfig({
  base:'./',
  define:{'import.meta.env.ASTRA_VERCEL':JSON.stringify(process.env.VERCEL==='1')},
  plugins:[deliveryTextures(),{name:'astra-rooms',configureServer:serveRooms,configurePreviewServer:serveRooms}],
  server:{
    // The map and atlas authoring tools write large binaries during playtests.
    // Keep that from resetting an active mission.
    hmr:false,
    watch:{ignored:['**/art/**','**/tools/**','**/qa/review/**','**/qa/**/*.png','**/qa/**/*.jpg']},
  },
  build:{
    target:'es2022',
    chunkSizeWarningLimit:825,
    rolldownOptions:{output:{codeSplitting:{groups:[{name:'engine',test:/node_modules[\\/]three/}]}}},
  },
})
