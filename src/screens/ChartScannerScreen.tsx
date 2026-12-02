import { useEffect, useRef, useState } from 'react'
import {
  addScannerHistory,
  fileToDataUrl,
  loadAutoOpenTrades,
  loadScanCount,
  loadScannerHistory,
  saveAutoOpenTrades,
  type ScannerHistoryItem,
} from '../data/scannerStore'

type ChartScannerScreenProps = {
  onBack: () => void
}

type RadarStatus = 'idle' | 'initialising' | 'scanning' | 'ready'

export function ChartScannerScreen({ onBack }: ChartScannerScreenProps) {
  const [status, setStatus] = useState<RadarStatus>('initialising')
  const [chartPreview, setChartPreview] = useState<string | null>(null)
  const [autoOpen, setAutoOpen] = useState(() => loadAutoOpenTrades())
  const [history, setHistory] = useState<ScannerHistoryItem[]>(() => loadScannerHistory())
  const [scanCount, setScanCount] = useState(() => loadScanCount())
  const uploadRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = window.setTimeout(() => setStatus('idle'), 1600)
    return () => window.clearTimeout(t)
  }, [])

  async function ingest(file: File | undefined, source: 'upload' | 'camera') {
    if (!file || !file.type.startsWith('image/')) return
    setStatus('scanning')
    const dataUrl = await fileToDataUrl(file)
    setChartPreview(dataUrl)
    window.setTimeout(() => {
      const next = addScannerHistory({
        label: source === 'camera' ? 'Camera snap' : 'MT5 screenshot',
        source,
        previewDataUrl: dataUrl,
      })
      setHistory(next)
      setScanCount(loadScanCount())
      setStatus('ready')
    }, 900)
  }

  function toggleAuto() {
    const next = !autoOpen
    setAutoOpen(next)
    saveAutoOpenTrades(next)
  }

  const statusLabel =
    status === 'initialising'
      ? 'INITIALISING'
      : status === 'scanning'
        ? 'SCANNING'
        : status === 'ready'
          ? 'SIGNAL LOCKED'
          : 'READY'

  return (
    <div className="screen screen--scanner">
      <header className="scanner-top">
        <button type="button" className="scanner-back" onClick={onBack} aria-label="Back">
          ←
        </button>
        <div className="scanner-top__titles">
          <p className="scanner-kicker">Edges</p>
          <h1>Chart Scanner</h1>
        </div>
        <div className="scanner-count" aria-label={`${scanCount} scans`}>
          <span aria-hidden>⚡</span>
          {scanCount}
        </div>
      </header>

      <div className="scanner-radar-wrap">
        <div className={`scanner-radar${status === 'scanning' ? ' is-scanning' : ''}`}>
          <div className="scanner-radar__rings" aria-hidden />
          <div className="scanner-radar__sweep" aria-hidden />
          {chartPreview ? (
            <img src={chartPreview} alt="" className="scanner-radar__chart" />
          ) : (
            <span className="scanner-radar__blip" aria-hidden />
          )}
        </div>
        <p className="scanner-status">{statusLabel}</p>
        <p className="scanner-hint">Upload an MT5 chart — it appears inside the radar.</p>
      </div>

      <div className="scanner-actions">
        <button type="button" className="scanner-tile" onClick={() => uploadRef.current?.click()}>
          <span className="scanner-tile__icon" aria-hidden>
            ☁
          </span>
          <strong>Upload</strong>
          <span>MT5 screenshot</span>
        </button>
        <button type="button" className="scanner-tile" onClick={() => cameraRef.current?.click()}>
          <span className="scanner-tile__icon" aria-hidden>
            ⌕
          </span>
          <strong>Camera</strong>
          <span>Snap the screen</span>
        </button>
      </div>

      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void ingest(e.target.files?.[0], 'upload')
          e.target.value = ''
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void ingest(e.target.files?.[0], 'camera')
          e.target.value = ''
        }}
      />

      <button
        type="button"
        className={`scanner-auto${autoOpen ? ' is-on' : ''}`}
        onClick={toggleAuto}
        aria-pressed={autoOpen}
      >
        <span>
          <strong>Auto Open Trades</strong>
          <em>
            {autoOpen
              ? 'ON — opens on Buy/Sell signal (OrderSend)'
              : 'OFF — signals only, no auto orders'}
          </em>
        </span>
        <span className="scanner-switch" aria-hidden>
          <i />
        </span>
      </button>

      <section className="scanner-history" aria-label="Scan history">
        <h2>History</h2>
        {history.length === 0 ? (
          <p className="scanner-history__empty">
            No scans yet today · clears at 00:00 Africa/Johannesburg.
          </p>
        ) : (
          <ul>
            {history.map((item) => (
              <li key={item.id} className="scanner-history__row glass">
                {item.previewDataUrl && (
                  <img src={item.previewDataUrl} alt="" className="scanner-history__thumb" />
                )}
                <div>
                  <strong>{item.label}</strong>
                  <span>
                    {new Date(item.createdAt).toLocaleTimeString('en-GB', {
                      timeZone: 'Africa/Johannesburg',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {item.source}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
