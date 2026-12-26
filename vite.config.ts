import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import type {Server} from 'node:http'
import {serve} from './src/server.ts'

// In development Vite hosts the game server too, with rooms kept in memory unless VYAPAAR_DB names a file.
export default defineConfig({
  build:{chunkSizeWarningLimit:1600},
  server:{port:3000},
  plugins:[react(),{name:'table',configureServer(server){if(server.httpServer)serve(server.httpServer as Server,process.env.VYAPAAR_DB)}}]
})
