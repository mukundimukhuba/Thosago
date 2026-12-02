/**
 * AI trade strategy layer.
 *
 * Same-origin POST /api/strategy/chart (server OPENAI_API_KEY).
 * Buy/Sell only from OpenAI — no heuristic sides. Symbol OCR is client-side when unfunded.
 */
import type { AnalyzeChartInput, ScanSignal, TradeSide } from './scannerStore'
import { buildTpLadder, type TpLadder } from './tradePlan'

export type StrategySource = 'openai'

export type StrategyDecision = ScanSignal & {
  confidence: number
  source: StrategySource
  model?: string
}

export type StrategyPlan = StrategyDecision & {
  ladder?: TpLadder
}

export const SCANNER_UNAVAILABLE_MSG = 'scanner not available at the moment'

export class ScannerUnavailableError extends Error {
  constructor(message = SCANNER_UNAVAILABLE_MSG) {
    super(message)
    this.name = 'ScannerUnavailableError'
  }
}

type OpenAiStrategyResponse = {
  symbol?: string
  side?: TradeSide | string
  reason?: string
  confidence?: number
  model?: string
  source?: string
  message?: string
  code?: string
}

async function callServerOpenAiStrategy(
  input: AnalyzeChartInput,
): Promise<StrategyDecision> {
  let res: Response
  try {
    res = await fetch('/api/strategy/chart', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chartDataUrl: input.dataUrl?.startsWith('data:')
          ? input.dataUrl.slice(0, 900_000)
          : input.dataUrl,
        fileName: input.fileName ?? null,
        preferredSymbol: null,
        ocrText: null,
        promptVersion: 2,
        provider: 'openai',
      }),
    })
  } catch {
    throw new ScannerUnavailableError()
  }

  let data: OpenAiStrategyResponse | null = null
  try {
    data = (await res.json()) as OpenAiStrategyResponse
  } catch {
    data = null
  }

  if (!res.ok) {
    // Missing key, unpaid/quota, upstream failure — never invent Buy/Sell
    throw new ScannerUnavailableError()
  }

  const sideRaw = String(data?.side || '').toLowerCase()
  const side: TradeSide | null =
    sideRaw === 'buy' ? 'Buy' : sideRaw === 'sell' ? 'Sell' : null
  const symbol = String(data?.symbol || '').trim()
  if (!side || !symbol) throw new ScannerUnavailableError()

  return {
    symbol,
    side,
    reason: String(data?.reason || 'OpenAI strategy signal').trim(),
    confidence: Math.max(0, Math.min(1, Number(data?.confidence) || 0.7)),
    source: 'openai',
    model: data?.model ? String(data.model) : 'openai',
  }
}

/** OpenAI-only. Throws ScannerUnavailableError when keyless / unpaid / failed. */
export async function decideTradeStrategy(input: AnalyzeChartInput): Promise<StrategyDecision> {
  return callServerOpenAiStrategy(input)
}

/** Attach a TP1/TP2/TP3 ladder (RR 1:3) when an entry quote is available. */
export function attachTpLadder(
  decision: StrategyDecision,
  entry: number | null | undefined,
): StrategyPlan {
  if (!entry || !Number.isFinite(entry) || entry <= 0) return decision
  try {
    return {
      ...decision,
      ladder: buildTpLadder({ symbol: decision.symbol, side: decision.side, entry }),
    }
  } catch {
    return decision
  }
}
