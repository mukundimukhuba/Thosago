import { useMemo, useState } from 'react'
import {
  formatMoney,
  getMt5Balance,
  loadTodayTradeStats,
} from '../data/tradeStats'
import type { BrokerSession } from '../data/brokers'

type StartPulsePopupProps = {
  eaName: string
  eaImage: string
  seedKey?: string
  brokerSession: BrokerSession | null
  onClose: () => void
}

export function StartPulsePopup({
  eaName,
  eaImage,
  seedKey = 'default',
  brokerSession,
  onClose,
}: StartPulsePopupProps) {
  const [phase, setPhase] = useState<'orb' | 'stats'>('orb')
  const stats = useMemo(() => loadTodayTradeStats(seedKey), [seedKey])
  const balance = useMemo(() => getMt5Balance(brokerSession), [brokerSession])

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
          <p className="start-pulse__kicker">Today · Africa/Johannesburg</p>
          <h2>{eaName}</h2>
          <div className="start-pulse__rows">
            <div className="start-pulse__row is-won">
              <span>Won</span>
              <strong>{stats.won}</strong>
            </div>
            <div className="start-pulse__row is-lost">
              <span>Lost</span>
              <strong>{stats.lost}</strong>
            </div>
            <div className={`start-pulse__row is-balance${balance.source === 'mock' ? ' is-mock' : ''}`}>
              <span>MT5 balance</span>
              <strong>{formatMoney(balance.amount, balance.currency)}</strong>
            </div>
          </div>
          <p className={`start-pulse__balance-note${balance.source === 'mock' ? ' is-mock' : ''}`}>
            {balance.label}
          </p>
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
