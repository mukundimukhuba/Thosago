import { useMemo, useState, type FormEvent } from 'react'
import { BROKERS, type BrokerSession } from '../data/brokers'

type MetaTraderScreenProps = {
  session: BrokerSession | null
  onConnect: (session: BrokerSession) => void
  onDisconnect: () => void
}

export function MetaTraderScreen({ session, onConnect, onDisconnect }: MetaTraderScreenProps) {
  const [brokerId, setBrokerId] = useState(BROKERS[0].id)
  const [server, setServer] = useState(BROKERS[0].servers[0])
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const broker = useMemo(
    () => BROKERS.find((b) => b.id === brokerId) ?? BROKERS[0],
    [brokerId],
  )

  function onBrokerChange(id: string) {
    const next = BROKERS.find((b) => b.id === id) ?? BROKERS[0]
    setBrokerId(next.id)
    setServer(next.servers[0])
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!login.trim() || !password.trim()) {
      setError('Login and password are required.')
      return
    }
    setBusy(true)
    window.setTimeout(() => {
      onConnect({
        brokerId: broker.id,
        brokerName: broker.name,
        server,
        login: login.trim(),
        connectedAt: Date.now(),
      })
      setPassword('')
      setBusy(false)
    }, 650)
  }

  return (
    <div className="screen screen--brokers">
      <header className="brokers-header">
        <p className="brokers-kicker">MetaTrader 5</p>
        <h1>Connect broker</h1>
        <p>Link an MT5 account to run robots on live or demo quotes.</p>
      </header>

      {session ? (
        <section className="broker-session glass" aria-label="Connected account">
          <div className="broker-session__top">
            <span className="broker-session__dot" aria-hidden />
            <div>
              <strong>{session.brokerName}</strong>
              <p>
                {session.server} · #{session.login}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn--ghost" onClick={onDisconnect}>
            Disconnect
          </button>
        </section>
      ) : (
        <form className="broker-form glass" onSubmit={handleSubmit}>
          <label>
            Broker
            <select value={brokerId} onChange={(e) => onBrokerChange(e.target.value)}>
              {BROKERS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Server
            <select value={server} onChange={(e) => setServer(e.target.value)}>
              {broker.servers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Login
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              inputMode="numeric"
              autoComplete="username"
              placeholder="12345678"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </label>
          {error && <p className="broker-form__error">{error}</p>}
          <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
            {busy ? 'Connecting…' : 'Connect MT5'}
          </button>
          <p className="broker-form__note">Mock connect only — no credentials leave this device.</p>
        </form>
      )}
    </div>
  )
}
