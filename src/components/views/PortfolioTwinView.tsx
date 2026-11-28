import React, { useMemo, useState } from 'react';
import { Edit3, FolderPlus, Plus, Sparkles, Trash2, Check, X } from 'lucide-react';
import { DEMO_MARKET_ASSETS } from '../../data/marketData';
import type { CurrencyCode, Holding, Portfolio } from '../../types/finance';
import {
  calculatePortfolioHealth,
  calculatePortfolioSummary,
  formatCurrency,
  formatPct,
  formatSignedCurrency,
} from '../../utils/calculations';
import { InfoTooltip } from '../InfoTooltip';

interface PortfolioTwinViewProps {
  portfolios: Portfolio[];
  activePortfolio: Portfolio;
  onSelectPortfolio: (id: string) => void;
  onCreatePortfolio: (name: string, description: string) => void;
  onDeletePortfolio: (id: string) => void;
  onAddHolding: (holding: Omit<Holding, 'id'>) => void;
  onUpdateHolding: (holdingId: string, updates: Partial<Holding>) => void;
  onRemoveHolding: (holdingId: string) => void;
  currency: CurrencyCode;
}

export const PortfolioTwinView: React.FC<PortfolioTwinViewProps> = ({
  portfolios,
  activePortfolio,
  onSelectPortfolio,
  onCreatePortfolio,
  onDeletePortfolio,
  onAddHolding,
  onUpdateHolding,
  onRemoveHolding,
  currency,
}) => {
  const [tickerInput, setTickerInput] = useState('AMZN');
  const [quantityInput, setQuantityInput] = useState('5');
  const [purchasePriceInput, setPurchasePriceInput] = useState('204.80');
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [newPortfolioName, setNewPortfolioName] = useState('');
  const [showNewPortfolio, setShowNewPortfolio] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editPurchasePrice, setEditPurchasePrice] = useState('');

  const summary = useMemo(
    () => calculatePortfolioSummary(activePortfolio),
    [activePortfolio]
  );
  const health = useMemo(
    () => calculatePortfolioHealth(activePortfolio),
    [activePortfolio]
  );

  const handleTickerSelect = (ticker: string) => {
    setTickerInput(ticker);
    const matched = DEMO_MARKET_ASSETS.find((a) => a.ticker === ticker);
    if (matched) {
      setPurchasePriceInput(String(matched.price));
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    const ticker = tickerInput.trim().toUpperCase();
    const quantity = Number(quantityInput);
    const purchasePrice = Number(purchasePriceInput);

    if (!/^[A-Z0-9.-]{1,10}$/.test(ticker)) {
      setFormError('Enter a valid ticker symbol (e.g., AAPL, NVDA, SPY).');
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) {
      setFormError('Quantity must be a positive number.');
      return;
    }
    if (!Number.isFinite(purchasePrice) || purchasePrice <= 0 || purchasePrice > 1_000_000) {
      setFormError('Purchase price must be greater than $0.');
      return;
    }

    const ref = DEMO_MARKET_ASSETS.find((a) => a.ticker === ticker);
    onAddHolding({
      ticker,
      name: ref?.name ?? `${ticker} Equity`,
      sector: ref?.sector ?? 'Custom Equity',
      quantity,
      purchasePrice,
      currentPrice: ref?.price ?? purchasePrice,
      beta: ref?.beta ?? 1.1,
      source: 'DEMO_DATA',
    });

    setQuantityInput('10');
    setSuccessMsg(`Updated ${ticker} in ${activePortfolio.name}.`);
    setTimeout(() => setSuccessMsg(null), 2500);
  };

  const handleQuickPopulateStarter = (preset: 'balanced' | 'growth') => {
    const tickers =
      preset === 'balanced'
        ? [
            { ticker: 'SPY', qty: 10 },
            { ticker: 'BND', qty: 45 },
            { ticker: 'JPM', qty: 5 },
          ]
        : [
            { ticker: 'AAPL', qty: 10 },
            { ticker: 'NVDA', qty: 20 },
            { ticker: 'MSFT', qty: 6 },
          ];

    for (const item of tickers) {
      const ref = DEMO_MARKET_ASSETS.find((a) => a.ticker === item.ticker);
      if (ref) {
        onAddHolding({
          ticker: ref.ticker,
          name: ref.name,
          sector: ref.sector,
          quantity: item.qty,
          purchasePrice: ref.price,
          currentPrice: ref.price,
          beta: ref.beta,
          source: 'DEMO_DATA',
        });
      }
    }
    setSuccessMsg(`Added ${preset === 'balanced' ? 'Balanced ETF Core' : 'Growth Tech'} starter holdings.`);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleCreatePortfolioSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPortfolioName.trim();
    if (!trimmed) return;
    onCreatePortfolio(trimmed, 'Custom user portfolio digital twin');
    setNewPortfolioName('');
    setShowNewPortfolio(false);
  };

  const startEditing = (h: Holding) => {
    setEditingId(h.id);
    setEditQty(String(h.quantity));
    setEditPurchasePrice(String(h.purchasePrice));
  };

  const saveEdit = (id: string) => {
    const qty = Number(editQty);
    const px = Number(editPurchasePrice);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(px) || px <= 0) {
      return;
    }
    onUpdateHolding(id, { quantity: qty, purchasePrice: px });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Multiple Saved Portfolios Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Saved Portfolio Digital Twins
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Persisted in local storage (Firebase Firestore-ready schema) · Health Score{' '}
              <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-300">
                {health.overallScore}/100
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewPortfolio((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            New Portfolio
          </button>
        </div>

        {showNewPortfolio && (
          <form
            onSubmit={handleCreatePortfolioSubmit}
            className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3"
          >
            <input
              type="text"
              value={newPortfolioName}
              onChange={(e) => setNewPortfolioName(e.target.value)}
              placeholder="e.g., Retirement Growth Twin"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
            >
              Create Twin
            </button>
            <button
              type="button"
              onClick={() => setShowNewPortfolio(false)}
              className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="mt-4 flex flex-wrap gap-2.5">
          {portfolios.map((p) => {
            const isSelected = p.id === activePortfolio.id;
            return (
              <div
                key={p.id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-600/20 dark:border-indigo-400 dark:text-white'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPortfolio(p.id)}
                  className="cursor-pointer font-semibold"
                >
                  {p.name}
                </button>
                <span className="font-mono text-[11px] opacity-70 tabular-nums">
                  ({p.holdings.length})
                </span>
                {portfolios.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePortfolio(p.id)}
                    aria-label={`Delete portfolio ${p.name}`}
                    className="ml-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Holding Form + Concentration Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddSubmit}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Add Asset to {activePortfolio.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports AAPL, NVDA, TSLA, MSFT, AMZN, ETFs, or any custom ticker symbol
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DEMO_MARKET_ASSETS.slice(0, 8).map((asset) => (
              <button
                key={asset.ticker}
                type="button"
                onClick={() => handleTickerSelect(asset.ticker)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer ${
                  tickerInput.toUpperCase() === asset.ticker
                    ? 'border-cyan-500 bg-cyan-50 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                {asset.ticker}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ticker Symbol
              </label>
              <input
                type="text"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
                placeholder="AAPL"
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Quantity (Shares)
              </label>
              <input
                type="number"
                step="any"
                min="0.0001"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Purchase Price (USD)
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                value={purchasePriceInput}
                onChange={(e) => setPurchasePriceInput(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{formError}</p>
          )}
          {successMsg && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{successMsg}</p>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add / Merge Holding
          </button>
        </form>

        {/* Concentration & Diversification Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Concentration &amp; Sector Diversification
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  HHI Index
                  <InfoTooltip
                    term="Herfindahl-Hirschman Index"
                    explanation="Sum of squared percentage weights (0–10,000). Under 1,800 is well-diversified; above 2,800 indicates high concentration."
                  />
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summary.hhiIndex}
                </p>
                <p className="text-xs text-indigo-600 dark:text-cyan-300 mt-0.5">
                  {summary.concentrationLabel}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Largest Position</p>
                <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summary.topHoldingTicker} · {summary.topHoldingWeightPct}%
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Weighted Beta {summary.weightedBeta}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {summary.sectorAllocations.map((sec) => (
                <div key={sec.sector}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {sec.sector}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                      {sec.weightPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                      style={{ width: `${Math.min(100, sec.weightPct)}%` }}
                    />
                  </div>
                </div>
              ))}
              {summary.sectorAllocations.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sector breakdown will appear once holdings are added.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty-State Starter Suggestions */}
      {summary.holdingsWithMetrics.length === 0 && (
        <div className="rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                First-Time Quick-Start Suggestions
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Populate this empty portfolio with an illustrative starter mix in one click, or add
                custom tickers above.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleQuickPopulateStarter('balanced')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
            >
              Add Balanced ETF Core (SPY + BND + JPM)
            </button>
            <button
              type="button"
              onClick={() => handleQuickPopulateStarter('growth')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white cursor-pointer"
            >
              Add Tech Leaders (AAPL + NVDA + MSFT)
            </button>
          </div>
        </div>
      )}

      {/* Holdings Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Individual Holdings Composition
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePortfolio.isDemo ? 'DEMO DATA · ' : ''}Total Value{' '}
              <span className="font-mono tabular-nums font-semibold">
                {formatCurrency(summary.totalValue, currency)}
              </span>
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Total P&amp;L: {formatSignedCurrency(summary.totalPnl, currency)} (
            {formatPct(summary.totalPnlPct)})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/3">
                <th className="py-3 px-4 font-semibold">Asset</th>
                <th className="py-3 px-4 font-semibold">Sector</th>
                <th className="py-3 px-4 font-semibold text-right">Shares</th>
                <th className="py-3 px-4 font-semibold text-right">Avg Cost</th>
                <th className="py-3 px-4 font-semibold text-right">Ref Price</th>
                <th className="py-3 px-4 font-semibold text-right">Market Value</th>
                <th className="py-3 px-4 font-semibold text-right">Unrealized P&amp;L</th>
                <th className="py-3 px-4 font-semibold text-right">Weight</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/8 text-sm">
              {summary.holdingsWithMetrics.map((h) => {
                const isEditing = editingId === h.id;
                return (
                  <tr
                    key={h.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/4 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{h.ticker}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                        {h.name}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {h.sector}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="any"
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          className="w-20 rounded border border-cyan-400 bg-slate-900 px-2 py-1 text-xs text-right text-white"
                        />
                      ) : (
                        h.quantity
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="any"
                          value={editPurchasePrice}
                          onChange={(e) => setEditPurchasePrice(e.target.value)}
                          className="w-24 rounded border border-cyan-400 bg-slate-900 px-2 py-1 text-xs text-right text-white"
                        />
                      ) : (
                        formatCurrency(h.purchasePrice, currency)
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {formatCurrency(h.currentPrice, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(h.marketValue, currency)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        h.unrealizedPnl >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatSignedCurrency(h.unrealizedPnl, currency)} (
                      {formatPct(h.unrealizedPnlPct)})
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {h.weightPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEdit(h.id)}
                              aria-label="Save holding changes"
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel edit"
                              className="p-1.5 rounded-lg bg-slate-700 text-white hover:bg-slate-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditing(h)}
                              aria-label={`Edit ${h.ticker}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveHolding(h.id)}
                              aria-label={`Delete ${h.ticker}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {summary.holdingsWithMetrics.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No holdings in this portfolio yet. Use a Quick-Start suggestion or add a ticker
                    above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
