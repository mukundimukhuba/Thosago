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
}

function decimalsFor(symbol: string) {
  if (symbol.includes('JPY')) return 3
  if (symbol === 'XAUUSD' || symbol === 'NAS100') return 2
  return 5
}

export function quoteForSymbol(symbol: string): QuoteTick {
  const key = symbol.toUpperCase()
  const base = BASE[key] ?? {
    bid: 1.0,
    ask: 1.0002,
    change: 0,
    high: 1.01,
    low: 0.99,
  }
  // Light mock jitter so the board feels alive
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

export const WATCHLIST = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'NAS100'] as const
