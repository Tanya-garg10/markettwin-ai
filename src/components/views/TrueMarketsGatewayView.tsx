import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  createLiveGatewayOrder,
  executeLiveGatewayOrder,
  fetchGatewayAssets,
  fetchGatewayBalances,
  fetchGatewayStatus,
  fetchLiveGatewayOrder,
  prepareGatewayOrder,
  provisionGatewayUser,
  requestGatewayQuote,
} from '../../services/apiClient';
import type {
  CurrencyCode,
  GatewayAssetItem,
  GatewayOrder,
  GatewayQuote,
  GatewayStatus,
  GatewayUser,
  PreparedOrder,
} from '../../types/finance';
import { formatCurrency } from '../../utils/calculations';

interface TrueMarketsGatewayViewProps {
  currency: CurrencyCode;
  onSyncLiveAssets?: (assets: GatewayAssetItem[]) => void;
}

export const TrueMarketsGatewayView: React.FC<TrueMarketsGatewayViewProps> = ({
  currency,
  onSyncLiveAssets,
}) => {
  const [status, setStatus] = useState<GatewayStatus | null>(null);
  const [assets, setAssets] = useState<GatewayAssetItem[]>([]);
  const [assetsMessage, setAssetsMessage] = useState<string>('');
  const [loadingAssets, setLoadingAssets] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Quote Form
  const [quoteSymbol, setQuoteSymbol] = useState('AAPL');
  const [quoteSide, setQuoteSide] = useState<'BUY' | 'SELL'>('BUY');
  const [notionalUsd, setNotionalUsd] = useState('1000');
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [activeQuote, setActiveQuote] = useState<GatewayQuote | null>(null);

  // Order Preparation & Wallet Gating
  const [walletAddress, setWalletAddress] = useState('');
  const [maxSlippageBps, setMaxSlippageBps] = useState('50');
  const [explicitApproval, setExplicitApproval] = useState(false);
  const [prepLoading, setPrepLoading] = useState(false);
  const [preparedOrder, setPreparedOrder] = useState<PreparedOrder | null>(null);
  const [quoteSecondsLeft, setQuoteSecondsLeft] = useState<number>(0);

  // Live trading state
  const [liveRefId, setLiveRefId] = useState<string>(() => {
    try {
      return localStorage.getItem('mt_gateway_ref') || '';
    } catch {
      return '';
    }
  });
  const [liveUser, setLiveUser] = useState<GatewayUser | null>(null);
  const [liveBalances, setLiveBalances] = useState<Array<Record<string, unknown>>>([]);
  const [liveConsent, setLiveConsent] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveResult, setLiveResult] = useState<GatewayOrder | null>(null);
  const [liveMessage, setLiveMessage] = useState<string>('');

  const loadGatewayData = async () => {
    setLoadingAssets(true);
    setError(null);
    try {
      const [st, assetRes] = await Promise.all([fetchGatewayStatus(), fetchGatewayAssets()]);
      setStatus(st);
      setAssets(assetRes.assets);
      setAssetsMessage(assetRes.message);
      if (assetRes.status === 'live' && onSyncLiveAssets) {
        onSyncLiveAssets(assetRes.assets);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach True Markets Gateway route.');
    } finally {
      setLoadingAssets(false);
    }
  };

  useEffect(() => {
    loadGatewayData();
  }, []);

  useEffect(() => {
    if (!activeQuote) {
      setQuoteSecondsLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((Date.parse(activeQuote.expiresAt) - Date.now()) / 1000));
      setQuoteSecondsLeft(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeQuote]);

  const handleRequestQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteLoading(true);
    setError(null);
    setPreparedOrder(null);
    try {
      const quote = await requestGatewayQuote({
        symbol: quoteSymbol,
        side: quoteSide,
        notionalUsd: Number(notionalUsd),
      });
      setActiveQuote(quote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quote request failed.');
    } finally {
      setQuoteLoading(false);
    }
  };

  const handlePrepareOrder = async () => {
    if (!activeQuote || !explicitApproval) return;
    setPrepLoading(true);
    setError(null);
    try {
      const order = await prepareGatewayOrder({
        symbol: activeQuote.symbol,
        side: activeQuote.side,
        notionalUsd: activeQuote.notionalUsd,
        estimatedQuantity: activeQuote.estimatedQuantity,
        quoteId: activeQuote.quoteId,
        walletAddress: walletAddress.trim() || undefined,
        maxSlippageBps: Number(maxSlippageBps),
        quoteExpiresAt: activeQuote.expiresAt,
      });
      setPreparedOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare unsigned order.');
    } finally {
      setPrepLoading(false);
    }
  };

  const handleProvisionUser = async () => {
    const refId = liveRefId.trim() || `mt_user_${crypto.randomUUID().slice(0, 8)}`;
    setLiveRefId(refId);
    try {
      localStorage.setItem('mt_gateway_ref', refId);
    } catch {
      // ignore
    }
    setLiveLoading(true);
    setError(null);
    setLiveMessage('');
    try {
      const user = await provisionGatewayUser(refId);
      setLiveUser(user);
      setLiveMessage(`Gateway user ready: ${user.userId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to provision Gateway user.');
    } finally {
      setLiveLoading(false);
    }
  };

  const handleRefreshBalances = async () => {
    if (!liveRefId.trim()) return;
    setLiveLoading(true);
    setError(null);
    try {
      const res = await fetchGatewayBalances(liveRefId.trim());
      setLiveUser(res.user);
      setLiveBalances(res.balances);
      setLiveMessage('Balances refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load balances.');
    } finally {
      setLiveLoading(false);
    }
  };

  const handleLiveTrade = async () => {
    if (!activeQuote || !liveConsent) return;
    const refId = liveRefId.trim();
    if (!refId) {
      setError('Set an External Ref ID first (provision your Gateway user).');
      return;
    }
    setLiveLoading(true);
    setError(null);
    setLiveResult(null);
    setLiveMessage('Creating order on True Markets Gateway...');
    try {
      // BUY: qty in quote asset (USD notional). SELL: qty in base asset.
      const isBuy = activeQuote.side === 'BUY';
      const qty = isBuy ? String(activeQuote.notionalUsd) : String(activeQuote.estimatedQuantity);
      const qtyUnit = isBuy ? 'quote' : 'base';

      const created = await createLiveGatewayOrder({
        externalRefId: refId,
        symbol: activeQuote.symbol,
        side: activeQuote.side,
        qty,
        qtyUnit,
        type: 'market',
      });

      let finalOrder: GatewayOrder = created;
      if (created.orderId && created.requiresExecution) {
        setLiveMessage(`Order ${created.orderId} created — signing payloads and executing...`);
        finalOrder = await executeLiveGatewayOrder(created.orderId, refId);
      }

      // Poll status a few times for near-final state
      if (finalOrder.orderId && !['complete', 'failed', 'canceled', 'active'].includes(finalOrder.status)) {
        for (let i = 0; i < 4; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          try {
            finalOrder = await fetchLiveGatewayOrder(finalOrder.orderId, refId);
            if (['complete', 'failed', 'canceled', 'active'].includes(finalOrder.status)) break;
          } catch {
            break;
          }
        }
      }

      setLiveResult(finalOrder);
      setLiveMessage(
        finalOrder.status === 'complete'
          ? 'Order filled successfully.'
          : `Order status: ${finalOrder.status}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live order failed.');
      setLiveMessage('');
    } finally {
      setLiveLoading(false);
    }
  };

  const isQuoteExpired = activeQuote ? quoteSecondsLeft <= 0 : false;

  return (
    <div className="space-y-6">
      {/* Architecture & Security Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-cyan-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                True Markets Gateway Integration Architecture
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
                Organization API keys (<code className="font-mono">TRUE_MARKETS_API_KEY</code>) and
                signing secrets remain exclusively on the Node.js server. Browser requests proxy
                through <code className="font-mono">/api/gateway/*</code> with read-only market
                discovery first and explicit user wallet approval before any order submission.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadGatewayData}
            disabled={loadingAssets}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAssets ? 'animate-spin' : ''}`} />
            Refresh Gateway
          </button>
        </div>

        {/* Status Grid */}
        {status && (
          <div className="mt-5 pt-5 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
              <p className="text-slate-500 dark:text-slate-400">Server Auth Mode</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                {status.configured ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    Live Org Credentials Active
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                    Demo Mode (Unconfigured)
                  </>
                )}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
              <p className="text-slate-500 dark:text-slate-400">Gateway Endpoint</p>
              <p className="font-mono text-slate-900 dark:text-white mt-1 truncate">
                {status.baseUrl}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
              <p className="text-slate-500 dark:text-slate-400">Execution Safety</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1">
                Auto-Execute Disabled
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
              <p className="text-slate-500 dark:text-slate-400">Server Secrets Hygiene</p>
              <p className="font-semibold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Zero Keys in Frontend
              </p>
            </div>
          </div>
        )}

        {status && !status.configured && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
            <span className="font-semibold">Configuration Guide:</span> Set{' '}
            <code className="font-mono">TRUE_MARKETS_API_KEY</code>,{' '}
            <code className="font-mono">TRUE_MARKETS_ORG_ID</code>, and{' '}
            <code className="font-mono">TRUE_MARKETS_API_BASE_URL</code> in your server environment
            secrets to switch from clearly labelled Demo Mode to live{' '}
            <code className="font-mono">GET /v1/gateway/assets</code> and{' '}
            <code className="font-mono">POST /v1/gateway/quotes</code>.
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadGatewayData}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Asset Discovery + Quote & Order Prep Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Asset Discovery Table */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Asset Discovery (<code className="font-mono text-xs">/v1/gateway/assets</code>)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{assetsMessage}</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/3">
                  <th className="py-2.5 px-4 font-semibold">Symbol</th>
                  <th className="py-2.5 px-4 font-semibold">Class</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Ref Price</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/8 text-xs">
                {assets.map((item) => (
                  <tr
                    key={item.symbol}
                    onClick={() => setQuoteSymbol(item.symbol)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-white/4 ${
                      quoteSymbol === item.symbol ? 'bg-indigo-50/70 dark:bg-indigo-500/10' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {item.symbol}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.name}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {item.assetClass}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(item.referencePriceUsd, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px]">
                      {item.source === 'TRUE_MARKETS_LIVE' ? 'LIVE' : 'DEMO DATA'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quote Request & Order Preparation */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleRequestQuote}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Quote Terminal (<code className="font-mono text-xs">/v1/gateway/quotes</code>)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Request a time-bounded quote with spread, fee, and stale-expiry validation
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Symbol
                </label>
                <select
                  value={quoteSymbol}
                  onChange={(e) => setQuoteSymbol(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                >
                  {assets.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Side
                </label>
                <select
                  value={quoteSide}
                  onChange={(e) => setQuoteSide(e.target.value as 'BUY' | 'SELL')}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Notional (USD)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={notionalUsd}
                  onChange={(e) => setNotionalUsd(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={quoteLoading}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
            >
              {quoteLoading ? 'Requesting Quote...' : 'Fetch Gateway Quote'}
            </button>

            {activeQuote && (
              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {activeQuote.isDemoQuote ? 'DEMO QUOTE PREVIEW' : 'LIVE GATEWAY QUOTE'} ·{' '}
                    <span className="font-mono">{activeQuote.quoteId}</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      isQuoteExpired ? 'text-rose-500' : 'text-cyan-600 dark:text-cyan-300'
                    }`}
                  >
                    {isQuoteExpired ? 'STALE / EXPIRED' : `Valid ${quoteSecondsLeft}s`}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Unit Price</p>
                    <p className="font-mono font-semibold tabular-nums">
                      ${activeQuote.unitPriceUsd}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Est. Qty</p>
                    <p className="font-mono font-semibold tabular-nums">
                      {activeQuote.estimatedQuantity}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Spread</p>
                    <p className="font-mono font-semibold tabular-nums">
                      {activeQuote.spreadBps} bps
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Est. Fee</p>
                    <p className="font-mono font-semibold tabular-nums">
                      ${activeQuote.estimatedFeeUsd}
                    </p>
                  </div>
                </div>
                {activeQuote.warning && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-300">
                    {activeQuote.warning}
                  </p>
                )}
              </div>
            )}
          </form>

          {/* Wallet-Gated Order Preparation */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-purple-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Order Preparation & Wallet Signature Gate
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  User Wallet Address (Optional EVM)
                </label>
                <input
                  type="text"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Max Slippage (bps)
                </label>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={maxSlippageBps}
                  onChange={(e) => setMaxSlippageBps(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={explicitApproval}
                onChange={(e) => setExplicitApproval(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-cyan-500 cursor-pointer"
              />
              <span>
                I explicitly approve preparing an unsigned order payload for wallet inspection.
                Automatic trade execution remains disabled.
              </span>
            </label>

            <button
              type="button"
              disabled={!activeQuote || isQuoteExpired || !explicitApproval || prepLoading}
              onClick={handlePrepareOrder}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 disabled:opacity-45 text-white cursor-pointer"
            >
              {prepLoading ? 'Preparing Unsigned Payload...' : 'Prepare Unsigned Wallet Order'}
            </button>

            {preparedOrder && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between font-semibold text-cyan-800 dark:text-cyan-200">
                  <span>Status: {preparedOrder.status}</span>
                  <span className="font-mono">{preparedOrder.preparationId}</span>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-slate-950 text-slate-200 p-3 text-[11px] font-mono">
                  {JSON.stringify(preparedOrder.unsignedPayload, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {/* Live Trading Execution (only when org credentials configured) */}
          {status?.configured && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-500" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Live Order Execution
                </h3>
                <span className="ml-auto text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  Real Funds
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    External Ref ID (your customer id)
                  </label>
                  <input
                    type="text"
                    value={liveRefId}
                    onChange={(e) => setLiveRefId(e.target.value)}
                    placeholder="cust_123 or email"
                    className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={handleProvisionUser}
                    disabled={liveLoading}
                    className="flex-1 py-2 px-3 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 cursor-pointer disabled:opacity-50"
                  >
                    Provision User
                  </button>
                  <button
                    type="button"
                    onClick={handleRefreshBalances}
                    disabled={liveLoading || !liveRefId.trim()}
                    className="flex-1 py-2 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white cursor-pointer disabled:opacity-50"
                  >
                    Balances
                  </button>
                </div>
              </div>

              {liveUser && (
                <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-3 text-[11px] space-y-1">
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    user_id: {liveUser.userId}
                  </p>
                  {liveUser.wallets.map((w) => (
                    <p key={w.chain_family} className="font-mono text-slate-500 dark:text-slate-400 truncate">
                      {w.chain_family}: {w.address}
                    </p>
                  ))}
                  {liveBalances.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      {liveBalances.slice(0, 6).map((b, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                        >
                          {String(b.symbol || b.asset || '?')}: {String(b.available ?? b.balance ?? '0')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveConsent}
                  onChange={(e) => setLiveConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500 cursor-pointer"
                />
                <span>
                  I understand this submits a <strong>real market order</strong> that moves actual
                  funds from the Gateway user's wallet. Orders execute on-chain and cannot be
                  undone.
                </span>
              </label>

              <button
                type="button"
                disabled={!activeQuote || isQuoteExpired || !liveConsent || liveLoading}
                onClick={handleLiveTrade}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white cursor-pointer"
              >
                {liveLoading
                  ? 'Processing Live Order...'
                  : `Execute Live ${activeQuote?.side || 'BUY'} ${activeQuote?.symbol || ''}`}
              </button>

              {liveMessage && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">{liveMessage}</p>
              )}

              {liveResult && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                    Order {liveResult.orderId} — {liveResult.status}
                    {liveResult.venue ? ` · venue: ${liveResult.venue}` : ''}
                  </p>
                  {liveResult.quote?.issues && liveResult.quote.issues.length > 0 && (
                    <p className="text-amber-600 dark:text-amber-300">
                      {liveResult.quote.issues.join('; ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
