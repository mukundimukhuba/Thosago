import { useEffect, useState } from 'react'
import { formatPrice, quoteForSymbol, WATCHLIST, type QuoteTick } from '../data/quotes'

type QuotesScreenProps = {
  symbol: string
  onBack: () => void
  onSelectSymbol: (symbol: string) => void
}

export function QuotesScreen({ symbol, onBack, onSelectSymbol }: QuotesScreenProps) {
  const [tick, setTick] = useState<QuoteTick>(() => quoteForSymbol(symbol))
  const [watch, setWatch] = useState<QuoteTick[]>(() =>
    WATCHLIST.map((s) => quoteForSymbol(s)),
  )

  useEffect(() => {
    setTick(quoteForSymbol(symbol))
    const id = window.setInterval(() => {
      setTick(quoteForSymbol(symbol))
      setWatch(WATCHLIST.map((s) => quoteForSymbol(s)))
    }, 900)
    return () => window.clearInterval(id)
  }, [symbol])

  const spread = tick.ask - tick.bid
  const up = tick.change >= 0

  return (
    <div className="screen screen--quotes">
      <header className="quotes-header">
        <button type="button" className="quotes-back" onClick={onBack} aria-label="Back to Home">
          ←
        </button>
        <div>
          <p className="quotes-kicker">Live quotes</p>
          <h1>{tick.symbol}</h1>
        </div>
      </header>

      <section className="quotes-hero glass" aria-live="polite">
        <div className="quotes-pair">
          <span className="quotes-pair__base">{tick.symbol.length === 6 ? tick.symbol.slice(0, 3) : tick.symbol}</span>
          {tick.symbol.length === 6 && (
            <>
              <span className="quotes-pair__sep">/</span>
              <span className="quotes-pair__quote">{tick.symbol.slice(3)}</span>
            </>
          )}
        </div>
        <div className="quotes-prices">
          <div>
            <span className="quotes-label">Bid</span>
            <strong className="quotes-bid">{formatPrice(tick.symbol, tick.bid)}</strong>
          </div>
          <div>
            <span className="quotes-label">Ask</span>
            <strong className="quotes-ask">{formatPrice(tick.symbol, tick.ask)}</strong>
          </div>
        </div>
        <div className="quotes-meta">
          <span>
            Spread <strong>{formatPrice(tick.symbol, spread)}</strong>
          </span>
          <span className={up ? 'is-up' : 'is-down'}>
            {up ? '+' : ''}
            {tick.change.toFixed(2)}%
          </span>
        </div>
        <div className="quotes-range">
          <span>L {formatPrice(tick.symbol, tick.low)}</span>
          <span>H {formatPrice(tick.symbol, tick.high)}</span>
        </div>
      </section>

      <section className="quotes-watch" aria-label="Watchlist">
        <h2>Watchlist</h2>
        <ul>
          {watch.map((row) => (
            <li key={row.symbol}>
              <button
                type="button"
                className={`quotes-row${row.symbol === tick.symbol ? ' is-active' : ''}`}
                onClick={() => onSelectSymbol(row.symbol)}
              >
                <span className="quotes-row__sym">{row.symbol}</span>
                <span className="quotes-row__px">
                  <em>{formatPrice(row.symbol, row.bid)}</em>
                  <small className={row.change >= 0 ? 'is-up' : 'is-down'}>
                    {row.change >= 0 ? '+' : ''}
                    {row.change.toFixed(2)}%
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
