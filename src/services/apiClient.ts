import type {
  AIAnalysisResponse,
  GatewayAssetItem,
  GatewayOrder,
  GatewayQuote,
  GatewayStatus,
  GatewayUser,
  PortfolioHealthReport,
  PortfolioSummary,
  PreparedOrder,
  SimulationResult,
} from '../types/finance';

export interface SystemHealthResponse {
  ok: boolean;
  timestamp: string;
  integrations: {
    geminiConfigured: boolean;
    trueMarketsConfigured: boolean;
    trueMarketsMode: 'live' | 'demo';
  };
}

export interface PortfolioChatResponse {
  answer: string;
  assumptionsUsed: string[];
  dataPointsReferenced: string[];
  disclaimer: string;
  model: string;
  timestamp: string;
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with HTTP ${response.status}`);
  }
  return data;
}

export async function fetchSystemHealth(): Promise<SystemHealthResponse> {
  const res = await fetch('/api/health');
  return parseJsonOrThrow<SystemHealthResponse>(res);
}

export async function analyzePortfolioWithAI(payload: {
  portfolioName: string;
  isDemoData: boolean;
  summary: PortfolioSummary;
  health?: PortfolioHealthReport | null;
  simulation?: SimulationResult | null;
  question?: string;
}): Promise<AIAnalysisResponse> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AIAnalysisResponse>(res);
}

export async function askPortfolioAI(payload: {
  portfolioName: string;
  isDemoData: boolean;
  summary: PortfolioSummary;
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
  question: string;
}): Promise<PortfolioChatResponse> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<PortfolioChatResponse>(res);
}

export async function fetchGatewayStatus(): Promise<GatewayStatus> {
  const res = await fetch('/api/gateway/status');
  return parseJsonOrThrow<GatewayStatus>(res);
}

export async function fetchGatewayAssets(): Promise<{
  status: 'live' | 'demo';
  assets: GatewayAssetItem[];
  message: string;
}> {
  const res = await fetch('/api/gateway/assets');
  return parseJsonOrThrow(res);
}

export async function requestGatewayQuote(payload: {
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
}): Promise<GatewayQuote> {
  const res = await fetch('/api/gateway/quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<GatewayQuote>(res);
}

export async function prepareGatewayOrder(payload: {
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  estimatedQuantity: number;
  quoteId: string;
  walletAddress?: string;
  maxSlippageBps?: number;
  quoteExpiresAt?: string;
}): Promise<PreparedOrder> {
  const res = await fetch('/api/gateway/orders/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<PreparedOrder>(res);
}

// ---- Live trading (requires server-side True Markets org credentials) ----

export async function provisionGatewayUser(externalRefId: string): Promise<GatewayUser> {
  const res = await fetch('/api/gateway/live/user', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ externalRefId }),
  });
  return parseJsonOrThrow<GatewayUser>(res);
}

export async function fetchGatewayBalances(externalRefId: string): Promise<{
  user: GatewayUser;
  balances: Array<Record<string, unknown>>;
}> {
  const res = await fetch(
    `/api/gateway/live/balances?externalRefId=${encodeURIComponent(externalRefId)}`,
  );
  return parseJsonOrThrow(res);
}

export async function createLiveGatewayOrder(payload: {
  externalRefId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  qty: string;
  qtyUnit: 'base' | 'quote';
  type?: 'market' | 'limit';
  price?: string;
}): Promise<GatewayOrder & { requiresExecution: boolean }> {
  const res = await fetch('/api/gateway/live/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function executeLiveGatewayOrder(
  orderId: string,
  externalRefId: string,
): Promise<GatewayOrder> {
  const res = await fetch(
    `/api/gateway/live/orders/${encodeURIComponent(orderId)}/execute`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ externalRefId }),
    },
  );
  return parseJsonOrThrow<GatewayOrder>(res);
}

export async function fetchLiveGatewayOrder(
  orderId: string,
  externalRefId: string,
): Promise<GatewayOrder> {
  const res = await fetch(
    `/api/gateway/live/orders/${encodeURIComponent(orderId)}?externalRefId=${encodeURIComponent(externalRefId)}`,
  );
  return parseJsonOrThrow<GatewayOrder>(res);
}
