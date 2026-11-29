# MarketTwin AI

**Simulate the Market. Master Your Decisions.**

MarketTwin AI is an AI-powered investment intelligence platform that creates a digital twin of your investment portfolio. Model market crashes, bull rallies, sector declines, and asset rebalancing scenarios before committing capital.

## Features

- **Landing Experience** — Product overview, live interactive dashboard preview, and direct Demo Mode entry.
- **Portfolio Digital Twin** — Manage multiple portfolios, track holdings (AAPL, NVDA, MSFT, TSLA, AMZN, and more), inspect sector exposure, and compute HHI concentration & portfolio risk scores.
- **Advanced What-If Simulator** — Run market-wide shocks (-30% to +30%), individual stock shocks, hypothetical additions/removals, beta-adjusted stress tests, and side-by-side scenario comparisons.
- **AI Financial Intelligence** — Server-side Google Gemini integration providing structured executive summaries, risk observations, scenario interpretation, alternative strategies, and explicit limitations. Includes a conversational `/api/ai/chat` endpoint.
- **Strategy Comparison** — Benchmark your current portfolio against preset strategies (Balanced Core 60/40, AI & Semiconductors, Defensive Low-Beta, Equal-Weight Tech) under identical stress scenarios.
- **Market Explorer** — Searchable asset catalog with 30-day illustrative charts, watchlists, and explicit separation between demo data and verified live market feeds.
- **True Markets Gateway Integration** — Server-side modular integration layer for organization authentication, asset/quote endpoints, and wallet-approved order preparation (`autoExecute: false`).
- **Analytics & Reports** — Portfolio risk breakdown, exportable CSV reports, and shareable simulation summaries.

## Architecture & Security

- **Frontend** — React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, Motion.
- **Backend** — Express server (`server.ts`) hosting `/api/*` routes and serving the Vite bundle in development or `dist/` in production.
- **Credential Isolation** — `GEMINI_API_KEY` and `TRUE_MARKETS_API_KEY` remain strictly on the server via `process.env`. No secrets are exposed to browser bundles.
- **Firebase-Ready Persistence** — Uses local storage for instant demo persistence and checks `VITE_FIREBASE_*` environment variables before enabling Firebase Auth integration.

## Project Structure

```
├── server.ts                  # Express server: API routes + static hosting
├── server/
│   ├── geminiService.ts       # Gemini AI analysis & chat service
│   └── trueMarketsService.ts  # True Markets Gateway client
├── src/
│   ├── components/            # UI components & dashboard views
│   ├── services/              # API client & Firebase client
│   ├── data/                  # Demo market data
│   └── utils/                 # Portfolio calculation engine
└── index.html
```

## API Endpoints

| Method | Route                          | Description                              |
| ------ | ------------------------------ | ---------------------------------------- |
| GET    | `/api/health`                  | Health check & integration status        |
| POST   | `/api/ai/analyze`              | Portfolio AI analysis via Gemini         |
| POST   | `/api/ai/chat`                 | Conversational AI Q&A                    |
| GET    | `/api/gateway/status`          | True Markets Gateway status              |
| GET    | `/api/gateway/assets`          | List tradable assets                     |
| POST   | `/api/gateway/quotes`          | Request quotes                           |
| POST   | `/api/gateway/orders/prepare`  | Prepare order (`autoExecute: false`)     |
| GET    | `/api/gateway/orders/:orderId` | Check prepared order status              |

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `GEMINI_API_KEY` — Server-side Google Gemini API key
- `TRUE_MARKETS_API_KEY` — Server-side True Markets Gateway **organization API key JSON** (paste the full key file content, or use `TRUE_MARKETS_KEY_FILE` for a file path). Optional; demo mode is clearly labelled when unset. Get it from the [True Markets dashboard](https://dashboard.truemarkets.co) → organization → API keys.
- `TRUE_MARKETS_ORG_ID` — Optional organization identifier (also embedded in the minted token)
- `TRUE_MARKETS_API_BASE_URL` — Gateway HTTPS endpoint (default `https://api.truemarkets.co`)
- `VITE_FIREBASE_API_KEY` / `VITE_FIREBASE_AUTH_DOMAIN` / `VITE_FIREBASE_PROJECT_ID` / `VITE_FIREBASE_APP_ID` — Optional Firebase Web SDK configuration
- `PORT` — Server port (default `3000`)

## Getting Started

```bash
# Install dependencies
bun install   # or npm install

# Configure environment
cp .env.example .env

# Start dev server (Express + Vite) on port 3000
npm run dev
```

The app opens at `http://localhost:3000`. Demo Mode works without any API keys; AI and gateway features activate once the corresponding keys are set.

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm run build` — Build frontend bundle to `dist/`
- `npm start` — Run production server (`npm run build` first, then `NODE_ENV=production npm start`)
- `npm run preview` — Preview the production build locally
- `npm run lint` — TypeScript type check (`tsc --noEmit`)

## Deployment

For production, build the frontend and run the Express server:

```bash
npm run build
NODE_ENV=production npm start
```

The server serves `dist/` statically and exposes all `/api/*` routes on `PORT`.
