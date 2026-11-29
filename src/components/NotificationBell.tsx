type NotificationBellProps = {
  count: number
  onClick: () => void
  open: boolean
}

export function NotificationBell({ count, onClick, open }: NotificationBellProps) {
  return (
    <button
      type="button"
      className={`notify-bell${open ? ' is-open' : ''}`}
      onClick={onClick}
      aria-label={count ? `${count} notifications` : 'Notifications'}
      aria-expanded={open}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 3a6 6 0 0 0-6 6v2.2c0 .7-.2 1.4-.6 2L4.2 15.5c-.5.7 0 1.7.9 1.7h13.8c.9 0 1.4-1 .9-1.7L18.6 13.2c-.4-.6-.6-1.3-.6-2V9a6 6 0 0 0-6-6Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {count > 0 && <span className="notify-bell__badge">{count > 9 ? '9+' : count}</span>}
    </button>
  )
}
