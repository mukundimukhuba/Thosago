import { useState } from 'react'
import { AddRobotSheet } from '../components/AddRobotSheet'
import { ChartScannerFab } from '../components/ChartScannerFab'
import type { useRobots } from '../hooks/useRobots'

type RobotsApi = ReturnType<typeof useRobots>

type HomeScreenProps = {
  robotsApi: RobotsApi
  portalTarget?: HTMLElement | null
  onOpenQuotes: (symbol: string) => void
  onOpenSignup: () => void
  onOpenScanner: () => void
  botSignal?: string | null
  onDismissSignal?: () => void
}

export function HomeScreen({
  robotsApi,
  portalTarget,
  onOpenQuotes,
  onOpenSignup,
  onOpenScanner,
  botSignal = null,
  onDismissSignal,
}: HomeScreenProps) {
  const { robots, start, stop, add } = robotsApi
  const [sheet, setSheet] = useState<'add' | 'host' | null>(null)

  const active = robots[0] ?? null
  const islandLabel = active?.name ?? 'Cyber Pulse'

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

  return (
    <div className="screen screen--mt-stage">
      <div className="mt-hero" aria-hidden>
        <img src="/images/hero.jpg" alt="" className="mt-hero__img" />
        <div className="mt-hero__veil" />
        <div className="mt-hero__pulse" />
      </div>

      <ChartScannerFab onOpen={onOpenScanner} />

      <div className="mt-island" role="banner">
        <span className="mt-island__dot" aria-hidden />
        <span className="mt-island__name">{islandLabel}</span>
      </div>

      <div className="mt-stage">
        <div className="mt-control glass-panel">
          <div className="mt-actions" role="group" aria-label="Robot actions">
            <button type="button" className="mt-action" onClick={onStart}>
              <span className="mt-action__icon" aria-hidden>
                {active?.status === 'running' ? (
                  <svg viewBox="0 0 24 24" width="26" height="26">
                    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
                    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="26" height="26">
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
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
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
            <button
              type="button"
              className="mt-action mt-action--compact"
              onClick={onOpenSignup}
            >
              <span className="mt-action__icon" aria-hidden>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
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

        <p className="mt-powered">POWERED BY CYBER PULSE</p>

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

      {botSignal && (
        <div className="signal-toast" role="alertdialog" aria-label="Bot signal">
          <div className="signal-toast__card glass-panel">
            <p className="signal-toast__kicker">Control Bot</p>
            <p className="signal-toast__msg">{botSignal}</p>
            <button type="button" className="btn btn--primary" onClick={onDismissSignal}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
