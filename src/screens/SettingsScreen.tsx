import { useState } from 'react'

export function SettingsScreen() {
  const [alerts, setAlerts] = useState(true)
  const [haptics, setHaptics] = useState(true)
  const [themeGlow, setThemeGlow] = useState(true)

  return (
    <div className="screen screen--settings">
      <header className="settings-header">
        <h1>Settings</h1>
        <p>Tune how Cyber Pulse feels on your device.</p>
      </header>

      <ul className="settings-list glass">
        <li>
          <div>
            <strong>Trade alerts</strong>
            <span>Notify on fills and host heartbeats</span>
          </div>
          <button
            type="button"
            className={`toggle${alerts ? ' is-on' : ''}`}
            aria-pressed={alerts}
            onClick={() => setAlerts((v) => !v)}
          >
            <span className="toggle__knob" />
          </button>
        </li>
        <li>
          <div>
            <strong>Haptic taps</strong>
            <span>Subtle feedback on START / REMOVE</span>
          </div>
          <button
            type="button"
            className={`toggle${haptics ? ' is-on' : ''}`}
            aria-pressed={haptics}
            onClick={() => setHaptics((v) => !v)}
          >
            <span className="toggle__knob" />
          </button>
        </li>
        <li>
          <div>
            <strong>Red pulse glow</strong>
            <span>Ambient cyber bloom behind the hero</span>
          </div>
          <button
            type="button"
            className={`toggle${themeGlow ? ' is-on' : ''}`}
            aria-pressed={themeGlow}
            onClick={() => setThemeGlow((v) => !v)}
          >
            <span className="toggle__knob" />
          </button>
        </li>
      </ul>

      <p className="settings-foot">Cyber Pulse v1.0 · Mock robots · No broker API</p>
    </div>
  )
}
