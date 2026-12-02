import { useState, type FormEvent } from 'react'
import {
  submitPortalSignup,
  tryPortalLogin,
  type PortalAdminSession,
} from '../data/portalAuth'

type Mode = 'signin' | 'signup' | 'pending'

type PortalAuthScreenProps = {
  onAuthed: (session: PortalAdminSession) => void
  onBackToSite: () => void
}

export function PortalAuthScreen({ onAuthed, onBackToSite }: PortalAuthScreenProps) {
  const [mode, setMode] = useState<Mode>('signin')
  const [error, setError] = useState<string | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')

  function onSignIn(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const result = tryPortalLogin(email, password)
    if (result.ok === true) {
      onAuthed(result.session)
      return
    }
    if (result.reason === 'pending') {
      setMode('pending')
      return
    }
    if (result.reason === 'declined') {
      setError('This mentor account was declined.')
      return
    }
    setError('Invalid email or password.')
  }

  function onSignUp(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const result = submitPortalSignup({
      name,
      email: signupEmail,
      password: signupPassword,
      contact,
    })
    if (result.ok === false) {
      setError(result.reason)
      return
    }
    const auto = tryPortalLogin(signupEmail, signupPassword)
    if (auto.ok === true) {
      onAuthed(auto.session)
      return
    }
    setMode('pending')
  }

  return (
    <div className="screen screen--portal-auth">
      <div className="pauth-card">
        <div className="pauth-card__banner">
          <img src="/images/logo.jpg" alt="" className="pauth-card__logo" />
          <p className="pauth-card__brand">Cyber Pulse</p>
        </div>

        <div className="pauth-card__body">
          <button type="button" className="pauth-back" onClick={onBackToSite}>
            ← Back to Site
          </button>

          {mode === 'pending' ? (
            <div className="pauth-pending">
              <h2 className="pauth-title pauth-title--serif">Mentor</h2>
              <p className="pauth-sub">Admin Dashboard</p>
              <h3 className="pauth-heading">Wait for approval</h3>
              <p className="pauth-lead">
                Your mentor signup was received. You’ll get access once a super admin approves your
                account.
              </p>
              <button
                type="button"
                className="btn btn--primary btn--wide"
                onClick={() => {
                  setError(null)
                  setMode('signin')
                }}
              >
                Back to Sign In
              </button>
            </div>
          ) : mode === 'signup' ? (
            <>
              <h2 className="pauth-title pauth-title--serif">Cyber Pulse</h2>
              <h3 className="pauth-heading">Mentor Sign Up</h3>
              <div className="pauth-steps" aria-hidden>
                <i className="is-on" />
                <i />
                <i />
              </div>
              <form className="pauth-form" onSubmit={onSignUp}>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  autoComplete="name"
                  required
                />
                <input
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="Email"
                  autoComplete="email"
                  required
                />
                <input
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="new-password"
                  required
                />
                <input
                  type="tel"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Contact number"
                  autoComplete="tel"
                  required
                />
                {error && <p className="pauth-error">{error}</p>}
                <button type="submit" className="btn btn--primary btn--wide">
                  Sign Up
                </button>
              </form>
              <p className="pauth-switch">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    setMode('signin')
                  }}
                >
                  Sign In
                </button>
              </p>
            </>
          ) : (
            <>
              <h2 className="pauth-title pauth-title--serif">Mentor</h2>
              <p className="pauth-sub">Admin Dashboard</p>
              <h3 className="pauth-heading">Sign in to your account</h3>
              <form className="pauth-form" onSubmit={onSignIn}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  autoComplete="username"
                  required
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                />
                {error && <p className="pauth-error">{error}</p>}
                <button type="submit" className="btn btn--primary btn--wide">
                  Sign In
                </button>
              </form>
              <button type="button" className="pauth-forgot" disabled>
                Forgot password?
              </button>
              <p className="pauth-switch">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    setMode('signup')
                  }}
                >
                  Sign Up
                </button>
              </p>
              <p className="pauth-legal">
                <span>Terms of use</span>
                <span>Privacy policy</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
