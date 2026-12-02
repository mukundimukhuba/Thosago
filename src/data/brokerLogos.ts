const LOGO_API = '/api/mt5/broker-logo'

/** Known company → website domain for logo resolution when Search has no logo field. */
const DOMAIN_RULES: Array<[RegExp, string]> = [
  [/\brcg\s*markets\b/i, 'rcgmarkets.com'],
  [/\bexness\b/i, 'exness.com'],
  [/\bic[\s.-]?markets\b/i, 'icmarkets.com'],
  [/\binternational capital markets\b/i, 'icmarkets.com'],
  [/\bpepperstone\b/i, 'pepperstone.com'],
  [/\bftmo\b/i, 'ftmo.com'],
  [/\bfbs\b/i, 'fbs.com'],
  [/\bxm\b/i, 'xm.com'],
  [/\boanda\b/i, 'oanda.com'],
  [/\bava\s?trade\b/i, 'avatrade.com'],
  [/\btickmill\b/i, 'tickmill.com'],
  [/\bhfm\b|\bhotforex\b/i, 'hfm.com'],
  [/\brobok\b/i, 'roboforex.com'],
  [/\balpari\b/i, 'alpari.com'],
  [/\badmirals?\b/i, 'admiralmarkets.com'],
  [/\bfxtm\b|\bforextime\b/i, 'forextime.com'],
  [/\beightcap\b/i, 'eightcap.com'],
  [/\bblackbull\b/i, 'blackbull.com'],
  [/\bderiv\b/i, 'deriv.com'],
  [/\bvantage\b/i, 'vantagemarkets.com'],
  [/\bfusion\b/i, 'fusionmarkets.com'],
]

/** Optional direct brand asset URLs (preferred over scraping). */
const DIRECT_LOGO_RULES: Array<[RegExp, string]> = [
  [/\brcg\s*markets\b/i, 'https://www.rcgmarkets.com/assets/images/ui/brand/favicon.png'],
]

const LEGAL_STOP =
  /\b(pty|ltd|limited|llc|inc|corp|corporation|plc|sa|ag|gmbh|s\.?r\.?o\.?|markets?|group|capital|financial|forex|fx|trading|broker|brokers)\b/gi

export function guessBrokerDomain(companyName: string): string | null {
  const name = companyName.trim()
  if (!name) return null
  for (const [re, domain] of DOMAIN_RULES) {
    if (re.test(name)) return domain
  }

  const cleaned = name
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .replace(LEGAL_STOP, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const words = cleaned.split(' ').filter((w) => w.length >= 2)
  if (words.length >= 2) {
    return `${words.map((w) => w.toLowerCase()).join('')}.com`
  }
  if (words.length === 1 && words[0].length >= 4) {
    return `${words[0].toLowerCase()}.com`
  }
  return null
}

export function knownBrokerLogoAsset(companyName: string): string | null {
  for (const [re, url] of DIRECT_LOGO_RULES) {
    if (re.test(companyName)) return url
  }
  return null
}

/**
 * Same-origin logo URL via MT5 proxy (`/api/mt5/broker-logo`).
 * Upstream broker host + brand site assets; letter fallback in UI if 404 (no generic favicon).
 */
export function brokerLogoUrl(companyName: string, apiLogo?: string | null): string | null {
  const raw = (apiLogo || '').trim()
  if (raw) {
    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw
    if (raw.startsWith('/')) return `/api/mt5${raw}`
    return `/api/mt5/${raw.replace(/^\//, '')}`
  }
  const company = companyName.trim()
  if (!company) return null
  const params = new URLSearchParams({ company })
  const domain = guessBrokerDomain(company)
  if (domain) params.set('domain', domain)
  const asset = knownBrokerLogoAsset(company)
  if (asset) params.set('asset', asset)
  return `${LOGO_API}?${params.toString()}`
}
