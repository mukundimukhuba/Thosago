import type { OrderSide } from './brokers'

/** Risk distance (price units) used as 1R for SL / TP ladder. */
const RISK_BY_SYMBOL: Record<string, number> = {
  XAUUSD: 3,
  XAGUSD: 0.08,
  EURUSD: 0.0015,
  GBPUSD: 0.0015,
  USDJPY: 0.15,
  USDCAD: 0.0015,
  AUDUSD: 0.0015,
  NAS100: 25,
  US30: 40,
  GER30: 25,
  GER40: 25,
  BTCUSD: 250,
}

export type TpLadder = {
  entry: number
  risk: number
  stoploss: number
  /** TP1 = 1R, TP2 = 2R, TP3 = 3R (overall RR 1:3) */
  takeprofits: [number, number, number]
  digits: number
}

export function symbolBase(symbol: string) {
  return symbol
    .trim()
    .toUpperCase()
    .replace(/\.(CENT|M|PRO|RAW|ECN|MINI|MICRO|S)$/i, '')
    .replace(/[_-].*$/, '')
}

export function riskDistanceForSymbol(symbol: string, entry?: number) {
  const base = symbolBase(symbol)
  if (RISK_BY_SYMBOL[base]) return RISK_BY_SYMBOL[base]
  const px = Number(entry)
  if (Number.isFinite(px) && px > 0) {
    // ~0.15% of price as fallback risk unit
    return Math.max(px * 0.0015, px > 50 ? 0.5 : 0.0005)
  }
  return 0.0015
}

export function priceDigits(symbol: string, sample?: number) {
  const base = symbolBase(symbol)
  if (base.includes('JPY')) return 3
  if (base === 'XAUUSD' || base === 'XAGUSD') return 2
  if (base === 'NAS100' || base === 'US30' || base === 'GER30' || base === 'GER40' || base === 'BTCUSD')
    return 1
  if (Number.isFinite(sample)) {
    const s = String(sample)
    const dot = s.indexOf('.')
    if (dot >= 0) return Math.min(5, Math.max(2, s.length - dot - 1))
  }
  return 5
}

function roundPrice(price: number, digits: number) {
  const f = 10 ** digits
  return Math.round(price * f) / f
}

/**
 * Build SL + TP1/TP2/TP3 at 1R / 2R / 3R so the final target is risk-reward 1:3.
 */
export function buildTpLadder(input: {
  symbol: string
  side: OrderSide
  entry: number
  risk?: number
}): TpLadder {
  const entry = Number(input.entry)
  if (!Number.isFinite(entry) || entry <= 0) {
    throw new Error('Missing quote to size SL/TP')
  }
  const risk = Math.max(
    Number(input.risk) || 0,
    riskDistanceForSymbol(input.symbol, entry),
  )
  const digits = priceDigits(input.symbol, entry)
  const buy = input.side === 'Buy'
  const stoploss = roundPrice(buy ? entry - risk : entry + risk, digits)
  const takeprofits: [number, number, number] = [
    roundPrice(buy ? entry + risk * 1 : entry - risk * 1, digits),
    roundPrice(buy ? entry + risk * 2 : entry - risk * 2, digits),
    roundPrice(buy ? entry + risk * 3 : entry - risk * 3, digits),
  ]
  return { entry: roundPrice(entry, digits), risk, stoploss, takeprofits, digits }
}

/** Split total lots across N TP legs (min 0.01 each). */
export function splitLotsForLegs(totalLots: number, legs: number): number[] {
  const n = Math.max(1, Math.min(3, Math.floor(legs) || 1))
  const total = Math.max(0.01, Number(totalLots) || 0.01)
  const each = Math.floor((total / n) * 100) / 100
  const volumes = Array.from({ length: n }, () => Math.max(0.01, each))
  // Assign remainder cents to the last (TP3 / furthest) leg
  const used = volumes.reduce((a, b) => a + b, 0)
  const rem = Math.round((total - used) * 100) / 100
  if (rem > 0) volumes[volumes.length - 1] = Math.round((volumes[volumes.length - 1] + rem) * 100) / 100
  return volumes
}
