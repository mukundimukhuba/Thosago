import { useState } from 'react'
import { AddRobotSheet } from '../components/AddRobotSheet'
import { Hero } from '../components/Hero'
import { NotificationBell } from '../components/NotificationBell'
import { RobotPanel } from '../components/RobotPanel'
import type { useRobots } from '../hooks/useRobots'

type RobotsApi = ReturnType<typeof useRobots>

type MetaTraderScreenProps = {
  robotsApi: RobotsApi
  portalTarget?: HTMLElement | null
}

const MOCK_NOTES = [
  'Nova Scalper filled +0.12 lot on EURUSD',
  'Host heartbeat stable · 3 bots online',
  'Gold pulse: XAUUSD volatility rising',
]

export function MetaTraderScreen({ robotsApi, portalTarget }: MetaTraderScreenProps) {
  const { robots, start, quotes, stop, remove, add } = robotsApi
  const [sheet, setSheet] = useState<'add' | 'host' | null>(null)
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [unread, setUnread] = useState(2)

  function toggleNotify() {
    setNotifyOpen((o) => {
      if (!o) setUnread(0)
      return !o
    })
  }

  return (
    <div className="screen screen--mt">
      <div className="top-chrome">
        <NotificationBell count={unread} open={notifyOpen} onClick={toggleNotify} />
      </div>

      {notifyOpen && (
        <div className="notify-panel glass" role="region" aria-label="Notifications">
          {MOCK_NOTES.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}

      <Hero />

      <section className="fleet" aria-label="Robot fleet">
        <div className="fleet__toolbar">
          <button type="button" className="btn btn--primary btn--wide" onClick={() => setSheet('add')}>
            ADD ROBOT
          </button>
          <button type="button" className="btn btn--outline btn--wide" onClick={() => setSheet('host')}>
            HOST ROBOT
          </button>
        </div>

        <div className="fleet__list">
          {robots.length === 0 ? (
            <p className="fleet__empty">No robots in the pulse. Add or host one to begin.</p>
          ) : (
            robots.map((robot, i) => (
              <RobotPanel
                key={robot.id}
                robot={robot}
                index={i}
                onStart={start}
                onQuotes={quotes}
                onRemove={remove}
                onStop={stop}
              />
            ))
          )}
        </div>
      </section>

      <AddRobotSheet
        mode={sheet}
        onClose={() => setSheet(null)}
        onSubmit={add}
        portalTarget={portalTarget}
      />
    </div>
  )
}
