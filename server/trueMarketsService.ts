import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { JsonWebKey as NodeJsonWebKey } from 'node:crypto';
import type {
  GatewayAssetItem,
  GatewayOrder,
  GatewayQuote,
  GatewayStatus,
  GatewayUser,
  PreparedOrder,
} from '../src/types/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
const pendingLiveOrders = new Map<string, { payloads: string[]; externalRefId: string; createdAt: number }>();
const gatewayUserCache = new Map<string, GatewayUser>();
const DEFAULT_BASE_URL = 'https://api.truemarkets.co';
const SIGNER_KEY_PATH = path.resolve(__dirname, '..', 'data', 'gateway-signer.json');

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

async function getOrgHeaders(forUserId?: string): Promise<Record<string, string>> {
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
  if (forUserId) {
    headers['TM-On-Behalf-Of'] = forUserId;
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
          assetId: item.id ? String(item.id) : undefined,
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

// ---------------------------------------------------------------------------
// Live trading: signer key, user provisioning, order create/execute/status
// ---------------------------------------------------------------------------

interface SignerKey {
  signerPrivateKeyHex: string;
  signerPublicKeyHex: string; // compressed P-256, 66 hex chars
}

function generateSignerKeyPair(): SignerKey {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const jwk = privateKey.export({ format: 'jwk' }) as NodeJsonWebKey;
  const privateKeyHex = Buffer.from(String(jwk.d), 'base64url').toString('hex');

  // Compressed public key (02/03 prefix || x || y), 33 bytes -> 66 hex chars
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  // Last 65 bytes of the SPKI DER are the uncompressed point 0x04||x||y
  const point = spki.subarray(spki.length - 65);
  const x = point.subarray(1, 33);
  const y = point.subarray(33, 65);
  const prefix = (y[y.length - 1] & 1) === 1 ? 0x03 : 0x02;
  const compressed = Buffer.concat([Buffer.from([prefix]), x]);

  return {
    signerPrivateKeyHex: privateKeyHex,
    signerPublicKeyHex: compressed.toString('hex'),
  };
}

export function getSignerKey(): SignerKey {
  const envRaw = process.env.TRUE_MARKETS_SIGNER_KEY?.trim();
  if (envRaw) {
    try {
      const parsed = JSON.parse(envRaw) as {
        signer_private_key?: string;
        signer_public_key?: string;
      };
      if (parsed.signer_private_key && parsed.signer_public_key) {
        return {
          signerPrivateKeyHex: parsed.signer_private_key,
          signerPublicKeyHex: parsed.signer_public_key,
        };
      }
    } catch {
      // fall through to file/auto-generate
    }
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(SIGNER_KEY_PATH, 'utf8')) as SignerKey;
    if (parsed.signerPrivateKeyHex && parsed.signerPublicKeyHex) return parsed;
  } catch {
    // not present yet
  }

  const generated = generateSignerKeyPair();
  try {
    fs.mkdirSync(path.dirname(SIGNER_KEY_PATH), { recursive: true });
    fs.writeFileSync(SIGNER_KEY_PATH, JSON.stringify(generated, null, 2), { mode: 0o600 });
  } catch {
    // read-only filesystem: key stays in memory for this process
  }
  return generated;
}

function signerPrivateKeyObject(signer: SignerKey) {
  const dB64 = Buffer.from(signer.signerPrivateKeyHex, 'hex').toString('base64url');
  // Reconstruct the JWK private key; x/y are not needed by node:crypto for signing
  // but createPrivateKey accepts a JWK with only d for EC? It requires full key.
  // Build via ECDH public point instead (matches docs approach).
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(signer.signerPrivateKeyHex, 'hex'));
  const point = ecdh.getPublicKey(); // 0x04 || x || y (uncompressed)
  return crypto.createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: dB64,
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
    } as NodeJsonWebKey,
  });
}

/**
 * Turnkey stamp: sign the payload's UTF-8 bytes with ECDSA P-256/SHA-256 (DER hex),
 * wrap in {publicKey, signature, scheme} JSON, base64url-encode.
 */
function stampPayload(payload: string, signer: SignerKey): string {
  const signatureDerHex = crypto
    .sign('sha256', Buffer.from(payload, 'utf8'), signerPrivateKeyObject(signer))
    .toString('hex');
  const envelope = JSON.stringify({
    publicKey: signer.signerPublicKeyHex,
    signature: signatureDerHex,
    scheme: 'SIGNATURE_SCHEME_TK_API_P256',
  });
  return Buffer.from(envelope, 'utf8').toString('base64url');
}

function sanitizeExternalRefId(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64);
  if (!cleaned) throw new Error('externalRefId is required.');
  return cleaned.startsWith('mt_') ? cleaned : `mt_${cleaned}`;
}

function gatewayApiError(context: string, status: number, body: string): Error {
  let detail = '';
  try {
    const parsed = JSON.parse(body) as { error?: { code?: string; message?: string }; code?: string; message?: string };
    detail = parsed?.error?.message || parsed?.message || parsed?.error?.code || parsed?.code || '';
  } catch {
    detail = body.slice(0, 200);
  }
  return new Error(`${context} failed (HTTP ${status})${detail ? `: ${detail}` : ''}`);
}

async function gatewayFetch(
  path: string,
  init: { method?: string; body?: unknown; forUserId?: string } = {},
): Promise<{ status: number; json: unknown }> {
  const baseUrl = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);
  const headers = await getOrgHeaders(init.forUserId);
  const response = await fetch(`${baseUrl}${path}`, {
    method: init.method || 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 500) };
  }
  return { status: response.status, json };
}

async function getOrganizationId(): Promise<string> {
  const token = await getOrganizationToken();
  if (!token.organizationId) {
    throw new Error('Could not resolve organization_id from the Gateway token. Set TRUE_MARKETS_ORG_ID.');
  }
  return token.organizationId;
}

export async function ensureGatewayUser(externalRefIdRaw: string): Promise<GatewayUser> {
  const externalRefId = sanitizeExternalRefId(externalRefIdRaw);
  const cached = gatewayUserCache.get(externalRefId);
  if (cached) return cached;

  const orgId = await getOrganizationId();
  const signer = getSignerKey();
  const base = validateGatewayBaseUrl(process.env.TRUE_MARKETS_API_BASE_URL);

  // Look up existing user by external_ref_id first (idempotent).
  const lookup = await gatewayFetch(
    `/v1/account/organizations/${orgId}/users?external_ref_id=${encodeURIComponent(externalRefId)}`,
  );
  if (lookup.status === 200) {
    const page = lookup.json as { data?: Array<Record<string, unknown>> };
    const existing = page?.data?.[0];
    if (existing?.user_id) {
      const user: GatewayUser = {
        userId: String(existing.user_id),
        externalRefId: String(existing.external_ref_id || externalRefId),
        wallets: Array.isArray(existing.wallets)
          ? (existing.wallets as Array<{ address: string; chain_family: string }>)
          : [],
      };
      gatewayUserCache.set(externalRefId, user);
      return user;
    }
  } else if (lookup.status !== 404) {
    throw gatewayApiError('Gateway user lookup', lookup.status, JSON.stringify(lookup.json));
  }

  // Create user; 503 means wallets still provisioning — retry the same request.
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const created = await gatewayFetch(`/v1/account/organizations/${orgId}/users`, {
      method: 'POST',
      body: { external_ref_id: externalRefId, signer_public_key: signer.signerPublicKeyHex },
    });
    if (created.status === 201 || created.status === 200) {
      const raw = created.json as Record<string, unknown>;
      const wallets = Array.isArray(raw.wallets)
        ? (raw.wallets as Array<{ address: string; chain_family: string }>)
        : [];
      if (wallets.length === 0 && attempt < 5) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      const user: GatewayUser = {
        userId: String(raw.user_id),
        externalRefId,
        wallets,
      };
      gatewayUserCache.set(externalRefId, user);
      return user;
    }
    if (created.status === 503 && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    lastError = gatewayApiError('Gateway user creation', created.status, JSON.stringify(created.json));
    break;
  }
  void base;
  throw lastError || new Error('Gateway user creation failed.');
}

async function resolveAssetId(symbol: string): Promise<{ assetId?: string; baseAsset: string }> {
  try {
    const { assets } = await fetchGatewayAssets();
    const match = assets.find(
      (a) => a.symbol.toUpperCase() === symbol.toUpperCase() && a.assetId,
    );
    if (match?.assetId) return { assetId: match.assetId, baseAsset: symbol.toUpperCase() };
  } catch {
    // fall back to legacy base_asset identifier
  }
  return { baseAsset: symbol.toUpperCase() };
}

export async function createLiveGatewayOrder(params: {
  externalRefId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  qty: string;
  qtyUnit: 'base' | 'quote';
  type?: 'market' | 'limit';
  price?: string;
}): Promise<GatewayOrder & { requiresExecution: boolean }> {
  if (!loadGatewayApiKey()) {
    throw new Error('True Markets Gateway is not configured (demo mode).');
  }
  const user = await ensureGatewayUser(params.externalRefId);
  const { assetId, baseAsset } = await resolveAssetId(params.symbol);
  const side = params.side === 'SELL' ? 'sell' : 'buy';
  const qtyUnit = params.qtyUnit;

  if (qtyUnit === 'quote' && side !== 'buy') {
    throw new Error('qty_unit "quote" is only valid for buy orders.');
  }
  if (qtyUnit === 'base' && params.type === 'limit' && !params.price) {
    throw new Error('Limit orders require a price.');
  }

  const body: Record<string, unknown> = {
    qty: String(params.qty),
    qty_unit: qtyUnit,
    side,
    type: params.type || 'market',
  };
  if (assetId) body.asset_id = assetId;
  else body.base_asset = baseAsset;
  if (params.price) body.price = String(params.price);

  const res = await gatewayFetch('/v1/gateway/orders', {
    method: 'POST',
    body,
    forUserId: user.userId,
  });

  if (res.status === 201 || res.status === 200) {
    const raw = res.json as Record<string, unknown>;
    const orderId = String(raw.order_id || '');
    const payloads = Array.isArray(raw.payloads)
      ? (raw.payloads as Array<{ payload?: string }>).map((p) => String(p.payload || '')).filter(Boolean)
      : [];
    if (orderId && payloads.length > 0) {
      pendingLiveOrders.set(orderId, {
        payloads,
        externalRefId: user.externalRefId,
        createdAt: Date.now(),
      });
      // opportunistic cleanup of stale entries
      for (const [id, entry] of pendingLiveOrders) {
        if (Date.now() - entry.createdAt > 10 * 60 * 1000) pendingLiveOrders.delete(id);
      }
    }
    return {
      orderId,
      status: String(raw.status || 'initialized'),
      venue: raw.venue ? String(raw.venue) : undefined,
      quote: raw.quote as GatewayOrder['quote'],
      requiresExecution: payloads.length > 0,
    };
  }
  throw gatewayApiError('Gateway order creation', res.status, JSON.stringify(res.json));
}

export async function executeLiveGatewayOrder(params: {
  externalRefId: string;
  orderId: string;
}): Promise<GatewayOrder> {
  if (!loadGatewayApiKey()) {
    throw new Error('True Markets Gateway is not configured (demo mode).');
  }
  const pending = pendingLiveOrders.get(params.orderId);
  if (!pending) {
    throw new Error(
      'No pending payloads found for this order. It may have already been executed or expired — check order status.',
    );
  }
  const user = await ensureGatewayUser(params.externalRefId);
  const signer = getSignerKey();
  const signatures = pending.payloads.map((p) => stampPayload(p, signer));

  const res = await gatewayFetch(`/v1/gateway/orders/${encodeURIComponent(params.orderId)}/execute`, {
    method: 'POST',
    body: { signatures, auth_type: 'api_key' },
    forUserId: user.userId,
  });

  pendingLiveOrders.delete(params.orderId);

  if (res.status === 200 || res.status === 201) {
    const raw = res.json as Record<string, unknown>;
    return {
      orderId: params.orderId,
      status: String(raw.status || 'pending'),
    };
  }
  if (res.status === 409) {
    // already_submitted — transaction already landed; report current status
    return getLiveGatewayOrder({ externalRefId: params.externalRefId, orderId: params.orderId });
  }
  throw gatewayApiError('Gateway order execution', res.status, JSON.stringify(res.json));
}

export async function getLiveGatewayOrder(params: {
  externalRefId: string;
  orderId: string;
}): Promise<GatewayOrder> {
  if (!loadGatewayApiKey()) {
    throw new Error('True Markets Gateway is not configured (demo mode).');
  }
  const user = await ensureGatewayUser(params.externalRefId);
  const res = await gatewayFetch(`/v1/gateway/orders/${encodeURIComponent(params.orderId)}`, {
    forUserId: user.userId,
  });
  if (res.status === 200) {
    const raw = res.json as Record<string, unknown>;
    return {
      orderId: params.orderId,
      status: String(raw.status || 'unknown'),
      venue: raw.venue ? String(raw.venue) : undefined,
      quote: raw.quote as GatewayOrder['quote'],
    };
  }
  throw gatewayApiError('Gateway order status', res.status, JSON.stringify(res.json));
}

export async function getLiveGatewayBalances(externalRefIdRaw: string): Promise<{
  user: GatewayUser;
  balances: Array<Record<string, unknown>>;
}> {
  if (!loadGatewayApiKey()) {
    throw new Error('True Markets Gateway is not configured (demo mode).');
  }
  const user = await ensureGatewayUser(externalRefIdRaw);
  const res = await gatewayFetch('/v1/gateway/balances', { forUserId: user.userId });
  if (res.status === 200) {
    const raw = res.json as { data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>;
    const balances = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
    return { user, balances };
  }
  throw gatewayApiError('Gateway balances', res.status, JSON.stringify(res.json));
}
