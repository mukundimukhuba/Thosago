import { useRef, useState, type FocusEvent, type FormEvent } from 'react'
import {
  findLicenseByKey,
  saveSession,
  submitClientSignup,
  type ClientSession,
} from '../data/portalStore'

type SignupScreenProps = {
  onOpenPortal: () => void
  onActivated: (session: ClientSession) => void
}

type Step = 'details' | 'key'

export function SignupScreen({ onOpenPortal, onActivated }: SignupScreenProps) {
  const [step, setStep] = useState<Step>('details')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [licenseInput, setLicenseInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const logoTaps = useRef(0)
  const logoTimer = useRef<number | null>(null)

  function onLogoTap() {
    logoTaps.current += 1
    if (logoTimer.current) window.clearTimeout(logoTimer.current)
    if (logoTaps.current >= 3) {
      logoTaps.current = 0
      onOpenPortal()
      return
    }
    logoTimer.current = window.setTimeout(() => {
      logoTaps.current = 0
      logoTimer.current = null
    }, 420)
  }

  function onDetailsSubmit(e: FormEvent) {
    e.preventDefault()
    const payload = { name: name.trim(), email: email.trim() }
    if (!payload.name || !payload.email) return
    try {
      localStorage.setItem('cyber-pulse-signup-v1', JSON.stringify(payload))
      submitClientSignup(payload.name, payload.email)
    } catch {
      /* ignore */
    }
    setError(null)
    setStep('key')
  }

  function onKeySubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const lic = findLicenseByKey(licenseInput)
    if (!lic) {
      setError('Invalid license key. Generate one in Portal first.')
      return
    }
    const session: ClientSession = {
      licenseId: lic.id,
      licenseKey: lic.key,
      eaId: lic.eaId,
      clientName: name.trim() || lic.name,
      clientEmail: email.trim() || lic.email,
    }
    saveSession(session)
    onActivated(session)
  }

  function scrollFieldIntoView(e: FocusEvent<HTMLInputElement>) {
    const el = e.currentTarget
    window.setTimeout(() => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })
    }, 80)
  }

  return (
    <div className="screen screen--signup">
      <div className="signup-body">
        <button type="button" className="signup-logo-btn" onClick={onLogoTap} aria-label="Cyber Pulse logo">
          <img src="/images/logo.jpg" alt="" className="signup-logo" />
        </button>
        <h1 className="signup-brand">Cyber Pulse</h1>
        <p className="signup-lead">{step === 'details' ? 'Enter your details' : 'Enter license key'}</p>

        {step === 'details' ? (
          <form className="signup-form" onSubmit={onDetailsSubmit}>
            <label>
              Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={scrollFieldIntoView}
                placeholder="Your name"
                autoComplete="name"
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={scrollFieldIntoView}
                placeholder="you@email.com"
                autoComplete="email"
                required
              />
            </label>
            <button type="submit" className="btn btn--primary btn--wide">
              CONTINUE
            </button>
          </form>
        ) : (
          <form className="signup-form" onSubmit={onKeySubmit}>
            <label>
              License key
              <input
                value={licenseInput}
                onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                onFocus={scrollFieldIntoView}
                placeholder="CP-XXXX-XXXX-XXXX-XXXX"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                required
              />
            </label>
            {error && <p className="signup-error">{error}</p>}
            <button type="submit" className="btn btn--primary btn--wide">
              Activate
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
