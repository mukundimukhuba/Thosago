import { brokerApiBase, type BrokerSession } from './brokers'

export type DayTradeStats = {
  dayKey: string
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
}

export type DisconnectedPulseSnapshot = {
  connected: false
}

export type PulseSnapshot = LivePulseSnapshot | DisconnectedPulseSnapshot

function johannesburgDayKey(ms = Date.now()) {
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
  profit?: number
  closeTime?: string | null
}

type OrderHistoryPayload = {
  orders?: HistoryOrder[] | null
}

type TradeStatsPayload = {
  profitability?: {
    wonTrades?: number
    lostTrades?: number
  } | null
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

function asOrderList(data: unknown): HistoryOrder[] {
  if (Array.isArray(data)) return data as HistoryOrder[]
  if (data && typeof data === 'object' && Array.isArray((data as OrderHistoryPayload).orders)) {
    return (data as OrderHistoryPayload).orders as HistoryOrder[]
  }
  return []
}

async function loadDayWonLost(token: string): Promise<Pick<DayTradeStats, 'won' | 'lost'>> {
  const from = johannesburgDayStart()
  try {
    const stats = await mt5Get<TradeStatsPayload>(
      `/TradeStats?from=${encodeURIComponent(from)}`,
      token,
    )
    const won = Number(stats.profitability?.wonTrades)
    const lost = Number(stats.profitability?.lostTrades)
    if (Number.isFinite(won) && Number.isFinite(lost)) {
      return { won, lost }
    }
  } catch {
    /* fall through to order history */
  }

  const { from: dayFrom, to } = johannesburgDayBounds()
  try {
    const history = await mt5Get<OrderHistoryPayload | HistoryOrder[]>(
      `/OrderHistory?from=${encodeURIComponent(dayFrom)}&to=${encodeURIComponent(to)}&sort=1&ascending=true`,
      token,
    )
    return countWonLost(asOrderList(history))
  } catch {
    const closed = await mt5Get<HistoryOrder[]>('/ClosedOrders', token)
    return countWonLost(asOrderList(closed))
  }
}

/** Live account summary for a connected MT5 session. */
export async function loadAccountSummary(session: BrokerSession): Promise<AccountSummary> {
  if (!session.token) throw new Error('MT5 is not connected')
  return mt5Get<AccountSummary>('/AccountSummary', session.token)
}

/** Live MT5 balance + today's closed trades when session has a Connect token. */
export async function loadPulseSnapshot(session: BrokerSession | null): Promise<PulseSnapshot> {
  if (!session?.token) return { connected: false }

  const dayKey = johannesburgDayKey()
  const [summary, wonLost] = await Promise.all([
    mt5Get<AccountSummary>('/AccountSummary', session.token),
    loadDayWonLost(session.token),
  ])

  const amount = Number(summary.balance)
  const currency = (summary.currency || 'USD').trim() || 'USD'

  return {
    connected: true,
    balance: {
      amount: Number.isFinite(amount) ? amount : 0,
      currency,
      label: `MT5 · ${session.brokerName} #${session.login}`,
    },
    stats: { dayKey, won: wonLost.won, lost: wonLost.lost },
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
