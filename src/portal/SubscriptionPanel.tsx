import { useEffect, useState } from 'react'
import {
  loadClientSubscriptions,
  setClientSubscriptionStatus,
  type ClientSubscription,
} from '../data/portalStore'
import { ReviewQueuePanel } from './ReviewQueuePanel'

export function SubscriptionPanel() {
  const [rows, setRows] = useState<ClientSubscription[]>([])

  useEffect(() => {
    function refresh() {
      setRows(loadClientSubscriptions())
    }
    refresh()
    window.addEventListener('cyber-pulse-subs-updated', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('cyber-pulse-subs-updated', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  return (
    <ReviewQueuePanel
      title="Subscription"
      lead="Client signups from the app signup page await subscription approval here."
      rows={rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        status: r.status,
        createdAt: r.createdAt,
      }))}
      onApprove={(id) => setRows(setClientSubscriptionStatus(id, 'approved'))}
      onDecline={(id) => setRows(setClientSubscriptionStatus(id, 'declined'))}
      emptyLabel="No client subscriptions in this tab."
    />
  )
}
