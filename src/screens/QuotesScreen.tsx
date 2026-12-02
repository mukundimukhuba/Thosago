import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { getQuoteMany, type BrokerSession, type LiveQuote } from '../data/brokers'
import {
  ALLOWED_SYMBOLS,
  formatLotsize,
  normalizeSymbolInput,
  type SelectedSymbolConfig,
} from '../data/quotes'

type QuotesTab = 'allowed' | 'selected'

type QuotesScreenProps = {
  selected: SelectedSymbolConfig[]
  onChangeSelected: (rows: SelectedSymbolConfig[]) => void
  onBack: () => void
  onDone: () => void
  brokerSession?: BrokerSession | null
  onConnectMt5?: () => void
}

type AddDraft = {
  symbol: string
  trades: string
  lotsize: string
}

function formatBid(symbol: string, bid: number | undefined) {
  if (bid == null || !Number.isFinite(bid)) return '—'
  const digits = symbol.includes('JPY') || symbol.length > 6 ? 2 : 5
  return bid.toFixed(digits)
}

export function QuotesScreen({
  selected,
  onChangeSelected,
  onBack,
  onDone,
  brokerSession = null,
  onConnectMt5,
}: QuotesScreenProps) {
  const connected = Boolean(brokerSession?.token)
  const [tab, setTab] = useState<QuotesTab>('allowed')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<AddDraft | null>(null)
  const [liveBySymbol, setLiveBySymbol] = useState<Record<string, LiveQuote>>({})

  const selectedSet = useMemo(() => new Set(selected.map((r) => r.symbol)), [selected])

  const filteredAllowed = useMemo(() => {
    const q = normalizeSymbolInput(query).replace(/\./g, '')
    return ALLOWED_SYMBOLS.filter((s) => !selectedSet.has(s) && (!q || s.includes(q)))
  }, [query, selectedSet])

  const filteredSelected = useMemo(() => {
    const q = normalizeSymbolInput(query).replace(/\./g, '')
    return selected.filter((s) => !q || s.symbol.includes(q))
  }, [query, selected])

  const visibleSymbols = useMemo(() => {
    return tab === 'allowed' ? filteredAllowed : filteredSelected.map((r) => r.symbol)
  }, [tab, filteredAllowed, filteredSelected])

  useEffect(() => {
    if (!connected || !brokerSession?.token || visibleSymbols.length === 0) {
      setLiveBySymbol({})
      return
    }
    let cancelled = false
    const token = brokerSession.token
    const load = () => {
      void getQuoteMany(token, visibleSymbols)
        .then((rows) => {
          if (cancelled) return
          const next: Record<string, LiveQuote> = {}
          for (const row of rows) {
            const sym = (row.symbol || '').toUpperCase()
            if (sym) next[sym] = row
          }
          setLiveBySymbol(next)
        })
        .catch(() => {
          if (!cancelled) setLiveBySymbol({})
        })
    }
    load()
    const handle = window.setInterval(load, 4000)
    return () => {
      cancelled = true
      window.clearInterval(handle)
    }
  }, [connected, brokerSession?.token, visibleSymbols])

  function openAddForm(symbol: string) {
    const key = normalizeSymbolInput(symbol).replace(/\./g, '')
    if (!key || selectedSet.has(key)) return
    const next = ALLOWED_SYMBOLS.includes(key) || key.length >= 4 ? key : null
    if (!next) return
    setDraft({ symbol: next, trades: '1', lotsize: '0.01' })
  }

  function saveDraft() {
    if (!draft) return
    const trades = Math.max(1, Math.min(100, Math.round(Number(draft.trades) || 1)))
    const lotsize = Math.max(0.01, Math.min(100, Number(draft.lotsize) || 0.01))
    const row: SelectedSymbolConfig = { symbol: draft.symbol, trades, lotsize }
    onChangeSelected([row, ...selected.filter((s) => s.symbol !== row.symbol)])
    setDraft(null)
    setQuery('')
    setTab('selected')
  }

  function removeSymbol(symbol: string) {
    onChangeSelected(selected.filter((s) => s.symbol !== symbol))
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const key = normalizeSymbolInput(query).replace(/\./g, '')
    if (!key) return
    const match = ALLOWED_SYMBOLS.find((s) => s === key || s.includes(key))
    openAddForm(match ?? key)
  }

  const emptyCopy =
    tab === 'allowed'
      ? query
        ? 'No matching allowed symbols'
        : 'All allowed symbols are already selected'
      : selected.length === 0
        ? 'No symbols selected yet'
        : 'No matches in selected'

  return (
    <div className="screen screen--quotes">
      <header className="quotes-header">
        <button type="button" className="quotes-back" onClick={onBack} aria-label="Back to Home">
          ‹
        </button>
        <div>
          <p className="quotes-kicker">Cyber Pulse</p>
          <h1>Quotes</h1>
        </div>
      </header>

      {!connected && (
        <div className="quotes-connect glass">
          <p>Connect MetaTrader 5 to see live bids. You can still pick symbols and lot sizes.</p>
          <button type="button" className="btn btn--primary" onClick={() => onConnectMt5?.()}>
            Connect MT5
          </button>
        </div>
      )}

      <div className="quotes-toggle" role="tablist" aria-label="Symbol lists">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'allowed'}
          className={`quotes-toggle__btn${tab === 'allowed' ? ' is-active' : ''}`}
          onClick={() => setTab('allowed')}
        >
          Allowed Symbols
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'selected'}
          className={`quotes-toggle__btn${tab === 'selected' ? ' is-active' : ''}`}
          onClick={() => setTab('selected')}
        >
          Selected Symbols
        </button>
      </div>

      <form className="quotes-search" onSubmit={onSubmit}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value.toUpperCase())}
          placeholder="Type or edit a symbol, e.g. XAUUSD"
          aria-label="Search or type a symbol"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
        <p className="quotes-search__hint">
          {connected
            ? 'Live MT5 quotes · tap Add to set Trades + Lotsize.'
            : 'Tap Add to set Trades + Lotsize, then Save to Selected.'}
        </p>
      </form>

      <section className="quotes-board" aria-live="polite">
        {visibleSymbols.length === 0 ? (
          <p className="quotes-empty">{emptyCopy}</p>
        ) : tab === 'allowed' ? (
          <ul className="quotes-pick-list">
            {filteredAllowed.map((symbol) => {
              const bid = connected ? liveBySymbol[symbol]?.bid : undefined
              return (
                <li key={symbol}>
                  <button type="button" className="quotes-pick" onClick={() => openAddForm(symbol)}>
                    <span className="quotes-pick__sym">{symbol}</span>
                    <span className="quotes-pick__meta">
                      <em>{formatBid(symbol, bid)}</em>
                      <small>Add →</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <ul className="quotes-pick-list">
            {filteredSelected.map((row) => {
              const bid = connected ? liveBySymbol[row.symbol]?.bid : undefined
              return (
                <li key={row.symbol}>
                  <button
                    type="button"
                    className="quotes-pick"
                    onClick={() => removeSymbol(row.symbol)}
                  >
                    <span className="quotes-pick__sym">
                      {row.symbol}
                      <small className="quotes-pick__cfg">
                        {row.trades} trade{row.trades === 1 ? '' : 's'} · lot{' '}
                        {formatLotsize(row.lotsize)}
                      </small>
                    </span>
                    <span className="quotes-pick__meta">
                      <em>{formatBid(row.symbol, bid)}</em>
                      <small>Remove</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <button type="button" className="quotes-done" onClick={onDone}>
        done · {selected.length} selected · Pulse robots use these
      </button>

      {draft && (
        <div className="quotes-add-modal" role="dialog" aria-label={`Add ${draft.symbol}`}>
          <form
            className="quotes-add-card glass-panel"
            onSubmit={(e) => {
              e.preventDefault()
              saveDraft()
            }}
          >
            <p className="quotes-add-card__kicker">Add symbol</p>
            <h2>{draft.symbol}</h2>
            <label>
              Trades
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                value={draft.trades}
                onChange={(e) => setDraft({ ...draft, trades: e.target.value })}
                aria-label="Trades count"
              />
            </label>
            <label>
              Lotsize
              <input
                type="number"
                inputMode="decimal"
                min={0.01}
                max={100}
                step={0.01}
                value={draft.lotsize}
                onChange={(e) => setDraft({ ...draft, lotsize: e.target.value })}
                aria-label="Lot size"
                placeholder="0.01"
              />
            </label>
            <div className="quotes-add-card__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
