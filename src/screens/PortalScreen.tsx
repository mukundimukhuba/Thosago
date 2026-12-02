import { useState } from 'react'

type PortalScreenProps = {
  onExit: () => void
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
      { id: 'users', label: 'My Users', icon: '▣' },
      { id: 'licences', label: 'Licences', icon: '⬡' },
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

const MOCK = {
  licencesUsed: 2,
  licencesMax: 400,
  subscriptions: 2,
  totalEas: 2,
  mentorId: '6602',
}

export function PortalScreen({ onExit }: PortalScreenProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeItem, setActiveItem] = useState('dashboard')
  const usedPct = Math.max(1, Math.round((MOCK.licencesUsed / MOCK.licencesMax) * 100))

  function pickItem(id: string) {
    setActiveItem(id)
    setMenuOpen(false)
  }

  return (
    <div className="screen screen--portal">
      <header className="portal-top">
        <div>
          <p className="portal-kicker">Cyber Pulse</p>
          <h1>Portal</h1>
        </div>
        <div className="portal-top__actions">
          <div className="portal-avatar" aria-hidden>
            <img src="/images/hero.jpg" alt="" />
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

      <div className="portal-chips">
        <span className="portal-chip">Mentor ID: {MOCK.mentorId}</span>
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
            <strong>{MOCK.licencesUsed}</strong>
            <span> / {MOCK.licencesMax}</span>
          </p>
          <div className="portal-card__bar" aria-hidden>
            <i style={{ width: `${usedPct}%` }} />
          </div>
          <p className="portal-card__sub">{usedPct}% used · Generated out of maximum</p>
          <button type="button" className="btn btn--primary btn--wide">
            Request More Keys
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
            <strong>{MOCK.subscriptions}</strong>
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
            <strong>{MOCK.totalEas}</strong>
          </p>
          <p className="portal-card__sub">All EAs you are licensing</p>
        </article>
      </section>

      <p className="portal-hint">Triple-tap Settings opens this portal · mock data for v1</p>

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
              Exit portal
            </button>
          </aside>
        </div>
      )}
    </div>
  )
}
