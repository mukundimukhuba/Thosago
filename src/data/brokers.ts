export type BrokerOption = {
  id: string
  name: string
  servers: string[]
}

export const BROKERS: BrokerOption[] = [
  {
    id: 'icmarkets',
    name: 'IC Markets',
    servers: ['ICMarkets-Demo', 'ICMarkets-Live01', 'ICMarkets-Live02'],
  },
  {
    id: 'pepperstone',
    name: 'Pepperstone',
    servers: ['Pepperstone-Demo', 'Pepperstone-Edge'],
  },
  {
    id: 'exness',
    name: 'Exness',
    servers: ['Exness-MT5Trial', 'Exness-MT5Real'],
  },
  {
    id: 'ftmo',
    name: 'FTMO',
    servers: ['FTMO-Demo', 'FTMO-Server'],
  },
]

export type BrokerSession = {
  brokerId: string
  brokerName: string
  server: string
  login: string
  connectedAt: number
}
