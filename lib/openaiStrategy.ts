/**
 * Server-only OpenAI chart strategy helpers.
 * Reads `open_Ai_key` or `OPENAI_API_KEY` from host secrets — never VITE_*.
 */

export const STRATEGY_SYMBOLS = [
  'XAUUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'NAS100',
  'US30',
  'BTCUSD',
  'ETHUSD',
  'AUDUSD',
  'NZDUSD',
  'USDCHF',
  'USDCAD',
] as const

export type StrategySide = 'Buy' | 'Sell'

export type OpenAiChartSignal = {
  symbol: string
  side: StrategySide
  reason: string
  confidence: number
  model: string
}

export type StrategyRequestBody = {
  chartDataUrl?: string | null
  fileName?: string | null
  preferredSymbol?: string | null
  ocrText?: string | null
}

/**
 * Server-only key lookup. Prefer OPENAI_API_KEY (Cursor/Vercel secrets).
 * Also accept open_Ai_key / OPEN_AI_KEY if a host already set those names.
 */
export function resolveOpenAiApiKey(): string | null {
  const candidates = [
    process.env.OPENAI_API_KEY,
    process.env.open_Ai_key,
    process.env.OPEN_AI_KEY,
  ]
  for (const raw of candidates) {
    const key = (raw || '').trim()
    if (key) return key
  }
  return null
}

export function openAiKeyConfigured(): boolean {
  return Boolean(resolveOpenAiApiKey())
}

function normalizeSide(raw: unknown): StrategySide | null {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
  if (s === 'buy' || s === 'long') return 'Buy'
  if (s === 'sell' || s === 'short') return 'Sell'
  return null
}

function normalizeSymbol(raw: unknown, preferred?: string | null): string | null {
  const preferredNorm = String(preferred || '')
    .trim()
    .toUpperCase()
  if (preferredNorm && (STRATEGY_SYMBOLS as readonly string[]).includes(preferredNorm)) {
    return preferredNorm
  }
  const sym = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  const aliases: Record<string, string> = {
    XAU: 'XAUUSD',
    GOLD: 'XAUUSD',
    EUR: 'EURUSD',
    GBP: 'GBPUSD',
    JPY: 'USDJPY',
    NASDAQ: 'NAS100',
    BTC: 'BTCUSD',
    ETH: 'ETHUSD',
  }
  const mapped = aliases[sym] || sym
  if ((STRATEGY_SYMBOLS as readonly string[]).includes(mapped)) return mapped
  return null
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

export async function analyzeChartWithOpenAI(
  body: StrategyRequestBody,
): Promise<OpenAiChartSignal> {
  const apiKey = resolveOpenAiApiKey()
  if (!apiKey) {
    const err = new Error('OpenAI API key not configured') as Error & { code?: string; status?: number }
    err.code = 'NO_OPENAI_KEY'
    err.status = 503
    throw err
  }

  const image = asDataUrl(body.chartDataUrl)
  const preferred = body.preferredSymbol?.trim() || null
  const fileName = body.fileName?.trim() || null
  const ocrText = body.ocrText?.trim() || null
  const model = (process.env.OPENAI_STRATEGY_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini'

  const system = [
    'You are Cyber Pulse, an MT5 chart signal assistant.',
    'Return ONLY JSON: {"symbol":"...","side":"Buy"|"Sell","reason":"...","confidence":0-1}.',
    `symbol must be one of: ${STRATEGY_SYMBOLS.join(', ')}.`,
    'Prefer the preferredSymbol when provided and valid.',
    'side must be Buy or Sell (never both). Keep reason under 160 characters.',
    'Base the call on chart structure visible in the image / filename hints; do not invent unrelated pairs.',
  ].join(' ')

  const userText = [
    preferred ? `preferredSymbol: ${preferred}` : null,
    fileName ? `fileName: ${fileName}` : null,
    ocrText ? `ocrText: ${ocrText}` : null,
    'Decide the highest-conviction directional signal for this MT5 chart screenshot.',
  ]
    .filter(Boolean)
    .join('\n')

  const userContent: Array<Record<string, unknown>> = [{ type: 'text', text: userText || 'Analyze chart.' }]
  if (image) {
    userContent.push({
      type: 'image_url',
      image_url: { url: image, detail: 'low' },
    })
  }

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userContent },
      ],
    }),
  })

  const rawText = await upstream.text()
  if (!upstream.ok) {
    const err = new Error(
      `OpenAI request failed (${upstream.status})`,
    ) as Error & { code?: string; status?: number; detail?: string }
    err.code = 'OPENAI_UPSTREAM'
    err.status = upstream.status >= 500 ? 502 : 400
    err.detail = rawText.slice(0, 400)
    throw err
  }

  let content = ''
  try {
    const parsed = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string } }>
      model?: string
    }
    content = parsed.choices?.[0]?.message?.content || ''
    const payload = extractJsonObject(content)
    if (!payload) {
      const err = new Error('OpenAI returned non-JSON signal') as Error & { code?: string; status?: number }
      err.code = 'OPENAI_PARSE'
      err.status = 502
      throw err
    }
    const side = normalizeSide(payload.side)
    const symbol = normalizeSymbol(payload.symbol, preferred)
    if (!side || !symbol) {
      const err = new Error('OpenAI signal missing symbol/side') as Error & { code?: string; status?: number }
      err.code = 'OPENAI_INVALID'
      err.status = 502
      throw err
    }
    const confidence = Math.max(0, Math.min(1, Number(payload.confidence) || 0.7))
    const reason = String(payload.reason || 'OpenAI chart signal').trim().slice(0, 200)
    return {
      symbol,
      side,
      reason,
      confidence,
      model: parsed.model || model,
    }
  } catch (e) {
    if (e && typeof e === 'object' && 'code' in e) throw e
    const err = new Error('Failed to parse OpenAI response') as Error & { code?: string; status?: number }
    err.code = 'OPENAI_PARSE'
    err.status = 502
    throw err
  }
}
