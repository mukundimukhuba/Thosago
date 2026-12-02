import type { CSSProperties } from 'react'
import { ACCENTS, type AccentId } from '../theme/accents'

type SettingsScreenProps = {
  accentId: AccentId
  onAccentChange: (id: AccentId) => void
}

export function SettingsScreen({ accentId, onAccentChange }: SettingsScreenProps) {
  return (
    <div className="screen screen--settings">
      <header className="settings-header">
        <h1>Settings</h1>
        <p>Accent color themes the whole Cyber Pulse UI.</p>
      </header>

      <section className="settings-accents glass" aria-label="Accent color">
        <h2>Accent</h2>
        <div className="accent-grid">
          {ACCENTS.map((accent) => (
            <button
              key={accent.id}
              type="button"
              className={`accent-swatch${accentId === accent.id ? ' is-active' : ''}`}
              style={{ '--swatch': accent.pulse } as CSSProperties}
              onClick={() => onAccentChange(accent.id)}
              aria-pressed={accentId === accent.id}
            >
              <span className="accent-swatch__dot" />
              <span className="accent-swatch__label">{accent.label}</span>
            </button>
          ))}
        </div>
      </section>

      <p className="settings-foot">Cyber Pulse · Mock MT5 · Theme applies app-wide</p>
    </div>
  )
}
