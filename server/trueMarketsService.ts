import crypto from 'node:crypto';
import fs from 'node:fs';
import type { JsonWebKey as NodeJsonWebKey } from 'node:crypto';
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
const DEFAULT_BASE_URL = 'https://api.truemarkets.co';

interface GatewayApiKey {
  keyId: string;
  privateKeyJwk: NodeJsonWebKey;
}

interface CachedToken {
  accessToken: string;
  organizationId: string | null;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
let tokenMintInFlight: Promise<CachedToken> | null = null;

function validateGatewayBaseUrl(rawUrl: string | undefined): string {
  const candidate = (rawUrl || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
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
      return DEFAULT_BASE_URL;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return DEFAULT_BASE_URL;
  }
}

function loadGatewayApiKey(): GatewayApiKey | null {
  const raw = process.env.TRUE_MARKETS_API_KEY?.trim();
  const keyFile = process.env.TRUE_MARKETS_KEY_FILE?.trim();
  let source = raw;

  if (!source && keyFile) {
    try {
      source = fs.readFileSync(keyFile, 'utf8').trim();
    } catch {
      return null;
    }
  }
  if (!source) return null;

  // Accept either the raw JSON key file content or a path to the file.
  if (!source.startsWith('{')) {
    try {
      source = fs.readFileSync(source, 'utf8').trim();
    } catch {
      return null;
    }
  }
  if (!source.startsWith('{')) return null;

  try {
    const parsed = JSON.parse(source) as {
      key_id?: string;
      private_key?: NodeJsonWebKey;
    };
    if (!parsed.key_id || !parsed.private_key?.d) return null;
    return { keyId: parsed.key_id, privateKeyJwk: parsed.private_key };
  } catch {
    return null;
  }
}

function decodeJwtClaims(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

async function mintOrganizationToken(apiKey: GatewayApiKey): Promise<CachedToken> {
  const timestamp = Math.floor(Date.now() / 1000);
  const message = `${apiKey.keyId}.${timestamp}`;

  const signature = crypto
    .sign('sha256', Buffer.from(message), {
      key: crypto.createPrivateKey({ key: apiKey.privateKeyJwk, format: 'jwk' }),
      // r and s concatenated, as the Gateway expects
      dsaEncoding: 'ieee-p1363',
    })
    .toString('base64url');

  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);
  const response = await fetch(`${baseUrl}/v1/auth/api-key/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      key_id: apiKey.keyId,
      timestamp,
      signature,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(
      `True Markets token mint failed with HTTP ${response.status}. Check the organization API key file.`,
    );
  }

  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: string;
  };
  if (!payload.access_token) {
    throw new Error('True Markets token response missing access_token.');
  }

  const claims = decodeJwtClaims(payload.access_token);
  const tmClaims = claims?.tm as Record<string, unknown> | undefined;
  const organizationId =
    (typeof tmClaims?.organization_id === 'string' && tmClaims.organization_id) ||
    process.env.TRUE_MARKETS_ORG_ID?.trim() ||
    null;

  let expiresAtMs = Date.now() + 50 * 60 * 1000; // default ~50 min safety margin
  if (payload.expires_in) {
    const parsedExpiry = Date.parse(payload.expires_in);
    if (Number.isFinite(parsedExpiry)) {
      expiresAtMs = parsedExpiry - 60_000;
    }
  }

  return { accessToken: payload.access_token, organizationId, expiresAtMs };
}

async function getOrganizationToken(): Promise<CachedToken> {
  if (cachedToken && cachedToken.expiresAtMs > Date.now()) {
    return cachedToken;
  }
  if (tokenMintInFlight) return tokenMintInFlight;

  const apiKey = loadGatewayApiKey();
  if (!apiKey) {
    throw new Error('True Markets Gateway API key is not configured or is invalid JSON.');
  }

  tokenMintInFlight = mintOrganizationToken(apiKey)
    .then((token) => {
      cachedToken = token;
      return token;
    })
    .finally(() => {
      tokenMintInFlight = null;
    });

  return tokenMintInFlight;
}

async function getOrgHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const token = await getOrganizationToken();
  headers['Authorization'] = `Bearer ${token.accessToken}`;
  const orgId = process.env.TRUE_MARKETS_ORG_ID?.trim();
  if (orgId) {
    headers['X-Organization-Id'] = orgId;
  }
  return headers;
}

export function getGatewayStatus(): GatewayStatus {
  const apiKeyConfigured = loadGatewayApiKey() !== null;
  const hasLegacyKey = Boolean(process.env.TRUE_MARKETS_API_KEY?.trim()) && !apiKeyConfigured;
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);
  const configured = apiKeyConfigured || hasLegacyKey;

  return {
    configured,
    mode: configured ? 'live' : 'demo',
    baseUrl,
    orgIdConfigured: Boolean(cachedToken?.organizationId || process.env.TRUE_MARKETS_ORG_ID?.trim()),
    readOnlyDefault: true,
    autoExecuteDisabled: true,
    message: apiKeyConfigured
      ? 'True Markets Gateway organization API key detected. Live read-only discovery and quotes enabled.'
      : hasLegacyKey
        ? 'TRUE_MARKETS_API_KEY is set but is not a valid Gateway key file (expected JSON with key_id and private_key). Falling back to demo data until a valid key is provided.'
        : 'TRUE_MARKETS_API_KEY is not configured on the server. Gateway endpoints operate in clearly labelled Demo Preview mode without fabricating live market feeds.',
  };
}

export async function fetchGatewayAssets(): Promise<{
  status: 'live' | 'demo';
  assets: GatewayAssetItem[];
  message: string;
}> {
  if (!loadGatewayApiKey()) {
    return {
      status: 'demo',
      assets: DEMO_GATEWAY_ASSETS,
      message:
        'Demo Asset Catalog active. Configure TRUE_MARKETS_API_KEY (organization API key JSON) on the server to query the live True Markets catalog.',
    };
  }

  try {
    const response = await fetch(`${validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL)}/v1/gateway/assets`, {
      method: 'GET',
      headers: await getOrgHeaders(),
      signal: AbortSignal.timeout(8000),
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
      .map((item) => {
        const symbol = String(item.symbol || item.base_asset || item.ticker || 'UNKNOWN').toUpperCase();
        const name = String(item.name || item.display_name || item.displayName || symbol);
        return {
          symbol,
          name,
          assetClass: String(item.asset_class || item.assetClass || item.type || item.venue || 'MARKET_ASSET'),
          status: 'ACTIVE' as const,
          minOrderUsd: Number(item.minOrderUsd || item.min_order_usd || 0) || 0,
          settlementType: String(item.settlement_type || item.settlementType || item.chain || 'Gateway Settlement'),
          referencePriceUsd: Number(item.price || item.reference_price_usd || item.referencePriceUsd || 0),
          source: 'TRUE_MARKETS_LIVE' as const,
          timestamp: String(item.timestamp || new Date().toISOString()),
        };
      });

    return {
      status: 'live',
      assets: normalized,
      message: `Loaded ${normalized.length} verified assets from True Markets Gateway.`,
    };
  } catch (error) {
    if ((error as Error).name === 'TimeoutError' || (error as Error).name === 'AbortError') {
      throw new Error('True Markets Gateway request timed out.');
    }
    throw error;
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

  const apiKeyPresent = loadGatewayApiKey() !== null;
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);

  if (!apiKeyPresent) {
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

  // Real Gateway quote: POST /v1/gateway/quotes
  // Body: { base_asset, quote_asset, qty, qty_unit, side }
  // qty_unit="quote" means qty is denominated in the quote asset (USD notional).
  const response = await fetch(`${baseUrl}/v1/gateway/quotes`, {
    method: 'POST',
    headers: await getOrgHeaders(),
    body: JSON.stringify({
      base_asset: symbol,
      quote_asset: 'USD',
      qty: String(notionalUsd),
      qty_unit: 'quote',
      side: side === 'BUY' ? 'buy' : 'sell',
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error('True Markets Gateway authentication failed for quote request.');
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `True Markets Gateway returned HTTP ${response.status} from /v1/gateway/quotes.${detail ? ` ${detail.slice(0, 200)}` : ''}`,
    );
  }

  const raw = (await response.json()) as Record<string, unknown>;
  const unitPriceUsd = Number(raw.price || raw.unit_price_usd || raw.unitPriceUsd || 0);
  const estimatedQuantity = Number(raw.qty || raw.estimated_quantity || raw.estimatedQuantity || 0);
  const estimatedFeeUsd = Number(raw.fee || raw.estimated_fee_usd || raw.estimatedFeeUsd || 0);

  if (!Number.isFinite(unitPriceUsd) || unitPriceUsd <= 0) {
    throw new Error('Invalid quote price returned by True Markets Gateway.');
  }
  if (!Number.isFinite(estimatedQuantity) || estimatedQuantity <= 0) {
    throw new Error('Invalid quote quantity returned by True Markets Gateway.');
  }

  // Gateway quotes are non-binding previews; they carry no server-side expiry.
  // Treat them as fresh for 60 seconds so callers re-request before acting.
  const expiresAt = new Date(Date.now() + 60_000).toISOString();

  return {
    quoteId: `live_qt_${crypto.randomUUID().slice(0, 10)}`,
    symbol,
    side,
    notionalUsd,
    estimatedQuantity,
    unitPriceUsd,
    spreadBps: Number(raw.spread_bps || raw.spreadBps || 0),
    estimatedFeeUsd,
    expiresAt,
    isStale: false,
    isDemoQuote: false,
    source: 'TRUE_MARKETS_LIVE',
    warning: 'Non-binding market quote preview. Order execution requires a registered Gateway user, signer key, and wallet approval.',
  };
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

  const isLive = loadGatewayApiKey() !== null;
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
