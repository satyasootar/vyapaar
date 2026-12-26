import {defineConfig} from 'vite'
import {serve} from './src/server.ts'
export default defineConfig({plugins:[{name:'table',configureServer(server){
  if(server.httpServer)serve(server.httpServer)
},configurePreviewServer(server){if(server.httpServer)serve(server.httpServer)}}]})
