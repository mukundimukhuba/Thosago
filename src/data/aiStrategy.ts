/**
 * AI trade strategy layer.
 *
 * Today: local chart heuristic (scannerStore.analyzeChart).
 * Later: set VITE_OPENAI_STRATEGY_URL (or server proxy) to an OpenAI-backed
 * endpoint that returns { symbol, side, reason, confidence? }.
 *
 * Never invent secrets client-side — the OpenAI key belongs on the server.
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
}

function strategyEndpoint(): string | null {
  const raw = (import.meta.env.VITE_OPENAI_STRATEGY_URL as string | undefined)?.trim()
  return raw || null
}

async function callOpenAiStrategyStub(
  input: AnalyzeChartInput,
): Promise<StrategyDecision | null> {
  const url = strategyEndpoint()
  if (!url) return null

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Image may be large — endpoint should accept data URL or skip when too big
        chartDataUrl: input.dataUrl?.startsWith('data:')
          ? input.dataUrl.slice(0, 200_000)
          : input.dataUrl,
        fileName: input.fileName ?? null,
        preferredSymbol: input.preferredSymbol ?? null,
        ocrText: input.ocrText ?? null,
        // Contract for the future OpenAI worker
        promptVersion: 1,
        provider: 'openai',
      }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as OpenAiStrategyResponse
    const sideRaw = String(data.side || '').toLowerCase()
    const side: TradeSide | null =
      sideRaw === 'buy' ? 'Buy' : sideRaw === 'sell' ? 'Sell' : null
    const symbol = String(data.symbol || '').trim().toUpperCase()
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

/** Resolve Buy/Sell + reason. Prefers OpenAI endpoint when configured; else heuristic. */
export async function decideTradeStrategy(input: AnalyzeChartInput): Promise<StrategyDecision> {
  const fromAi = await callOpenAiStrategyStub(input)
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
