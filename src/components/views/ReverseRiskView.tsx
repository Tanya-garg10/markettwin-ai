import React, { useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, CurrencyCode, Portfolio } from '../../types/finance';
import {
  calculateReverseRisk,
  formatCurrency,
  formatPct,
} from '../../utils/calculations';

interface ReverseRiskViewProps {
  portfolio: Portfolio;
  currency: CurrencyCode;
  onNavigate: (route: AppRoute) => void;
}

export const ReverseRiskView: React.FC<ReverseRiskViewProps> = ({
  portfolio,
  currency,
  onNavigate,
}) => {
  const [maxLossPct, setMaxLossPct] = useState<number>(15);

  const analysis = useMemo(
    () => calculateReverseRisk(portfolio, maxLossPct),
    [portfolio, maxLossPct]
  );

  if (portfolio.holdings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120] p-10 text-center max-w-2xl mx-auto">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          No Holdings for Reverse Risk Analysis
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Add positions in Portfolio Twin to compute exact single-stock and market drawdown
          thresholds.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('portfolio')}
          className="mt-5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white cursor-pointer"
        >
          Open Portfolio Twin
        </button>
      </div>
    );
  }

  const singleAssetChartData = analysis.singleAssetTriggers.map((t) => ({
    ticker: t.ticker,
    requiredDropAbs: Math.abs(t.requiredAssetDropPct),
    feasible: t.feasibleSingleStockMove,
  }));

  return (
    <div className="space-y-6">
      {/* Input Control Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Reverse Risk Simulator — Loss Threshold Solver
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Define your maximum acceptable hypothetical loss to inspect which market or
                single-asset drops would reach that threshold.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-amber-600 dark:text-amber-300">
            ANALYTICAL THRESHOLD · NOT A FORECAST
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Maximum Acceptable Hypothetical Loss (%)
              </span>
              <span className="font-mono text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                -{analysis.targetMaxLossPct}% ({formatCurrency(analysis.targetMaxLossUsd, currency)})
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={60}
              step={1}
              value={maxLossPct}
              onChange={(e) => setMaxLossPct(Number(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer"
            />
            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 20, 30].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMaxLossPct(preset)}
                  className={`px-3 py-1 text-xs font-mono font-semibold rounded-lg border cursor-pointer ${
                    maxLossPct === preset
                      ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  -{preset}% Limit
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Implied Broad Market Drop
              </p>
              <p className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-300 tabular-nums mt-1">
                {formatPct(analysis.impliedBroadMarketDropPct)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Broad index decline needed to trigger -{analysis.targetMaxLossPct}% loss given your
                portfolio beta.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Floor Portfolio Value at Limit
              </p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {formatCurrency(analysis.baselineValue - analysis.targetMaxLossUsd, currency)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Starting from {formatCurrency(analysis.baselineValue, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Single-Asset Trigger Chart & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Isolated Single-Asset Drop Required to Hit Limit
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Assuming all other holdings remain unchanged (smaller weights require larger drops;
            capped at 100%)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={singleAssetChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="ticker" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  domain={[0, 100]}
                  tickFormatter={(v: number) => `-${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(value: unknown) => [`-${Number(value).toFixed(1)}% drop`]}
                />
                <Bar
                  dataKey="requiredDropAbs"
                  name="Required Drop %"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Single-Asset Sensitivity Thresholds
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/3">
                  <th className="py-3 px-4 font-semibold">Holding</th>
                  <th className="py-3 px-4 font-semibold text-right">Weight</th>
                  <th className="py-3 px-4 font-semibold text-right">Required Move</th>
                  <th className="py-3 px-4 font-semibold text-right">Feasibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/8 text-xs">
                {analysis.singleAssetTriggers.map((trig) => (
                  <tr key={trig.ticker}>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {trig.ticker}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {trig.weightPct}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      {trig.requiredAssetDropPct}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      {trig.feasibleSingleStockMove ? (
                        <span className="text-amber-600 dark:text-amber-300 font-medium">
                          Reachable Alone
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Requires Multi-Asset Drop
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Multi-Factor Scenario Combinations */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Multi-Factor Scenario Combinations Approaching Limit
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Joint market + sector shocks showing how losses compound across correlated holdings
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Fine-Tune in Simulator
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {analysis.combinationPaths.map((combo) => (
            <div
              key={combo.label}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-4"
            >
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {combo.label}
              </p>
              <p className="font-mono text-xs text-cyan-600 dark:text-cyan-300 mt-1 tabular-nums">
                Market {combo.marketShockPct}% · Tech {combo.techShockPct}%
              </p>
              <p className="font-mono text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-2">
                -{formatCurrency(combo.estimatedLossUsd, currency)} (-{combo.estimatedLossPct}%)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {combo.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <span>{analysis.disclaimer}</span>
        </div>
      </div>
    </div>
  );
};
