export type QuoteTick = {
  symbol: string
  bid: number
  ask: number
  change: number
  high: number
  low: number
}

const BASE: Record<string, Omit<QuoteTick, 'symbol'>> = {
  XAUUSD: { bid: 2648.32, ask: 2648.58, change: 0.42, high: 2655.1, low: 2639.4 },
  EURUSD: { bid: 1.08412, ask: 1.08428, change: -0.08, high: 1.0864, low: 1.0821 },
  GBPUSD: { bid: 1.27105, ask: 1.27124, change: 0.15, high: 1.2742, low: 1.2688 },
  USDJPY: { bid: 149.812, ask: 149.828, change: -0.21, high: 150.14, low: 149.55 },
  NAS100: { bid: 21248.5, ask: 21250.0, change: 0.64, high: 21310.0, low: 21102.0 },
  US30: { bid: 42110.0, ask: 42114.0, change: 0.18, high: 42280.0, low: 41940.0 },
  BTCUSD: { bid: 97420.0, ask: 97448.0, change: 1.12, high: 98200.0, low: 96110.0 },
  ETHUSD: { bid: 3620.4, ask: 3621.1, change: 0.55, high: 3688.0, low: 3540.0 },
  AUDUSD: { bid: 0.6612, ask: 0.66135, change: -0.11, high: 0.6641, low: 0.6588 },
  NZDUSD: { bid: 0.5984, ask: 0.59855, change: 0.07, high: 0.6012, low: 0.5959 },
  USDCHF: { bid: 0.8741, ask: 0.87425, change: -0.05, high: 0.877, low: 0.8712 },
  USDCAD: { bid: 1.3842, ask: 1.3844, change: 0.09, high: 1.3881, low: 1.3805 },
}

export const ALLOWED_SYMBOLS = Object.keys(BASE).sort()

function decimalsFor(symbol: string) {
  if (symbol.includes('JPY')) return 3
  if (symbol === 'XAUUSD' || symbol === 'NAS100' || symbol === 'US30' || symbol.includes('BTC') || symbol.includes('ETH'))
    return 2
  return 5
}

export function quoteForSymbol(symbol: string): QuoteTick {
  const key = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const base = BASE[key] ?? {
    bid: 1.0,
    ask: 1.0002,
    change: 0,
    high: 1.01,
    low: 0.99,
  }
  const wobble = (Math.sin(Date.now() / 900) + 1) * 0.00015 * (base.bid > 10 ? base.bid * 0.01 : 1)
  const bid = base.bid + wobble
  const spread = base.ask - base.bid
  return {
    symbol: key,
    bid,
    ask: bid + spread,
    change: base.change,
    high: base.high,
    low: base.low,
  }
}

export function formatPrice(symbol: string, value: number) {
  return value.toFixed(decimalsFor(symbol))
}

export function normalizeSymbolInput(raw: string) {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9.]/g, '')
}

export type SelectedSymbolConfig = {
  symbol: string
  /** Number of trades / positions to open for this symbol. */
  trades: number
  /** Lot size, e.g. 0.01 */
  lotsize: number
}

const SELECTED_KEY = 'cyber-pulse-selected-quotes-v1'

const DEFAULT_SELECTED: SelectedSymbolConfig[] = [
  { symbol: 'XAUUSD', trades: 1, lotsize: 0.01 },
]

export function loadSelectedSymbols(): SelectedSymbolConfig[] {
  try {
    const raw = localStorage.getItem(SELECTED_KEY)
    if (!raw) return DEFAULT_SELECTED.map((r) => ({ ...r }))
    const parsed = JSON.parse(raw) as SelectedSymbolConfig[]
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_SELECTED.map((r) => ({ ...r }))
    }
    return parsed
      .map((row) => ({
        symbol: normalizeSymbolInput(String(row.symbol ?? '')).replace(/\./g, ''),
        trades: Math.max(1, Math.min(100, Math.round(Number(row.trades) || 1))),
        lotsize: Math.max(0.01, Math.min(100, Number(row.lotsize) || 0.01)),
      }))
      .filter((row) => row.symbol.length >= 4)
  } catch {
    return DEFAULT_SELECTED.map((r) => ({ ...r }))
  }
}

export function saveSelectedSymbols(rows: SelectedSymbolConfig[]) {
  localStorage.setItem(SELECTED_KEY, JSON.stringify(rows))
}

export function formatLotsize(value: number) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0.01'
  return Number(n.toFixed(2)).toString()
}
