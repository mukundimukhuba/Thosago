/**
 * AI trade strategy layer.
 *
 * Calls same-origin POST /api/strategy/chart (server holds open_Ai_key / OPENAI_API_KEY).
 * Falls back to local chart heuristic when the API is unavailable or keyless.
 */
import { analyzeChart, type AnalyzeChartInput, type ScanSignal, type TradeSide } from './scannerStore'
import { buildTpLadder, type TpLadder } from './tradePlan'

export type StrategySource = 'heuristic' | 'openai'

export type StrategyDecision = ScanSignal & {
  confidence: number
  source: StrategySource
  model?: string
}

export type StrategyPlan = StrategyDecision & {
  ladder?: TpLadder
}

type OpenAiStrategyResponse = {
  symbol?: string
  side?: TradeSide | string
  reason?: string
  confidence?: number
  model?: string
  source?: string
}

async function callServerOpenAiStrategy(
  input: AnalyzeChartInput,
): Promise<StrategyDecision | null> {
  try {
    const res = await fetch('/api/strategy/chart', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chartDataUrl: input.dataUrl?.startsWith('data:')
          ? input.dataUrl.slice(0, 900_000)
          : input.dataUrl,
        fileName: input.fileName ?? null,
        // Symbol comes from vision OCR of MT5 header — no preferred override
        preferredSymbol: null,
        ocrText: null,
        promptVersion: 2,
        provider: 'openai',
      }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as OpenAiStrategyResponse
    const sideRaw = String(data.side || '').toLowerCase()
    const side: TradeSide | null =
      sideRaw === 'buy' ? 'Buy' : sideRaw === 'sell' ? 'Sell' : null
    // Keep broker suffixes (.cent) — only normalize base casing server-side
    const symbol = String(data.symbol || '').trim()
    if (!side || !symbol) return null
    return {
      symbol,
      side,
      reason: String(data.reason || 'OpenAI strategy signal').trim(),
      confidence: Math.max(0, Math.min(1, Number(data.confidence) || 0.7)),
      source: 'openai',
      model: data.model ? String(data.model) : 'openai',
    }
  } catch {
    return null
  }
}

/** Resolve Buy/Sell + reason. Prefers server OpenAI route; else heuristic. */
export async function decideTradeStrategy(input: AnalyzeChartInput): Promise<StrategyDecision> {
  const fromAi = await callServerOpenAiStrategy(input)
  if (fromAi) return fromAi

  const signal = await analyzeChart(input)
  return {
    ...signal,
    confidence: 0.55,
    source: 'heuristic',
    model: 'cyber-pulse-chart-v1',
  }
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
