/**
 * Same-origin proxy to the MT5 REST host (BROKER_API_URL, default http://142.93.68.250).
 * Self-contained (no local imports) so Vercel serverless always loads.
 *
 * Special: GET /api/mt5/broker-logo?company=&domain=&asset=
 */
export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
}

const DEFAULT_BASE = 'http://142.93.68.250'

/** Prefer BROKER_API_URL; also accept broker_url / BROKER_URL aliases. */
function baseUrl() {
  for (const name of ['BROKER_API_URL', 'broker_url', 'BROKER_URL', 'MT5_API_URL']) {
    const raw = (process.env[name] || '').trim().replace(/\/$/, '')
    if (raw) return raw
  }
  return DEFAULT_BASE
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

async function fetchImage(url: string): Promise<{ body: Buffer; contentType: string } | null> {
  try {
    const upstream = await fetch(url, {
      headers: {
        Accept: 'image/*,application/octet-stream,*/*',
        'User-Agent': 'CyberPulseLogoBot/1.0',
      },
      redirect: 'follow',
    })
    if (!upstream.ok) return null
    const ctype = upstream.headers.get('content-type') || ''
    if (!ctype.startsWith('image/') && !ctype.includes('octet-stream') && !ctype.includes('svg')) {
      return null
    }
    const body = Buffer.from(await upstream.arrayBuffer())
    if (body.length < 64) return null
    if (body.length < 400 && ctype.includes('png')) return null
    return {
      body,
      contentType: ctype.startsWith('image/') || ctype.includes('svg') ? ctype : 'image/png',
    }
  } catch {
    return null
  }
}

function absolutize(pageUrl: string, href: string) {
  try {
    return new URL(href, pageUrl).toString()
  } catch {
    return null
  }
}

function extractSiteIcons(html: string, pageUrl: string): string[] {
  const urls: string[] = []
  const push = (href?: string) => {
    if (!href) return
    const abs = absolutize(pageUrl, href.trim())
    if (abs) urls.push(abs)
  }
  for (const m of html.matchAll(/<link[^>]+rel=["'][^"']*(?:icon|apple-touch-icon)[^"']*["'][^>]*>/gi)) {
    push(m[0].match(/href=["']([^"']+)["']/i)?.[1])
  }
  for (const m of html.matchAll(/<meta[^>]+property=["']og:image["'][^>]*>/gi)) {
    push(m[0].match(/content=["']([^"']+)["']/i)?.[1])
  }
  for (const m of html.matchAll(/assets\/images\/ui\/brand\/[a-z0-9._-]+\.(?:png|jpg|jpeg|svg|webp)/gi)) {
    push(`/${m[0]}`)
  }
  return [...new Set(urls)]
}

async function resolveBrokerLogo(input: {
  company?: string
  domain?: string
  asset?: string
}): Promise<{ body: Buffer; contentType: string; source: string } | null> {
  const company = (input.company || '').trim()
  const domainParam = (input.domain || '').trim().toLowerCase()
  const asset = (input.asset || '').trim()

  if (asset) {
    const img = await fetchImage(asset)
    if (img) return { ...img, source: 'brand-asset' }
  }

  const base = baseUrl()
  if (company) {
    const q = encodeURIComponent(company)
    for (const url of [
      `${base}/Logo?company=${q}`,
      `${base}/CompanyLogo?company=${q}`,
      `${base}/BrokerLogo?company=${q}`,
      `${base}/logo?company=${q}`,
    ]) {
      const img = await fetchImage(url)
      if (img) return { ...img, source: 'broker-api' }
    }
  }

  const host = domainParam.includes('.')
    ? domainParam
    : domainParam
      ? `${domainParam}.com`
      : ''
  if (host) {
    const rootHost = host.replace(/^www\./, '')
    const home = `https://www.${rootHost}/`
    try {
      const page = await fetch(home, {
        headers: { Accept: 'text/html', 'User-Agent': 'CyberPulseLogoBot/1.0' },
        redirect: 'follow',
      })
      if (page.ok) {
        const html = await page.text()
        for (const icon of extractSiteIcons(html, page.url || home)) {
          const img = await fetchImage(icon)
          if (img) return { ...img, source: 'site-icon' }
        }
      }
    } catch {
      /* continue */
    }
    const root = `https://www.${rootHost}`
    for (const path of [
      '/assets/images/ui/brand/favicon.png',
      '/assets/images/ui/brand/logo.png',
      '/favicon.png',
      '/apple-touch-icon.png',
    ]) {
      const img = await fetchImage(`${root}${path}`)
      if (img) return { ...img, source: 'site-path' }
    }
  }

  return null
}

function pathFromRequest(req: VercelReq): { pathname: string; searchParams: URLSearchParams } {
  const incoming = new URL(req.url || '/', 'http://localhost')
  let parts = incoming.pathname.replace(/^\/api\/mt5\/?/, '')

  const qPath = req.query?.path
  if ((!parts || parts.includes('[...')) && qPath) {
    parts = Array.isArray(qPath) ? qPath.join('/') : String(qPath)
  }

  return { pathname: parts.replace(/^\/+|\/+$/g, ''), searchParams: incoming.searchParams }
}

export default async function handler(req: VercelReq, res: Res) {
  try {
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

    const { pathname: parts, searchParams } = pathFromRequest(req)

    if (parts === 'broker-logo' || parts.startsWith('broker-logo/')) {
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
      const body = Buffer.from(await upstream.arrayBuffer())
      res.setHeader('Content-Type', contentType)
      res.setHeader('Cache-Control', 'no-store')
      res.status(upstream.status).send(body)
      return
    }

    const text = await upstream.text()
    res.setHeader('Content-Type', contentType || 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    const status = upstream.status === 201 && text.includes('message') ? 400 : upstream.status
    res.status(status).send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Broker API proxy failed',
      code: 'PROXY_ERROR',
    })
  }
}
