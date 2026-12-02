import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type TabId } from './components/BottomNav'
import type { BrokerSession } from './data/brokers'
import { useRobots } from './hooks/useRobots'
import { HomeScreen } from './screens/HomeScreen'
import { MetaTraderScreen } from './screens/MetaTraderScreen'
import { PortalScreen } from './screens/PortalScreen'
import { QuotesScreen } from './screens/QuotesScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { SignupScreen } from './screens/SignupScreen'
import { accentById, applyAccent, type AccentId } from './theme/accents'

type HashRoute = 'portal' | 'signup' | null

function routeFromHash(): HashRoute {
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (raw === 'portal') return 'portal'
  if (raw === 'signup') return 'signup'
  return null
}

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search)
}

export default function App() {
  const [tab, setTab] = useState<TabId>('home')
  const [shellEl, setShellEl] = useState<HTMLDivElement | null>(null)
  const [quotesOpen, setQuotesOpen] = useState(false)
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>(['XAUUSD'])
  const [brokerSession, setBrokerSession] = useState<BrokerSession | null>(null)
  const [accentId, setAccentId] = useState<AccentId>('crimson')
  const [route, setRoute] = useState<HashRoute>(() =>
    typeof window !== 'undefined' ? routeFromHash() : null,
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
      setRoute(routeFromHash())
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function openQuotes(symbol: string) {
    setSelectedSymbols((prev) => (prev.includes(symbol) ? prev : [symbol, ...prev]))
    setQuotesOpen(true)
    setTab('home')
  }

  function closeQuotes() {
    setQuotesOpen(false)
  }

  function changeTab(next: TabId) {
    setQuotesOpen(false)
    setRoute(null)
    if (window.location.hash) clearHash()
    setTab(next)
  }

  function openPortal() {
    setQuotesOpen(false)
    setRoute('portal')
    window.location.hash = 'portal'
  }

  function openSignup() {
    setQuotesOpen(false)
    setBotSignal(null)
    setRoute('signup')
    window.location.hash = 'signup'
  }

  function exitPortal(toHome = false) {
    setRoute(null)
    clearHash()
    setTab(toHome ? 'home' : 'settings')
  }

  function exitSignup() {
    setRoute(null)
    clearHash()
    setTab('home')
  }

  function broadcastSignal(signal: string) {
    setBotSignal(signal)
    exitPortal(true)
  }

  const portalOpen = route === 'portal'
  const signupOpen = route === 'signup'
  const stageMode = tab === 'home' && !quotesOpen && !portalOpen && !signupOpen

  if (portalOpen) {
    return (
      <div className="app-shell" ref={shellRef}>
        <div className="app-atmosphere" aria-hidden />
        <main className="app-main app-main--portal">
          <PortalScreen onExit={() => exitPortal(false)} onBroadcastSignal={broadcastSignal} />
        </main>
      </div>
    )
  }

  if (signupOpen) {
    return (
      <div className="app-shell" ref={shellRef}>
        <div className="app-atmosphere" aria-hidden />
        <main className="app-main app-main--signup">
          <SignupScreen onBack={exitSignup} onContinue={exitSignup} />
        </main>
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
              onChangeSelected={setSelectedSymbols}
              onBack={closeQuotes}
              onDone={closeQuotes}
              brokerConnected={Boolean(brokerSession)}
            />
          ) : (
            <HomeScreen
              robotsApi={robotsApi}
              portalTarget={shellEl}
              onOpenQuotes={openQuotes}
              onOpenSignup={openSignup}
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
