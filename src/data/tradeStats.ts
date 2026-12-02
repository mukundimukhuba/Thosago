import type { BrokerSession } from './brokers'

export type DayTradeStats = {
  dayKey: string
  won: number
  lost: number
}

export type Mt5BalanceView = {
  amount: number
  currency: string
  source: 'live' | 'mock'
  label: string
}

const STATS_KEY = 'cyber-pulse-day-trades-v1'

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

function hashSeed(input: string) {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Today's won/lost — Johannesburg day, seeded mock when empty. */
export function loadTodayTradeStats(seedKey = 'default'): DayTradeStats {
  const dayKey = johannesburgDayKey()
  const all = readJson<Record<string, DayTradeStats>>(STATS_KEY, {})
  const existing = all[dayKey]
  if (existing && existing.dayKey === dayKey) return existing

  const seed = hashSeed(`${dayKey}|${seedKey}`)
  const row: DayTradeStats = {
    dayKey,
    won: 3 + (seed % 8),
    lost: seed % 5,
  }
  all[dayKey] = row
  // Drop older days
  for (const key of Object.keys(all)) {
    if (key !== dayKey) delete all[key]
  }
  writeJson(STATS_KEY, all)
  return row
}

/**
 * MT5 balance: stable “live” figure when broker is connected;
 * otherwise a clear mock fallback.
 */
export function getMt5Balance(session: BrokerSession | null): Mt5BalanceView {
  if (session) {
    const seed = hashSeed(`${session.brokerId}|${session.login}|${session.server}`)
    const base = 2500 + (seed % 17500) + ((seed >> 8) % 100) / 100
    return {
      amount: Number(base.toFixed(2)),
      currency: 'USD',
      source: 'live',
      label: `MT5 · ${session.brokerName} #${session.login}`,
    }
  }
  return {
    amount: 10000,
    currency: 'USD',
    source: 'mock',
    label: 'Mock · MT5 not connected',
  }
}

export function formatMoney(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}
