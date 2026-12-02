import { useMemo, useState, type FormEvent } from 'react'
import { ALLOWED_SYMBOLS, normalizeSymbolInput, quoteForSymbol } from '../data/quotes'

type QuotesTab = 'allowed' | 'selected'

type QuotesScreenProps = {
  selected: string[]
  onChangeSelected: (symbols: string[]) => void
  onBack: () => void
  onDone: () => void
  brokerConnected?: boolean
}

export function QuotesScreen({
  selected,
  onChangeSelected,
  onBack,
  onDone,
  brokerConnected = false,
}: QuotesScreenProps) {
  const [tab, setTab] = useState<QuotesTab>('allowed')
  const [query, setQuery] = useState('')

  const selectedSet = useMemo(() => new Set(selected), [selected])

  const filteredAllowed = useMemo(() => {
    const q = normalizeSymbolInput(query).replace(/\./g, '')
    return ALLOWED_SYMBOLS.filter((s) => !selectedSet.has(s) && (!q || s.includes(q)))
  }, [query, selectedSet])

  const filteredSelected = useMemo(() => {
    const q = normalizeSymbolInput(query).replace(/\./g, '')
    return selected.filter((s) => !q || s.includes(q))
  }, [query, selected])

  function addSymbol(symbol: string) {
    const key = normalizeSymbolInput(symbol).replace(/\./g, '')
    if (!key || selectedSet.has(key)) return
    // Prefer catalog match; still allow typed custom symbols
    const next = ALLOWED_SYMBOLS.includes(key) || key.length >= 4 ? key : null
    if (!next) return
    onChangeSelected([next, ...selected])
    setQuery('')
    setTab('selected')
  }

  function removeSymbol(symbol: string) {
    onChangeSelected(selected.filter((s) => s !== symbol))
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const key = normalizeSymbolInput(query).replace(/\./g, '')
    if (!key) return
    const match = ALLOWED_SYMBOLS.find((s) => s === key || s.includes(key))
    addSymbol(match ?? key)
  }

  const list = tab === 'allowed' ? filteredAllowed : filteredSelected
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
          {brokerConnected
            ? 'Broker connected — type to search its symbols.'
            : 'Mock catalog — tap a symbol to move it into Selected.'}
        </p>
      </form>

      <section className="quotes-board" aria-live="polite">
        {list.length === 0 ? (
          <p className="quotes-empty">{emptyCopy}</p>
        ) : (
          <ul className="quotes-pick-list">
            {list.map((symbol) => {
              const tick = quoteForSymbol(symbol)
              return (
                <li key={symbol}>
                  <button
                    type="button"
                    className="quotes-pick"
                    onClick={() => (tab === 'allowed' ? addSymbol(symbol) : removeSymbol(symbol))}
                  >
                    <span className="quotes-pick__sym">{symbol}</span>
                    <span className="quotes-pick__meta">
                      <em>{tick.bid.toFixed(symbol.includes('JPY') || symbol.length > 6 ? 2 : 5)}</em>
                      <small>{tab === 'allowed' ? 'Add →' : 'Remove'}</small>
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
    </div>
  )
}
