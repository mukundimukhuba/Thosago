type ChartScannerFabProps = {
  onOpen: () => void
}

export function ChartScannerFab({ onOpen }: ChartScannerFabProps) {
  return (
    <button type="button" className="scanner-fab" onClick={onOpen} aria-label="Chart scanner">
      <span className="scanner-fab__orb" aria-hidden>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12 12 L18 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="scanner-fab__label">chart scanner</span>
    </button>
  )
}
