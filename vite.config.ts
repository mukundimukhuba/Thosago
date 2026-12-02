import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'

const BROKER_BASE = (process.env.BROKER_API_URL || 'http://142.93.68.250').replace(/\/$/, '')

async function serveBrokerLogo(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost')
  const company = (url.searchParams.get('company') || '').trim()
  const domainParam = (url.searchParams.get('domain') || '').trim().toLowerCase()
  if (!company && !domainParam) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'company or domain required' }))
    return
  }

  const tries: string[] = []
  if (company) {
    const q = encodeURIComponent(company)
    tries.push(
      `${BROKER_BASE}/Logo?company=${q}`,
      `${BROKER_BASE}/CompanyLogo?company=${q}`,
      `${BROKER_BASE}/BrokerLogo?company=${q}`,
      `${BROKER_BASE}/logo?company=${q}`,
    )
  }

  for (const target of tries) {
    try {
      const upstream = await fetch(target, {
        headers: { Accept: 'image/*,application/octet-stream,*/*' },
      })
      if (!upstream.ok) continue
      const ctype = upstream.headers.get('content-type') || ''
      if (!ctype.startsWith('image/') && !ctype.includes('octet-stream')) continue
      const buf = Buffer.from(await upstream.arrayBuffer())
      if (buf.length < 32) continue
      res.statusCode = 200
      res.setHeader('Content-Type', ctype.startsWith('image/') ? ctype : 'image/png')
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.end(buf)
      return
    } catch {
      /* next */
    }
  }

  const domain =
    domainParam ||
    company
      .toLowerCase()
      .replace(/\(.*?\)/g, ' ')
      .replace(/[^a-z0-9\s.-]/g, ' ')
      .trim()
      .split(/\s+/)[0]

  if (!domain) {
    res.statusCode = 404
    res.end()
    return
  }

  const host = domain.includes('.') ? domain : `${domain}.com`
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
  try {
    const upstream = await fetch(favicon, { headers: { Accept: 'image/*' } })
    if (!upstream.ok) {
      res.statusCode = 404
      res.end()
      return
    }
    const buf = Buffer.from(await upstream.arrayBuffer())
    res.statusCode = 200
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png')
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.setHeader('X-Logo-Source', 'favicon-fallback')
    res.end(buf)
  } catch {
    res.statusCode = 502
    res.end()
  }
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

// https://vite.dev/config/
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
