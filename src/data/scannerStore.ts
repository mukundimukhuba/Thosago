import { ALLOWED_SYMBOLS } from './quotes'

export type TradeSide = 'Buy' | 'Sell'

export type ScanSignal = {
  symbol: string
  side: TradeSide
  reason: string
}

export type ScannerHistoryItem = {
  id: string
  label: string
  source: 'upload' | 'camera'
  createdAt: number
  previewDataUrl?: string | null
  symbol?: string
  side?: TradeSide
  reason?: string
}

const HISTORY_KEY = 'cyber-pulse-scanner-history-v1'
const AUTO_KEY = 'cyber-pulse-scanner-auto-v1'
const COUNT_KEY = 'cyber-pulse-scanner-count-v1'

const REASONS_BUY = [
  'Bullish breakout above resistance with rising volume.',
  'Higher-high structure + RSI reclaim from oversold.',
  'EMA stack flipped bullish; pullback held support.',
  'Liquidity sweep below low then strong close green.',
]

const REASONS_SELL = [
  'Bearish rejection at supply with engulfing candle.',
  'Lower-high structure; momentum fading on RSI.',
  'EMA stack turned bearish after failed breakout.',
  'Liquidity grab above highs then sharp sell-off.',
]

function johannesburgDayKey(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadAutoOpenTrades(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_KEY)
    if (raw === null) return true
    return raw === '1' || raw === 'true'
  } catch {
    return true
  }
}

export function saveAutoOpenTrades(on: boolean) {
  localStorage.setItem(AUTO_KEY, on ? '1' : '0')
}

export function loadScanCount(): number {
  return readJson<number>(COUNT_KEY, 12)
}

export function bumpScanCount() {
  const next = loadScanCount() + 1
  writeJson(COUNT_KEY, next)
  return next
}

export function loadScannerHistory(): ScannerHistoryItem[] {
  const today = johannesburgDayKey()
  const all = readJson<ScannerHistoryItem[]>(HISTORY_KEY, [])
  const kept = all.filter((item) => johannesburgDayKey(item.createdAt) === today)
  if (kept.length !== all.length) writeJson(HISTORY_KEY, kept)
  return kept.sort((a, b) => b.createdAt - a.createdAt)
}

export function addScannerHistory(item: Omit<ScannerHistoryItem, 'id' | 'createdAt'>) {
  const row: ScannerHistoryItem = {
    ...item,
    id: `scan-${Date.now().toString(36)}`,
    createdAt: Date.now(),
  }
  const next = [row, ...loadScannerHistory()]
  writeJson(HISTORY_KEY, next)
  bumpScanCount()
  return next
}

const SYMBOL_ALIASES: Record<string, string> = {
  XAUUSD: 'XAUUSD',
  XAU: 'XAUUSD',
  GOLD: 'XAUUSD',
  GOLDUSD: 'XAUUSD',
  XAUSD: 'XAUUSD',
  EURUSD: 'EURUSD',
  EUR: 'EURUSD',
  GBPUSD: 'GBPUSD',
  GBP: 'GBPUSD',
  USDJPY: 'USDJPY',
  JPY: 'USDJPY',
  NAS100: 'NAS100',
  NASDAQ: 'NAS100',
  US100: 'NAS100',
  US30: 'US30',
  DJ30: 'US30',
  DOW: 'US30',
  BTCUSD: 'BTCUSD',
  BTC: 'BTCUSD',
  BITCOIN: 'BTCUSD',
  ETHUSD: 'ETHUSD',
  ETH: 'ETHUSD',
  ETHEREUM: 'ETHUSD',
  AUDUSD: 'AUDUSD',
  AUD: 'AUDUSD',
  NZDUSD: 'NZDUSD',
  NZD: 'NZDUSD',
  USDCHF: 'USDCHF',
  CHF: 'USDCHF',
  USDCAD: 'USDCAD',
  CAD: 'USDCAD',
}

const ALLOWED_SET = new Set(ALLOWED_SYMBOLS)

function normalizeToken(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Pull a known pair from filename / free text (OCR-ish). */
export function detectSymbolFromText(text: string | null | undefined): string | null {
  if (!text) return null
  const upper = text.toUpperCase()
  const compact = normalizeToken(text)

  // Prefer longest alias matches so XAUUSD beats XAU / USD.
  const aliases = Object.keys(SYMBOL_ALIASES).sort((a, b) => b.length - a.length)
  for (const alias of aliases) {
    const mapped = SYMBOL_ALIASES[alias]
    if (!mapped || !ALLOWED_SET.has(mapped)) continue
    if (compact.includes(alias)) return mapped
    // Word-boundary style: GOLD, Bitcoin, etc. in spaced filenames
    const re = new RegExp(`(?:^|[^A-Z0-9])${alias}(?:[^A-Z0-9]|$)`, 'i')
    if (re.test(upper)) return mapped
  }

  // Common MT5 screenshot patterns: "XAUUSD,H1" or "EURUSD_M15"
  const mt5 = upper.match(/\b([A-Z]{3,6})\s*[,_\-.\s]\s*(M|H|D|W|MN)?\d{1,3}\b/)
  if (mt5?.[1]) {
    const hit = SYMBOL_ALIASES[normalizeToken(mt5[1])]
    if (hit && ALLOWED_SET.has(hit)) return hit
  }

  return null
}

/**
 * Lightweight gold-chart heuristic from image pixels (warm yellow/amber dominance).
 * Used only when filename / OCR text / user pick are missing.
 */
export async function detectGoldFromImage(dataUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const img = new Image()
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          const size = 48
          canvas.width = size
          canvas.height = size
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          if (!ctx) {
            resolve(false)
            return
          }
          ctx.drawImage(img, 0, 0, size, size)
          const { data } = ctx.getImageData(0, 0, size, size)
          let warm = 0
          let samples = 0
          for (let i = 0; i < data.length; i += 16) {
            const r = data[i] ?? 0
            const g = data[i + 1] ?? 0
            const b = data[i + 2] ?? 0
            samples += 1
            // Gold / amber candle or yellow chart chrome
            if (r > 140 && g > 100 && b < 120 && r >= g && g > b + 20) warm += 1
          }
          resolve(samples > 0 && warm / samples > 0.08)
        } catch {
          resolve(false)
        }
      }
      img.onerror = () => resolve(false)
      img.src = dataUrl
    } catch {
      resolve(false)
    }
  })
}

export type AnalyzeChartInput = {
  dataUrl: string
  fileName?: string | null
  /** User override — always wins when set to an allowed symbol. */
  preferredSymbol?: string | null
  /** Optional OCR / pasted chart title text. */
  ocrText?: string | null
}

/**
 * Mock chart AI: symbol from user pick → filename → OCR text → gold image heuristic → XAUUSD.
 * Never randomizes an unrelated pair. Side/reason stay mock-varied for the locked symbol.
 */
export async function mockAnalyzeChart(input: AnalyzeChartInput | string): Promise<ScanSignal> {
  const opts: AnalyzeChartInput =
    typeof input === 'string' ? { dataUrl: input } : input

  let symbol: string | null = null
  const preferred = opts.preferredSymbol ? normalizeToken(opts.preferredSymbol) : ''
  if (preferred && ALLOWED_SET.has(preferred)) symbol = preferred

  if (!symbol) symbol = detectSymbolFromText(opts.fileName)
  if (!symbol) symbol = detectSymbolFromText(opts.ocrText)

  if (!symbol) {
    // No filename/OCR/user pick — gold-biased image heuristic, else default XAUUSD.
    // Never invent an unrelated random pair.
    await detectGoldFromImage(opts.dataUrl)
    symbol = 'XAUUSD'
  }

  // Side/reason: mild variation tied to filename+symbol so same chart is stable-ish
  const seedSource = `${opts.fileName ?? ''}|${symbol}|${opts.dataUrl.length}`
  let hash = 0
  for (let i = 0; i < seedSource.length; i += 1) {
    hash = (hash * 31 + seedSource.charCodeAt(i)) >>> 0
  }
  const side: TradeSide = hash % 2 === 0 ? 'Buy' : 'Sell'
  const pool = side === 'Buy' ? REASONS_BUY : REASONS_SELL
  const reason = pool[hash % pool.length] ?? pool[0]
  return { symbol, side, reason }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
