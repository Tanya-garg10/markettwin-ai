# MarketTwin AI

**Simulate the Market. Master Your Decisions.**

MarketTwin AI is an AI-powered investment intelligence platform that creates a digital twin of your investment portfolio. Model market crashes, bull rallies, sector declines, and asset rebalancing scenarios before committing capital.

## Core Modules

- **Landing Experience**: Product overview, live interactive dashboard preview, and direct Demo Mode entry.
- **Portfolio Digital Twin**: Manage multiple portfolios, track holdings (AAPL, NVDA, MSFT, TSLA, AMZN, and more), inspect sector exposure, and compute HHI concentration & portfolio risk scores.
- **Advanced What-If Simulator**: Run market-wide shocks (-30% to +30%), individual stock shocks, hypothetical additions/removals, beta-adjusted stress tests, and side-by-side scenario comparisons.
- **AI Financial Intelligence**: Server-side Google Gemini integration (`/api/ai/analyze`) providing structured executive summaries, risk observations, scenario interpretation, alternative strategies, and explicit limitations.
- **Strategy Comparison**: Benchmark your current portfolio against preset strategies (Balanced Core 60/40, AI & Semiconductors, Defensive Low-Beta, Equal-Weight Tech) under identical stress scenarios.
- **Market Explorer**: Searchable asset catalog with 30-day illustrative charts, watchlists, and explicit separation between demo data and verified live market feeds.
- **True Markets Gateway Integration**: Server-side modular integration layer for organization authentication, `GET /v1/gateway/assets`, `POST /v1/gateway/quotes`, and wallet-approved order preparation (`autoExecute: false`).
- **Analytics & Reports**: Portfolio risk breakdown, exportable CSV reports, and shareable simulation summaries.

## Architecture & Security

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons.
- **Backend**: Express server (`server.ts`) hosting `/api/*` routes and serving Vite middleware in development or `dist/` in production.
- **Credential Isolation**: `GEMINI_API_KEY` and `TRUE_MARKETS_API_KEY` remain strictly on the server via `process.env`. No secrets are exposed to browser bundles.
- **Firebase-Ready Persistence**: Uses local storage for instant demo persistence and checks `VITE_FIREBASE_*` environment variables before enabling Firebase Auth integration.

## Environment Variables

Copy `.env.example` to configure:

- `GEMINI_API_KEY` — Server-side Google Gemini API key
- `TRUE_MARKETS_API_KEY` — Server-side True Markets Gateway organization key (optional; demo mode is clearly labelled when unset)
- `TRUE_MARKETS_ORG_ID` — Organization identifier for True Markets Gateway
- `TRUE_MARKETS_API_BASE_URL` — Gateway HTTPS endpoint (default `https://api.truemarkets.io`)
- `VITE_FIREBASE_*` — Optional Firebase Web SDK configuration

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm run build` — Build frontend bundle to `dist/`
- `npm start` — Run production Express server on port 3000
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
