import crypto from 'node:crypto';
import type {
  GatewayAssetItem,
  GatewayQuote,
  GatewayStatus,
  PreparedOrder,
} from '../src/types/finance.ts';

const DEMO_GATEWAY_ASSETS: GatewayAssetItem[] = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    assetClass: 'US_EQUITY_TWIN',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 228.5,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    assetClass: 'US_EQUITY_TWIN',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 138.2,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    assetClass: 'US_EQUITY_TWIN',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 426.4,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    assetClass: 'US_EQUITY_TWIN',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 274.5,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
  {
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    assetClass: 'ETF',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 588.2,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    assetClass: 'US_EQUITY_TWIN',
    status: 'DEMO_ONLY',
    minOrderUsd: 10,
    settlementType: 'T+1 / Tokenized',
    referencePriceUsd: 204.8,
    source: 'DEMO_DATA',
    timestamp: '2026-11-28T16:00:00Z',
  },
];

const preparedOrderStore = new Map<string, PreparedOrder>();

function validateGatewayBaseUrl(rawUrl: string | undefined): string {
  const candidate = (rawUrl || 'https://api.truemarkets.io').trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isPrivateOrLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

    if (parsed.protocol !== 'https:' || isPrivateOrLocal) {
      return 'https://api.truemarkets.io';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return 'https://api.truemarkets.io';
  }
}

function getOrgHeaders(): Record<string, string> {
  const apiKey = process.env.TRUE_MARKETS_API_KEY?.trim();
  const orgId = process.env.TRUE_MARKETS_ORG_ID?.trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  if (orgId) {
    headers['X-Organization-Id'] = orgId;
  }
  return headers;
}

export function getGatewayStatus(): GatewayStatus {
  const configured = Boolean(process.env.TRUE_MARKETS_API_KEY?.trim());
  const orgIdConfigured = Boolean(process.env.TRUE_MARKETS_ORG_ID?.trim());
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);

  return {
    configured,
    mode: configured ? 'live' : 'demo',
    baseUrl,
    orgIdConfigured,
    readOnlyDefault: true,
    autoExecuteDisabled: true,
    message: configured
      ? 'Server-side True Markets Gateway organization credentials detected. Live read-only discovery and quotes enabled.'
      : 'TRUE_MARKETS_API_KEY is not configured on the server. Gateway endpoints operate in clearly labelled Demo Preview mode without fabricating live market feeds.',
  };
}

export async function fetchGatewayAssets(): Promise<{
  status: 'live' | 'demo';
  assets: GatewayAssetItem[];
  message: string;
}> {
  const apiKey = process.env.TRUE_MARKETS_API_KEY?.trim();
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);

  if (!apiKey) {
    return {
      status: 'demo',
      assets: DEMO_GATEWAY_ASSETS,
      message:
        'Demo Asset Catalog active. Configure TRUE_MARKETS_API_KEY on the server to query GET /v1/gateway/assets.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${baseUrl}/v1/gateway/assets`, {
      method: 'GET',
      headers: getOrgHeaders(),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new Error('True Markets Gateway rejected organization authentication credentials (401/403).');
    }
    if (!response.ok) {
      throw new Error(`True Markets Gateway returned HTTP ${response.status} from /v1/gateway/assets.`);
    }

    const payload = (await response.json()) as { data?: unknown[]; assets?: unknown[] } | unknown[];
    const rawList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.assets)
        ? payload.assets
        : Array.isArray(payload?.data)
          ? payload.data
          : null;

    if (!rawList) {
      throw new Error('Unexpected response schema from True Markets Gateway /v1/gateway/assets.');
    }

    const normalized: GatewayAssetItem[] = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        symbol: String(item.symbol || item.ticker || 'UNKNOWN').toUpperCase(),
        name: String(item.name || item.displayName || item.symbol || 'Asset'),
        assetClass: String(item.assetClass || item.type || 'MARKET_ASSET'),
        status: 'ACTIVE' as const,
        minOrderUsd: Number(item.minOrderUsd || 10),
        settlementType: String(item.settlementType || 'Gateway Settlement'),
        referencePriceUsd: Number(item.price || item.referencePriceUsd || 0),
        source: 'TRUE_MARKETS_LIVE' as const,
        timestamp: String(item.timestamp || new Date().toISOString()),
      }));

    return {
      status: 'live',
      assets: normalized,
      message: `Loaded ${normalized.length} verified assets from True Markets Gateway.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestGatewayQuote(params: {
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
}): Promise<GatewayQuote> {
  const symbol = params.symbol.trim().toUpperCase();
  const side = params.side === 'SELL' ? 'SELL' : 'BUY';
  const notionalUsd = Number(params.notionalUsd);

  if (!/^[A-Z0-9.-]{1,12}$/.test(symbol)) {
    throw new Error('Invalid ticker symbol format.');
  }
  if (!Number.isFinite(notionalUsd) || notionalUsd < 1 || notionalUsd > 10_000_000) {
    throw new Error('Notional amount must be between $1 and $10,000,000.');
  }

  const apiKey = process.env.TRUE_MARKETS_API_KEY?.trim();
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);

  if (!apiKey) {
    const demoAsset = DEMO_GATEWAY_ASSETS.find((a) => a.symbol === symbol);
    const refPrice = demoAsset?.referencePriceUsd ?? 100;
    const spreadBps = 8;
    const unitPriceUsd =
      side === 'BUY'
        ? Number((refPrice * (1 + spreadBps / 10000)).toFixed(4))
        : Number((refPrice * (1 - spreadBps / 10000)).toFixed(4));
    const estimatedFeeUsd = Number(Math.max(0.25, notionalUsd * 0.001).toFixed(2));
    const netNotional = Math.max(0, notionalUsd - estimatedFeeUsd);
    const estimatedQuantity = Number((netNotional / unitPriceUsd).toFixed(6));

    return {
      quoteId: `demo_qt_${crypto.randomUUID().slice(0, 10)}`,
      symbol,
      side,
      notionalUsd,
      estimatedQuantity,
      unitPriceUsd,
      spreadBps,
      estimatedFeeUsd,
      expiresAt: new Date(Date.now() + 45_000).toISOString(),
      isStale: false,
      isDemoQuote: true,
      source: 'DEMO_DATA',
      warning: 'Illustrative demo quote only. Configure TRUE_MARKETS_API_KEY for live POST /v1/gateway/quotes.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${baseUrl}/v1/gateway/quotes`, {
      method: 'POST',
      headers: getOrgHeaders(),
      body: JSON.stringify({ symbol, side, notionalUsd }),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new Error('True Markets Gateway authentication failed for quote request.');
    }
    if (!response.ok) {
      throw new Error(`True Markets Gateway returned HTTP ${response.status} from /v1/gateway/quotes.`);
    }

    const raw = (await response.json()) as Record<string, unknown>;
    const unitPriceUsd = Number(raw.unitPriceUsd || raw.price || 0);
    const expiresAt = String(raw.expiresAt || new Date(Date.now() + 30_000).toISOString());

    if (!Number.isFinite(unitPriceUsd) || unitPriceUsd <= 0) {
      throw new Error('Invalid quote price returned by True Markets Gateway.');
    }

    const isStale = Date.parse(expiresAt) <= Date.now();

    return {
      quoteId: String(raw.quoteId || raw.id || crypto.randomUUID()),
      symbol,
      side,
      notionalUsd,
      estimatedQuantity: Number(raw.estimatedQuantity || notionalUsd / unitPriceUsd),
      unitPriceUsd,
      spreadBps: Number(raw.spreadBps || 0),
      estimatedFeeUsd: Number(raw.estimatedFeeUsd || 0),
      expiresAt,
      isStale,
      isDemoQuote: false,
      source: 'TRUE_MARKETS_LIVE',
      warning: isStale ? 'Quote expired before processing. Request a fresh quote.' : undefined,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function prepareGatewayOrder(params: {
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  estimatedQuantity: number;
  quoteId: string;
  walletAddress?: string;
  maxSlippageBps?: number;
  quoteExpiresAt?: string;
}): PreparedOrder {
  const symbol = params.symbol.trim().toUpperCase();
  const side = params.side === 'SELL' ? 'SELL' : 'BUY';
  const notionalUsd = Number(params.notionalUsd);
  const estimatedQuantity = Number(params.estimatedQuantity);
  const maxSlippageBps = Math.min(500, Math.max(5, Number(params.maxSlippageBps || 50)));

  if (!/^[A-Z0-9.-]{1,12}$/.test(symbol)) {
    throw new Error('Invalid symbol for order preparation.');
  }
  if (!Number.isFinite(notionalUsd) || notionalUsd <= 0) {
    throw new Error('Invalid order notional amount.');
  }
  if (params.quoteExpiresAt && Date.parse(params.quoteExpiresAt) <= Date.now()) {
    throw new Error('Cannot prepare an order from a stale/expired quote. Please refresh the quote first.');
  }

  const walletAddress = params.walletAddress?.trim() || null;
  if (walletAddress && !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    throw new Error('Wallet address must be a valid 0x EVM address when provided.');
  }

  const isLive = Boolean(process.env.TRUE_MARKETS_API_KEY?.trim());
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);
  const preparationId = `prep_${crypto.randomUUID().slice(0, 12)}`;

  const prepared: PreparedOrder = {
    preparationId,
    symbol,
    side,
    notionalUsd,
    estimatedQuantity,
    quoteId: params.quoteId,
    status: isLive ? 'AWAITING_WALLET_SIGNATURE' : 'DEMO_PREPARED',
    requiresUserWalletSignature: true,
    autoExecute: false,
    walletAddress,
    unsignedPayload: {
      domain: 'TrueMarketsGateway-v1',
      orgScopedEndpoint: `${baseUrl}/v1/gateway/orders`,
      symbol,
      side,
      notionalUsd,
      maxSlippageBps,
      nonce: crypto.randomBytes(8).toString('hex'),
      expiresAt: new Date(Date.now() + 120_000).toISOString(),
    },
    createdAt: new Date().toISOString(),
  };

  preparedOrderStore.set(preparationId, prepared);
  return prepared;
}

export function getPreparedOrderStatus(orderId: string): PreparedOrder | null {
  return preparedOrderStore.get(orderId) ?? null;
}
