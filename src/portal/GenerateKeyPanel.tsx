import { useEffect, useState, type FormEvent } from 'react'
import {
  createLicenseKeyCode,
  type LicenseKey,
  type PulseEA,
} from '../data/portalStore'

type GenerateKeyPanelProps = {
  eas: PulseEA[]
  used: number
  limit: number
  mentorEmail: string
  onCreated: (key: LicenseKey) => void
}

export function GenerateKeyPanel({
  eas,
  used,
  limit,
  mentorEmail,
  onCreated,
}: GenerateKeyPanelProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [eaId, setEaId] = useState(eas[0]?.id ?? '')
  const [lastKey, setLastKey] = useState<LicenseKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!eas.length) {
      setEaId('')
      return
    }
    if (!eas.some((ea) => ea.id === eaId)) {
      setEaId(eas[0].id)
    }
  }, [eas, eaId])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!eas.length) {
      setError('Create an EA in Manage EAs first.')
      return
    }
    if (used >= limit) {
      setError(`Key allowance reached (${used}/${limit}). Ask a super admin to raise your limit.`)
      return
    }
    const ea = eas.find((item) => item.id === eaId) ?? eas[0]
    if (!ea) {
      setError('Choose an EA.')
      return
    }
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.')
      return
    }
    const key: LicenseKey = {
      id: `lic-${Date.now().toString(36)}`,
      key: createLicenseKeyCode(),
      name: name.trim(),
      email: email.trim(),
      eaId: ea.id,
      eaName: ea.name,
      createdAt: Date.now(),
      mentorEmail,
    }
    onCreated(key)
    setLastKey(key)
    setName('')
    setEmail('')
  }

  const remaining = Math.max(0, limit - used)

  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">Generate Key</h2>
      <p className="portal-panel__lead">
        Issue a licence key from your private catalog. Allowance {used} / {limit} ({remaining}{' '}
        left).
      </p>

      {eas.length === 0 ? (
        <p className="portal-empty glass">No EAs yet. Open Manage EAs and create one first.</p>
      ) : (
        <form className="portal-form glass" onSubmit={onSubmit}>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Client name" required />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@email.com"
              required
            />
          </label>
          <label>
            Choose EA
            <select value={eaId || eas[0].id} onChange={(e) => setEaId(e.target.value)}>
              {eas.map((ea) => (
                <option key={ea.id} value={ea.id}>
                  {ea.name}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="portal-form__error">{error}</p>}
          <button type="submit" className="btn btn--primary btn--wide" disabled={used >= limit}>
            Generate license key
          </button>
        </form>
      )}

      {lastKey && (
        <div className="portal-key-result glass" role="status">
          <p className="portal-key-result__label">License key</p>
          <code>{lastKey.key}</code>
          <p>
            {lastKey.name} · {lastKey.email} · {lastKey.eaName}
          </p>
        </div>
      )}
    </div>
  )
}
