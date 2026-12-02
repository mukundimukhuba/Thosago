export type PulseEA = {
  id: string
  name: string
  imageDataUrl: string | null
  symbols: string[]
  createdAt: number
  /** Owning mentor email — empty/missing = legacy (super-only) */
  ownerEmail?: string
}

export type LicenseKey = {
  id: string
  key: string
  name: string
  email: string
  eaId: string
  eaName: string
  createdAt: number
  /** Mentor who generated this key */
  mentorEmail?: string
}

const EA_KEY = 'cyber-pulse-eas-v1'
const LIC_KEY = 'cyber-pulse-licenses-v1'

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

/**
 * Refuse accidental empty overwrites of durable portal data.
 * Explicit deletes must pass `{ allowEmpty: true }`.
 */
function guardNonEmptyWrite<T>(
  key: string,
  next: T[],
  allowEmpty: boolean | undefined,
  label: string,
): boolean {
  if (next.length > 0 || allowEmpty) return true
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return true
    const existing = JSON.parse(raw) as unknown
    if (Array.isArray(existing) && existing.length > 0) {
      console.warn(`[cyber-pulse] Refusing to wipe ${label} — pass allowEmpty for explicit delete`)
      return false
    }
  } catch {
    return true
  }
  return true
}

function normEmail(email: string) {
  return email.trim().toLowerCase()
}

export function loadEAs(): PulseEA[] {
  return readJson<PulseEA[]>(EA_KEY, [])
}

export function loadEAsForMentor(mentorEmail: string, isSuper: boolean): PulseEA[] {
  const all = loadEAs()
  if (isSuper) {
    // Super sees own EAs (tagged to super email) plus unscoped legacy for admin work
    return all.filter(
      (ea) =>
        !ea.ownerEmail ||
        normEmail(ea.ownerEmail) === normEmail(mentorEmail) ||
        normEmail(ea.ownerEmail) === 'mapsthosago9@gmail.com',
    )
  }
  return all.filter((ea) => ea.ownerEmail && normEmail(ea.ownerEmail) === normEmail(mentorEmail))
}

export function saveEAs(eas: PulseEA[], opts?: { allowEmpty?: boolean }) {
  if (!guardNonEmptyWrite(EA_KEY, eas, opts?.allowEmpty, 'EAs')) return
  writeJson(EA_KEY, eas)
  window.dispatchEvent(new CustomEvent('cyber-pulse-eas-updated'))
}

export function findLicenseByKey(raw: string): LicenseKey | null {
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '')
  if (!normalized) return null
  return (
    loadLicenses().find((lic) => lic.key.toUpperCase().replace(/\s+/g, '') === normalized) ?? null
  )
}

export function getEAById(id: string): PulseEA | null {
  return loadEAs().find((ea) => ea.id === id) ?? null
}

export type ClientSession = {
  licenseId: string
  licenseKey: string
  eaId: string
  clientName: string
  clientEmail: string
}

const SESSION_KEY = 'cyber-pulse-session-v1'

export function loadSession(): ClientSession | null {
  return readJson<ClientSession | null>(SESSION_KEY, null)
}

export function saveSession(session: ClientSession | null) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY)
    return
  }
  writeJson(SESSION_KEY, session)
}

/**
 * Session is valid only while the license key still exists in the store
 * (revoked / missing key → treat as logged out).
 */
export function resolveValidSession(): ClientSession | null {
  const session = loadSession()
  if (!session?.licenseKey) {
    if (session) saveSession(null)
    return null
  }
  const lic = findLicenseByKey(session.licenseKey)
  if (!lic) {
    saveSession(null)
    return null
  }
  if (session.licenseId && lic.id !== session.licenseId) {
    saveSession(null)
    return null
  }
  return {
    ...session,
    licenseId: lic.id,
    eaId: lic.eaId || session.eaId,
  }
}

export function loadLicenses(): LicenseKey[] {
  return readJson<LicenseKey[]>(LIC_KEY, [])
}

export function loadLicensesForMentor(mentorEmail: string, isSuper: boolean): LicenseKey[] {
  const all = loadLicenses()
  if (isSuper) {
    return all.filter(
      (lic) =>
        !lic.mentorEmail ||
        normEmail(lic.mentorEmail) === normEmail(mentorEmail) ||
        normEmail(lic.mentorEmail) === 'mapsthosago9@gmail.com',
    )
  }
  return all.filter(
    (lic) => lic.mentorEmail && normEmail(lic.mentorEmail) === normEmail(mentorEmail),
  )
}

export function saveLicenses(keys: LicenseKey[], opts?: { allowEmpty?: boolean }) {
  if (!guardNonEmptyWrite(LIC_KEY, keys, opts?.allowEmpty, 'licenses')) return
  writeJson(LIC_KEY, keys)
  window.dispatchEvent(new CustomEvent('cyber-pulse-licenses-updated'))
}

/** Remove a generated license key by id and/or key code. */
export function revokeLicenseKey(opts: { licenseId?: string; licenseKey?: string }) {
  const id = opts.licenseId?.trim()
  const keyNorm = opts.licenseKey?.trim().toUpperCase().replace(/\s+/g, '')
  const next = loadLicenses().filter((lic) => {
    if (id && lic.id === id) return false
    if (keyNorm && lic.key.toUpperCase().replace(/\s+/g, '') === keyNorm) return false
    return true
  })
  // Explicit revoke may empty the store
  saveLicenses(next, { allowEmpty: true })
  return next
}

export function createEAId() {
  return `ea-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function createLicenseKeyCode() {
  const chunk = () => Math.random().toString(36).slice(2, 6).toUpperCase()
  return `CP-${chunk()}-${chunk()}-${chunk()}-${chunk()}`
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export type ClientSubscriptionStatus = 'pending' | 'approved' | 'declined'

export type ClientSubscription = {
  id: string
  name: string
  email: string
  status: ClientSubscriptionStatus
  createdAt: number
}

const CLIENT_SUB_KEY = 'cyber-pulse-client-subs-v1'

function migrateClientStatus(status: string): ClientSubscriptionStatus {
  if (status === 'approved') return 'approved'
  if (status === 'declined' || status === 'rejected') return 'declined'
  return 'pending'
}

export function loadClientSubscriptions(): ClientSubscription[] {
  return readJson<ClientSubscription[]>(CLIENT_SUB_KEY, []).map((s) => ({
    ...s,
    status: migrateClientStatus(s.status),
  }))
}

export function saveClientSubscriptions(
  list: ClientSubscription[],
  opts?: { allowEmpty?: boolean },
) {
  if (!guardNonEmptyWrite(CLIENT_SUB_KEY, list, opts?.allowEmpty, 'subscriptions')) return
  writeJson(CLIENT_SUB_KEY, list)
  window.dispatchEvent(new CustomEvent('cyber-pulse-subs-updated'))
}

export function submitClientSignup(name: string, email: string): ClientSubscription {
  const list = loadClientSubscriptions()
  const norm = email.trim().toLowerCase()
  const existing = list.find((s) => s.email.trim().toLowerCase() === norm)
  if (existing) {
    const next = list.map((s) =>
      s.id === existing.id
        ? { ...s, name: name.trim() || s.name, email: email.trim() || s.email }
        : s,
    )
    saveClientSubscriptions(next)
    return next.find((s) => s.id === existing.id)!
  }
  const row: ClientSubscription = {
    id: `cs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: name.trim(),
    email: email.trim(),
    status: 'pending',
    createdAt: Date.now(),
  }
  saveClientSubscriptions([row, ...list])
  return row
}

export function setClientSubscriptionStatus(id: string, status: ClientSubscriptionStatus) {
  const list = loadClientSubscriptions().map((s) => (s.id === id ? { ...s, status } : s))
  saveClientSubscriptions(list)
  return list
}
