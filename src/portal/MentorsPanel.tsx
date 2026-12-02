import { useEffect, useState } from 'react'
import {
  loadPortalSignups,
  setMentorStatus,
  type PortalSignupRequest,
} from '../data/portalAuth'
import { ReviewQueuePanel } from './ReviewQueuePanel'

export function MentorsPanel() {
  const [rows, setRows] = useState<PortalSignupRequest[]>([])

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

  return (
    <ReviewQueuePanel
      title="Mentors"
      lead="Approve mentor signups from the Portal auth screen."
      rows={rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        status: r.status,
        createdAt: r.createdAt,
        meta: r.contact ? `Contact: ${r.contact}` : undefined,
      }))}
      onApprove={(id) => setRows(setMentorStatus(id, 'approved'))}
      onDecline={(id) => setRows(setMentorStatus(id, 'declined'))}
      emptyLabel="No mentor signups in this tab."
    />
  )
}
