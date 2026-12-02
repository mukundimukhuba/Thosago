/**
 * /api/strategy/chart
 * POST — OpenAI chart signal (server secret OPENAI_API_KEY / open_Ai_key).
 * GET  — { configured: boolean } (never returns the key).
 */
import {
  analyzeChartWithOpenAI,
  openAiKeyConfigured,
  type StrategyRequestBody,
} from '../../lib/openaiStrategy'

export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
  api: {
    bodyParser: {
      sizeLimit: '4mb',
    },
  },
}

type VercelReq = {
  method?: string
  body?: StrategyRequestBody | string
  headers?: Record<string, string | string[] | undefined>
}

type Res = {
  status: (code: number) => {
    end: (body?: string) => void
    json: (body: unknown) => void
    send: (body: string) => void
  }
  setHeader: (k: string, v: string) => void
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
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({
      configured: openAiKeyConfigured(),
      provider: 'openai',
      model: (process.env.OPENAI_STRATEGY_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini',
    })
    return
  }

  if (method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed', code: 'METHOD' })
    return
  }

  try {
    const body = readBody(req)
    const signal = await analyzeChartWithOpenAI(body)
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({
      ...signal,
      source: 'openai',
      provider: 'openai',
    })
  } catch (err) {
    const e = err as Error & { code?: string; status?: number; detail?: string }
    const status = e.status || 502
    res.status(status).json({
      message: e.message || 'Strategy failed',
      code: e.code || 'STRATEGY_ERROR',
      detail: e.detail,
    })
  }
}
