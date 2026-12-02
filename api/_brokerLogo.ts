/**
 * Shared broker-logo resolver for Vercel (/api/mt5) and Vite middleware.
 * Prefer real brand assets; never return generic Google placeholder favicons.
 */

const DEFAULT_BASE = 'http://142.93.68.250'

function baseUrl() {
  const raw = (process.env.BROKER_API_URL || DEFAULT_BASE).trim().replace(/\/$/, '')
  return raw || DEFAULT_BASE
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
    // Reject tiny generic placeholders (~hundreds of bytes Google default globes)
    if (body.length < 400 && ctype.includes('png')) return null
    return {
      body,
      contentType: ctype.startsWith('image/') || ctype.includes('svg') ? ctype : 'image/png',
    }
  } catch {
    return null
  }
}

function absolutize(base: string, href: string) {
  try {
    return new URL(href, base).toString()
  } catch {
    return null
  }
}

function extractSiteIcons(html: string, pageUrl: string): string[] {
  const urls: string[] = []
  const push = (href: string | undefined) => {
    if (!href) return
    const abs = absolutize(pageUrl, href.trim())
    if (abs) urls.push(abs)
  }

  for (const m of html.matchAll(
    /<link[^>]+rel=["'][^"']*(?:icon|apple-touch-icon)[^"']*["'][^>]*>/gi,
  )) {
    const tag = m[0]
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1]
    push(href)
  }
  for (const m of html.matchAll(
    /<meta[^>]+property=["']og:image["'][^>]*>/gi,
  )) {
    const tag = m[0]
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1]
    push(content)
  }
  for (const m of html.matchAll(
    /assets\/images\/ui\/brand\/[a-z0-9._-]+\.(?:png|jpg|jpeg|svg|webp)/gi,
  )) {
    push(`/${m[0]}`)
  }
  return [...new Set(urls)]
}

export async function resolveBrokerLogo(input: {
  company?: string
  domain?: string
  asset?: string
}): Promise<{ body: Buffer; contentType: string; source: string } | null> {
  const company = (input.company || '').trim()
  const domainParam = (input.domain || '').trim().toLowerCase()
  const asset = (input.asset || '').trim()

  // 1) Explicit brand asset (known mapping)
  if (asset) {
    const img = await fetchImage(asset)
    if (img) return { ...img, source: 'brand-asset' }
  }

  // 2) Upstream broker API logo endpoints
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

  // 3) Scrape broker website for real icons
  const host = domainParam.includes('.')
    ? domainParam
    : domainParam
      ? `${domainParam}.com`
      : ''
  if (host) {
    const home = `https://www.${host.replace(/^www\./, '')}/`
    try {
      const page = await fetch(home, {
        headers: { Accept: 'text/html', 'User-Agent': 'CyberPulseLogoBot/1.0' },
        redirect: 'follow',
      })
      if (page.ok) {
        const html = await page.text()
        const icons = extractSiteIcons(html, page.url || home)
        for (const icon of icons) {
          const img = await fetchImage(icon)
          if (img) return { ...img, source: 'site-icon' }
        }
      }
    } catch {
      /* fall through */
    }

    // Direct common brand paths on that host
    const root = `https://www.${host.replace(/^www\./, '')}`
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
