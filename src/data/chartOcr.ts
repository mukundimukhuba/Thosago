/**
 * Client-side MT5 chart header OCR (no OpenAI).
 * Crops the top strip and reads the instrument — keeps .cent / .m / .pro.
 */

const BASE_ALIASES: Record<string, string> = {
  XAU: 'XAUUSD',
  GOLD: 'XAUUSD',
  EUR: 'EURUSD',
  GBP: 'GBPUSD',
  JPY: 'USDJPY',
  NASDAQ: 'NAS100',
  USTEC: 'NAS100',
  US100: 'NAS100',
  BTC: 'BTCUSD',
  ETH: 'ETHUSD',
  DAX: 'GER30',
  DE30: 'GER30',
  DE40: 'GER40',
  DJ30: 'US30',
  DOW: 'US30',
}

const SUFFIX_RE = /\.(cent|m|pro|raw|ecn|mini|micro|s)\b/i

/** Normalize OCR token → GER30.cent style (base upper, suffix lower). */
export function normalizeOcrSymbol(raw: string): string | null {
  const cleaned = raw.trim().replace(/\s+/g, '')
  if (!cleaned) return null
  const m = cleaned.match(/^([A-Za-z][A-Za-z0-9]*)([._-][A-Za-z0-9]+)?$/)
  if (!m) return null
  let base = m[1].toUpperCase()
  let suffix = m[2] ? m[2].toLowerCase().replace('_', '.').replace('-', '.') : ''
  if (suffix && !suffix.startsWith('.')) suffix = `.${suffix}`
  base = BASE_ALIASES[base] || base
  if (base.length < 3 || base.length > 16) return null
  // Reject pure timeframe junk
  if (/^(M|H|D|W|MN)\d+$/i.test(base)) return null
  return `${base}${suffix}`
}

/**
 * Pull the best MT5 symbol from OCR / free text.
 * Prefers tokens that already include .cent (or other broker suffix).
 */
export function detectSymbolFromOcrText(text: string | null | undefined): string | null {
  if (!text) return null
  const candidates: string[] = []

  // Explicit suffix forms first: GER30.cent, XAUUSD.cent
  const withSuffix = text.matchAll(/\b([A-Za-z][A-Za-z0-9]{1,11}\.(?:cent|m|pro|raw|ecn|mini|micro|s))\b/gi)
  for (const hit of withSuffix) {
    const norm = normalizeOcrSymbol(hit[1])
    if (norm) candidates.push(norm)
  }

  // Symbol,H1 or Symbol M15 patterns (common MT5 title)
  const mt5 = text.matchAll(/\b([A-Za-z][A-Za-z0-9]{2,11})(?:\.(cent|m|pro|raw|ecn))?\s*[,_\- ]\s*(?:M|H|D|W|MN)?\d{1,3}\b/gi)
  for (const hit of mt5) {
    const raw = hit[2] ? `${hit[1]}.${hit[2]}` : hit[1]
    const norm = normalizeOcrSymbol(raw)
    if (norm) candidates.push(norm)
  }

  // Loose tokens
  const loose = text.matchAll(/\b([A-Za-z]{2,6}\d{0,3}(?:\.(?:cent|m|pro|raw|ecn))?)\b/g)
  for (const hit of loose) {
    const norm = normalizeOcrSymbol(hit[1])
    if (norm) candidates.push(norm)
  }

  if (candidates.length === 0) return null
  // Prefer suffixed (.cent) then longer bases
  candidates.sort((a, b) => {
    const as = SUFFIX_RE.test(a) ? 1 : 0
    const bs = SUFFIX_RE.test(b) ? 1 : 0
    if (as !== bs) return bs - as
    return b.length - a.length
  })
  return candidates[0]
}

async function cropHeaderDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const w = img.naturalWidth || img.width
        const h = img.naturalHeight || img.height
        // MT5 symbol lives in the top chrome / tab title strip
        const cropH = Math.max(48, Math.round(h * 0.14))
        canvas.width = w
        canvas.height = cropH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('canvas'))
          return
        }
        ctx.drawImage(img, 0, 0, w, cropH, 0, 0, w, cropH)
        resolve(canvas.toDataURL('image/png'))
      } catch (e) {
        reject(e)
      }
    }
    img.onerror = () => reject(new Error('image load failed'))
    img.src = dataUrl
  })
}

/** OCR top of chart → broker symbol with suffix when present. */
export async function detectSymbolFromChartImage(dataUrl: string): Promise<string | null> {
  try {
    const header = await cropHeaderDataUrl(dataUrl)
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('eng')
    try {
      await worker.setParameters({
        tessedit_char_whitelist:
          'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-_ ',
      })
      const {
        data: { text },
      } = await worker.recognize(header)
      const fromHeader = detectSymbolFromOcrText(text)
      if (fromHeader) return fromHeader
      // Fallback: full image if header crop missed the tab text
      const full = await worker.recognize(dataUrl)
      return detectSymbolFromOcrText(full.data.text)
    } finally {
      await worker.terminate()
    }
  } catch {
    return null
  }
}
