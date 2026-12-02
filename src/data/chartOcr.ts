/**
 * Client-side MT5 chart header OCR (no OpenAI).
 * Crops / upscales the top strip and reads the instrument — keeps .cent / .m / .pro.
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
  BITCOIN: 'BTCUSD',
  ETH: 'ETHUSD',
  ETHEREUM: 'ETHUSD',
  DAX: 'GER30',
  DE30: 'GER30',
  DE40: 'GER40',
  DJ30: 'US30',
  DOW: 'US30',
}

/** Bases we accept without a .cent suffix (forex / indices / crypto). */
const KNOWN_BASES = new Set([
  'XAUUSD',
  'XAGUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'USDCHF',
  'USDCAD',
  'AUDUSD',
  'NZDUSD',
  'NAS100',
  'US30',
  'GER30',
  'GER40',
  'BTCUSD',
  'ETHUSD',
  'UK100',
  'FRA40',
  'ESP35',
  'JP225',
])

const STOP = new Set([
  'NOISE',
  'ONLY',
  'CHART',
  'META',
  'TRADER',
  'METATRADER',
  'TIME',
  'PRICE',
  'OPEN',
  'HIGH',
  'LOW',
  'CLOSE',
  'VOLUME',
  'BUY',
  'SELL',
  'LONG',
  'SHORT',
  'SIGNAL',
  'SCANNER',
  'CYBER',
  'PULSE',
  'SCREEN',
  'SHOT',
  'IMAGE',
  'WINDOW',
  'TOOLS',
  'VIEW',
  'INSERT',
  'CHARTS',
  'MARKET',
  'WATCH',
  'DEPTH',
  'ACCOUNT',
  'BALANCE',
  'EQUITY',
  'MARGIN',
  'HISTORY',
  'JOURNAL',
  'EXPERTS',
  'NAVIGATOR',
  'TERMINAL',
  'TOOLBOX',
])

const SUFFIX_RE = /\.(cent|m|pro|raw|ecn|mini|micro|s)$/i
const TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist'
const TESS_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1'
const TESS_LANG = 'https://tessdata.projectnaptha.com/4.0.0'

/** Normalize OCR token → GER30.cent style (base upper, suffix lower). */
export function normalizeOcrSymbol(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
  if (!cleaned) return null
  const m = cleaned.match(/^([A-Za-z][A-Za-z0-9]*)([._-][A-Za-z0-9]+)?$/)
  if (!m) return null
  let base = m[1].toUpperCase()
  let suffix = m[2] ? m[2].toLowerCase().replace(/[_-]/g, '.') : ''
  if (suffix && !suffix.startsWith('.')) suffix = `.${suffix}`
  // OCR often reads "GER30 cent" without the dot — already handled by caller
  if (suffix && !SUFFIX_RE.test(suffix) && suffix !== '.cent') {
    // unknown suffix — drop unless it's a known broker style
    if (!/^\.(cent|m|pro|raw|ecn|mini|micro|s)$/i.test(suffix)) suffix = ''
  }
  base = BASE_ALIASES[base] || base
  if (STOP.has(base)) return null
  if (base.length < 3 || base.length > 16) return null
  if (/^(M|H|D|W|MN)\d+$/i.test(base)) return null

  const hasSuffix = Boolean(suffix)
  const looksIndexed = /[A-Z]+\d+/.test(base) // GER30, NAS100, US30
  const looksForex = /^[A-Z]{6}$/.test(base) && KNOWN_BASES.has(base)
  const known = KNOWN_BASES.has(base) || Boolean(BASE_ALIASES[m[1].toUpperCase()])

  // Accept: known bases, index-like with digits, or anything with .cent/.m
  if (!hasSuffix && !looksIndexed && !looksForex && !known) return null
  if (hasSuffix && !looksIndexed && !looksForex && !known && base.length < 4) return null

  return `${base}${suffix}`
}

/**
 * Pull the best MT5 symbol from OCR / free text.
 * Prefers tokens that already include .cent (or other broker suffix).
 */
export function detectSymbolFromOcrText(text: string | null | undefined): string | null {
  if (!text) return null
  const candidates: string[] = []
  const push = (raw: string) => {
    const norm = normalizeOcrSymbol(raw)
    if (norm) candidates.push(norm)
  }

  // Fix common OCR: "GER30 cent" / "XAUUSD .cent"
  const spacedCent = text.replace(
    /\b([A-Za-z][A-Za-z0-9]{1,11})\s*[.\-]?\s*(cent|pro|raw|ecn)\b/gi,
    (_, base: string, suf: string) => `${base}.${suf}`,
  )

  const hay = `${text}\n${spacedCent}`

  for (const hit of hay.matchAll(
    /\b([A-Za-z][A-Za-z0-9]{1,11}\.(?:cent|m|pro|raw|ecn|mini|micro|s))\b/gi,
  )) {
    push(hit[1])
  }

  for (const hit of hay.matchAll(
    /\b([A-Za-z][A-Za-z0-9]{2,11})(?:\.(cent|m|pro|raw|ecn))?\s*[,_\- ]\s*(?:M|H|D|W|MN)?\d{1,3}\b/gi,
  )) {
    push(hit[2] ? `${hit[1]}.${hit[2]}` : hit[1])
  }

  for (const hit of hay.matchAll(/\b([A-Za-z]{2,6}\d{1,3}(?:\.(?:cent|m|pro|raw|ecn))?)\b/g)) {
    push(hit[1])
  }

  for (const hit of hay.matchAll(
    /\b((?:XAUUSD|XAGUSD|EURUSD|GBPUSD|USDJPY|NAS100|US30|GER30|GER40|BTCUSD|ETHUSD)(?:\.(?:cent|m|pro))?)\b/gi,
  )) {
    push(hit[1])
  }

  if (candidates.length === 0) return null
  candidates.sort((a, b) => {
    const as = SUFFIX_RE.test(a) ? 1 : 0
    const bs = SUFFIX_RE.test(b) ? 1 : 0
    if (as !== bs) return bs - as
    return b.length - a.length
  })
  return candidates[0]
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = dataUrl
  })
}

/** Crop + upscale + boost contrast for MT5 title bar OCR. */
async function prepareHeaderCrops(dataUrl: string): Promise<string[]> {
  const img = await loadImage(dataUrl)
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  const fractions = [0.08, 0.12, 0.18, 0.24]
  const out: string[] = []

  for (const frac of fractions) {
    const cropH = Math.max(40, Math.round(h * frac))
    const scale = Math.min(3, Math.max(2, Math.ceil(900 / Math.max(w, 1))))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(cropH * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(img, 0, 0, w, cropH, 0, 0, canvas.width, canvas.height)
    // Simple contrast stretch toward black/white chrome text
    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const d = imageData.data
      for (let i = 0; i < d.length; i += 4) {
        const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        const v = y > 140 ? 255 : y < 90 ? 0 : y
        d[i] = d[i + 1] = d[i + 2] = v
      }
      ctx.putImageData(imageData, 0, 0)
    } catch {
      /* ignore */
    }
    out.push(canvas.toDataURL('image/png'))
  }
  return out
}

async function createOcrWorker() {
  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('eng', 1, {
    workerPath: `${TESS_CDN}/worker.min.js`,
    corePath: `${TESS_CORE}/tesseract-core.wasm.js`,
    langPath: TESS_LANG,
  })
  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SINGLE_LINE,
    tessedit_char_whitelist:
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-_ ',
  })
  return worker
}

/** OCR top of chart → broker symbol with suffix when present. */
export async function detectSymbolFromChartImage(dataUrl: string): Promise<string | null> {
  let worker: Awaited<ReturnType<typeof createOcrWorker>> | null = null
  try {
    const crops = await prepareHeaderCrops(dataUrl)
    worker = await createOcrWorker()

    for (const crop of crops) {
      const {
        data: { text },
      } = await worker.recognize(crop)
      const hit = detectSymbolFromOcrText(text)
      if (hit) return hit
    }

    // Full-frame fallback (slower) if header crops miss
    const full = await worker.recognize(dataUrl)
    return detectSymbolFromOcrText(full.data.text)
  } catch {
    return null
  } finally {
    if (worker) {
      try {
        await worker.terminate()
      } catch {
        /* ignore */
      }
    }
  }
}
