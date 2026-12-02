import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'

const BROKER_BASE = (process.env.BROKER_API_URL || 'http://142.93.68.250').replace(/\/$/, '')

/** Dev-only logo helper (mirrors api/mt5 broker-logo behavior). */
async function resolveBrokerLogoDev(input: {
  company?: string
  domain?: string
  asset?: string
}): Promise<{ body: Buffer; contentType: string; source: string } | null> {
  const asset = (input.asset || '').trim()
  if (asset) {
    try {
      const r = await fetch(asset, { headers: { Accept: 'image/*' }, redirect: 'follow' })
      if (r.ok) {
        const ctype = r.headers.get('content-type') || 'image/png'
        const body = Buffer.from(await r.arrayBuffer())
        if (body.length >= 64) return { body, contentType: ctype, source: 'brand-asset' }
      }
    } catch {
      /* continue */
    }
  }
  const domain = (input.domain || '').trim().toLowerCase().replace(/^www\./, '')
  if (domain) {
    const root = `https://www.${domain}`
    for (const path of ['/assets/images/ui/brand/favicon.png', '/favicon.png', '/apple-touch-icon.png']) {
      try {
        const r = await fetch(`${root}${path}`, { headers: { Accept: 'image/*' }, redirect: 'follow' })
        if (!r.ok) continue
        const ctype = r.headers.get('content-type') || ''
        if (!ctype.startsWith('image/')) continue
        const body = Buffer.from(await r.arrayBuffer())
        if (body.length >= 64) return { body, contentType: ctype, source: 'site-path' }
      } catch {
        /* next */
      }
    }
  }
  return null
}

async function serveBrokerLogo(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost')
  const logo = await resolveBrokerLogoDev({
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
