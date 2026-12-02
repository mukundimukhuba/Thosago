import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/mt5': {
        target: process.env.BROKER_API_URL || 'http://142.93.68.250',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mt5/, ''),
        configure: (proxy) => {
          const token = process.env.BROKER_API_TOKEN
          if (token) {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${token}`)
            })
          }
        },
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy: {
      '/api/mt5': {
        target: process.env.BROKER_API_URL || 'http://142.93.68.250',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mt5/, ''),
      },
    },
  },
})
