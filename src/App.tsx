import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type TabId } from './components/BottomNav'
import type { BrokerSession } from './data/brokers'
import {
  loadPortalAdmin,
  savePortalAdmin,
  type PortalAdminSession,
} from './data/portalAuth'
import { loadSession, type ClientSession } from './data/portalStore'
import { useRobots } from './hooks/useRobots'
import { ChartScannerScreen } from './screens/ChartScannerScreen'
import { EaHubScreen } from './screens/EaHubScreen'
import { HomeScreen } from './screens/HomeScreen'
import { MetaTraderScreen } from './screens/MetaTraderScreen'
import { PortalAuthScreen } from './screens/PortalAuthScreen'
import { PortalScreen } from './screens/PortalScreen'
import {
  loadSelectedSymbols,
  saveSelectedSymbols,
  type SelectedSymbolConfig,
} from './data/quotes'
import { QuotesScreen } from './screens/QuotesScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { SignupScreen } from './screens/SignupScreen'
import { accentById, applyAccent, type AccentId } from './theme/accents'

type HashRoute = 'portal' | 'signup' | 'ea' | 'scanner' | null

function routeFromHash(): HashRoute {
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (raw === 'portal' || raw === 'signup' || raw === 'ea' || raw === 'scanner') return raw
  return null
}

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search)
}

export default function App() {
  const [tab, setTab] = useState<TabId>('home')
  const [shellEl, setShellEl] = useState<HTMLDivElement | null>(null)
  const [quotesOpen, setQuotesOpen] = useState(false)
  const [selectedSymbols, setSelectedSymbols] = useState<SelectedSymbolConfig[]>(() =>
    typeof window !== 'undefined' ? loadSelectedSymbols() : [{ symbol: 'XAUUSD', trades: 1, lotsize: 0.01 }],
  )
  const [brokerSession, setBrokerSession] = useState<BrokerSession | null>(null)
  const [accentId, setAccentId] = useState<AccentId>('crimson')
  const [route, setRoute] = useState<HashRoute>(() =>
    typeof window !== 'undefined' ? routeFromHash() : null,
  )
  const [clientSession, setClientSession] = useState<ClientSession | null>(() =>
    typeof window !== 'undefined' ? loadSession() : null,
  )
  const [portalAdmin, setPortalAdmin] = useState<PortalAdminSession | null>(() =>
    typeof window !== 'undefined' ? loadPortalAdmin() : null,
  )
  const [botSignal, setBotSignal] = useState<string | null>(null)
  const robotsApi = useRobots()

  const shellRef = useCallback((node: HTMLDivElement | null) => {
    setShellEl(node)
  }, [])

  useEffect(() => {
    applyAccent(accentById(accentId))
  }, [accentId])

  useEffect(() => {
    function onHash() {
      const next = routeFromHash()
      setRoute(next)
      if (next === 'ea') {
        setClientSession(loadSession())
      }
      if (next === 'portal') {
        setPortalAdmin(loadPortalAdmin())
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function setSelectedAndPersist(rows: SelectedSymbolConfig[]) {
    setSelectedSymbols(rows)
    saveSelectedSymbols(rows)
  }

  function openQuotes(symbol: string) {
    setSelectedSymbols((prev) => {
      if (prev.some((r) => r.symbol === symbol)) return prev
      const next = [{ symbol, trades: 1, lotsize: 0.01 }, ...prev]
      saveSelectedSymbols(next)
      return next
    })
    setQuotesOpen(true)
    setTab('home')
  }

  function closeQuotes() {
    setQuotesOpen(false)
  }

  function leavePortalRoute() {
    setQuotesOpen(false)
    if (clientSession) {
      setRoute('ea')
      window.location.hash = 'ea'
      setTab('home')
      return
    }
    setRoute(null)
    clearHash()
    setTab('home')
  }

  function changeTab(next: TabId) {
    setQuotesOpen(false)
    if (route === 'portal' || route === 'signup' || route === 'scanner') {
      setRoute(clientSession ? 'ea' : null)
      if (clientSession) window.location.hash = 'ea'
      else if (window.location.hash) clearHash()
    }
    setTab(next)
  }

  function openPortal() {
    setQuotesOpen(false)
    setPortalAdmin(loadPortalAdmin())
    setRoute('portal')
    window.location.hash = 'portal'
  }

  function openSignup() {
    setQuotesOpen(false)
    setBotSignal(null)
    setRoute('signup')
    window.location.hash = 'signup'
  }

  function openScanner() {
    setQuotesOpen(false)
    setRoute('scanner')
    window.location.hash = 'scanner'
  }

  function closeScanner() {
    if (clientSession) {
      setRoute('ea')
      window.location.hash = 'ea'
      setTab('home')
      return
    }
    setRoute(null)
    clearHash()
    setTab('home')
  }

  /** EXIT PORTAL → auth gate (stay on #portal), not app Home */
  function exitPortalToAuth() {
    savePortalAdmin(null)
    setPortalAdmin(null)
    setRoute('portal')
    window.location.hash = 'portal'
  }

  function onPortalAuthed(session: PortalAdminSession) {
    savePortalAdmin(session)
    setPortalAdmin(session)
    setRoute('portal')
    window.location.hash = 'portal'
  }

  function onActivated(session: ClientSession) {
    setClientSession(session)
    setRoute('ea')
    setTab('home')
    window.location.hash = 'ea'
  }

  function onLicenseRevoked() {
    setClientSession(null)
    setQuotesOpen(false)
    setBotSignal(null)
    setTab('home')
    setRoute('signup')
    window.location.hash = 'signup'
  }

  function broadcastSignal(signal: string) {
    setBotSignal(signal)
    leavePortalRoute()
  }

  const portalOpen = route === 'portal'
  const signupOpen = route === 'signup'
  const scannerOpen = route === 'scanner'
  const eaHubOpen =
    route === 'ea' ||
    (Boolean(clientSession) && route !== 'signup' && route !== 'portal' && route !== 'scanner')
  const stageMode =
    tab === 'home' &&
    !quotesOpen &&
    !portalOpen &&
    !signupOpen &&
    !scannerOpen &&
    (eaHubOpen || !clientSession)

  if (portalOpen) {
    return (
      <div className="app-shell" ref={shellRef}>
        <div className="app-atmosphere" aria-hidden />
        <main className="app-main app-main--portal">
          {portalAdmin ? (
            <PortalScreen
              admin={portalAdmin}
              onExit={exitPortalToAuth}
              onBroadcastSignal={broadcastSignal}
            />
          ) : (
            <PortalAuthScreen onAuthed={onPortalAuthed} onBackToSite={leavePortalRoute} />
          )}
        </main>
      </div>
    )
  }

  if (signupOpen) {
    return (
      <div className="app-shell" ref={shellRef}>
        <div className="app-atmosphere" aria-hidden />
        <main className="app-main app-main--signup">
          <SignupScreen onOpenPortal={openPortal} onActivated={onActivated} />
        </main>
      </div>
    )
  }

  if (scannerOpen) {
    return (
      <div className="app-shell" ref={shellRef}>
        <div className="app-atmosphere" aria-hidden />
        <main className="app-main app-main--scanner">
          <ChartScannerScreen
            onBack={closeScanner}
            mt5Connected={Boolean(brokerSession)}
            onGoConnectBroker={() => {
              setRoute(clientSession ? 'ea' : null)
              if (clientSession) window.location.hash = 'ea'
              else clearHash()
              setTab('metatrader')
            }}
          />
        </main>
        <BottomNav active={tab} onChange={changeTab} onOpenPortal={openPortal} />
      </div>
    )
  }

  return (
    <div className={`app-shell${stageMode ? ' app-shell--stage' : ''}`} ref={shellRef}>
      {!stageMode && <div className="app-atmosphere" aria-hidden />}
      <main className="app-main">
        <div className={tab === 'home' ? 'tab-pane is-active' : 'tab-pane'} hidden={tab !== 'home'}>
          {quotesOpen ? (
            <QuotesScreen
              selected={selectedSymbols}
              onChangeSelected={setSelectedAndPersist}
              onBack={closeQuotes}
              onDone={closeQuotes}
              brokerConnected={Boolean(brokerSession)}
            />
          ) : clientSession ? (
            <EaHubScreen
              session={clientSession}
              robotsApi={robotsApi}
              portalTarget={shellEl}
              onOpenQuotes={openQuotes}
              onRevoked={onLicenseRevoked}
              onOpenScanner={openScanner}
              botSignal={botSignal}
              onDismissSignal={() => setBotSignal(null)}
            />
          ) : (
            <HomeScreen
              robotsApi={robotsApi}
              portalTarget={shellEl}
              onOpenQuotes={openQuotes}
              onOpenSignup={openSignup}
              onOpenScanner={openScanner}
              botSignal={botSignal}
              onDismissSignal={() => setBotSignal(null)}
            />
          )}
        </div>
        <div
          className={tab === 'metatrader' ? 'tab-pane is-active' : 'tab-pane'}
          hidden={tab !== 'metatrader'}
        >
          <MetaTraderScreen
            session={brokerSession}
            onConnect={setBrokerSession}
            onDisconnect={() => setBrokerSession(null)}
          />
        </div>
        <div
          className={tab === 'settings' ? 'tab-pane is-active' : 'tab-pane'}
          hidden={tab !== 'settings'}
        >
          <SettingsScreen accentId={accentId} onAccentChange={setAccentId} />
        </div>
      </main>
      <BottomNav active={tab} onChange={changeTab} onOpenPortal={openPortal} />
    </div>
  )
}
