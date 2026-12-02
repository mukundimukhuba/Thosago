import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import { resolveBrokerLogo } from './api/_brokerLogo.ts'

const BROKER_BASE = (process.env.BROKER_API_URL || 'http://142.93.68.250').replace(/\/$/, '')

async function serveBrokerLogo(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost')
  const logo = await resolveBrokerLogo({
    company: url.searchParams.get('company') || undefined,
    domain: url.searchParams.get('domain') || undefined,
    asset: url.searchParams.get('asset') || undefined,
  })
  if (!logo) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'Logo not found' }))
    return
  }
  res.statusCode = 200
  res.setHeader('Content-Type', logo.contentType)
  res.setHeader('Cache-Control', 'public, max-age=86400')
  res.setHeader('X-Logo-Source', logo.source)
  res.end(logo.body)
}

function brokerLogoPlugin(): Plugin {
  return {
    name: 'mt5-broker-logo',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/mt5/broker-logo')) return next()
        void serveBrokerLogo(req, res)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/mt5/broker-logo')) return next()
        void serveBrokerLogo(req, res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), brokerLogoPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/mt5': {
        target: BROKER_BASE,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mt5/, ''),
        bypass(req) {
          if (req.url?.startsWith('/api/mt5/broker-logo')) return req.url
        },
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
        target: BROKER_BASE,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mt5/, ''),
        bypass(req) {
          if (req.url?.startsWith('/api/mt5/broker-logo')) return req.url
        },
      },
    },
  },
})
