import { useEffect, useRef, useState } from 'react'
import {
  attachTpLadder,
  decideTradeStrategy,
  SCANNER_UNAVAILABLE_MSG,
  ScannerUnavailableError,
  type StrategyPlan,
} from '../data/aiStrategy'
import {
  eaTradeComment,
  getQuote,
  orderSendMarket,
  type BrokerSession,
} from '../data/brokers'
import { detectSymbolFromChartImage } from '../data/chartOcr'
import { type SelectedSymbolConfig } from '../data/quotes'
import {
  addScannerHistory,
  fileToDataUrl,
  loadAutoOpenTrades,
  loadScanCount,
  loadScannerHistory,
  saveAutoOpenTrades,
  type ScannerHistoryItem,
} from '../data/scannerStore'
import { splitLotsForLegs, symbolBase, type TpLadder } from '../data/tradePlan'

type ChartScannerScreenProps = {
  onBack: () => void
  brokerSession: BrokerSession | null
  selectedSymbols: SelectedSymbolConfig[]
  eaName: string
  onGoConnectBroker?: () => void
}

type RadarStatus = 'idle' | 'initialising' | 'scanning' | 'ready' | 'unavailable'

type ExecutePrompt = {
  signal: StrategyPlan
  note?: string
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
  const [signal, setSignal] = useState<StrategyPlan | null>(null)
  /** Local OCR / vision symbol — shown even when Buy/Sell signal is unavailable */
  const [ocrSymbol, setOcrSymbol] = useState<string | null>(null)
  const [executePrompt, setExecutePrompt] = useState<ExecutePrompt | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const uploadRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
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
    const base = symbolBase(symbol)
    const row = selectedRef.current.find((s) => symbolBase(s.symbol) === base)
    return row?.lotsize ?? 0.01
  }

  function tradesForSymbol(symbol: string) {
    const base = symbolBase(symbol)
    const row = selectedRef.current.find((s) => symbolBase(s.symbol) === base)
    return Math.max(1, Math.min(20, row?.trades ?? 1))
  }

  async function resolveLadder(nextSignal: StrategyPlan): Promise<TpLadder | undefined> {
    if (nextSignal.ladder) return nextSignal.ladder
    const token = sessionRef.current?.token
    if (!token) return undefined
    try {
      const quote = await getQuote(token, nextSignal.symbol)
      const entry =
        nextSignal.side === 'Buy'
          ? Number(quote.ask ?? quote.bid)
          : Number(quote.bid ?? quote.ask)
      if (!Number.isFinite(entry) || entry <= 0) return undefined
      return attachTpLadder(nextSignal, entry).ladder
    } catch {
      return undefined
    }
  }

  async function sendSignalOrders(nextSignal: StrategyPlan): Promise<string> {
    const token = sessionRef.current?.token
    if (!token) throw new Error('Connect MT5 to send orders')
    const lot = lotForSymbol(nextSignal.symbol)
    const count = Math.min(3, tradesForSymbol(nextSignal.symbol))
    // 1 leg → TP3 (full 1:3); 2 → TP2+TP3; 3 → TP1+TP2+TP3
    const tpIndexes =
      count >= 3 ? [0, 1, 2] : count === 2 ? [1, 2] : [2]
    const volumes = splitLotsForLegs(lot * tpIndexes.length, tpIndexes.length)
    const ladder = await resolveLadder(nextSignal)
    const tickets: number[] = []
    let resolvedSymbol = nextSignal.symbol
    for (let i = 0; i < tpIndexes.length; i += 1) {
      const tpIdx = tpIndexes[i]
      const tp = ladder?.takeprofits[tpIdx]
      const result = await orderSendMarket({
        token,
        symbol: nextSignal.symbol,
        side: nextSignal.side,
        volume: volumes[i],
        comment: `${commentRef.current}|TP${tpIdx + 1}`,
        stoploss: ladder?.stoploss,
        takeprofit: tp,
        enforceOneWay: true,
      })
      if (result.symbol) resolvedSymbol = result.symbol
      if (result.ticket) tickets.push(result.ticket)
    }
    const ticketNote = tickets.length ? ` · #${tickets.join(', #')}` : ''
    const symNote =
      resolvedSymbol !== nextSignal.symbol ? ` → ${resolvedSymbol}` : ''
    const tpNote = ladder
      ? ` · SL ${ladder.stoploss} · TP1 ${ladder.takeprofits[0]} / TP2 ${ladder.takeprofits[1]} / TP3 ${ladder.takeprofits[2]}`
      : ''
    return `${nextSignal.side.toUpperCase()} ${nextSignal.symbol}${symNote} ×${volumes.length} @ ${volumes.join('+')}${tpNote}${ticketNote}`
  }

  function handleAfterScan(nextSignal: StrategyPlan, auto: boolean, connected: boolean) {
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
    setSignal(null)
    setOcrSymbol(null)
    const dataUrl = await fileToDataUrl(file)
    setChartPreview(dataUrl)
    window.setTimeout(() => {
      void (async () => {
        // Always try local header OCR so .cent symbols still show when OpenAI is unfunded
        const localSymbol = await detectSymbolFromChartImage(dataUrl)
        if (localSymbol) setOcrSymbol(localSymbol)

        try {
          const decision = await decideTradeStrategy({
            dataUrl,
            fileName: file.name,
            preferredSymbol: null,
            ocrText: localSymbol,
          })
          let nextSignal: StrategyPlan = decision
          setOcrSymbol(decision.symbol)
          const token = sessionRef.current?.token
          if (token) {
            try {
              const quote = await getQuote(token, decision.symbol)
              const entry =
                decision.side === 'Buy'
                  ? Number(quote.ask ?? quote.bid)
                  : Number(quote.bid ?? quote.ask)
              nextSignal = attachTpLadder(decision, entry)
            } catch {
              nextSignal = decision
            }
          }
          setSignal(nextSignal)
          const next = addScannerHistory({
            label: `${nextSignal.side} ${nextSignal.symbol}`,
            source,
            previewDataUrl: dataUrl,
            symbol: nextSignal.symbol,
            side: nextSignal.side,
            reason: `${nextSignal.reason} · ${nextSignal.source}`,
          })
          setHistory(next)
          setScanCount(loadScanCount())
          setStatus('ready')
          const connectedNow = Boolean(sessionRef.current?.token)
          handleAfterScan(nextSignal, loadAutoOpenTrades(), connectedNow)
        } catch (err) {
          // Symbol from local OCR OK — never invent Buy/Sell
          setSignal(null)
          setExecutePrompt(null)
          setStatus('unavailable')
          const msg =
            err instanceof ScannerUnavailableError ? err.message : SCANNER_UNAVAILABLE_MSG
          setToast(msg)
          // Retry OCR once if first pass blank (worker CDN cold start)
          let symbol = localSymbol
          if (!symbol) {
            symbol = await detectSymbolFromChartImage(dataUrl)
            if (symbol) setOcrSymbol(symbol)
          }
          const next = addScannerHistory({
            label: symbol || 'no symbol',
            source,
            previewDataUrl: dataUrl,
            symbol: symbol || undefined,
            reason: symbol ? `OCR · ${msg}` : `OCR missed · ${msg}`,
          })
          setHistory(next)
          setScanCount(loadScanCount())
        }
      })()
    }, 900)
  }

  function toggleAuto() {
    const next = !autoOpen
    setAutoOpen(next)
    saveAutoOpenTrades(next)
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
          : status === 'unavailable'
            ? 'UNAVAILABLE'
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
        <p className="scanner-hint">
          Upload an MT5 chart — symbol is read from the header (keeps .cent).
        </p>
      </div>

      {(status === 'ready' || status === 'unavailable') && (
        <section
          className={`scanner-result glass${
            signal ? (signal.side === 'Buy' ? ' is-buy' : ' is-sell') : ''
          }`}
          aria-label="Scan result"
        >
          <div className="scanner-result__row">
            <span>Detected symbol</span>
            <strong>{signal?.symbol || ocrSymbol || '—'}</strong>
          </div>
          {signal && status === 'ready' ? (
            <>
              <div className="scanner-result__row">
                <span>Signal</span>
                <strong className="scanner-result__side">{signal.side.toUpperCase()}</strong>
              </div>
              <div className="scanner-result__reason">
                <span>Reason</span>
                <p>
                  {signal.reason}
                  <em className="scanner-result__src">
                    {' '}
                    · OpenAI
                    {signal.ladder
                      ? ` · RR 1:3 · SL ${signal.ladder.stoploss} · TP1 ${signal.ladder.takeprofits[0]} · TP2 ${signal.ladder.takeprofits[1]} · TP3 ${signal.ladder.takeprofits[2]}`
                      : ' · RR 1:3 ready'}
                  </em>
                </p>
              </div>
            </>
          ) : (
            <div className="scanner-result__row">
              <span>Signal</span>
              <strong>{SCANNER_UNAVAILABLE_MSG}</strong>
            </div>
          )}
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
