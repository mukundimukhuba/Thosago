import { brokerApiBase, type BrokerSession } from './brokers'

export type DayTradeStats = {
  dayKey: string
  won: number
  lost: number
}

export type SymbolDayStats = {
  symbol: string
  won: number
  lost: number
}

export type Mt5BalanceView = {
  amount: number
  currency: string
  label: string
}

export type LivePulseSnapshot = {
  connected: true
  balance: Mt5BalanceView
  stats: DayTradeStats
  bySymbol: SymbolDayStats[]
  /** Open market positions from OpenedOrders */
  running: number
  syncedAt: number
}

export type DisconnectedPulseSnapshot = {
  connected: false
}

export type PulseSnapshot = LivePulseSnapshot | DisconnectedPulseSnapshot

export function johannesburgDayKey(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function johannesburgDayStart() {
  return `${johannesburgDayKey()}T00:00:00`
}

function johannesburgDayBounds() {
  const day = johannesburgDayKey()
  return { from: `${day}T00:00:00`, to: `${day}T23:59:59` }
}

async function mt5Get<T>(path: string, token: string): Promise<T> {
  const url = `${brokerApiBase()}${path}${path.includes('?') ? '&' : '?'}id=${encodeURIComponent(token)}`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : `MT5 request failed (${res.status})`
    throw new Error(msg)
  }
  return data as T
}

type AccountSummary = {
  balance?: number
  currency?: string | null
  equity?: number
  profit?: number
  synced?: boolean
}

type HistoryOrder = {
  symbol?: string | null
  profit?: number
  closeTime?: string | null
  closeTimestampUTC?: number | null
}

type OpenedOrder = {
  ticket?: number
  symbol?: string | null
  lots?: number
  profit?: number
}

type OrderHistoryPayload = {
  orders?: HistoryOrder[] | null
}

function asOrderList(data: unknown): HistoryOrder[] {
  if (Array.isArray(data)) return data as HistoryOrder[]
  if (data && typeof data === 'object' && Array.isArray((data as OrderHistoryPayload).orders)) {
    return (data as OrderHistoryPayload).orders as HistoryOrder[]
  }
  return []
}

function asOpenedList(data: unknown): OpenedOrder[] {
  if (Array.isArray(data)) return data as OpenedOrder[]
  return []
}

function countWonLost(orders: HistoryOrder[]): Pick<DayTradeStats, 'won' | 'lost'> {
  let won = 0
  let lost = 0
  for (const order of orders) {
    const profit = Number(order.profit)
    if (!Number.isFinite(profit) || profit === 0) continue
    if (profit > 0) won += 1
    else lost += 1
  }
  return { won, lost }
}

function groupBySymbol(orders: HistoryOrder[]): SymbolDayStats[] {
  const map = new Map<string, { won: number; lost: number }>()
  for (const order of orders) {
    const profit = Number(order.profit)
    if (!Number.isFinite(profit) || profit === 0) continue
    const symbol = (order.symbol || 'UNKNOWN').trim().toUpperCase() || 'UNKNOWN'
    const row = map.get(symbol) || { won: 0, lost: 0 }
    if (profit > 0) row.won += 1
    else row.lost += 1
    map.set(symbol, row)
  }
  return [...map.entries()]
    .map(([symbol, row]) => ({ symbol, won: row.won, lost: row.lost }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
}

/** Format e.g. “XAUUSD won 5 trades lost 1” */
export function formatSymbolDayLine(row: SymbolDayStats) {
  const wonLabel = row.won === 1 ? 'trade' : 'trades'
  return `${row.symbol} won ${row.won} ${wonLabel} lost ${row.lost}`
}

async function loadDayOrders(token: string): Promise<HistoryOrder[]> {
  const { from, to } = johannesburgDayBounds()
  try {
    const history = await mt5Get<OrderHistoryPayload | HistoryOrder[]>(
      `/OrderHistory?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&sort=1&ascending=true`,
      token,
    )
    return asOrderList(history)
  } catch {
    try {
      return asOrderList(await mt5Get<HistoryOrder[]>('/ClosedOrders', token))
    } catch {
      return []
    }
  }
}

export async function loadOpenedOrdersCount(token: string): Promise<number> {
  const opened = await mt5Get<OpenedOrder[]>('/OpenedOrders', token)
  return asOpenedList(opened).length
}

/** Live account summary for a connected MT5 session. */
export async function loadAccountSummary(session: BrokerSession): Promise<AccountSummary> {
  if (!session.token) throw new Error('MT5 is not connected')
  return mt5Get<AccountSummary>('/AccountSummary', session.token)
}

/** Live MT5 balance, open positions, and today’s closed trades (Johannesburg day). */
export async function loadPulseSnapshot(session: BrokerSession | null): Promise<PulseSnapshot> {
  if (!session?.token) return { connected: false }

  const dayKey = johannesburgDayKey()
  const token = session.token

  const [summary, dayOrders, opened] = await Promise.all([
    mt5Get<AccountSummary>('/AccountSummary', token),
    loadDayOrders(token),
    mt5Get<OpenedOrder[]>('/OpenedOrders', token).catch(() => [] as OpenedOrder[]),
  ])

  // Prefer history-derived totals so they match per-symbol breakdown.
  // If history is empty, try TradeStats aggregates from Johannesburg midnight.
  let wonLost = countWonLost(dayOrders)
  let bySymbol = groupBySymbol(dayOrders)
  if (wonLost.won === 0 && wonLost.lost === 0) {
    try {
      const from = johannesburgDayStart()
      const stats = await mt5Get<{
        profitability?: { wonTrades?: number; lostTrades?: number } | null
      }>(`/TradeStats?from=${encodeURIComponent(from)}`, token)
      const won = Number(stats.profitability?.wonTrades)
      const lost = Number(stats.profitability?.lostTrades)
      if (Number.isFinite(won) && Number.isFinite(lost) && (won > 0 || lost > 0)) {
        wonLost = { won, lost }
      }
    } catch {
      /* keep zeros */
    }
  }

  const amount = Number(summary.balance)
  const currency = (summary.currency || 'USD').trim() || 'USD'
  const running = asOpenedList(opened).length

  return {
    connected: true,
    balance: {
      amount: Number.isFinite(amount) ? amount : 0,
      currency,
      label: `MT5 · ${session.brokerName} #${session.login}`,
    },
    stats: { dayKey, won: wonLost.won, lost: wonLost.lost },
    bySymbol,
    running,
    syncedAt: Date.now(),
  }
}

export function formatMoney(amount: number, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}
