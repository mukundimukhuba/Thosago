# Cyber Pulse

Mobile-first MetaTrader robot hub. Dark cyber aesthetic with Cyber Pulse branding.

## Stack

- Vite + React + TypeScript
- MT5 REST via same-origin `/api/mt5` proxy (`BROKER_API_URL`)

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
