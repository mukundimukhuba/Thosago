import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BrokerLogo } from '../components/BrokerLogo'
import {
  checkMt5Connect,
  connectMt5,
  disconnectMt5,
  searchBrokers,
  type BrokerCompany,
  type BrokerSession,
} from '../data/brokers'
import {
  formatMoney,
  formatSymbolDayLine,
  loadPulseSnapshot,
  type LivePulseSnapshot,
} from '../data/tradeStats'

type MetaTraderScreenProps = {
  session: BrokerSession | null
  eaName?: string
  onConnect: (session: BrokerSession) => void
  onDisconnect: () => void
}

type Step = 'search' | 'connect'

export function MetaTraderScreen({
  session,
  eaName = 'Cyber Pulse',
  onConnect,
  onDisconnect,
}: MetaTraderScreenProps) {
  const [step, setStep] = useState<Step>('search')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<BrokerCompany[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selected, setSelected] = useState<BrokerCompany | null>(null)
  const [server, setServer] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [livePulse, setLivePulse] = useState<LivePulseSnapshot | null>(null)
  const [balanceError, setBalanceError] = useState<string | null>(null)
  const [symbolsOpen, setSymbolsOpen] = useState(false)

  const servers = useMemo(() => selected?.servers ?? [], [selected])

  useEffect(() => {
    if (!session?.token) {
      setLivePulse(null)
      setBalanceError(null)
      setSymbolsOpen(false)
      return
    }
    let cancelled = false
    const token = session.token

    const refresh = async () => {
      try {
        await checkMt5Connect(token)
      } catch {
        /* still try snapshot */
      }
      if (cancelled) return
      try {
        const snap = await loadPulseSnapshot(session)
        if (cancelled) return
        if (snap.connected) {
          setLivePulse(snap)
          setBalanceError(null)
        } else {
          setLivePulse(null)
        }
      } catch (err: unknown) {
        if (cancelled) return
        setBalanceError(err instanceof Error ? err.message : 'Could not load MT5 data')
      }
    }

    void refresh()
    const poll = window.setInterval(() => {
      void refresh()
    }, 5000)

    return () => {
      cancelled = true
      window.clearInterval(poll)
    }
  }, [session])

  async function handleDisconnect() {
    const token = session?.token
    if (token) {
      try {
        await disconnectMt5(token)
      } catch {
        /* local disconnect anyway */
      }
    }
    onDisconnect()
  }

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setSearchError(null)
      setSearching(false)
      return
    }
    // Mark searching immediately so debounce doesn't flash "No brokers matched"
    setSearching(true)
    setSearchError(null)
    let cancelled = false
    const handle = window.setTimeout(() => {
      void searchBrokers(q)
        .then((rows) => {
          if (cancelled) return
          setResults(rows)
        })
        .catch((err: unknown) => {
          if (cancelled) return
          setResults([])
          setSearchError(err instanceof Error ? err.message : 'Search failed')
        })
        .finally(() => {
          if (!cancelled) setSearching(false)
        })
    }, 320)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [query])

  function pickBroker(broker: BrokerCompany) {
    setSelected(broker)
    setServer(broker.servers[0]?.name ?? '')
    setLogin('')
    setPassword('')
    setError(null)
    setStep('connect')
  }

  function backToSearch() {
    setStep('search')
    setError(null)
    setBusy(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    setError(null)
    if (!login.trim() || !password.trim() || !server.trim()) {
      setError('Server, login and password are required.')
      return
    }
    setBusy(true)
    try {
      const result = await connectMt5({
        user: login.trim(),
        password,
        server: server.trim(),
      })
      if (result.ok === false) {
        setError(result.message)
        return
      }
      onConnect({
        brokerId: selected.id,
        brokerName: selected.companyName,
        server: server.trim(),
        login: login.trim(),
        connectedAt: Date.now(),
        token: result.token,
        logoLetter: selected.logoLetter,
        logoUrl: selected.logoUrl,
      })
      setPassword('')
      setStep('search')
      setQuery('')
      setResults([])
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connect failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen screen--brokers">
      <header className="brokers-header">
        <p className="brokers-kicker">MetaTrader 5</p>
        <h1>{session ? 'Connected' : step === 'search' ? 'Search Brokers' : 'Connect'}</h1>
        <p>
          {session
            ? `Your MT5 account is linked to ${eaName}.`
            : step === 'search'
              ? 'Search the live broker directory, then connect with that broker’s servers.'
              : 'Servers for this broker only. Enter your MT5 login and password.'}
        </p>
      </header>

      {session ? (
        <section className="broker-session glass" aria-label="Connected account">
          <div className="broker-session__top">
            <BrokerLogo
              letter={session.logoLetter || session.brokerName[0] || '?'}
              logoUrl={session.logoUrl}
            />
            <div>
              <strong>{session.brokerName}</strong>
              <p>
                {session.server} · #{session.login}
              </p>
              {livePulse && (
                <p className="broker-session__balance">
                  Balance {formatMoney(livePulse.balance.amount, livePulse.balance.currency)}
                </p>
              )}
              {balanceError && <p className="broker-form__error">{balanceError}</p>}
            </div>
          </div>

          {livePulse && livePulse.running > 0 && (
            <div className="broker-session__running" role="status">
              <span className="broker-session__running-dot" aria-hidden />
              Running · {livePulse.running} open position
              {livePulse.running === 1 ? '' : 's'}
            </div>
          )}

          {livePulse && (
            <div className="broker-session__day" aria-label="Today Africa/Johannesburg">
              <p className="broker-session__day-kicker">Today · resets 00:00 Africa/Johannesburg</p>
              <div className="broker-session__day-rows">
                <button
                  type="button"
                  className="broker-session__stat is-won"
                  onClick={() => setSymbolsOpen((v) => !v)}
                  aria-expanded={symbolsOpen}
                >
                  <span>Won</span>
                  <strong>{livePulse.stats.won}</strong>
                </button>
                <button
                  type="button"
                  className="broker-session__stat is-lost"
                  onClick={() => setSymbolsOpen((v) => !v)}
                  aria-expanded={symbolsOpen}
                >
                  <span>Lost</span>
                  <strong>{livePulse.stats.lost}</strong>
                </button>
              </div>
              {symbolsOpen && (
                <ul className="broker-session__symbols">
                  {livePulse.bySymbol.length === 0 ? (
                    <li>No closed trades yet today.</li>
                  ) : (
                    livePulse.bySymbol.map((row) => (
                      <li key={row.symbol}>{formatSymbolDayLine(row)}</li>
                    ))
                  )}
                </ul>
              )}
            </div>
          )}

          <button type="button" className="btn btn--ghost" onClick={() => void handleDisconnect()}>
            Disconnect
          </button>
        </section>
      ) : step === 'search' ? (
        <section className="broker-search-panel" aria-label="Search brokers">
          <label className="broker-search">
            <span>Search brokers</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Exness, IC Markets, FTMO"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          {searching && <p className="broker-search__status">Searching…</p>}
          {searchError && <p className="broker-form__error">{searchError}</p>}
          {!searching && query.trim().length >= 2 && results.length === 0 && !searchError && (
            <p className="broker-search__status">No brokers matched “{query.trim()}”.</p>
          )}
          <ul className="broker-results">
            {results.map((broker) => (
              <li key={broker.id}>
                <button type="button" className="broker-result glass" onClick={() => pickBroker(broker)}>
                  <BrokerLogo letter={broker.logoLetter} logoUrl={broker.logoUrl} />
                  <span className="broker-result__meta">
                    <strong>{broker.companyName}</strong>
                    <em>
                      {broker.servers.length} server{broker.servers.length === 1 ? '' : 's'}
                    </em>
                  </span>
                  <span className="broker-result__chev" aria-hidden>
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <form className="broker-form glass" onSubmit={(e) => void handleSubmit(e)}>
          <button type="button" className="broker-back" onClick={backToSearch}>
            ← Search Brokers
          </button>

          <div className="broker-picked">
            <BrokerLogo letter={selected?.logoLetter || '?'} logoUrl={selected?.logoUrl} large />
            <div>
              <p className="broker-picked__kicker">Selected broker</p>
              <h2>{selected?.companyName}</h2>
            </div>
          </div>

          <label>
            Server
            <select value={server} onChange={(e) => setServer(e.target.value)} required>
              {servers.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Login
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              inputMode="numeric"
              autoComplete="username"
              placeholder="12345678"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </label>
          {error && <p className="broker-form__error">{error}</p>}
          <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
            {busy ? 'Connecting…' : 'CONNECT'}
          </button>
        </form>
      )}

      {busy && (
        <div className="broker-connecting" role="status" aria-live="polite" aria-label="Connecting">
          <div className="broker-connecting__card glass-panel">
            <div className="broker-connecting__spinner" aria-hidden />
            <p className="broker-connecting__kicker">MetaTrader 5</p>
            <h2>Connecting…</h2>
            <p>
              Linking {selected?.companyName || 'broker'}
              {server ? ` · ${server}` : ''}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
