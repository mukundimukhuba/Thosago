import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type TabId } from './components/BottomNav'
import {
  loadBrokerSession,
  restoreBrokerSession,
  saveBrokerSession,
  type BrokerSession,
} from './data/brokers'
import {
  loadPortalAdmin,
  savePortalAdmin,
  type PortalAdminSession,
} from './data/portalAuth'
import {
  getEAById,
  findLicenseByKey,
  resolveValidSession,
  type ClientSession,
} from './data/portalStore'
import { useRobots } from './hooks/useRobots'
import { ChartScannerScreen } from './screens/ChartScannerScreen'
import { EaHubScreen } from './screens/EaHubScreen'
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

type HashRoute = 'portal' | 'signup' | 'ea' | 'scanner' | 'home' | null

function routeFromHash(): HashRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase()
  if (raw === 'portal' || raw === 'signup' || raw === 'ea' || raw === 'scanner' || raw === 'home') {
    return raw
  }
  return null
}

function setHash(route: 'portal' | 'signup' | 'ea' | 'scanner') {
  if (window.location.hash.replace(/^#\/?/, '') === route) return
  window.location.hash = route
}

/**
 * Gate visitor routes:
 * - no valid license → #signup (never Home / #ea / #scanner)
 * - valid license → #ea hub (default); portal/scanner/signup still reachable
 */
function applyVisitorGate(session: ClientSession | null): HashRoute {
  const hash = routeFromHash()

  if (hash === 'portal') return 'portal'

  if (!session) {
    if (hash !== 'signup') setHash('signup')
    return 'signup'
  }

  if (hash === 'signup') return 'signup'
  if (hash === 'scanner') return 'scanner'
  if (hash === 'ea' || hash === 'home' || hash === null) {
    if (hash !== 'ea') setHash('ea')
    return 'ea'
  }
  return 'ea'
}

export default function App() {
  const [tab, setTab] = useState<TabId>('home')
  const [shellEl, setShellEl] = useState<HTMLDivElement | null>(null)
  const [quotesOpen, setQuotesOpen] = useState(false)
  const [selectedSymbols, setSelectedSymbols] = useState<SelectedSymbolConfig[]>(() =>
    typeof window !== 'undefined'
      ? loadSelectedSymbols()
      : [{ symbol: 'XAUUSD', trades: 1, lotsize: 0.01 }],
  )
  const [brokerSession, setBrokerSession] = useState<BrokerSession | null>(() =>
    typeof window !== 'undefined' ? loadBrokerSession() : null,
  )
  const [accentId, setAccentId] = useState<AccentId>('crimson')
  const [clientSession, setClientSession] = useState<ClientSession | null>(() =>
    typeof window !== 'undefined' ? resolveValidSession() : null,
  )
  const [route, setRoute] = useState<HashRoute>(() => {
    if (typeof window === 'undefined') return 'signup'
    return applyVisitorGate(resolveValidSession())
  })
  const [portalAdmin, setPortalAdmin] = useState<PortalAdminSession | null>(() =>
    typeof window !== 'undefined' ? loadPortalAdmin() : null,
  )
  const [botSignal, setBotSignal] = useState<string | null>(null)
  const robotsApi = useRobots()

  const licenseEaName = (() => {
    if (!clientSession) return 'Cyber Pulse'
    const ea = getEAById(clientSession.eaId)
    if (ea?.name?.trim()) return ea.name.trim()
    const lic = findLicenseByKey(clientSession.licenseKey)
    return lic?.eaName?.trim() || 'Cyber Pulse'
  })()

  const shellRef = useCallback((node: HTMLDivElement | null) => {
    setShellEl(node)
  }, [])

  useEffect(() => {
    applyAccent(accentById(accentId))
  }, [accentId])

  // Persist MT5 across refresh/exit; re-validate token once on boot
  useEffect(() => {
    saveBrokerSession(brokerSession)
  }, [brokerSession])

  useEffect(() => {
    let cancelled = false
    void restoreBrokerSession().then((session) => {
      if (cancelled) return
      setBrokerSession(session)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    function syncFromHash() {
      const session = resolveValidSession()
      setClientSession(session)
      if (routeFromHash() === 'portal') {
        setPortalAdmin(loadPortalAdmin())
      }
      setRoute(applyVisitorGate(session))
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  function setSelectedAndPersist(rows: SelectedSymbolConfig[]) {
    setSelectedSymbols(rows)
    saveSelectedSymbols(rows)
  }

  function openQuotes(symbol: string) {
    if (!clientSession) {
      setHash('signup')
      setRoute('signup')
      return
    }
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
    const session = resolveValidSession()
    setClientSession(session)
    if (session) {
      setRoute('ea')
      setHash('ea')
      setTab('home')
      return
    }
    setRoute('signup')
    setHash('signup')
  }

  function changeTab(next: TabId) {
    setQuotesOpen(false)
    const session = resolveValidSession()
    setClientSession(session)
    if (!session) {
      setRoute('signup')
      setHash('signup')
      return
    }
    if (route === 'portal' || route === 'signup' || route === 'scanner') {
      setRoute('ea')
      setHash('ea')
    }
    setTab(next)
  }

  function openPortal() {
    setQuotesOpen(false)
    setPortalAdmin(loadPortalAdmin())
    setRoute('portal')
    setHash('portal')
  }

  function openSignup() {
    setQuotesOpen(false)
    setBotSignal(null)
    setRoute('signup')
    setHash('signup')
  }

  function openScanner() {
    if (!clientSession) {
      openSignup()
      return
    }
    setQuotesOpen(false)
    setRoute('scanner')
    setHash('scanner')
  }

  function closeScanner() {
    const session = resolveValidSession()
    setClientSession(session)
    if (session) {
      setRoute('ea')
      setHash('ea')
      setTab('home')
      return
    }
    setRoute('signup')
    setHash('signup')
  }

  /** EXIT PORTAL → auth gate (stay on #portal), not app Home */
  function exitPortalToAuth() {
    savePortalAdmin(null)
    setPortalAdmin(null)
    setRoute('portal')
    setHash('portal')
  }

  function onPortalAuthed(session: PortalAdminSession) {
    savePortalAdmin(session)
    setPortalAdmin(session)
    setRoute('portal')
    setHash('portal')
  }

  function onActivated(session: ClientSession) {
    setClientSession(session)
    setRoute('ea')
    setTab('home')
    setHash('ea')
  }

  function onLicenseRevoked() {
    setClientSession(null)
    setQuotesOpen(false)
    setBotSignal(null)
    setTab('home')
    setRoute('signup')
    setHash('signup')
  }

  function broadcastSignal(signal: string) {
    setBotSignal(signal)
    leavePortalRoute()
  }

  const portalOpen = route === 'portal'
  const signupOpen = route === 'signup' || (!clientSession && route !== 'portal')
  const scannerOpen = route === 'scanner' && Boolean(clientSession)
  const eaHubOpen = Boolean(clientSession) && !signupOpen && !portalOpen && !scannerOpen
  const stageMode = tab === 'home' && !quotesOpen && eaHubOpen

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
            brokerSession={brokerSession}
            selectedSymbols={selectedSymbols}
            eaName={licenseEaName}
            onGoConnectBroker={() => {
              setRoute('ea')
              setHash('ea')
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
              brokerSession={brokerSession}
              onConnectMt5={() => {
                setQuotesOpen(false)
                setTab('metatrader')
              }}
            />
          ) : clientSession ? (
            <EaHubScreen
              session={clientSession}
              robotsApi={robotsApi}
              portalTarget={shellEl}
              onOpenQuotes={openQuotes}
              onRevoked={onLicenseRevoked}
              onOpenScanner={openScanner}
              brokerSession={brokerSession}
              onConnectMt5={() => setTab('metatrader')}
              botSignal={botSignal}
              onDismissSignal={() => setBotSignal(null)}
            />
          ) : null}
        </div>
        <div
          className={tab === 'metatrader' ? 'tab-pane is-active' : 'tab-pane'}
          hidden={tab !== 'metatrader'}
        >
          <MetaTraderScreen
            session={brokerSession}
            eaName={licenseEaName}
            onConnect={(session) => {
              saveBrokerSession(session)
              setBrokerSession(session)
            }}
            onDisconnect={() => {
              saveBrokerSession(null)
              setBrokerSession(null)
            }}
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
