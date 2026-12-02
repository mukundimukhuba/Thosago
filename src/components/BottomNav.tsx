import { useRef } from 'react'

export type TabId = 'metatrader' | 'home' | 'settings'

type BottomNavProps = {
  active: TabId
  onChange: (tab: TabId) => void
  onOpenPortal: () => void
}

const TRIPLE_WINDOW_MS = 420

function IconChart() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
      <path
        d="M4 18V9m5 9V6m5 12v-7m5 7V4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconHome() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden>
      <path
        d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconGear() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M19.4 13.5a1.4 1.4 0 0 0 .28 1.54l.06.06a1.7 1.7 0 1 1-2.4 2.4l-.06-.06a1.4 1.4 0 0 0-1.54-.28 1.4 1.4 0 0 0-.84 1.28V18.7a1.7 1.7 0 1 1-3.4 0v-.08a1.4 1.4 0 0 0-.84-1.28 1.4 1.4 0 0 0-1.54.28l-.06.06a1.7 1.7 0 1 1-2.4-2.4l.06-.06a1.4 1.4 0 0 0 .28-1.54 1.4 1.4 0 0 0-1.28-.84H5.3a1.7 1.7 0 1 1 0-3.4h.08a1.4 1.4 0 0 0 1.28-.84 1.4 1.4 0 0 0-.28-1.54l-.06-.06a1.7 1.7 0 1 1 2.4-2.4l.06.06a1.4 1.4 0 0 0 1.54.28h.01A1.4 1.4 0 0 0 11.2 5.3V5.2a1.7 1.7 0 1 1 3.4 0v.08a1.4 1.4 0 0 0 .84 1.28h.01a1.4 1.4 0 0 0 1.54-.28l.06-.06a1.7 1.7 0 1 1 2.4 2.4l-.06.06a1.4 1.4 0 0 0-.28 1.54v.01a1.4 1.4 0 0 0 1.28.84h.08a1.7 1.7 0 1 1 0 3.4h-.08a1.4 1.4 0 0 0-1.28.84Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BottomNav({ active, onChange, onOpenPortal }: BottomNavProps) {
  const tapsRef = useRef(0)
  const timerRef = useRef<number | null>(null)

  function handleSettingsClick() {
    tapsRef.current += 1
    if (timerRef.current) window.clearTimeout(timerRef.current)

    if (tapsRef.current >= 3) {
      tapsRef.current = 0
      onOpenPortal()
      return
    }

    timerRef.current = window.setTimeout(() => {
      if (tapsRef.current === 1 || tapsRef.current === 2) {
        onChange('settings')
      }
      tapsRef.current = 0
      timerRef.current = null
    }, TRIPLE_WINDOW_MS)
  }

  return (
    <nav className="bottom-nav" aria-label="Primary">
      <button
        type="button"
        className={`bottom-nav__item${active === 'metatrader' ? ' is-active' : ''}`}
        onClick={() => onChange('metatrader')}
        aria-current={active === 'metatrader' ? 'page' : undefined}
      >
        <span className="bottom-nav__icon">
          <IconChart />
        </span>
        <span className="bottom-nav__label">MetaTrader</span>
      </button>

      <button
        type="button"
        className={`bottom-nav__item bottom-nav__item--home${active === 'home' ? ' is-active' : ''}`}
        onClick={() => onChange('home')}
        aria-current={active === 'home' ? 'page' : undefined}
      >
        <span className="bottom-nav__home-orb">
          <IconHome />
        </span>
        <span className="bottom-nav__label">Home</span>
      </button>

      <button
        type="button"
        className={`bottom-nav__item${active === 'settings' ? ' is-active' : ''}`}
        onClick={handleSettingsClick}
        aria-current={active === 'settings' ? 'page' : undefined}
        title="Tap once for Settings · triple-tap for Portal"
      >
        <span className="bottom-nav__icon">
          <IconGear />
        </span>
        <span className="bottom-nav__label">Settings</span>
      </button>
    </nav>
  )
}
