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
}

const ADMIN_SESSION_KEY = 'cyber-pulse-portal-admin-v1'
const SIGNUPS_KEY = 'cyber-pulse-portal-signups-v1'

/** Hardcoded super admin for now */
export const SUPER_ADMIN = {
  email: 'Mapsthosago9@gmail.com',
  password: 'Maps09$',
  name: 'Mapsthosago',
} as const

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

function normEmail(email: string) {
  return email.trim().toLowerCase()
}

function migrateStatus(status: string): ReviewStatus {
  if (status === 'approved') return 'approved'
  if (status === 'declined' || status === 'rejected') return 'declined'
  return 'pending'
}

export function loadPortalAdmin(): PortalAdminSession | null {
  return readJson<PortalAdminSession | null>(ADMIN_SESSION_KEY, null)
}

export function savePortalAdmin(session: PortalAdminSession | null) {
  if (!session) {
    localStorage.removeItem(ADMIN_SESSION_KEY)
    return
  }
  writeJson(ADMIN_SESSION_KEY, session)
}

export function loadPortalSignups(): PortalSignupRequest[] {
  return readJson<PortalSignupRequest[]>(SIGNUPS_KEY, []).map((s) => ({
    ...s,
    status: migrateStatus(s.status),
  }))
}

export function savePortalSignups(list: PortalSignupRequest[]) {
  writeJson(SIGNUPS_KEY, list)
  window.dispatchEvent(new CustomEvent('cyber-pulse-mentors-updated'))
}

export function setMentorStatus(id: string, status: ReviewStatus) {
  const list = loadPortalSignups().map((s) => (s.id === id ? { ...s, status } : s))
  savePortalSignups(list)
  return list
}

export function tryPortalLogin(
  email: string,
  password: string,
): { ok: true; session: PortalAdminSession } | { ok: false; reason: 'invalid' | 'pending' | 'declined' } {
  const e = normEmail(email)
  const p = password

  if (e === normEmail(SUPER_ADMIN.email) && p === SUPER_ADMIN.password) {
    return {
      ok: true,
      session: { email: SUPER_ADMIN.email, name: SUPER_ADMIN.name, role: 'super' },
    }
  }

  const signup = loadPortalSignups().find((s) => normEmail(s.email) === e)
  if (signup && signup.password === p) {
    if (signup.status === 'approved') {
      return {
        ok: true,
        session: { email: signup.email, name: signup.name, role: 'mentor' },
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
  if (list.some((s) => normEmail(s.email) === normEmail(email))) {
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
  })
  savePortalSignups(list)
  return { ok: true }
}
