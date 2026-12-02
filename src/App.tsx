import { useCallback, useState } from 'react'
import { BottomNav, type TabId } from './components/BottomNav'
import { useRobots } from './hooks/useRobots'
import { HomeScreen } from './screens/HomeScreen'
import { MetaTraderScreen } from './screens/MetaTraderScreen'
import { SettingsScreen } from './screens/SettingsScreen'

export default function App() {
  const [tab, setTab] = useState<TabId>('metatrader')
  const [shellEl, setShellEl] = useState<HTMLDivElement | null>(null)
  const robotsApi = useRobots()
  const runningCount = robotsApi.robots.filter((r) => r.status === 'running').length

  const shellRef = useCallback((node: HTMLDivElement | null) => {
    setShellEl(node)
  }, [])

  return (
    <div className={`app-shell${tab === 'metatrader' ? ' app-shell--stage' : ''}`} ref={shellRef}>
      {tab !== 'metatrader' && <div className="app-atmosphere" aria-hidden />}
      <main className="app-main">
        <div className={tab === 'metatrader' ? 'tab-pane is-active' : 'tab-pane'} hidden={tab !== 'metatrader'}>
          <MetaTraderScreen robotsApi={robotsApi} portalTarget={shellEl} />
        </div>
        <div className={tab === 'home' ? 'tab-pane is-active' : 'tab-pane'} hidden={tab !== 'home'}>
          <HomeScreen robotCount={robotsApi.robots.length} runningCount={runningCount} />
        </div>
        <div className={tab === 'settings' ? 'tab-pane is-active' : 'tab-pane'} hidden={tab !== 'settings'}>
          <SettingsScreen />
        </div>
      </main>
      <BottomNav active={tab} onChange={setTab} />
    </div>
  )
}
