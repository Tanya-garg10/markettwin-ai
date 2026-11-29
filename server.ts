import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  answerPortfolioQuestion,
  generatePortfolioIntelligence,
} from './server/geminiService.ts';
import {
  createLiveGatewayOrder,
  ensureGatewayUser,
  executeLiveGatewayOrder,
  fetchGatewayAssets,
  getGatewayStatus,
  getLiveGatewayBalances,
  getLiveGatewayOrder,
  getPreparedOrderStatus,
  prepareGatewayOrder,
  requestGatewayQuote,
} from './server/trueMarketsService.ts';
import type {
  PortfolioHealthReport,
  PortfolioSummary,
  SimulationResult,
} from './src/types/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health & integration status (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const gateway = getGatewayStatus();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      integrations: {
        geminiConfigured,
        trueMarketsConfigured: gateway.configured,
        trueMarketsMode: gateway.mode,
      },
    });
  });

function extractReadableAiError(error: unknown, fallback: string): { status: number; message: string } {
  const err = error as Error & { statusCode?: number; status?: number };
  let status = err.statusCode || err.status || 500;
  let message = err.message || fallback;

  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as { error?: { code?: number; message?: string } };
      if (parsed?.error?.message) {
        message = parsed.error.message;
      }
      if (typeof parsed?.error?.code === 'number') {
        status = parsed.error.code;
      }
    } catch {
      // keep raw message
    }
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message,
  };
}

  // Server-side Gemini Financial Intelligence endpoint
  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const body = req.body as {
        portfolioName?: string;
        isDemoData?: boolean;
        summary?: PortfolioSummary;
        health?: PortfolioHealthReport | null;
        simulation?: SimulationResult | null;
        question?: string;
      };

      if (!body || !body.summary || !Array.isArray(body.summary.holdingsWithMetrics)) {
        res.status(400).json({
          error: 'Invalid request payload. Portfolio summary with holdings is required.',
        });
        return;
      }

      if (body.question && body.question.length > 600) {
        res.status(400).json({
          error: 'Question exceeds 600-character limit.',
        });
        return;
      }

      const result = await generatePortfolioIntelligence({
        portfolioName: String(body.portfolioName || 'Active Portfolio').slice(0, 120),
        isDemoData: Boolean(body.isDemoData),
        summary: body.summary,
        health: body.health ?? null,
        simulation: body.simulation ?? null,
        question: body.question,
      });

      res.json(result);
    } catch (error) {
      const { status, message } = extractReadableAiError(
        error,
        'Failed to generate AI portfolio analysis.'
      );
      console.error('[API /api/ai/analyze] Error:', message);
      res.status(status).json({ error: message });
    }
  });

  // Conversational "Ask Your Portfolio AI" endpoint
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const body = req.body as {
        portfolioName?: string;
        isDemoData?: boolean;
        summary?: PortfolioSummary;
        health?: PortfolioHealthReport | null;
        simulation?: SimulationResult | null;
        savedSimulations?: Array<{
          name: string;
          afterValue: number;
          netDelta: number;
          netDeltaPct: number;
          marketShockPct: number;
          techSectorShockPct: number;
        }>;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        question?: string;
      };

      if (!body || !body.summary || !Array.isArray(body.summary.holdingsWithMetrics)) {
        res.status(400).json({
          error: 'Portfolio summary with holdings is required.',
        });
        return;
      }

      const question = String(body.question || '').trim();
      if (!question || question.length > 600) {
        res.status(400).json({
          error: 'Please enter a question between 1 and 600 characters.',
        });
        return;
      }

      const result = await answerPortfolioQuestion({
        portfolioName: String(body.portfolioName || 'Active Portfolio').slice(0, 120),
        isDemoData: Boolean(body.isDemoData),
        summary: body.summary,
        health: body.health ?? null,
        simulation: body.simulation ?? null,
        savedSimulations: Array.isArray(body.savedSimulations) ? body.savedSimulations.slice(0, 8) : [],
        history: Array.isArray(body.history) ? body.history.slice(-6) : [],
        question,
      });

      res.json(result);
    } catch (error) {
      const { status, message } = extractReadableAiError(
        error,
        'Failed to answer portfolio question.'
      );
      console.error('[API /api/ai/chat] Error:', message);
      res.status(status).json({ error: message });
    }
  });

  // True Markets Gateway routes (organization credentials kept strictly on server)
  app.get('/api/gateway/status', (_req, res) => {
    res.json(getGatewayStatus());
  });

  app.get('/api/gateway/assets', async (_req, res) => {
    try {
      const data = await fetchGatewayAssets();
      res.json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load True Markets Gateway assets.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/gateway/quotes', async (req, res) => {
    try {
      const body = req.body as { symbol?: string; side?: 'BUY' | 'SELL'; notionalUsd?: number };
      if (!body?.symbol || !body?.notionalUsd) {
        res.status(400).json({ error: 'symbol and notionalUsd are required.' });
        return;
      }
      const quote = await requestGatewayQuote({
        symbol: String(body.symbol),
        side: body.side === 'SELL' ? 'SELL' : 'BUY',
        notionalUsd: Number(body.notionalUsd),
      });
      res.json(quote);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to request True Markets quote.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/gateway/orders/prepare', (req, res) => {
    try {
      const body = req.body as {
        symbol?: string;
        side?: 'BUY' | 'SELL';
        notionalUsd?: number;
        estimatedQuantity?: number;
        quoteId?: string;
        walletAddress?: string;
        maxSlippageBps?: number;
        quoteExpiresAt?: string;
      };

      if (!body?.symbol || !body?.quoteId || !body?.notionalUsd) {
        res.status(400).json({ error: 'symbol, quoteId, and notionalUsd are required to prepare an order.' });
        return;
      }

      const prepared = prepareGatewayOrder({
        symbol: String(body.symbol),
        side: body.side === 'SELL' ? 'SELL' : 'BUY',
        notionalUsd: Number(body.notionalUsd),
        estimatedQuantity: Number(body.estimatedQuantity || 0),
        quoteId: String(body.quoteId),
        walletAddress: body.walletAddress,
        maxSlippageBps: body.maxSlippageBps,
        quoteExpiresAt: body.quoteExpiresAt,
      });

      res.json(prepared);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to prepare order.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/gateway/orders/:orderId', (req, res) => {
    const order = getPreparedOrderStatus(req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Prepared order not found in current server session.' });
      return;
    }
    res.json(order);
  });

  // ---- Live trading routes (require TRUE_MARKETS_API_KEY org credentials) ----

  app.post('/api/gateway/live/user', async (req, res) => {
    try {
      const externalRefId = String((req.body as { externalRefId?: string })?.externalRefId || '').trim();
      if (!externalRefId) {
        res.status(400).json({ error: 'externalRefId is required.' });
        return;
      }
      const user = await ensureGatewayUser(externalRefId);
      res.json(user);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to provision Gateway user.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/gateway/live/balances', async (req, res) => {
    try {
      const externalRefId = String(req.query.externalRefId || '').trim();
      if (!externalRefId) {
        res.status(400).json({ error: 'externalRefId query param is required.' });
        return;
      }
      const data = await getLiveGatewayBalances(externalRefId);
      res.json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load Gateway balances.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/gateway/live/orders', async (req, res) => {
    try {
      const body = req.body as {
        externalRefId?: string;
        symbol?: string;
        side?: 'BUY' | 'SELL';
        qty?: string | number;
        qtyUnit?: 'base' | 'quote';
        type?: 'market' | 'limit';
        price?: string;
      };
      if (!body?.externalRefId || !body?.symbol || !body?.qty) {
        res.status(400).json({ error: 'externalRefId, symbol and qty are required.' });
        return;
      }
      const order = await createLiveGatewayOrder({
        externalRefId: String(body.externalRefId),
        symbol: String(body.symbol),
        side: body.side === 'SELL' ? 'SELL' : 'BUY',
        qty: String(body.qty),
        qtyUnit: body.qtyUnit === 'base' ? 'base' : 'quote',
        type: body.type === 'limit' ? 'limit' : 'market',
        price: body.price,
      });
      res.status(201).json(order);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create Gateway order.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/gateway/live/orders/:orderId/execute', async (req, res) => {
    try {
      const externalRefId = String((req.body as { externalRefId?: string })?.externalRefId || '').trim();
      if (!externalRefId) {
        res.status(400).json({ error: 'externalRefId is required.' });
        return;
      }
      const order = await executeLiveGatewayOrder({
        externalRefId,
        orderId: req.params.orderId,
      });
      res.json(order);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to execute Gateway order.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/gateway/live/orders/:orderId', async (req, res) => {
    try {
      const externalRefId = String(req.query.externalRefId || '').trim();
      if (!externalRefId) {
        res.status(400).json({ error: 'externalRefId query param is required.' });
        return;
      }
      const order = await getLiveGatewayOrder({
        externalRefId,
        orderId: req.params.orderId,
      });
      res.json(order);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load Gateway order.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MarketTwin AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start MarketTwin AI server:', err);
  process.exit(1);
});
