/**
 * Same-origin proxy to the MT5 REST host so the HTTPS app can call the HTTP API.
 * Base URL from BROKER_API_URL secret, fallback http://142.93.68.250
 */
const DEFAULT_BASE = 'http://142.93.68.250'

function baseUrl() {
  const raw = (process.env.BROKER_API_URL || DEFAULT_BASE).trim().replace(/\/$/, '')
  return raw || DEFAULT_BASE
}

export default async function handler(
  req: { method?: string; url?: string; headers?: Record<string, string | string[] | undefined> },
  res: {
    status: (code: number) => { end: (body?: string) => void; json: (body: unknown) => void; send: (body: string) => void }
    setHeader: (k: string, v: string) => void
  },
) {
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
    const incoming = new URL(req.url || '/', 'http://localhost')
    const parts = incoming.pathname.replace(/^\/api\/mt5\/?/, '')
    const target = new URL(parts || '', `${baseUrl()}/`)
    incoming.searchParams.forEach((value, key) => {
      if (key !== 'path') target.searchParams.set(key, value)
    })

    const headers: Record<string, string> = { Accept: 'application/json, text/plain, */*' }
    const token = (process.env.BROKER_API_TOKEN || '').trim()
    if (token) headers.Authorization = `Bearer ${token}`

    const upstream = await fetch(target.toString(), { headers })
    const text = await upstream.text()
    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8'
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 'no-store')
    res.status(upstream.status).send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Broker API proxy failed',
      code: 'PROXY_ERROR',
    })
  }
}
