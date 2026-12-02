export type PortalAdminSession = {
  email: string
  name: string
  role: 'super' | 'mentor'
}

export type ReviewStatus = 'pending' | 'approved' | 'declined'

export type PortalSignupRequest = {
  id: string
  name: string
  email: string
  password: string
  contact: string
  status: ReviewStatus
  createdAt: number
  /** Max licence keys this mentor may generate */
  keyAllowance: number
}

const ADMIN_SESSION_KEY = 'cyber-pulse-portal-admin-v1'
const SIGNUPS_KEY = 'cyber-pulse-portal-signups-v1'

export const DEFAULT_MENTOR_KEY_ALLOWANCE = 100

/** Hardcoded super admin for now */
export const SUPER_ADMIN = {
  email: 'Mapsthosago9@gmail.com',
  password: 'Maps09$',
  name: 'Mapsthosago',
  keyAllowance: 400,
} as const

/** Forced mentor accounts (never super) */
export const FORCED_MENTORS = [
  {
    email: 'mulwe@gmail.com',
    name: 'Mulwe',
    contact: '',
  },
] as const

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

export function normEmail(email: string) {
  return email.trim().toLowerCase()
}

function migrateStatus(status: string): ReviewStatus {
  if (status === 'approved') return 'approved'
  if (status === 'declined' || status === 'rejected') return 'declined'
  return 'pending'
}

function isForcedMentor(email: string) {
  const e = normEmail(email)
  return FORCED_MENTORS.some((m) => normEmail(m.email) === e)
}

function normalizeSignup(raw: PortalSignupRequest): PortalSignupRequest {
  const status = migrateStatus(raw.status)
  const allowance =
    typeof raw.keyAllowance === 'number' && raw.keyAllowance >= 0
      ? raw.keyAllowance
      : status === 'approved'
        ? DEFAULT_MENTOR_KEY_ALLOWANCE
        : 0
  return {
    ...raw,
    status,
    keyAllowance: allowance,
  }
}

/** Ensure mulwe@gmail.com (and other forced mentors) are mentor-role approved accounts. */
export function ensureForcedMentors() {
  const list = readJson<PortalSignupRequest[]>(SIGNUPS_KEY, []).map(normalizeSignup)
  let changed = false
  for (const forced of FORCED_MENTORS) {
    const idx = list.findIndex((s) => normEmail(s.email) === normEmail(forced.email))
    if (idx >= 0) {
      const cur = list[idx]
      if (cur.status !== 'approved' || cur.keyAllowance <= 0) {
        list[idx] = {
          ...cur,
          name: cur.name || forced.name,
          status: 'approved',
          keyAllowance: cur.keyAllowance > 0 ? cur.keyAllowance : DEFAULT_MENTOR_KEY_ALLOWANCE,
        }
        changed = true
      }
    } else {
      list.unshift({
        id: `ps-forced-${normEmail(forced.email).replace(/[^a-z0-9]/g, '')}`,
        name: forced.name,
        email: forced.email,
        password: '',
        contact: forced.contact,
        status: 'approved',
        createdAt: Date.now(),
        keyAllowance: DEFAULT_MENTOR_KEY_ALLOWANCE,
      })
      changed = true
    }
  }
  if (changed) {
    writeJson(SIGNUPS_KEY, list)
    window.dispatchEvent(new CustomEvent('cyber-pulse-mentors-updated'))
  }
  // If current session is mulwe (or forced) but role was wrong, fix on next loadPortalAdmin
  const session = readJson<PortalAdminSession | null>(ADMIN_SESSION_KEY, null)
  if (session && isForcedMentor(session.email) && session.role !== 'mentor') {
    writeJson(ADMIN_SESSION_KEY, { ...session, role: 'mentor' as const })
  }
}

export function loadPortalAdmin(): PortalAdminSession | null {
  ensureForcedMentors()
  const session = readJson<PortalAdminSession | null>(ADMIN_SESSION_KEY, null)
  if (!session) return null
  if (isForcedMentor(session.email) || normEmail(session.email) !== normEmail(SUPER_ADMIN.email)) {
    if (normEmail(session.email) === normEmail(SUPER_ADMIN.email)) {
      return { ...session, role: 'super' }
    }
    return { ...session, role: 'mentor' }
  }
  return session
}

export function savePortalAdmin(session: PortalAdminSession | null) {
  if (!session) {
    localStorage.removeItem(ADMIN_SESSION_KEY)
    return
  }
  const role =
    normEmail(session.email) === normEmail(SUPER_ADMIN.email) && !isForcedMentor(session.email)
      ? 'super'
      : 'mentor'
  writeJson(ADMIN_SESSION_KEY, { ...session, role })
}

export function loadPortalSignups(): PortalSignupRequest[] {
  ensureForcedMentors()
  return readJson<PortalSignupRequest[]>(SIGNUPS_KEY, []).map(normalizeSignup)
}

export function savePortalSignups(
  list: PortalSignupRequest[],
  opts?: { allowEmpty?: boolean },
) {
  const next = list.map(normalizeSignup)
  // Never auto-wipe mentor/signup records — only explicit allowEmpty
  if (next.length === 0 && !opts?.allowEmpty) {
    try {
      const raw = localStorage.getItem(SIGNUPS_KEY)
      if (raw) {
        const existing = JSON.parse(raw) as unknown
        if (Array.isArray(existing) && existing.length > 0) {
          console.warn('[cyber-pulse] Refusing to wipe mentors/signups — pass allowEmpty for explicit delete')
          return
        }
      }
    } catch {
      /* continue */
    }
  }
  writeJson(SIGNUPS_KEY, next)
  window.dispatchEvent(new CustomEvent('cyber-pulse-mentors-updated'))
}

export function setMentorStatus(id: string, status: ReviewStatus) {
  const list = loadPortalSignups().map((s) => {
    if (s.id !== id) return s
    if (status === 'approved') {
      return {
        ...s,
        status,
        keyAllowance:
          s.keyAllowance > 0 ? s.keyAllowance : DEFAULT_MENTOR_KEY_ALLOWANCE,
      }
    }
    return { ...s, status }
  })
  savePortalSignups(list)
  return list
}

export function setMentorKeyAllowance(id: string, keyAllowance: number) {
  const next = Math.max(0, Math.floor(keyAllowance))
  const list = loadPortalSignups().map((s) => (s.id === id ? { ...s, keyAllowance: next } : s))
  savePortalSignups(list)
  return list
}

export function getMentorByEmail(email: string): PortalSignupRequest | null {
  return loadPortalSignups().find((s) => normEmail(s.email) === normEmail(email)) ?? null
}

export function getKeyAllowanceForSession(session: PortalAdminSession): number {
  if (session.role === 'super') return SUPER_ADMIN.keyAllowance
  const mentor = getMentorByEmail(session.email)
  return mentor?.keyAllowance ?? DEFAULT_MENTOR_KEY_ALLOWANCE
}

export function tryPortalLogin(
  email: string,
  password: string,
):
  | { ok: true; session: PortalAdminSession }
  | { ok: false; reason: 'invalid' | 'pending' | 'declined' } {
  ensureForcedMentors()
  const e = normEmail(email)
  const p = password

  if (e === normEmail(SUPER_ADMIN.email) && p === SUPER_ADMIN.password && !isForcedMentor(email)) {
    return {
      ok: true,
      session: { email: SUPER_ADMIN.email, name: SUPER_ADMIN.name, role: 'super' },
    }
  }

  const signup = loadPortalSignups().find((s) => normEmail(s.email) === e)
  if (signup && signup.password && signup.password === p) {
    if (signup.status === 'approved') {
      return {
        ok: true,
        session: {
          email: signup.email,
          name: signup.name,
          role: isForcedMentor(signup.email) ? 'mentor' : 'mentor',
        },
      }
    }
    if (signup.status === 'declined') {
      return { ok: false, reason: 'declined' }
    }
    return { ok: false, reason: 'pending' }
  }

  return { ok: false, reason: 'invalid' }
}

export function submitPortalSignup(input: {
  name: string
  email: string
  password: string
  contact: string
}): { ok: true } | { ok: false; reason: string } {
  ensureForcedMentors()
  const name = input.name.trim()
  const email = input.email.trim()
  const password = input.password
  const contact = input.contact.trim()
  if (!name || !email || !password || !contact) {
    return { ok: false, reason: 'Fill in all fields.' }
  }
  if (normEmail(email) === normEmail(SUPER_ADMIN.email)) {
    return { ok: false, reason: 'This email is reserved.' }
  }
  const list = loadPortalSignups()
  const existingIdx = list.findIndex((s) => normEmail(s.email) === normEmail(email))
  if (existingIdx >= 0) {
    const existing = list[existingIdx]
    // Forced mentors with empty password can set credentials via signup
    if (isForcedMentor(email) && !existing.password) {
      list[existingIdx] = {
        ...existing,
        name,
        password,
        contact,
        status: 'approved',
        keyAllowance:
          existing.keyAllowance > 0 ? existing.keyAllowance : DEFAULT_MENTOR_KEY_ALLOWANCE,
      }
      savePortalSignups(list)
      return { ok: true }
    }
    return { ok: false, reason: 'An account with this email already exists.' }
  }
  list.unshift({
    id: `ps-${Date.now().toString(36)}`,
    name,
    email,
    password,
    contact,
    status: 'pending',
    createdAt: Date.now(),
    keyAllowance: 0,
  })
  savePortalSignups(list)
  return { ok: true }
}
