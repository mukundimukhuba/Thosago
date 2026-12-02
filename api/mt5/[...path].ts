/**
 * Same-origin proxy to the MT5 REST host so the HTTPS app can call the HTTP API.
 * Base URL from BROKER_API_URL secret, fallback http://142.93.68.250
 *
 * Special path: GET /api/mt5/broker-logo?company=&domain=
 * Tries upstream logo endpoints on the broker host, then company favicon.
 */
const DEFAULT_BASE = 'http://142.93.68.250'

function baseUrl() {
  const raw = (process.env.BROKER_API_URL || DEFAULT_BASE).trim().replace(/\/$/, '')
  return raw || DEFAULT_BASE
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
  const buf = Buffer.from(await res.arrayBuffer())
  return buf
}

async function handleBrokerLogo(
  incoming: URL,
  res: Res,
) {
  const company = (incoming.searchParams.get('company') || '').trim()
  const domainParam = (incoming.searchParams.get('domain') || '').trim().toLowerCase()
  if (!company && !domainParam) {
    res.status(400).json({ message: 'company or domain required' })
    return
  }

  const base = baseUrl()
  const tries: string[] = []
  if (company) {
    const q = encodeURIComponent(company)
    tries.push(
      `${base}/Logo?company=${q}`,
      `${base}/CompanyLogo?company=${q}`,
      `${base}/BrokerLogo?company=${q}`,
      `${base}/logo?company=${q}`,
    )
  }

  for (const url of tries) {
    try {
      const upstream = await fetch(url, {
        headers: { Accept: 'image/*,application/octet-stream,*/*' },
      })
      if (!upstream.ok) continue
      const ctype = upstream.headers.get('content-type') || ''
      if (!ctype.startsWith('image/') && !ctype.includes('octet-stream')) continue
      const body = await readArrayBuffer(upstream)
      if (body.length < 32) continue
      res.setHeader('Content-Type', ctype.startsWith('image/') ? ctype : 'image/png')
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.status(200).send(body)
      return
    } catch {
      /* try next */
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
    res.status(404).json({ message: 'Logo not found' })
    return
  }

  const host = domain.includes('.') ? domain : `${domain}.com`
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
  try {
    const upstream = await fetch(favicon, { headers: { Accept: 'image/*' } })
    if (!upstream.ok) {
      res.status(404).json({ message: 'Logo not found' })
      return
    }
    const body = await readArrayBuffer(upstream)
    const ctype = upstream.headers.get('content-type') || 'image/png'
    res.setHeader('Content-Type', ctype)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.setHeader('X-Logo-Source', 'favicon-fallback')
    res.status(200).send(body)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Logo fetch failed',
    })
  }
}

export default async function handler(
  req: { method?: string; url?: string; headers?: Record<string, string | string[] | undefined> },
  res: Res,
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

    if (parts === 'broker-logo' || parts.startsWith('broker-logo')) {
      await handleBrokerLogo(incoming, res)
      return
    }

    const target = new URL(parts || '', `${baseUrl()}/`)
    incoming.searchParams.forEach((value, key) => {
      if (key !== 'path') target.searchParams.set(key, value)
    })

    const headers: Record<string, string> = { Accept: 'application/json, text/plain, */*' }
    const token = (process.env.BROKER_API_TOKEN || '').trim()
    if (token) headers.Authorization = `Bearer ${token}`

    const upstream = await fetch(target.toString(), { headers })
    const contentType = upstream.headers.get('content-type') || ''

    // Pass binary through for unexpected image responses (e.g. future logo fields)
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
    res.status(upstream.status).send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Broker API proxy failed',
      code: 'PROXY_ERROR',
    })
  }
}
