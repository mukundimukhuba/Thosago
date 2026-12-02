import { useRef, useState, type FormEvent } from 'react'
import { ALLOWED_SYMBOLS } from '../data/quotes'
import {
  createEAId,
  fileToDataUrl,
  type PulseEA,
} from '../data/portalStore'

type ManageEAsPanelProps = {
  eas: PulseEA[]
  onChange: (eas: PulseEA[]) => void
  ownerEmail: string
}

export function ManageEAsPanel({ eas, onChange, ownerEmail }: ManageEAsPanelProps) {
  const [name, setName] = useState('')
  const [symbols, setSymbols] = useState<string[]>(['XAUUSD'])
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const createFileRef = useRef<HTMLInputElement>(null)
  const editFileRef = useRef<HTMLInputElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  async function onPickImage(file: File | undefined, mode: 'create' | 'edit') {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      return
    }
    const dataUrl = await fileToDataUrl(file)
    if (mode === 'create') {
      setImageDataUrl(dataUrl)
      return
    }
    if (!editingId) return
    onChange(eas.map((ea) => (ea.id === editingId ? { ...ea, imageDataUrl: dataUrl } : ea)))
    setEditingId(null)
  }

  function toggleSymbol(sym: string) {
    setSymbols((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym],
    )
  }

  function onCreate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmed = name.trim()
    if (!trimmed) {
      setError('EA name is required.')
      return
    }
    if (symbols.length === 0) {
      setError('Pick at least one symbol.')
      return
    }
    const next: PulseEA = {
      id: createEAId(),
      name: trimmed,
      imageDataUrl,
      symbols: [...symbols],
      createdAt: Date.now(),
      ownerEmail,
    }
    onChange([next, ...eas])
    setName('')
    setSymbols(['XAUUSD'])
    setImageDataUrl(null)
    if (createFileRef.current) createFileRef.current.value = ''
  }

  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">Manage EAs</h2>
      <p className="portal-panel__lead">Create EAs with name, image, and symbols. Edit pictures anytime.</p>

      <form className="portal-form glass" onSubmit={onCreate}>
        <label>
          EA name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Pulse Scalper" required />
        </label>

        <label>
          EA image
          <input
            ref={createFileRef}
            type="file"
            accept="image/*"
            onChange={(e) => void onPickImage(e.target.files?.[0], 'create')}
          />
        </label>
        {imageDataUrl && (
          <div className="portal-ea-preview">
            <img src={imageDataUrl} alt="EA preview" />
          </div>
        )}

        <fieldset className="portal-symbols">
          <legend>Symbols</legend>
          <div className="portal-symbols__grid">
            {ALLOWED_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                className={`portal-sym${symbols.includes(sym) ? ' is-on' : ''}`}
                onClick={() => toggleSymbol(sym)}
              >
                {sym}
              </button>
            ))}
          </div>
        </fieldset>

        {error && <p className="portal-form__error">{error}</p>}
        <button type="submit" className="btn btn--primary btn--wide">
          Create EA
        </button>
      </form>

      <section className="portal-ea-list" aria-label="EA list">
        <h3>Your EAs ({eas.length})</h3>
        {eas.length === 0 ? (
          <p className="portal-empty">No EAs yet — create one above.</p>
        ) : (
          <ul>
            {eas.map((ea) => (
              <li key={ea.id} className="portal-ea-row glass">
                <div className="portal-ea-row__media">
                  {ea.imageDataUrl ? (
                    <img src={ea.imageDataUrl} alt="" />
                  ) : (
                    <span className="portal-ea-row__ph">EA</span>
                  )}
                </div>
                <div className="portal-ea-row__body">
                  <strong>{ea.name}</strong>
                  <span>{ea.symbols.join(' · ')}</span>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setEditingId(ea.id)
                      editFileRef.current?.click()
                    }}
                  >
                    Edit picture
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <input
        ref={editFileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void onPickImage(e.target.files?.[0], 'edit')}
      />
    </div>
  )
}
