/**
 * Server-only OpenAI chart strategy helpers (Vite dev).
 * Symbol from vision OCR of MT5 header — keeps .cent suffixes.
 */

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

/** ger30.cent → GER30.cent */
export function normalizeVisionSymbol(raw: unknown): string | null {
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
    'OCR the exact instrument from the MT5 chart header. Keep .cent .m .pro suffixes. Never invent another pair.',
  ].join(' ')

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
            {
              type: 'text',
              text: 'Read the MT5 symbol from the chart header exactly (preserve .cent if present), then Buy or Sell.',
            },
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
  const payload = extractJsonObject(parsed.choices?.[0]?.message?.content || '')
  if (!payload) {
    const err = new Error('OpenAI returned non-JSON signal') as Error & { code?: string; status?: number }
    err.code = 'OPENAI_PARSE'
    err.status = 502
    throw err
  }
  const side = normalizeSide(payload.side)
  const symbol = normalizeVisionSymbol(payload.symbol)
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
