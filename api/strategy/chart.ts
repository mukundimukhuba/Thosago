/**
 * /api/strategy/chart — self-contained (no local imports) for Vercel Node.
 * POST: OpenAI vision reads MT5 chart header symbol (keeps .cent) + Buy/Sell.
 * GET: { configured: boolean } — never returns the key.
 */
export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
  api: {
    bodyParser: {
      sizeLimit: '4mb',
    },
  },
}

type StrategySide = 'Buy' | 'Sell'

type StrategyRequestBody = {
  chartDataUrl?: string | null
  fileName?: string | null
  preferredSymbol?: string | null
  ocrText?: string | null
}

type VercelReq = {
  method?: string
  body?: StrategyRequestBody | string
}

type Res = {
  status: (code: number) => {
    end: (body?: string) => void
    json: (body: unknown) => void
    send: (body: string) => void
  }
  setHeader: (k: string, v: string) => void
}

const OPENAI_KEY_ALIASES = [
  'OPENAI_API_KEY',
  'open_Ai_key',
  'OPEN_AI_KEY',
  'openai_api_key',
  'OPENAI_KEY',
]

const BASE_ALIASES: Record<string, string> = {
  XAU: 'XAUUSD',
  GOLD: 'XAUUSD',
  EUR: 'EURUSD',
  GBP: 'GBPUSD',
  JPY: 'USDJPY',
  NASDAQ: 'NAS100',
  USTEC: 'NAS100',
  BTC: 'BTCUSD',
  ETH: 'ETHUSD',
  DAX: 'GER30',
  DE30: 'GER30',
  GER40: 'GER40',
  DE40: 'GER40',
}

function resolveOpenAiApiKey(): { name: string; value: string } | null {
  for (const name of OPENAI_KEY_ALIASES) {
    const value = (process.env[name] || '').trim()
    if (value) return { name, value }
  }
  return null
}

function relatedEnvKeyNames(): string[] {
  return Object.keys(process.env)
    .filter((k) => /supabase|openai|broker|open_ai/i.test(k))
    .sort()
}

function normalizeSide(raw: unknown): StrategySide | null {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
  if (s === 'buy' || s === 'long') return 'Buy'
  if (s === 'sell' || s === 'short') return 'Sell'
  return null
}

/**
 * Keep broker suffixes (.cent, .m, .pro). Uppercase base only.
 * e.g. ger30.cent → GER30.cent
 */
function normalizeSymbol(raw: unknown): string | null {
  const original = String(raw || '').trim()
  if (!original) return null
  const m = original.match(/^([A-Za-z][A-Za-z0-9]*)([._-][A-Za-z0-9]+)?$/)
  if (!m) return null
  let base = m[1].toUpperCase()
  const suffix = m[2] ? m[2].toLowerCase() : ''
  base = BASE_ALIASES[base] || base
  if (base.length < 3 || base.length > 16) return null
  return `${base}${suffix}`
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim()
  try {
    return JSON.parse(trimmed) as Record<string, unknown>
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>
      } catch {
        return null
      }
    }
    return null
  }
}

function asDataUrl(chartDataUrl: string | null | undefined): string | null {
  const raw = (chartDataUrl || '').trim()
  if (!raw) return null
  if (raw.startsWith('data:image/')) return raw.slice(0, 1_500_000)
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  return null
}

function readBody(req: VercelReq): StrategyRequestBody {
  if (!req.body) return {}
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as StrategyRequestBody
    } catch {
      return {}
    }
  }
  return req.body
}

async function analyzeChartWithOpenAI(body: StrategyRequestBody) {
  const apiKeyHit = resolveOpenAiApiKey()
  if (!apiKeyHit) {
    const err = new Error('OpenAI API key not configured') as Error & { code?: string; status?: number }
    err.code = 'NO_OPENAI_KEY'
    err.status = 503
    throw err
  }
  const apiKey = apiKeyHit.value

  const image = asDataUrl(body.chartDataUrl)
  if (!image) {
    const err = new Error('Chart image required for symbol detection') as Error & {
      code?: string
      status?: number
    }
    err.code = 'NO_IMAGE'
    err.status = 400
    throw err
  }

  const model = (process.env.OPENAI_STRATEGY_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini'

  const system = [
    'You are Cyber Pulse, an MT5 chart vision assistant.',
    'Return ONLY JSON: {"symbol":"...","side":"Buy"|"Sell","reason":"...","confidence":0-1}.',
    'SYMBOL: OCR the exact instrument from the MT5 chart header / title bar (top of screenshot).',
    'Examples: GER30.cent, XAUUSD.cent, EURUSD, NAS100.m — KEEP suffixes like .cent .m .pro .raw.',
    'Never strip .cent. Never invent a different pair than the header shows.',
    'Ignore filenames and any preferredSymbol hints — vision header wins.',
    'side must be Buy or Sell from chart structure. Keep reason under 160 characters.',
  ].join(' ')

  const userText =
    'Read the MT5 symbol from the chart header exactly (preserve .cent if present), then decide Buy or Sell.'

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: image, detail: 'high' } },
          ],
        },
      ],
    }),
  })

  const rawText = await upstream.text()
  if (!upstream.ok) {
    const err = new Error(`OpenAI request failed (${upstream.status})`) as Error & {
      code?: string
      status?: number
      detail?: string
    }
    err.code = 'OPENAI_UPSTREAM'
    err.status = upstream.status >= 500 ? 502 : 400
    err.detail = rawText.slice(0, 400)
    throw err
  }

  const parsed = JSON.parse(rawText) as {
    choices?: Array<{ message?: { content?: string } }>
    model?: string
  }
  const content = parsed.choices?.[0]?.message?.content || ''
  const payload = extractJsonObject(content)
  if (!payload) {
    const err = new Error('OpenAI returned non-JSON signal') as Error & { code?: string; status?: number }
    err.code = 'OPENAI_PARSE'
    err.status = 502
    throw err
  }
  const side = normalizeSide(payload.side)
  const symbol = normalizeSymbol(payload.symbol)
  if (!side || !symbol) {
    const err = new Error('OpenAI signal missing symbol/side') as Error & { code?: string; status?: number }
    err.code = 'OPENAI_INVALID'
    err.status = 502
    throw err
  }
  return {
    symbol,
    side,
    reason: String(payload.reason || 'OpenAI chart signal').trim().slice(0, 200),
    confidence: Math.max(0, Math.min(1, Number(payload.confidence) || 0.7)),
    model: parsed.model || model,
  }
}

export default async function handler(req: VercelReq, res: Res) {
  const method = (req.method || 'GET').toUpperCase()

  if (method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.status(204).end()
    return
  }

  if (method === 'GET') {
    const hit = resolveOpenAiApiKey()
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({
      configured: Boolean(hit),
      provider: 'openai',
      model: (process.env.OPENAI_STRATEGY_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini',
      symbolSource: 'vision-header',
      resolvedFrom: hit?.name ?? null,
      checkedNames: OPENAI_KEY_ALIASES,
      relatedEnvKeys: relatedEnvKeyNames(),
      vercel: {
        vercelEnv: process.env.VERCEL_ENV || null,
        vercelUrl: process.env.VERCEL_URL || null,
        project: process.env.VERCEL_PROJECT_PRODUCTION_URL || null,
      },
    })
    return
  }

  if (method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed', code: 'METHOD' })
    return
  }

  try {
    const signal = await analyzeChartWithOpenAI(readBody(req))
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ ...signal, source: 'openai', provider: 'openai' })
  } catch (err) {
    const e = err as Error & { code?: string; status?: number; detail?: string }
    res.status(e.status || 502).json({
      message: e.message || 'Strategy failed',
      code: e.code || 'STRATEGY_ERROR',
      detail: e.detail,
    })
  }
}
