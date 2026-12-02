import { useEffect, useState } from 'react'
import type { BrokerSession } from '../data/brokers'
import {
  formatMoney,
  formatSymbolDayLine,
  loadPulseSnapshot,
  type PulseSnapshot,
} from '../data/tradeStats'

type StartPulsePopupProps = {
  eaName: string
  eaImage: string
  brokerSession: BrokerSession | null
  onClose: () => void
  onConnectMt5?: () => void
}

export function StartPulsePopup({
  eaName,
  eaImage,
  brokerSession,
  onClose,
  onConnectMt5,
}: StartPulsePopupProps) {
  const [phase, setPhase] = useState<'orb' | 'stats'>('orb')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<PulseSnapshot | null>(null)
  const [symbolsOpen, setSymbolsOpen] = useState(false)

  useEffect(() => {
    if (phase !== 'stats') return
    let cancelled = false
    setLoading(true)
    setError(null)
    setSymbolsOpen(false)

    const refresh = (showSpinner: boolean) => {
      if (showSpinner) setLoading(true)
      void loadPulseSnapshot(brokerSession)
        .then((next) => {
          if (!cancelled) setSnapshot(next)
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setSnapshot(brokerSession?.token ? null : { connected: false })
            setError(err instanceof Error ? err.message : 'Could not load MT5 data')
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    refresh(true)
    const poll = window.setInterval(() => {
      if (brokerSession?.token) refresh(false)
    }, 5000)

    return () => {
      cancelled = true
      window.clearInterval(poll)
    }
  }, [phase, brokerSession])

  return (
    <div className="start-pulse" role="dialog" aria-label={`${eaName} pulse`}>
      <button type="button" className="start-pulse__backdrop" aria-label="Close" onClick={onClose} />

      {phase === 'orb' ? (
        <button
          type="button"
          className="start-pulse__orb"
          onClick={() => setPhase('stats')}
          aria-label={`Open ${eaName} today’s trades`}
        >
          <img src={eaImage} alt="" className="start-pulse__orb-img" />
          <span className="start-pulse__orb-ring" aria-hidden />
          <span className="start-pulse__orb-hint">Tap for today’s trades</span>
        </button>
      ) : (
        <div className="start-pulse__stats glass-panel">
          <p className="start-pulse__kicker">Today · Africa/Johannesburg · resets 00:00</p>
          <h2>{eaName}</h2>

          {loading && <p className="start-pulse__status">Loading MT5…</p>}
          {error && <p className="start-pulse__error">{error}</p>}

          {!loading && snapshot?.connected === false && (
            <div className="start-pulse__empty">
              <p>Connect MetaTrader 5 to see today’s won/lost trades and live balance.</p>
              <button
                type="button"
                className="btn btn--primary btn--wide"
                onClick={() => {
                  onClose()
                  onConnectMt5?.()
                }}
              >
                Connect MT5
              </button>
            </div>
          )}

          {!loading && snapshot?.connected === true && (
            <>
              {snapshot.running > 0 && (
                <div className="start-pulse__running" role="status">
                  <span className="start-pulse__running-dot" aria-hidden />
                  Running · {snapshot.running} open position
                  {snapshot.running === 1 ? '' : 's'}
                </div>
              )}

              <div className="start-pulse__rows">
                <button
                  type="button"
                  className="start-pulse__row is-won is-tappable"
                  onClick={() => setSymbolsOpen((v) => !v)}
                  aria-expanded={symbolsOpen}
                >
                  <span>Won</span>
                  <strong>{snapshot.stats.won}</strong>
                </button>
                <button
                  type="button"
                  className="start-pulse__row is-lost is-tappable"
                  onClick={() => setSymbolsOpen((v) => !v)}
                  aria-expanded={symbolsOpen}
                >
                  <span>Lost</span>
                  <strong>{snapshot.stats.lost}</strong>
                </button>
                <div className="start-pulse__row is-balance">
                  <span>MT5 balance</span>
                  <strong>
                    {formatMoney(snapshot.balance.amount, snapshot.balance.currency)}
                  </strong>
                </div>
              </div>

              {symbolsOpen && (
                <div className="start-pulse__symbols" aria-label="Per-symbol today">
                  <p className="start-pulse__symbols-kicker">Per symbol · today</p>
                  {snapshot.bySymbol.length === 0 ? (
                    <p className="start-pulse__status">No closed trades yet today.</p>
                  ) : (
                    <ul>
                      {snapshot.bySymbol.map((row) => (
                        <li key={row.symbol}>{formatSymbolDayLine(row)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <p className="start-pulse__balance-note">{snapshot.balance.label}</p>
            </>
          )}

          <div className="start-pulse__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setPhase('orb')}>
              Back
            </button>
            <button type="button" className="btn btn--primary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
