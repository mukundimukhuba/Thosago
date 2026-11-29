import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

type AddRobotSheetProps = {
  mode: 'add' | 'host' | null
  onClose: () => void
  onSubmit: (name: string, symbol: string, hosted: boolean) => void
  portalTarget?: HTMLElement | null
}

export function AddRobotSheet({ mode, onClose, onSubmit, portalTarget }: AddRobotSheetProps) {
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('XAUUSD')

  if (!mode) return null

  const title = mode === 'host' ? 'Host Robot' : 'Add Robot'
  const hosted = mode === 'host'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onSubmit(name, symbol, hosted)
    setName('')
    setSymbol('XAUUSD')
    onClose()
  }

  const sheet = (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden />
        <h2 id="sheet-title">{title}</h2>
        <p className="sheet__hint">
          {hosted
            ? 'Deploy a bot to the Cyber Pulse host — mock only for v1.'
            : 'Attach a local EA to your pulse fleet.'}
        </p>
        <form className="sheet__form" onSubmit={handleSubmit}>
          <label>
            Robot name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pulse Alpha"
              autoFocus
              required
            />
          </label>
          <label>
            Symbol
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="XAUUSD"
              required
            />
          </label>
          <div className="sheet__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              {hosted ? 'Host' : 'Add'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(sheet, portalTarget ?? document.body)
}
