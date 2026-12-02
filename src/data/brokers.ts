import { brokerLogoUrl } from './brokerLogos'
import { symbolBase } from './tradePlan'

export type BrokerServer = {
  name: string
  access: string[]
}

export type BrokerCompany = {
  id: string
  companyName: string
  logoLetter: string
  /** Same-origin or absolute logo URL from broker API / resolver */
  logoUrl?: string | null
  servers: BrokerServer[]
}

/** @deprecated static catalog kept as offline fallback */
export type BrokerOption = {
  id: string
  name: string
  servers: string[]
}

export const BROKERS: BrokerOption[] = [
  {
    id: 'icmarkets',
    name: 'IC Markets',
    servers: ['ICMarkets-Demo', 'ICMarkets-Live01', 'ICMarkets-Live02'],
  },
  {
    id: 'pepperstone',
    name: 'Pepperstone',
    servers: ['Pepperstone-Demo', 'Pepperstone-Edge'],
  },
  {
    id: 'exness',
    name: 'Exness',
    servers: ['Exness-MT5Trial', 'Exness-MT5Real'],
  },
  {
    id: 'ftmo',
    name: 'FTMO',
    servers: ['FTMO-Demo', 'FTMO-Server'],
  },
]

export type BrokerSession = {
  brokerId: string
  brokerName: string
  server: string
  login: string
  connectedAt: number
  /** Token from MT5 REST Connect/ConnectEx when available */
  token?: string | null
  logoLetter?: string
  logoUrl?: string | null
}

const MT5_SESSION_KEY = 'cyber-pulse-mt5-session-v1'

export function loadBrokerSession(): BrokerSession | null {
  try {
    const raw = localStorage.getItem(MT5_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as BrokerSession
    if (!parsed || typeof parsed !== 'object') return null
    if (!parsed.server || !parsed.login) return null
    return parsed
  } catch {
    return null
  }
}

export function saveBrokerSession(session: BrokerSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(MT5_SESSION_KEY)
      return
    }
    localStorage.setItem(MT5_SESSION_KEY, JSON.stringify(session))
  } catch {
    /* quota / private mode */
  }
}

/** Restore persisted MT5 session; drops it only if the token is dead. */
export async function restoreBrokerSession(): Promise<BrokerSession | null> {
  const session = loadBrokerSession()
  if (!session) return null
  const token = session.token?.trim()
  if (!token) {
    saveBrokerSession(null)
    return null
  }
  try {
    await checkMt5Connect(token)
    return session
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    // Only drop on definitive auth loss — keep across transient network blips
    if (/INVALID_TOKEN|not found|unauthorized|401|403/i.test(msg)) {
      saveBrokerSession(null)
      return null
    }
    return session
  }
}

type ApiCompany = {
  companyName?: string | null
  logo?: string | null
  logoUrl?: string | null
  image?: string | null
  icon?: string | null
  results?: Array<{ name?: string | null; access?: string[] | null }> | null
}

function letterFromName(name: string) {
  const cleaned = name.replace(/[^A-Za-z0-9]/g, '')
  return (cleaned[0] || name[0] || '?').toUpperCase()
}

function slugId(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
}

/** Client always hits same-origin proxy (avoids mixed-content on HTTPS). */
export function brokerApiBase() {
  return '/api/mt5'
}

function apiLogoField(row: ApiCompany) {
  return row.logoUrl || row.logo || row.image || row.icon || null
}

function mapCompanies(raw: ApiCompany[]): BrokerCompany[] {
  return raw
    .map((row) => {
      const companyName = (row.companyName || '').trim()
      if (!companyName) return null
      const servers: BrokerServer[] = (row.results || [])
        .map((r) => ({
          name: (r.name || '').trim(),
          access: (r.access || []).filter(Boolean),
        }))
        .filter((r) => r.name)
      if (servers.length === 0) return null
      const mapped: BrokerCompany = {
        id: slugId(companyName),
        companyName,
        logoLetter: letterFromName(companyName),
        logoUrl: brokerLogoUrl(companyName, apiLogoField(row)),
        servers,
      }
      return mapped
    })
    .filter((row): row is BrokerCompany => Boolean(row))
}

export async function searchBrokers(query: string): Promise<BrokerCompany[]> {
  const company = query.trim()
  if (company.length < 2) return []

  const url = `${brokerApiBase()}/Search?company=${encodeURIComponent(company)}`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : `Broker search failed (${res.status})`
    // Soft-fallback so UI still lists known brokers if proxy/upstream blips
    if (res.status >= 500) {
      const q = company.toLowerCase()
      const fallback = BROKERS.filter((b) => b.name.toLowerCase().includes(q)).map((b) => ({
        id: b.id,
        companyName: b.name,
        logoLetter: letterFromName(b.name),
        logoUrl: brokerLogoUrl(b.name),
        servers: b.servers.map((name) => ({ name, access: [] })),
      }))
      if (fallback.length) return fallback
    }
    throw new Error(msg)
  }

  if (!Array.isArray(data)) {
    // Offline / proxy missing — soft-fallback to static catalog filtered by query
    const q = company.toLowerCase()
    return BROKERS.filter((b) => b.name.toLowerCase().includes(q)).map((b) => ({
      id: b.id,
      companyName: b.name,
      logoLetter: letterFromName(b.name),
      logoUrl: brokerLogoUrl(b.name),
      servers: b.servers.map((name) => ({ name, access: [] })),
    }))
  }

  return mapCompanies(data as ApiCompany[])
}

export type ConnectMt5Input = {
  user: string
  password: string
  server: string
  host?: string
  port?: number
}

export type ConnectMt5Result =
  | { ok: true; token: string }
  | { ok: false; message: string }

/** Prefer ConnectEx (server name). Falls back to Connect(host/port) when access is known. */
export async function connectMt5(input: ConnectMt5Input): Promise<ConnectMt5Result> {
  const user = input.user.trim()
  const password = input.password
  const server = input.server.trim()
  if (!user || !password || !server) {
    return { ok: false, message: 'Login, password and server are required.' }
  }

  const params = new URLSearchParams({
    user,
    password,
    server,
  })
  const res = await fetch(`${brokerApiBase()}/ConnectEx?${params.toString()}`, {
    headers: { Accept: 'text/plain, application/json' },
  })
  const text = (await res.text()).trim()

  if (res.ok && text && !text.startsWith('{')) {
    return { ok: true, token: text.replace(/^"|"$/g, '') }
  }

  let message = text || `Connect failed (${res.status})`
  try {
    const parsed = JSON.parse(text) as { message?: string }
    if (parsed.message) message = parsed.message
  } catch {
    /* plain text error */
  }
  return { ok: false, message }
}

export function parseAccessEndpoint(access: string | undefined): { host: string; port: number } | null {
  if (!access) return null
  const [host, portRaw] = access.split(':')
  if (!host) return null
  const port = Number(portRaw || 443)
  return { host, port: Number.isFinite(port) ? port : 443 }
}

async function mt5Json<T>(pathAndQuery: string, token: string): Promise<T> {
  const join = pathAndQuery.includes('?') ? '&' : '?'
  const res = await fetch(`${brokerApiBase()}${pathAndQuery}${join}id=${encodeURIComponent(token)}`, {
    headers: { Accept: 'application/json, text/plain, */*' },
  })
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

/** MT5 order comment: `{eaname}~cyberpulse` e.g. unlimitedbull~cyberpulse */
export function eaTradeComment(eaName: string) {
  const slug = eaName.toLowerCase().replace(/[^a-z0-9]/g, '')
  return `${slug || 'ea'}~cyberpulse`
}

/** Buy=0, Sell=1 per MT5 REST OrderSendSafe. */
export type OrderSide = 'Buy' | 'Sell'

export type OrderSendResult = {
  ticket?: number
  symbol?: string
  lots?: number
  profit?: number
}

const symbolListCache = new Map<string, { at: number; symbols: string[] }>()

export async function listBrokerSymbols(token: string): Promise<string[]> {
  const cached = symbolListCache.get(token)
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.symbols
  const data = await mt5Json<string[]>('/SymbolList', token)
  const symbols = Array.isArray(data) ? data.map(String) : []
  symbolListCache.set(token, { at: Date.now(), symbols })
  return symbols
}

/**
 * Map app symbol (e.g. XAUUSD) onto the broker’s SymbolList entry
 * (e.g. XAUUSD.cent) before OrderSend / quotes.
 */
export function matchBrokerSymbol(wanted: string, available: string[]): string {
  const raw = wanted.trim()
  if (!raw || available.length === 0) return raw
  const upper = raw.toUpperCase()
  const exact = available.find((s) => s === raw || s.toUpperCase() === upper)
  if (exact) return exact

  const base = upper.replace(/\.(CENT|M|PRO|RAW|ECN|MINI|MICRO|S)$/i, '')
  const exactBase = available.find((s) => s.toUpperCase() === base)
  if (exactBase) return exactBase

  const prefixed = available.filter((s) => {
    const u = s.toUpperCase()
    return u === base || u.startsWith(`${base}.`) || u.startsWith(`${base}_`) || u.startsWith(`${base}-`)
  })
  if (prefixed.length === 0) return raw
  const cent = prefixed.find((s) => /\.cent\b/i.test(s) || /cent$/i.test(s))
  if (cent) return cent
  return prefixed[0]
}

export async function resolveBrokerSymbol(token: string, symbol: string): Promise<string> {
  try {
    const list = await listBrokerSymbols(token)
    return matchBrokerSymbol(symbol, list)
  } catch {
    return symbol.trim()
  }
}

export type OpenedPosition = {
  ticket?: number
  symbol?: string | null
  lots?: number
  profit?: number
  /** 0=Buy, 1=Sell, … */
  orderType?: number
  openPrice?: number
  stopLoss?: number
  takeProfit?: number
}

export async function listOpenedOrders(token: string): Promise<OpenedPosition[]> {
  const data = await mt5Json<OpenedPosition[] | unknown>('/OpenedOrders', token)
  return Array.isArray(data) ? (data as OpenedPosition[]) : []
}

function sideFromOrderType(orderType: number | undefined): OrderSide | null {
  if (orderType === 0 || orderType === 2 || orderType === 4 || orderType === 6) return 'Buy'
  if (orderType === 1 || orderType === 3 || orderType === 5 || orderType === 7) return 'Sell'
  return null
}

/** Positions on the same instrument family (XAUUSD ≈ XAUUSD.cent). */
export function openedOnSymbol(opened: OpenedPosition[], symbol: string): OpenedPosition[] {
  const want = symbolBase(symbol)
  return opened.filter((row) => symbolBase(String(row.symbol || '')) === want)
}

/**
 * Never open Buy+Sell on the same symbol at once.
 * Throws if an opposite-side market position already exists.
 */
export function assertOneWaySymbol(
  opened: OpenedPosition[],
  symbol: string,
  side: OrderSide,
): void {
  const same = openedOnSymbol(opened, symbol)
  const opposite = same.find((row) => {
    const existing = sideFromOrderType(row.orderType)
    return existing && existing !== side
  })
  if (opposite) {
    const existing = sideFromOrderType(opposite.orderType)
    throw new Error(
      `Blocked: ${existing} already open on ${opposite.symbol || symbol} (#${opposite.ticket ?? '?'}) — close it before opening ${side}`,
    )
  }
}

export async function orderSendMarket(input: {
  token: string
  symbol: string
  side: OrderSide
  volume: number
  comment?: string
  stoploss?: number
  takeprofit?: number
  /** When true (default), refuse opposite-side opens on the same symbol. */
  enforceOneWay?: boolean
}): Promise<OrderSendResult> {
  const volume = Math.max(0.01, Math.min(100, Number(input.volume) || 0.01))
  const operation = input.side === 'Buy' ? 0 : 1
  const symbol = await resolveBrokerSymbol(input.token, input.symbol)

  if (input.enforceOneWay !== false) {
    const opened = await listOpenedOrders(input.token).catch(() => [] as OpenedPosition[])
    assertOneWaySymbol(opened, symbol, input.side)
  }

  const params = new URLSearchParams({
    symbol,
    operation: String(operation),
    volume: String(volume),
  })
  if (input.comment) params.set('comment', input.comment)
  if (Number.isFinite(input.stoploss)) params.set('stoploss', String(input.stoploss))
  if (Number.isFinite(input.takeprofit)) params.set('takeprofit', String(input.takeprofit))
  const result = await mt5Json<OrderSendResult>(`/OrderSendSafe?${params.toString()}`, input.token)
  return { ...result, symbol: result.symbol || symbol }
}

export async function checkMt5Connect(token: string): Promise<string> {
  const data = await mt5Json<string | { message?: string }>('/CheckConnect', token)
  return typeof data === 'string' ? data : 'OK'
}

export async function disconnectMt5(token: string): Promise<void> {
  await mt5Json<unknown>('/Disconnect', token)
}

export type LiveQuote = {
  symbol?: string
  bid?: number
  ask?: number
  time?: string
}

export async function getQuote(token: string, symbol: string): Promise<LiveQuote> {
  const resolved = await resolveBrokerSymbol(token, symbol)
  return mt5Json<LiveQuote>(`/GetQuote?symbol=${encodeURIComponent(resolved)}`, token)
}

export async function getQuoteMany(token: string, symbols: string[]): Promise<LiveQuote[]> {
  const list = await listBrokerSymbols(token).catch(() => [] as string[])
  const unique = [
    ...new Set(
      symbols
        .map((s) => matchBrokerSymbol(s.trim(), list.length ? list : [s.trim()]))
        .filter(Boolean),
    ),
  ]
  if (unique.length === 0) return []
  // API accepts repeated symbol query params on GetQuoteMany
  const qs = unique.map((s) => `symbols=${encodeURIComponent(s)}`).join('&')
  try {
    const data = await mt5Json<LiveQuote[] | LiveQuote>(`/GetQuoteMany?${qs}`, token)
    return Array.isArray(data) ? data : data ? [data] : []
  } catch {
    // Fallback: parallel single quotes
    const rows = await Promise.all(
      unique.map(async (symbol) => {
        try {
          return await mt5Json<LiveQuote>(
            `/GetQuote?symbol=${encodeURIComponent(symbol)}`,
            token,
          )
        } catch {
          return { symbol } satisfies LiveQuote
        }
      }),
    )
    return rows
  }
}
