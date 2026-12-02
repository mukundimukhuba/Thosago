/**
 * Same-origin proxy to the MT5 REST host so the HTTPS app can call the HTTP API.
 * Base URL from BROKER_API_URL secret, fallback http://142.93.68.250
 *
 * Special path: GET /api/mt5/broker-logo?company=&domain=&asset=
 *
 * Note: helper lives in /lib (not api/_*) — Vercel ignores api/_ files and would
 * crash the whole function on import.
 */
import { resolveBrokerLogo } from '../../lib/brokerLogo'

const DEFAULT_BASE = 'http://142.93.68.250'

function baseUrl() {
  const raw = (process.env.BROKER_API_URL || DEFAULT_BASE).trim().replace(/\/$/, '')
  return raw || DEFAULT_BASE
}

type VercelReq = {
  method?: string
  url?: string
  query?: Record<string, string | string[] | undefined>
  headers?: Record<string, string | string[] | undefined>
}

type Res = {
  status: (code: number) => {
    end: (body?: string | Buffer) => void
    json: (body: unknown) => void
    send: (body: string | Buffer) => void
  }
  setHeader: (k: string, v: string) => void
}

async function readArrayBuffer(res: Response) {
  return Buffer.from(await res.arrayBuffer())
}

function pathFromRequest(req: VercelReq): { pathname: string; searchParams: URLSearchParams } {
  const incoming = new URL(req.url || '/', 'http://localhost')
  let parts = incoming.pathname.replace(/^\/api\/mt5\/?/, '')

  // Vercel catch-all: query.path is string | string[]
  const qPath = req.query?.path
  if ((!parts || parts === '[...path]') && qPath) {
    parts = Array.isArray(qPath) ? qPath.join('/') : String(qPath)
  }

  return { pathname: parts.replace(/^\/+|\/+$/g, ''), searchParams: incoming.searchParams }
}

export default async function handler(req: VercelReq, res: Res) {
  if ((req.method || 'GET').toUpperCase() === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type')
    res.status(204).end()
    return
  }

  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    res.status(405).json({ message: 'Method not allowed' })
    return
  }

  try {
    const { pathname: parts, searchParams } = pathFromRequest(req)

    if (parts === 'broker-logo' || parts.startsWith('broker-logo')) {
      const logo = await resolveBrokerLogo({
        company: searchParams.get('company') || undefined,
        domain: searchParams.get('domain') || undefined,
        asset: searchParams.get('asset') || undefined,
      })
      if (!logo) {
        res.status(404).json({ message: 'Logo not found' })
        return
      }
      res.setHeader('Content-Type', logo.contentType)
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.setHeader('X-Logo-Source', logo.source)
      res.status(200).send(logo.body)
      return
    }

    if (!parts) {
      res.status(400).json({ message: 'Missing MT5 API path' })
      return
    }

    const target = new URL(parts, `${baseUrl()}/`)
    searchParams.forEach((value, key) => {
      if (key !== 'path') target.searchParams.set(key, value)
    })

    const headers: Record<string, string> = { Accept: 'application/json, text/plain, */*' }
    const token = (process.env.BROKER_API_TOKEN || '').trim()
    if (token) headers.Authorization = `Bearer ${token}`

    const upstream = await fetch(target.toString(), { headers })
    const contentType = upstream.headers.get('content-type') || ''

    if (contentType.startsWith('image/')) {
      const body = await readArrayBuffer(upstream)
      res.setHeader('Content-Type', contentType)
      res.setHeader('Cache-Control', 'no-store')
      res.status(upstream.status).send(body)
      return
    }

    const text = await upstream.text()
    res.setHeader('Content-Type', contentType || 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    // Map upstream 201 exception payloads to 4xx so clients don't treat as hard 500s
    const status =
      upstream.status === 201 && text.includes('message') ? 400 : upstream.status
    res.status(status).send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Broker API proxy failed',
      code: 'PROXY_ERROR',
    })
  }
}
