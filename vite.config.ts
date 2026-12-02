import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import { analyzeChartWithOpenAI } from './lib/openaiStrategy.ts'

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

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function serveStrategyChart(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase()
  if (method === 'OPTIONS') {
    res.statusCode = 204
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.end()
    return
  }
  if (method === 'GET') {
    const { openAiKeyConfigured } = await import('./lib/openaiStrategy.ts')
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.end(
      JSON.stringify({
        configured: openAiKeyConfigured(),
        provider: 'openai',
        model: (process.env.OPENAI_STRATEGY_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini',
      }),
    )
    return
  }
  if (method !== 'POST') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'Method not allowed', code: 'METHOD' }))
    return
  }
  try {
    const raw = await readRequestBody(req)
    const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    const signal = await analyzeChartWithOpenAI({
      chartDataUrl: typeof body.chartDataUrl === 'string' ? body.chartDataUrl : null,
      fileName: typeof body.fileName === 'string' ? body.fileName : null,
      preferredSymbol: typeof body.preferredSymbol === 'string' ? body.preferredSymbol : null,
      ocrText: typeof body.ocrText === 'string' ? body.ocrText : null,
    })
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify({ ...signal, source: 'openai', provider: 'openai' }))
  } catch (err) {
    const e = err as Error & { code?: string; status?: number; detail?: string }
    res.statusCode = e.status || 502
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        message: e.message || 'Strategy failed',
        code: e.code || 'STRATEGY_ERROR',
        detail: e.detail,
      }),
    )
  }
}

function strategyPlugin(): Plugin {
  return {
    name: 'openai-strategy-chart',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/api/strategy/chart') return next()
        void serveStrategyChart(req, res)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/api/strategy/chart') return next()
        void serveStrategyChart(req, res)
      })
    },
  }
}

async function serveSupabaseHealth(_req: IncomingMessage, res: ServerResponse) {
  const env = {
    SUPABASE_URL: Boolean((process.env.SUPABASE_URL || '').trim()),
    SUPABASE_ANON_KEY: Boolean((process.env.SUPABASE_ANON_KEY || '').trim()),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || '').trim(),
    ),
  }
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '')
  const anon = (process.env.SUPABASE_ANON_KEY || '').trim()
  let rest: { ok: boolean; status?: number; error?: string } = { ok: false }
  if (url && anon) {
    try {
      const upstream = await fetch(`${url}/rest/v1/`, {
        headers: { apikey: anon, Authorization: `Bearer ${anon}`, Accept: 'application/json' },
      })
      rest = { ok: upstream.status > 0 && upstream.status < 500, status: upstream.status }
    } catch (err) {
      rest = { ok: false, error: err instanceof Error ? err.message : 'unreachable' }
    }
  } else {
    rest = { ok: false, error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY' }
  }
  const connected = env.SUPABASE_URL && env.SUPABASE_ANON_KEY && rest.ok
  res.statusCode = connected ? 200 : 503
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ connected, provider: 'supabase', env, rest }))
}

function supabaseHealthPlugin(): Plugin {
  return {
    name: 'supabase-health',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/supabase/health') return next()
        void serveSupabaseHealth(req, res)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/supabase/health') return next()
        void serveSupabaseHealth(req, res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), brokerLogoPlugin(), strategyPlugin(), supabaseHealthPlugin()],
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
