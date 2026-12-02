import { useEffect, useState } from 'react'
import { ControlBotPanel } from '../portal/ControlBotPanel'
import { GenerateKeyPanel } from '../portal/GenerateKeyPanel'
import { KeyStatsPanel } from '../portal/KeyStatsPanel'
import { ManageEAsPanel } from '../portal/ManageEAsPanel'
import { MentorsPanel } from '../portal/MentorsPanel'
import { SubscriptionPanel } from '../portal/SubscriptionPanel'
import {
  loadEAs,
  loadLicenses,
  saveEAs,
  saveLicenses,
  type LicenseKey,
  type PulseEA,
} from '../data/portalStore'

type PortalScreenProps = {
  onExit: () => void
  onBroadcastSignal: (signal: string) => void
}

type MenuItem = { id: string; label: string; icon: string }
type MenuSection = { title: string; items: MenuItem[] }

const MENU: MenuSection[] = [
  {
    title: 'Main',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: '▦' },
      { id: 'generate', label: 'Generate Key', icon: '⌘' },
      { id: 'eas', label: 'Manage EAs', icon: '◎' },
      { id: 'stats', label: 'Key Stats', icon: '↗' },
      { id: 'control', label: 'Control Bot', icon: '↕' },
    ],
  },
  {
    title: 'Management',
    items: [
      { id: 'mentors', label: 'Mentors', icon: '▣' },
      { id: 'subscription', label: 'Subscription', icon: '⬡' },
    ],
  },
  {
    title: 'Recovery',
    items: [{ id: 'reactivate', label: 'Re-Activate Key', icon: '↻' }],
  },
  {
    title: 'Affiliate',
    items: [{ id: 'affiliate', label: 'Affiliate Portal', icon: '⛓' }],
  },
]

const LICENCE_MAX = 400

export function PortalScreen({ onExit, onBroadcastSignal }: PortalScreenProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeItem, setActiveItem] = useState('dashboard')
  const [eas, setEas] = useState<PulseEA[]>([])
  const [licenses, setLicenses] = useState<LicenseKey[]>([])

  useEffect(() => {
    setEas(loadEAs())
    setLicenses(loadLicenses())
  }, [])

  function updateEAs(next: PulseEA[]) {
    setEas(next)
    saveEAs(next)
  }

  function addLicense(key: LicenseKey) {
    const next = [key, ...licenses]
    setLicenses(next)
    saveLicenses(next)
  }

  function pickItem(id: string) {
    setActiveItem(id)
    setMenuOpen(false)
  }

  const usedPct = Math.max(
    licenses.length ? 1 : 0,
    Math.round((licenses.length / LICENCE_MAX) * 100),
  )

  const firstCreatedEa = [...eas].sort((a, b) => a.createdAt - b.createdAt)[0]
  const portalAvatarSrc = firstCreatedEa?.imageDataUrl || '/images/hero.jpg'

  const titles: Record<string, string> = {
    dashboard: 'Portal',
    generate: 'Generate Key',
    eas: 'Manage EAs',
    stats: 'Key Stats',
    control: 'Control Bot',
    mentors: 'Mentors',
    subscription: 'Subscription',
    reactivate: 'Re-Activate Key',
    affiliate: 'Affiliate Portal',
  }

  return (
    <div className="screen screen--portal">
      <header className="portal-top">
        <div>
          <p className="portal-kicker">Cyber Pulse</p>
          <h1>{titles[activeItem] ?? 'Portal'}</h1>
        </div>
        <div className="portal-top__actions">
          <div className="portal-avatar" aria-hidden>
            <img src={portalAvatarSrc} alt="" />
          </div>
          <button
            type="button"
            className="portal-burger"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      {activeItem === 'dashboard' && (
        <>
          <div className="portal-chips">
            <span className="portal-chip">Mentor ID: 6602</span>
            <span className="portal-chip portal-chip--mute">
              {new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>

          <div className="portal-status glass" role="status">
            <span className="portal-status__dot" aria-hidden />
            <p>All systems operational — hosting, licensing engine, and EA delivery are online.</p>
          </div>

          <section className="portal-cards" aria-label="Portal summary">
            <article className="portal-card portal-card--licence glass">
              <div className="portal-card__head">
                <h2>Licence usage</h2>
                <span className="portal-card__badge" aria-hidden>
                  ⌁
                </span>
              </div>
              <p className="portal-card__metric">
                <strong>{licenses.length}</strong>
                <span> / {LICENCE_MAX}</span>
              </p>
              <div className="portal-card__bar" aria-hidden>
                <i style={{ width: `${Math.min(100, usedPct)}%` }} />
              </div>
              <p className="portal-card__sub">{usedPct}% used · Generated out of maximum</p>
              <button type="button" className="btn btn--primary btn--wide" onClick={() => pickItem('generate')}>
                Generate Key
              </button>
            </article>

            <article className="portal-card portal-card--subs glass">
              <div className="portal-card__head">
                <h2>Active subscriptions</h2>
                <span className="portal-card__badge" aria-hidden>
                  ∞
                </span>
              </div>
              <p className="portal-card__metric">
                <strong>{licenses.length}</strong>
              </p>
              <p className="portal-card__sub">Current active EA users</p>
            </article>

            <article className="portal-card portal-card--eas glass">
              <div className="portal-card__head">
                <h2>Total EAs</h2>
                <span className="portal-card__badge" aria-hidden>
                  ◈
                </span>
              </div>
              <p className="portal-card__metric">
                <strong>{eas.length}</strong>
              </p>
              <p className="portal-card__sub">All EAs you are licensing</p>
            </article>
          </section>
        </>
      )}

      {activeItem === 'generate' && <GenerateKeyPanel eas={eas} onCreated={addLicense} />}
      {activeItem === 'eas' && <ManageEAsPanel eas={eas} onChange={updateEAs} />}
      {activeItem === 'stats' && <KeyStatsPanel licenses={licenses} />}
      {activeItem === 'control' && (
        <ControlBotPanel
          onBroadcast={(signal) => {
            onBroadcastSignal(signal)
          }}
        />
      )}
      {activeItem === 'mentors' && <MentorsPanel />}
      {activeItem === 'subscription' && <SubscriptionPanel />}

      {(activeItem === 'reactivate' || activeItem === 'affiliate') && (
        <p className="portal-empty glass">Coming soon — mock shell for {titles[activeItem]}.</p>
      )}

      {menuOpen && (
        <div className="portal-menu-backdrop" role="presentation" onClick={() => setMenuOpen(false)}>
          <aside
            className="portal-menu"
            role="dialog"
            aria-label="Portal menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-menu__head">
              <strong>Pulse menu</strong>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            {MENU.map((section) => (
              <div key={section.title} className="portal-menu__section">
                <p className="portal-menu__title">{section.title}</p>
                <ul>
                  {section.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`portal-menu__item${activeItem === item.id ? ' is-active' : ''}`}
                        onClick={() => pickItem(item.id)}
                      >
                        <span aria-hidden>{item.icon}</span>
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <button type="button" className="portal-menu__exit" onClick={onExit}>
              EXIT PORTAL
            </button>
          </aside>
        </div>
      )}
    </div>
  )
}
