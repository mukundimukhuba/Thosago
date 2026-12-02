import { useState } from 'react'
import { AddRobotSheet } from '../components/AddRobotSheet'
import { NotificationBell } from '../components/NotificationBell'
import type { useRobots } from '../hooks/useRobots'

type RobotsApi = ReturnType<typeof useRobots>

type HomeScreenProps = {
  robotsApi: RobotsApi
  portalTarget?: HTMLElement | null
  onOpenQuotes: (symbol: string) => void
}

const MOCK_NOTES = [
  'Nova Scalper filled +0.12 lot on EURUSD',
  'Host heartbeat stable · 3 bots online',
  'Gold pulse: XAUUSD volatility rising',
]

export function HomeScreen({ robotsApi, portalTarget, onOpenQuotes }: HomeScreenProps) {
  const { robots, start, stop, remove, add } = robotsApi
  const [sheet, setSheet] = useState<'add' | 'host' | null>(null)
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [unread, setUnread] = useState(2)

  const active = robots[0] ?? null

  function toggleNotify() {
    setNotifyOpen((o) => {
      if (!o) setUnread(0)
      return !o
    })
  }

  function onStart() {
    if (!active) {
      setSheet('add')
      return
    }
    if (active.status === 'running') stop(active.id)
    else start(active.id)
  }

  function onQuotes() {
    const symbol = active?.symbol ?? 'XAUUSD'
    if (active) robotsApi.quotes(active.id)
    onOpenQuotes(symbol)
  }

  function onRemove() {
    if (!active) return
    remove(active.id)
  }

  return (
    <div className="screen screen--mt-stage">
      <div className="mt-hero" aria-hidden>
        <img src="/images/hero.jpg" alt="" className="mt-hero__img" />
        <div className="mt-hero__veil" />
        <div className="mt-hero__pulse" />
      </div>

      <div className="mt-top">
        <NotificationBell count={unread} open={notifyOpen} onClick={toggleNotify} />
      </div>

      {notifyOpen && (
        <div className="notify-panel glass" role="region" aria-label="Notifications">
          {MOCK_NOTES.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}

      <div className="mt-stage">
        <div className="mt-control glass-panel">
          <h1 className="mt-control__brand">Cyber Pulse</h1>
          <div className="mt-actions" role="group" aria-label="Robot actions">
            <button type="button" className="mt-action" onClick={onStart}>
              <span className="mt-action__icon" aria-hidden>
                {active?.status === 'running' ? (
                  <svg viewBox="0 0 24 24" width="28" height="28">
                    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
                    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="28" height="28">
                    <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
                  </svg>
                )}
              </span>
              <span className="mt-action__label">{active?.status === 'running' ? 'STOP' : 'START'}</span>
            </button>
            <button
              type="button"
              className={`mt-action${active?.status === 'quotes' ? ' is-lit' : ''}`}
              onClick={onQuotes}
            >
              <span className="mt-action__icon" aria-hidden>
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
                  <path
                    d="M3 16.5 8.2 10l3.3 3.8L17 7.5 21 12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="mt-action__label">QUOTES</span>
            </button>
            <button type="button" className="mt-action" onClick={onRemove} disabled={!active}>
              <span className="mt-action__icon" aria-hidden>
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
                  <path
                    d="M5 7h14M10 7V5h4v2m-6 0 1 12h6l1-12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="mt-action__label">REMOVE</span>
            </button>
          </div>
        </div>

        <p className="mt-powered">POWERED BY Pulse Core</p>

        <div className="mt-dock glass-panel">
          <div className="mt-dock__add-block">
            <span className="mt-dock__plus" aria-hidden>
              +
            </span>
            <div className="mt-dock__labels">
              <button type="button" className="mt-dock__primary" onClick={() => setSheet('add')}>
                ADD ROBOT
              </button>
              <button type="button" className="mt-dock__secondary" onClick={() => setSheet('host')}>
                HOST ROBOT
              </button>
            </div>
          </div>
          <div className="mt-dock__avatar" aria-hidden>
            <img src="/images/hero.jpg" alt="" />
          </div>
        </div>
      </div>

      <AddRobotSheet
        mode={sheet}
        onClose={() => setSheet(null)}
        onSubmit={add}
        portalTarget={portalTarget}
      />
    </div>
  )
}
