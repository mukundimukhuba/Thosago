import { useEffect, useMemo, useState } from 'react'
import {
  getKeyAllowanceForSession,
  type PortalAdminSession,
} from '../data/portalAuth'
import { ControlBotPanel } from '../portal/ControlBotPanel'
import { GenerateKeyPanel } from '../portal/GenerateKeyPanel'
import { KeyStatsPanel } from '../portal/KeyStatsPanel'
import { ManageEAsPanel } from '../portal/ManageEAsPanel'
import { MentorsPanel } from '../portal/MentorsPanel'
import { SubscriptionPanel } from '../portal/SubscriptionPanel'
import {
  loadEAs,
  loadEAsForMentor,
  loadLicenses,
  loadLicensesForMentor,
  saveEAs,
  saveLicenses,
  type LicenseKey,
  type PulseEA,
} from '../data/portalStore'

type PortalScreenProps = {
  admin: PortalAdminSession
  onExit: () => void
  onBroadcastSignal: (signal: string) => void
}

type MenuItem = { id: string; label: string; icon: string }
type MenuSection = { title: string; items: MenuItem[] }

function buildMenu(isSuper: boolean): MenuSection[] {
  const main: MenuSection = {
    title: 'Main',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: '▦' },
      { id: 'generate', label: 'Generate Key', icon: '⌘' },
      { id: 'eas', label: 'Manage EAs', icon: '◎' },
      { id: 'stats', label: 'Key Stats', icon: '↗' },
      { id: 'control', label: 'Control Bot', icon: '↕' },
    ],
  }
  const management: MenuSection = {
    title: 'Management',
    items: isSuper
      ? [
          { id: 'mentors', label: 'Mentors', icon: '▣' },
          { id: 'subscription', label: 'Subscription', icon: '⬡' },
        ]
      : [],
  }
  const recovery: MenuSection = {
    title: 'Recovery',
    items: [{ id: 'reactivate', label: 'Re-Activate Key', icon: '↻' }],
  }
  const affiliate: MenuSection = {
    title: 'Affiliate',
    items: [{ id: 'affiliate', label: 'Affiliate Portal', icon: '⛓' }],
  }
  return [main, management, recovery, affiliate].filter((s) => s.items.length > 0)
}

export function PortalScreen({ admin, onExit, onBroadcastSignal }: PortalScreenProps) {
  const isSuper = admin.role === 'super'
  const menu = useMemo(() => buildMenu(isSuper), [isSuper])
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeItem, setActiveItem] = useState('dashboard')
  const [allEas, setAllEas] = useState<PulseEA[]>([])
  const [allLicenses, setAllLicenses] = useState<LicenseKey[]>([])
  const [allowanceTick, setAllowanceTick] = useState(0)

  const eas = useMemo(
    () => loadEAsForMentor(admin.email, isSuper),
    [admin.email, isSuper, allEas],
  )
  const licenses = useMemo(
    () => loadLicensesForMentor(admin.email, isSuper),
    [admin.email, isSuper, allLicenses],
  )
  const keyLimit = useMemo(() => getKeyAllowanceForSession(admin), [admin, allowanceTick])

  useEffect(() => {
    function refresh() {
      setAllEas(loadEAs())
      setAllLicenses(loadLicenses())
      setAllowanceTick((n) => n + 1)
    }
    refresh()
    window.addEventListener('cyber-pulse-eas-updated', refresh)
    window.addEventListener('cyber-pulse-licenses-updated', refresh)
    window.addEventListener('cyber-pulse-mentors-updated', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('cyber-pulse-eas-updated', refresh)
      window.removeEventListener('cyber-pulse-licenses-updated', refresh)
      window.removeEventListener('cyber-pulse-mentors-updated', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  useEffect(() => {
    if (!isSuper && (activeItem === 'mentors' || activeItem === 'subscription')) {
      setActiveItem('dashboard')
    }
  }, [isSuper, activeItem])

  function updateEAs(nextScoped: PulseEA[]) {
    // Replace only this mentor's currently editable scope by id — never drop
    // other mentors' EAs or legacy unscoped rows (previous filter wiped those).
    const all = loadEAs()
    const scopedIds = new Set(loadEAsForMentor(admin.email, isSuper).map((ea) => ea.id))
    const others = all.filter((ea) => !scopedIds.has(ea.id))
    const tagged = nextScoped.map((ea) => ({
      ...ea,
      ownerEmail: ea.ownerEmail || admin.email,
    }))
    const next = [...tagged, ...others]
    setAllEas(next)
    saveEAs(next)
  }

  function addLicense(key: LicenseKey) {
    const tagged: LicenseKey = { ...key, mentorEmail: admin.email }
    const next = [tagged, ...loadLicenses()]
    setAllLicenses(next)
    saveLicenses(next)
  }

  function pickItem(id: string) {
    setActiveItem(id)
    setMenuOpen(false)
  }

  const usedPct =
    keyLimit <= 0
      ? 0
      : Math.min(100, Math.round((licenses.length / keyLimit) * 100) || (licenses.length ? 1 : 0))

  const firstCreatedEa = [...eas].sort((a, b) => a.createdAt - b.createdAt)[0]
  // 0 EAs → app logo; after first EA → that EA's image (logo if EA has none)
  const portalAvatarSrc = firstCreatedEa?.imageDataUrl || '/images/logo.jpg'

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

  const mentorId = admin.email.split('@')[0]?.slice(0, 8) || 'mentor'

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
            <span className="portal-chip">
              {isSuper ? 'Super admin' : `Mentor · ${mentorId}`}
            </span>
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
            <p>
              {isSuper
                ? 'All systems operational — hosting, licensing engine, and EA delivery are online.'
                : eas.length === 0 && licenses.length === 0
                  ? 'Your mentor workspace is ready — create an EA, then generate keys from your allowance.'
                  : 'Your mentor workspace is online. Keys and EAs stay private to your account.'}
            </p>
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
                <span> / {keyLimit}</span>
              </p>
              <div className="portal-card__bar" aria-hidden>
                <i style={{ width: `${usedPct}%` }} />
              </div>
              <p className="portal-card__sub">
                {usedPct}% used · Your key allowance
              </p>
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
              <p className="portal-card__sub">Keys you have issued</p>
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
              <p className="portal-card__sub">EAs in your catalog</p>
            </article>
          </section>
        </>
      )}

      {activeItem === 'generate' && (
        <GenerateKeyPanel
          eas={eas}
          used={licenses.length}
          limit={keyLimit}
          mentorEmail={admin.email}
          onCreated={addLicense}
        />
      )}
      {activeItem === 'eas' && <ManageEAsPanel eas={eas} onChange={updateEAs} ownerEmail={admin.email} />}
      {activeItem === 'stats' && <KeyStatsPanel licenses={licenses} />}
      {activeItem === 'control' && (
        <ControlBotPanel
          onBroadcast={(signal) => {
            onBroadcastSignal(signal)
          }}
        />
      )}
      {isSuper && activeItem === 'mentors' && <MentorsPanel />}
      {isSuper && activeItem === 'subscription' && <SubscriptionPanel />}

      {(activeItem === 'reactivate' || activeItem === 'affiliate') && (
        <p className="portal-empty glass">Coming soon — {titles[activeItem]}.</p>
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
            {menu.map((section) => (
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
