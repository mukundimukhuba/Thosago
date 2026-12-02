import { useState, type FormEvent } from 'react'

type ControlBotPanelProps = {
  onBroadcast: (signal: string) => void
}

export function ControlBotPanel({ onBroadcast }: ControlBotPanelProps) {
  const [signal, setSignal] = useState('buy XAUUSD')
  const [sent, setSent] = useState<string | null>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = signal.trim()
    if (!trimmed) return
    onBroadcast(trimmed)
    setSent(trimmed)
  }

  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">Control Bot</h2>
      <p className="portal-panel__lead">Push a signal to the client app (Home toast).</p>

      <form className="portal-form glass" onSubmit={onSubmit}>
        <label>
          Signal
          <input
            value={signal}
            onChange={(e) => setSignal(e.target.value)}
            placeholder="buy XAUUSD"
            required
          />
        </label>
        <button type="submit" className="btn btn--primary btn--wide">
          Send signal
        </button>
      </form>

      {sent && (
        <p className="portal-sent glass" role="status">
          Broadcast: <strong>{sent}</strong> — check Home for the popup.
        </p>
      )}
    </div>
  )
}
