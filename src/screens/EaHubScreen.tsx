import { useEffect, useState } from 'react'
import { AddRobotSheet } from '../components/AddRobotSheet'
import { ChartScannerFab } from '../components/ChartScannerFab'
import { StartPulsePopup } from '../components/StartPulsePopup'
import type { BrokerSession } from '../data/brokers'
import {
  getEAById,
  revokeLicenseKey,
  saveSession,
  type ClientSession,
  type PulseEA,
} from '../data/portalStore'
import type { useRobots } from '../hooks/useRobots'

type RobotsApi = ReturnType<typeof useRobots>

type EaHubScreenProps = {
  session: ClientSession
  robotsApi: RobotsApi
  portalTarget?: HTMLElement | null
  onOpenQuotes: (symbol: string) => void
  onRevoked: () => void
  onOpenScanner: () => void
  brokerSession?: BrokerSession | null
  onConnectMt5?: () => void
  botSignal?: string | null
  onDismissSignal?: () => void
}

export function EaHubScreen({
  session,
  robotsApi,
  portalTarget,
  onOpenQuotes,
  onRevoked,
  onOpenScanner,
  brokerSession = null,
  onConnectMt5,
  botSignal = null,
  onDismissSignal,
}: EaHubScreenProps) {
  const { robots, start, stop, add } = robotsApi
  const [sheet, setSheet] = useState<'add' | 'host' | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [pulseOpen, setPulseOpen] = useState(false)
  const [ea, setEa] = useState<PulseEA | null>(() => getEAById(session.eaId))

  useEffect(() => {
    function refresh() {
      setEa(getEAById(session.eaId))
    }
    refresh()
    window.addEventListener('cyber-pulse-eas-updated', refresh)
    window.addEventListener('storage', refresh)
    const id = window.setInterval(refresh, 1500)
    return () => {
      window.removeEventListener('cyber-pulse-eas-updated', refresh)
      window.removeEventListener('storage', refresh)
      window.clearInterval(id)
    }
  }, [session.eaId])

  const active = robots[0] ?? null
  const hubName = ea?.name ?? 'Cyber Pulse'
  const hubImage = ea?.imageDataUrl || '/images/logo.jpg'
  const defaultSymbol = ea?.symbols[0] ?? active?.symbol ?? 'XAUUSD'

  function onStart() {
    if (active?.status === 'running') {
      stop(active.id)
      return
    }
    if (active) start(active.id)
    setPulseOpen(true)
  }

  function onQuotes() {
    const symbol = active?.symbol ?? defaultSymbol
    if (active) robotsApi.quotes(active.id)
    onOpenQuotes(symbol)
  }

  function confirmRevoke() {
    revokeLicenseKey({ licenseId: session.licenseId, licenseKey: session.licenseKey })
    saveSession(null)
    setConfirmRemove(false)
    onRevoked()
  }

  return (
    <div className="screen screen--mt-stage">
      <div className="mt-hero" aria-hidden>
        <img src={hubImage} alt="" className="mt-hero__img mt-hero__img--ea" />
        <div className="mt-hero__veil" />
        <div className="mt-hero__pulse" />
      </div>

      <ChartScannerFab onOpen={onOpenScanner} />

      <div className="mt-island" role="banner">
        <span className="mt-island__dot" aria-hidden />
        <span className="mt-island__name">{hubName}</span>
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
              onClick={() => setConfirmRemove(true)}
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
            <img src={hubImage} alt="" />
          </div>
        </div>
      </div>

      <AddRobotSheet
        mode={sheet}
        onClose={() => setSheet(null)}
        onSubmit={(name, symbol, hosted) => add(name || hubName, symbol || defaultSymbol, hosted)}
        portalTarget={portalTarget}
      />

      {pulseOpen && (
        <StartPulsePopup
          eaName={hubName}
          eaImage={hubImage}
          brokerSession={brokerSession}
          onClose={() => setPulseOpen(false)}
          onConnectMt5={onConnectMt5}
        />
      )}

      {confirmRemove && (
        <div className="signal-toast" role="alertdialog" aria-label="Revoke license key">
          <div className="signal-toast__card glass-panel">
            <p className="signal-toast__kicker">Remove activation</p>
            <p className="signal-toast__msg">
              The key will be revoked and will need new one from your mentor.
            </p>
            <div className="signal-toast__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setConfirmRemove(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" onClick={confirmRevoke}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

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
