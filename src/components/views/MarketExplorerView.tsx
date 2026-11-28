import React, { useMemo, useState } from 'react';
import { Plus, Search, Star } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMO_MARKET_ASSETS } from '../../data/marketData';
import type { CurrencyCode, Holding, MarketAsset } from '../../types/finance';
import { formatCurrency, formatPct } from '../../utils/calculations';

interface MarketExplorerViewProps {
  watchlist: string[];
  onToggleWatchlist: (ticker: string) => void;
  onAddToPortfolio: (holding: Omit<Holding, 'id'>) => void;
  currency: CurrencyCode;
  gatewayLiveAssets?: Array<{ symbol: string; referencePriceUsd: number; timestamp: string }>;
}

export const MarketExplorerView: React.FC<MarketExplorerViewProps> = ({
  watchlist,
  onToggleWatchlist,
  onAddToPortfolio,
  currency,
  gatewayLiveAssets = [],
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'watchlist'>('all');
  const [selectedTicker, setSelectedTicker] = useState<string>('NVDA');
  const [quickShares, setQuickShares] = useState('2');
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const enrichedAssets: MarketAsset[] = useMemo(() => {
    const liveMap = new Map(gatewayLiveAssets.map((g) => [g.symbol.toUpperCase(), g]));
    return DEMO_MARKET_ASSETS.map((asset) => {
      const live = liveMap.get(asset.ticker);
      if (live && live.referencePriceUsd > 0) {
        return {
          ...asset,
          price: live.referencePriceUsd,
          priceTimestamp: live.timestamp,
          source: 'TRUE_MARKETS_LIVE',
        };
      }
      return asset;
    });
  }, [gatewayLiveAssets]);

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedAssets.filter((a) => {
      if (filterMode === 'watchlist' && !watchlist.includes(a.ticker)) return false;
      if (!q) return true;
      return (
        a.ticker.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.sector.toLowerCase().includes(q)
      );
    });
  }, [enrichedAssets, query, filterMode, watchlist]);

  const selectedAsset =
    enrichedAssets.find((a) => a.ticker === selectedTicker) ?? enrichedAssets[0];

  const handleQuickAdd = () => {
    const qty = Number(quickShares);
    if (!selectedAsset || !Number.isFinite(qty) || qty <= 0) return;
    onAddToPortfolio({
      ticker: selectedAsset.ticker,
      name: selectedAsset.name,
      sector: selectedAsset.sector,
      quantity: qty,
      purchasePrice: selectedAsset.price,
      currentPrice: selectedAsset.price,
      beta: selectedAsset.beta,
      source: selectedAsset.source,
    });
    setAddedNotice(`Added ${qty} shares of ${selectedAsset.ticker} to active portfolio.`);
    setTimeout(() => setAddedNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ticker, company name, or sector (e.g., NVDA, Technology, ETF)..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              filterMode === 'all'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            All Assets ({enrichedAssets.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('watchlist')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              filterMode === 'watchlist'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Watchlist ({watchlist.length})
          </button>
        </div>
      </div>

      {/* Master-Detail Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Asset List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Market Catalog</span>
            <span>{filteredAssets.length} results</span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/8 max-h-[520px] overflow-y-auto">
            {filteredAssets.map((asset) => {
              const isSelected = asset.ticker === selectedAsset?.ticker;
              const isWatched = watchlist.includes(asset.ticker);
              return (
                <div
                  key={asset.ticker}
                  onClick={() => setSelectedTicker(asset.ticker)}
                  className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-indigo-50/80 dark:bg-indigo-500/15'
                      : 'hover:bg-slate-50 dark:hover:bg-white/4'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {asset.ticker}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {asset.assetClass} · {asset.sector}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {asset.name}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(asset.price, currency)}
                      </p>
                      <p
                        className={`font-mono text-xs tabular-nums ${
                          asset.change24hPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatPct(asset.change24hPct)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(asset.ticker);
                      }}
                      aria-label={`Toggle watchlist for ${asset.ticker}`}
                      className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isWatched ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredAssets.length === 0 && (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No assets match your search filter.
              </div>
            )}
          </div>
        </div>

        {/* Selected Asset Detail & Chart */}
        {selectedAsset && (
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedAsset.source === 'TRUE_MARKETS_LIVE'
                      ? 'TRUE MARKETS GATEWAY LIVE'
                      : 'DEMO DATA · Illustrative Reference'}{' '}
                    · Timestamp {new Date(selectedAsset.priceTimestamp).toLocaleString()}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedAsset.ticker} — {selectedAsset.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {selectedAsset.description}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(selectedAsset.price, currency)}
                  </p>
                  <p
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      selectedAsset.change24hPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatPct(selectedAsset.change24hPct)} (24h Ref)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-200 dark:border-white/10 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Market Cap / AUM</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedAsset.marketCapLabel}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Beta Sensitivity</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedAsset.beta}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">P/E Ratio (Ref)</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedAsset.peRatio ?? 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Dividend Yield</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedAsset.dividendYieldPct.toFixed(2)}%
                  </p>
                </div>
              </div>

              {/* 30D Price Chart */}
              <div className="h-60 w-full pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={selectedAsset.history30d}>
                    <defs>
                      <linearGradient id="expPriceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#06B6D4" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      domain={['auto', 'auto']}
                      tickFormatter={(v: number) => `$${v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(value: unknown) => [formatCurrency(Number(value), currency)]}
                    />
                    <Area
                      type="monotone"
                      dataKey="price"
                      name={selectedAsset.ticker}
                      stroke="#06B6D4"
                      strokeWidth={2.5}
                      fill="url(#expPriceGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Quick Add to Portfolio */}
            <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Shares:
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={quickShares}
                  onChange={(e) => setQuickShares(e.target.value)}
                  className="w-20 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add {selectedAsset.ticker} to Portfolio
                </button>
              </div>
              {addedNotice && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {addedNotice}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
