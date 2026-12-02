import { useState, type FormEvent } from 'react'

type SignupScreenProps = {
  onBack: () => void
  onContinue?: (details: { name: string; email: string }) => void
}

export function SignupScreen({ onBack, onContinue }: SignupScreenProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const payload = { name: name.trim(), email: email.trim() }
    if (!payload.name || !payload.email) return
    try {
      localStorage.setItem('cyber-pulse-signup-v1', JSON.stringify(payload))
    } catch {
      /* ignore */
    }
    onContinue?.(payload)
  }

  return (
    <div className="screen screen--signup">
      <button type="button" className="signup-back" onClick={onBack} aria-label="Back to Home">
        ‹
      </button>

      <div className="signup-body">
        <img src="/images/logo.jpg" alt="Cyber Pulse" className="signup-logo" />
        <h1 className="signup-brand">Cyber Pulse</h1>
        <p className="signup-lead">Enter your details</p>

        <form className="signup-form" onSubmit={onSubmit}>
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              placeholder="you@email.com"
              autoComplete="email"
              required
            />
          </label>
          <button type="submit" className="btn btn--primary btn--wide">
            Continue
          </button>
        </form>
      </div>
    </div>
  )
}
