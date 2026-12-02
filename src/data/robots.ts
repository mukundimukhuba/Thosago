export type RobotStatus = 'idle' | 'running' | 'quotes'

export type Robot = {
  id: string
  name: string
  symbol: string
  timeframe: string
  status: RobotStatus
  hosted: boolean
  pnl: number
}

export const INITIAL_ROBOTS: Robot[] = [
  {
    id: 'r-alpha',
    name: 'Pulse Alpha',
    symbol: 'XAUUSD',
    timeframe: 'M15',
    status: 'idle',
    hosted: true,
    pnl: 128.4,
  },
  {
    id: 'r-nova',
    name: 'Nova Scalper',
    symbol: 'EURUSD',
    timeframe: 'M5',
    status: 'running',
    hosted: false,
    pnl: -42.1,
  },
  {
    id: 'r-grid',
    name: 'Grid Sentinel',
    symbol: 'GBPUSD',
    timeframe: 'H1',
    status: 'idle',
    hosted: true,
    pnl: 56.75,
  },
]

export function createRobot(name: string, symbol: string, hosted = false): Robot {
  return {
    id: `r-${Date.now().toString(36)}`,
    name: name.trim() || 'Untitled Bot',
    symbol: symbol.trim().toUpperCase() || 'XAUUSD',
    timeframe: 'M15',
    status: 'idle',
    hosted,
    pnl: 0,
  }
}
