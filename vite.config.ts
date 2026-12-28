import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Server } from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createRelay, infoResponse } from './server/relay.ts'

/** 개발 서버에서도 휴대폰 리모컨이 작동하도록 중계 서버를 붙입니다. */
const remoteShutter = (): Plugin => ({
  name: 'remote-shutter',
  configureServer(server) {
    const http = server.httpServer as Server | null
    if (!http) return
    const relay = createRelay()
    http.on('upgrade', relay.upgrade)
    http.on('close', relay.close)
    server.middlewares.use('/api/info', (req, res) => {
      res.setHeader('content-type', 'application/json')
      res.end(infoResponse(req, http))
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    tailwindcss(),
    remoteShutter(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon-192.png'],
      manifest: {
        name: '우리반 사진관',
        short_name: '우리반 사진관',
        description: '교실에서 즐기는 셀프 사진관 놀이',
        lang: 'ko',
        display: 'fullscreen',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/ws/],
      },
    }),
  ],
})
