/**
 * GET /api/supabase/health
 * Reports whether Supabase env secrets are present and if REST is reachable.
 * Never returns secret values. Self-contained for Vercel Node.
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

function present(name: string) {
  return Boolean((process.env[name] || '').trim())
}

function resolveUrl() {
  return (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '')
}

function resolveAnon() {
  return (process.env.SUPABASE_ANON_KEY || '').trim()
}

function resolveService() {
  return (
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim() ||
    (process.env.SUPABASE_SERVICE_ROLE || '').trim()
  )
}

export default async function handler(
  req: { method?: string },
  res: Res,
) {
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

  const env = {
    SUPABASE_URL: present('SUPABASE_URL'),
    SUPABASE_ANON_KEY: present('SUPABASE_ANON_KEY'),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(resolveService()),
  }

  const url = resolveUrl()
  const anon = resolveAnon()
  let rest: {
    ok: boolean
    status?: number
    error?: string
  } = { ok: false }

  if (url && anon) {
    try {
      const upstream = await fetch(`${url}/rest/v1/`, {
        method: 'GET',
        headers: {
          apikey: anon,
          Authorization: `Bearer ${anon}`,
          Accept: 'application/json',
        },
      })
      // 200 OK or 404 empty schema still proves host+key accepted by gateway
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
    rest = { ok: false, error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY' }
  }

  const connected = env.SUPABASE_URL && env.SUPABASE_ANON_KEY && rest.ok
  res.setHeader('Cache-Control', 'no-store')
  res.status(connected ? 200 : 503).json({
    connected,
    provider: 'supabase',
    env,
    rest,
    note: connected
      ? 'Secrets present and Supabase REST reachable from this host.'
      : 'Not fully connected — see env/rest. App data stores may still use localStorage until migrated.',
  })
}
