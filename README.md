# Cyber Pulse

Mobile-first MetaTrader robot hub. Dark cyber aesthetic with Cyber Pulse branding.

## Stack

- Vite + React + TypeScript
- MT5 REST via same-origin `/api/mt5` proxy (`BROKER_API_URL`)
- Chart strategy via `POST /api/strategy/chart` (server-side `OPENAI_API_KEY`)

## Environment (server only)

Set on Vercel / host secrets — never `VITE_*` for keys:

| Name | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI chart signals (`/api/strategy/chart`) |
| `open_Ai_key` | Optional alias if already provisioned |
| `BROKER_API_URL` | MT5 REST base (default `http://142.93.68.250`) |
| `BROKER_API_TOKEN` | Optional MT5 API bearer |

`GET /api/strategy/chart` returns `{ configured: true|false }` (no secret values).

## Scripts

```bash
npm install
npm run dev      # local preview
npm run build    # production build
npm run preview  # serve production build
```

## Features

- Full-bleed cyber hero with brand-first Cyber Pulse identity
- Robot fleet: START / QUOTES / REMOVE
- Live MT5 Search Brokers → ConnectEx; AccountSummary / TradeStats on START
- Chart Scanner with OrderSendSafe when MT5 is connected
- Quotes: symbol pick + lot size; live bids when connected
- Bottom tabs: MetaTrader · Home · Settings
