import { useEffect, useRef, useState } from 'react'
import { eaTradeComment, orderSendMarket, type BrokerSession } from '../data/brokers'
import { ALLOWED_SYMBOLS, type SelectedSymbolConfig } from '../data/quotes'
import {
  addScannerHistory,
  fileToDataUrl,
  loadAutoOpenTrades,
  loadScanCount,
  loadScannerHistory,
  analyzeChart,
  saveAutoOpenTrades,
  type ScanSignal,
  type ScannerHistoryItem,
} from '../data/scannerStore'

type ChartScannerScreenProps = {
  onBack: () => void
  brokerSession: BrokerSession | null
  selectedSymbols: SelectedSymbolConfig[]
  eaName: string
  onGoConnectBroker?: () => void
}

type RadarStatus = 'idle' | 'initialising' | 'scanning' | 'ready'

type ExecutePrompt = {
  signal: ScanSignal
  note?: string
}

const SYMBOL_PREF_KEY = 'cyber-pulse-scanner-symbol-pref-v1'

function loadPreferredSymbol(): string {
  try {
    const raw = localStorage.getItem(SYMBOL_PREF_KEY)
    if (!raw || raw === 'AUTO') return 'AUTO'
    return ALLOWED_SYMBOLS.includes(raw) ? raw : 'AUTO'
  } catch {
    return 'AUTO'
  }
}

function savePreferredSymbol(value: string) {
  localStorage.setItem(SYMBOL_PREF_KEY, value)
}

export function ChartScannerScreen({
  onBack,
  brokerSession,
  selectedSymbols,
  eaName,
  onGoConnectBroker,
}: ChartScannerScreenProps) {
  const mt5Connected = Boolean(brokerSession?.token)
  const tradeComment = eaTradeComment(eaName)
  const [status, setStatus] = useState<RadarStatus>('initialising')
  const [chartPreview, setChartPreview] = useState<string | null>(null)
  const [autoOpen, setAutoOpen] = useState(() => loadAutoOpenTrades())
  const [history, setHistory] = useState<ScannerHistoryItem[]>(() => loadScannerHistory())
  const [scanCount, setScanCount] = useState(() => loadScanCount())
  const [preferredSymbol, setPreferredSymbol] = useState(() => loadPreferredSymbol())
  const [signal, setSignal] = useState<ScanSignal | null>(null)
  const [executePrompt, setExecutePrompt] = useState<ExecutePrompt | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const uploadRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const preferredRef = useRef(preferredSymbol)
  preferredRef.current = preferredSymbol
  const selectedRef = useRef(selectedSymbols)
  selectedRef.current = selectedSymbols
  const sessionRef = useRef(brokerSession)
  sessionRef.current = brokerSession
  const commentRef = useRef(tradeComment)
  commentRef.current = tradeComment

  useEffect(() => {
    const t = window.setTimeout(() => setStatus('idle'), 1600)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(t)
  }, [toast])

  function lotForSymbol(symbol: string) {
    const row = selectedRef.current.find((s) => s.symbol === symbol)
    return row?.lotsize ?? 0.01
  }

  function tradesForSymbol(symbol: string) {
    const row = selectedRef.current.find((s) => s.symbol === symbol)
    return Math.max(1, Math.min(20, row?.trades ?? 1))
  }

  async function sendSignalOrders(nextSignal: ScanSignal): Promise<string> {
    const token = sessionRef.current?.token
    if (!token) throw new Error('Connect MT5 to send orders')
    const volume = lotForSymbol(nextSignal.symbol)
    const count = tradesForSymbol(nextSignal.symbol)
    const tickets: number[] = []
    let resolvedSymbol = nextSignal.symbol
    for (let i = 0; i < count; i += 1) {
      const result = await orderSendMarket({
        token,
        symbol: nextSignal.symbol,
        side: nextSignal.side,
        volume,
        comment: commentRef.current,
      })
      if (result.symbol) resolvedSymbol = result.symbol
      if (result.ticket) tickets.push(result.ticket)
    }
    const ticketNote = tickets.length ? ` · #${tickets.join(', #')}` : ''
    const symNote =
      resolvedSymbol !== nextSignal.symbol ? ` → ${resolvedSymbol}` : ''
    return `${nextSignal.side.toUpperCase()} ${nextSignal.symbol}${symNote} ×${count} @ ${volume}${ticketNote}`
  }

  function handleAfterScan(nextSignal: ScanSignal, auto: boolean, connected: boolean) {
    if (auto && connected) {
      setSending(true)
      void sendSignalOrders(nextSignal)
        .then((summary) => setToast(`Opened ${summary}`))
        .catch((err: unknown) => {
          setExecutePrompt({
            signal: nextSignal,
            note: err instanceof Error ? err.message : 'Order send failed',
          })
        })
        .finally(() => setSending(false))
      return
    }
    if (auto && !connected) {
      setExecutePrompt({
        signal: nextSignal,
        note: 'Auto Open Trades is ON. Connect MT5 to send the order.',
      })
      return
    }
    setExecutePrompt({ signal: nextSignal })
  }

  async function ingest(file: File | undefined, source: 'upload' | 'camera') {
    if (!file || !file.type.startsWith('image/')) return
    setStatus('scanning')
    setExecutePrompt(null)
    setToast(null)
    const dataUrl = await fileToDataUrl(file)
    setChartPreview(dataUrl)
    window.setTimeout(() => {
      void (async () => {
        const pref = preferredRef.current
        const nextSignal = await analyzeChart({
          dataUrl,
          fileName: file.name,
          preferredSymbol: pref === 'AUTO' ? null : pref,
          ocrText: file.name,
        })
        setSignal(nextSignal)
        const next = addScannerHistory({
          label: `${nextSignal.side} ${nextSignal.symbol}`,
          source,
          previewDataUrl: dataUrl,
          symbol: nextSignal.symbol,
          side: nextSignal.side,
          reason: nextSignal.reason,
        })
        setHistory(next)
        setScanCount(loadScanCount())
        setStatus('ready')
        // Re-read live session so Auto Open still OrderSends if connect landed during scan
        const connectedNow = Boolean(sessionRef.current?.token)
        handleAfterScan(nextSignal, loadAutoOpenTrades(), connectedNow)
      })()
    }, 900)
  }

  function toggleAuto() {
    const next = !autoOpen
    setAutoOpen(next)
    saveAutoOpenTrades(next)
  }

  function onSymbolPrefChange(value: string) {
    setPreferredSymbol(value)
    savePreferredSymbol(value)
  }

  function executeTrade() {
    if (!executePrompt || sending) return
    const { signal: s } = executePrompt
    if (!mt5Connected) {
      setExecutePrompt(null)
      setToast(`Connect MT5 to send ${s.side.toUpperCase()} ${s.symbol}.`)
      onGoConnectBroker?.()
      return
    }
    setSending(true)
    void sendSignalOrders(s)
      .then((summary) => {
        setExecutePrompt(null)
        setToast(`Opened ${summary}`)
      })
      .catch((err: unknown) => {
        setToast(err instanceof Error ? err.message : 'Order send failed')
      })
      .finally(() => setSending(false))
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
          <p className="scanner-kicker">POWERED BY CYBER PULSE</p>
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
        <p className="scanner-hint">Upload an MT5 chart — symbol from filename or your pick.</p>
      </div>

      <label className="scanner-symbol glass">
        <span>Chart symbol</span>
        <select
          value={preferredSymbol}
          onChange={(e) => onSymbolPrefChange(e.target.value)}
          aria-label="Preferred chart symbol"
        >
          <option value="AUTO">Auto (filename / gold → XAUUSD)</option>
          {ALLOWED_SYMBOLS.map((sym) => (
            <option key={sym} value={sym}>
              {sym}
            </option>
          ))}
        </select>
      </label>

      {signal && status === 'ready' && (
        <section
          className={`scanner-result glass${signal.side === 'Buy' ? ' is-buy' : ' is-sell'}`}
          aria-label="Scan result"
        >
          <div className="scanner-result__row">
            <span>Detected symbol</span>
            <strong>{signal.symbol}</strong>
          </div>
          <div className="scanner-result__row">
            <span>Signal</span>
            <strong className="scanner-result__side">{signal.side.toUpperCase()}</strong>
          </div>
          <div className="scanner-result__reason">
            <span>Reason</span>
            <p>{signal.reason}</p>
          </div>
        </section>
      )}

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
              ? mt5Connected
                ? 'ON — opens on Buy/Sell signal (OrderSend)'
                : 'ON — connect MT5 to send orders'
              : 'OFF — signals only, prompts Execute the trade'}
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
                  <strong>
                    {item.side && item.symbol ? `${item.side} ${item.symbol}` : item.label}
                  </strong>
                  <span>
                    {new Date(item.createdAt).toLocaleTimeString('en-GB', {
                      timeZone: 'Africa/Johannesburg',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {item.source}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {executePrompt && (
        <div className="signal-toast" role="alertdialog" aria-label="Execute the trade">
          <div className="signal-toast__card glass-panel">
            <p className="signal-toast__kicker">Execute the trade</p>
            <p className="signal-toast__msg">
              {executePrompt.signal.side.toUpperCase()} {executePrompt.signal.symbol}
              <br />
              {executePrompt.signal.reason}
            </p>
            {executePrompt.note && <p className="scanner-exec-note">{executePrompt.note}</p>}
            <div className="signal-toast__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setExecutePrompt(null)}>
                Dismiss
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={executeTrade}
                disabled={sending}
              >
                {sending ? 'Sending…' : 'Execute'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="scanner-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
