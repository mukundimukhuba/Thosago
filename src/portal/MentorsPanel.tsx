import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_MENTOR_KEY_ALLOWANCE,
  loadPortalSignups,
  setMentorKeyAllowance,
  setMentorStatus,
  type PortalSignupRequest,
  type ReviewStatus,
} from '../data/portalAuth'

const TABS: { id: ReviewStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'declined', label: 'Declined' },
]

export function MentorsPanel() {
  const [rows, setRows] = useState<PortalSignupRequest[]>([])
  const [tab, setTab] = useState<ReviewStatus>('pending')
  const [query, setQuery] = useState('')
  const [draftAllowances, setDraftAllowances] = useState<Record<string, string>>({})

  useEffect(() => {
    function refresh() {
      setRows(loadPortalSignups())
    }
    refresh()
    window.addEventListener('cyber-pulse-mentors-updated', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('cyber-pulse-mentors-updated', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows
      .filter((r) => r.status === tab)
      .filter((r) => {
        if (!q) return true
        return (
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.contact.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [rows, tab, query])

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, declined: 0 }
    for (const r of rows) c[r.status] += 1
    return c
  }, [rows])

  function saveAllowance(id: string, current: number) {
    const raw = draftAllowances[id]
    const parsed = raw === undefined || raw === '' ? current : Number(raw)
    if (!Number.isFinite(parsed) || parsed < 0) return
    setRows(setMentorKeyAllowance(id, parsed))
    setDraftAllowances((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">Mentors</h2>
      <p className="portal-panel__lead">
        Approve mentor signups. Approving grants {DEFAULT_MENTOR_KEY_ALLOWANCE} keys — edit
        allowances anytime.
      </p>

      <label className="review-search">
        <span className="visually-hidden">Search</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or email…"
          type="search"
          autoComplete="off"
        />
      </label>

      <div className="review-tabs" role="tablist" aria-label="Mentors status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`review-tab${tab === t.id ? ' is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            <em>{counts[t.id]}</em>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="portal-empty glass">No mentor signups in this tab.</p>
      ) : (
        <ul className="review-list">
          {filtered.map((row) => (
            <li key={row.id} className="review-row glass">
              <div className="review-row__body">
                <strong>{row.name}</strong>
                <span>{row.email}</span>
                {row.contact && <small>Contact: {row.contact}</small>}
                <small>
                  {new Date(row.createdAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
                {tab === 'approved' && (
                  <div className="mentor-allowance">
                    <label>
                      Key allowance
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={draftAllowances[row.id] ?? String(row.keyAllowance)}
                        onChange={(e) =>
                          setDraftAllowances((prev) => ({ ...prev, [row.id]: e.target.value }))
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn--ghost review-btn"
                      onClick={() => saveAllowance(row.id, row.keyAllowance)}
                    >
                      Save limit
                    </button>
                  </div>
                )}
              </div>
              <div className="review-row__actions">
                {tab === 'pending' && (
                  <>
                    <button
                      type="button"
                      className="btn btn--primary review-btn"
                      onClick={() => setRows(setMentorStatus(row.id, 'approved'))}
                    >
                      Approve (+{DEFAULT_MENTOR_KEY_ALLOWANCE})
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost review-btn"
                      onClick={() => setRows(setMentorStatus(row.id, 'declined'))}
                    >
                      Decline
                    </button>
                  </>
                )}
                {tab === 'approved' && (
                  <button
                    type="button"
                    className="btn btn--ghost review-btn"
                    onClick={() => setRows(setMentorStatus(row.id, 'declined'))}
                  >
                    Decline
                  </button>
                )}
                {tab === 'declined' && (
                  <button
                    type="button"
                    className="btn btn--primary review-btn"
                    onClick={() => setRows(setMentorStatus(row.id, 'approved'))}
                  >
                    Approve (+{DEFAULT_MENTOR_KEY_ALLOWANCE})
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
