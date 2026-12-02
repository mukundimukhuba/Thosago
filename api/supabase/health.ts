/**
 * GET /api/supabase/health
 * Reports env presence + REST ping. Never returns secret values.
 * Self-contained for Vercel Node.
 */
export const config = {
  runtime: 'nodejs',
  maxDuration: 15,
}

type Res = {
  status: (code: number) => {
    end: (body?: string) => void
    json: (body: unknown) => void
  }
  setHeader: (k: string, v: string) => void
}

const URL_ALIASES = ['SUPABASE_URL', 'supabase_url', 'SUPABASE_PROJECT_URL']
const ANON_ALIASES = ['SUPABASE_ANON_KEY', 'supabase_anon_key', 'SUPABASE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']
const SERVICE_ALIASES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_ROLE',
  'supabase_service_role_key',
  'supabase_service_role',
]

function firstEnv(names: string[]): { name: string | null; value: string } {
  for (const name of names) {
    const value = (process.env[name] || '').trim()
    if (value) return { name, value }
  }
  return { name: null, value: '' }
}

function relatedEnvKeyNames(): string[] {
  return Object.keys(process.env)
    .filter((k) => /supabase|openai|broker|open_ai/i.test(k))
    .sort()
}

export default async function handler(req: { method?: string }, res: Res) {
  const method = (req.method || 'GET').toUpperCase()
  if (method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS')
    res.status(204).end()
    return
  }
  if (method !== 'GET') {
    res.status(405).json({ message: 'Method not allowed' })
    return
  }

  const urlHit = firstEnv(URL_ALIASES)
  const anonHit = firstEnv(ANON_ALIASES)
  const serviceHit = firstEnv(SERVICE_ALIASES)

  const env = {
    SUPABASE_URL: Boolean(urlHit.value),
    SUPABASE_ANON_KEY: Boolean(anonHit.value),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(serviceHit.value),
  }

  const resolvedFrom = {
    SUPABASE_URL: urlHit.name,
    SUPABASE_ANON_KEY: anonHit.name,
    SUPABASE_SERVICE_ROLE_KEY: serviceHit.name,
  }

  let rest: { ok: boolean; status?: number; error?: string } = { ok: false }
  if (urlHit.value && anonHit.value) {
    try {
      const base = urlHit.value.replace(/\/$/, '')
      const upstream = await fetch(`${base}/rest/v1/`, {
        method: 'GET',
        headers: {
          apikey: anonHit.value,
          Authorization: `Bearer ${anonHit.value}`,
          Accept: 'application/json',
        },
      })
      rest = {
        ok: upstream.status > 0 && upstream.status < 500,
        status: upstream.status,
      }
    } catch (err) {
      rest = {
        ok: false,
        error: err instanceof Error ? err.message : 'Supabase REST unreachable',
      }
    }
  } else {
    rest = { ok: false, error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY (or aliases)' }
  }

  const connected = env.SUPABASE_URL && env.SUPABASE_ANON_KEY && rest.ok
  res.setHeader('Cache-Control', 'no-store')
  res.status(connected ? 200 : 503).json({
    connected,
    provider: 'supabase',
    env,
    resolvedFrom,
    checkedNames: {
      url: URL_ALIASES,
      anon: ANON_ALIASES,
      service: SERVICE_ALIASES,
    },
    relatedEnvKeys: relatedEnvKeyNames(),
    rest,
    vercel: {
      // Helps confirm which deployment/project is serving this host
      vercelEnv: process.env.VERCEL_ENV || null,
      vercelUrl: process.env.VERCEL_URL || null,
      project: process.env.VERCEL_PROJECT_PRODUCTION_URL || null,
    },
    note: connected
      ? 'Secrets present and Supabase REST reachable from this host.'
      : 'Not fully connected. Env must be on Vercel project maps-9060/biotrixeahost (Production) — not botrixea. Portal data may still use localStorage.',
  })
}
