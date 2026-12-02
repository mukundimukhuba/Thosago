export type ScannerHistoryItem = {
  id: string
  label: string
  source: 'upload' | 'camera'
  createdAt: number
  previewDataUrl?: string | null
}

const HISTORY_KEY = 'cyber-pulse-scanner-history-v1'
const AUTO_KEY = 'cyber-pulse-scanner-auto-v1'
const COUNT_KEY = 'cyber-pulse-scanner-count-v1'

function johannesburgDayKey(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadAutoOpenTrades(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_KEY)
    if (raw === null) return true
    return raw === '1' || raw === 'true'
  } catch {
    return true
  }
}

export function saveAutoOpenTrades(on: boolean) {
  localStorage.setItem(AUTO_KEY, on ? '1' : '0')
}

export function loadScanCount(): number {
  return readJson<number>(COUNT_KEY, 12)
}

export function bumpScanCount() {
  const next = loadScanCount() + 1
  writeJson(COUNT_KEY, next)
  return next
}

export function loadScannerHistory(): ScannerHistoryItem[] {
  const today = johannesburgDayKey()
  const all = readJson<ScannerHistoryItem[]>(HISTORY_KEY, [])
  const kept = all.filter((item) => johannesburgDayKey(item.createdAt) === today)
  if (kept.length !== all.length) writeJson(HISTORY_KEY, kept)
  return kept.sort((a, b) => b.createdAt - a.createdAt)
}

export function addScannerHistory(item: Omit<ScannerHistoryItem, 'id' | 'createdAt'>) {
  const row: ScannerHistoryItem = {
    ...item,
    id: `scan-${Date.now().toString(36)}`,
    createdAt: Date.now(),
  }
  const next = [row, ...loadScannerHistory()]
  writeJson(HISTORY_KEY, next)
  bumpScanCount()
  return next
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
