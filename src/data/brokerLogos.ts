const LOGO_API = '/api/mt5/broker-logo'

/** Known company → website domain for logo resolution when Search has no logo field. */
const DOMAIN_RULES: Array<[RegExp, string]> = [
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

export function guessBrokerDomain(companyName: string): string | null {
  const name = companyName.trim()
  if (!name) return null
  for (const [re, domain] of DOMAIN_RULES) {
    if (re.test(name)) return domain
  }
  const cleaned = name.replace(/\(.*?\)/g, ' ').replace(/[^A-Za-z0-9\s]/g, ' ').trim()
  const first = cleaned.split(/\s+/)[0] || ''
  if (first.length >= 3 && /^[A-Za-z]+$/.test(first)) {
    return `${first.toLowerCase()}.com`
  }
  return null
}

/**
 * Same-origin logo URL via MT5 proxy (`/api/mt5/broker-logo`).
 * Upstream broker host is tried first; favicon fallback uses company domain.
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
  return `${LOGO_API}?${params.toString()}`
}
