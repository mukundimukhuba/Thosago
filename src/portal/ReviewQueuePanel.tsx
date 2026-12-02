import { useMemo, useState } from 'react'
import type { ReviewStatus } from '../data/portalAuth'

export type ReviewRow = {
  id: string
  name: string
  email: string
  status: ReviewStatus
  createdAt: number
  meta?: string
}

type ReviewQueuePanelProps = {
  title: string
  lead: string
  rows: ReviewRow[]
  onApprove: (id: string) => void
  onDecline: (id: string) => void
  emptyLabel?: string
}

const TABS: { id: ReviewStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'declined', label: 'Declined' },
]

export function ReviewQueuePanel({
  title,
  lead,
  rows,
  onApprove,
  onDecline,
  emptyLabel = 'No entries in this tab.',
}: ReviewQueuePanelProps) {
  const [tab, setTab] = useState<ReviewStatus>('pending')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows
      .filter((r) => r.status === tab)
      .filter((r) => {
        if (!q) return true
        return (
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          (r.meta ?? '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [rows, tab, query])

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, declined: 0 }
    for (const r of rows) c[r.status] += 1
    return c
  }, [rows])

  return (
    <div className="portal-panel">
      <h2 className="portal-panel__title">{title}</h2>
      <p className="portal-panel__lead">{lead}</p>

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

      <div className="review-tabs" role="tablist" aria-label={`${title} status`}>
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
        <p className="portal-empty glass">{emptyLabel}</p>
      ) : (
        <ul className="review-list">
          {filtered.map((row) => (
            <li key={row.id} className="review-row glass">
              <div className="review-row__body">
                <strong>{row.name}</strong>
                <span>{row.email}</span>
                {row.meta && <small>{row.meta}</small>}
                <small>
                  {new Date(row.createdAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              </div>
              <div className="review-row__actions">
                {tab === 'pending' && (
                  <>
                    <button
                      type="button"
                      className="btn btn--primary review-btn"
                      onClick={() => onApprove(row.id)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost review-btn"
                      onClick={() => onDecline(row.id)}
                    >
                      Decline
                    </button>
                  </>
                )}
                {tab === 'approved' && (
                  <button
                    type="button"
                    className="btn btn--ghost review-btn"
                    onClick={() => onDecline(row.id)}
                  >
                    Decline
                  </button>
                )}
                {tab === 'declined' && (
                  <button
                    type="button"
                    className="btn btn--primary review-btn"
                    onClick={() => onApprove(row.id)}
                  >
                    Approve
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
