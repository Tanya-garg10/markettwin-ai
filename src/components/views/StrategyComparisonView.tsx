import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { STRATEGY_PRESETS } from '../../data/marketData';
import type { CurrencyCode, Portfolio } from '../../types/finance';
import {
  calculatePortfolioSummary,
  evaluateStrategyUnderShock,
  formatCurrency,
  formatPct,
  runWhatIfSimulation,
} from '../../utils/calculations';

interface StrategyComparisonViewProps {
  portfolio: Portfolio;
  currency: CurrencyCode;
}

const COMPARE_SCENARIOS = [
  { id: 'bear-20', label: 'Bear Drawdown (-20%)', shockPct: -20 },
  { id: 'mild-10', label: 'Market Pullback (-10%)', shockPct: -10 },
  { id: 'bull-20', label: 'Bull Breakout (+20%)', shockPct: 20 },
];

export const StrategyComparisonView: React.FC<StrategyComparisonViewProps> = ({
  portfolio,
  currency,
}) => {
  const [selectedShockPct, setSelectedShockPct] = useState<number>(-20);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>(STRATEGY_PRESETS[0].id);

  const summary = useMemo(() => calculatePortfolioSummary(portfolio), [portfolio]);
  const capital = summary.totalValue > 0 ? summary.totalValue : 10000;

  const userSim = useMemo(
    () =>
      runWhatIfSimulation(portfolio, {
        id: 'strat-user',
        name: 'Current Portfolio',
        presetKey: 'custom',
        marketShockPct: selectedShockPct,
        techSectorShockPct: 0,
        useBetaSensitivity: true,
        tickerOverrides: {},
        hypotheticalTrades: [],
        createdAt: new Date().toISOString(),
      }),
    [portfolio, selectedShockPct]
  );

  const comparisonRows = useMemo(() => {
    const userRow = {
      id: 'current-user',
      name: `${portfolio.name} (Current)`,
      riskProfile: summary.riskTier,
      weightedBeta: summary.weightedBeta,
      riskScore: summary.riskScore,
      projectedValue: userSim.afterValue,
      deltaPct: userSim.netDeltaPct,
      tradeOffSummary: `Concentrated ${summary.concentrationLabel.toLowerCase()} around ${summary.topHoldingTicker}.`,
    };

    const presetRows = STRATEGY_PRESETS.map((st) => {
      const ev = evaluateStrategyUnderShock(st, capital, selectedShockPct, true);
      return {
        id: st.id,
        name: st.name,
        riskProfile: st.riskProfile,
        weightedBeta: ev.weightedBeta,
        riskScore: ev.riskScore,
        projectedValue: ev.projectedValue,
        deltaPct: ev.deltaPct,
        tradeOffSummary: st.tradeOffSummary,
      };
    });

    return [userRow, ...presetRows];
  }, [portfolio.name, summary, userSim, capital, selectedShockPct]);

  const activePreset =
    STRATEGY_PRESETS.find((s) => s.id === selectedStrategyId) ?? STRATEGY_PRESETS[0];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Hypothetical Strategy Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Evaluated on identical capital (<span className="font-mono tabular-nums">{formatCurrency(capital, currency)}</span>) under identical beta-weighted shocks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
          {COMPARE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedShockPct(sc.shockPct)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                selectedShockPct === sc.shockPct
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
          Simulated Portfolio Value & Risk Score Comparison
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Shock applied: <span className="font-mono">{selectedShockPct}%</span> broad market move (beta-weighted)
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
              <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(value: unknown, name: unknown) => [
                  String(name) === 'Projected Value'
                    ? formatCurrency(Number(value), currency)
                    : String(value),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="projectedValue"
                name="Projected Value"
                fill="#06B6D4"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Strategy Matrix Table + Selected Allocation Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Risk, Return & Trade-Off Matrix
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/3">
                  <th className="py-3 px-4 font-semibold">Strategy</th>
                  <th className="py-3 px-4 font-semibold text-right">Beta</th>
                  <th className="py-3 px-4 font-semibold text-right">Risk Score</th>
                  <th className="py-3 px-4 font-semibold text-right">Simulated Value</th>
                  <th className="py-3 px-4 font-semibold text-right">Delta %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/8 text-sm">
                {comparisonRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      if (row.id !== 'current-user') setSelectedStrategyId(row.id);
                    }}
                    className={`hover:bg-slate-50 dark:hover:bg-white/4 ${
                      row.id !== 'current-user' ? 'cursor-pointer' : ''
                    } ${selectedStrategyId === row.id ? 'bg-indigo-50/70 dark:bg-indigo-500/10' : ''}`}
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white text-xs">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.tradeOffSummary}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {row.weightedBeta}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {row.riskScore}/100
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatCurrency(row.projectedValue, currency)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                        row.deltaPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatPct(row.deltaPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <p className="text-xs text-indigo-600 dark:text-cyan-300 font-semibold">
            Allocation Blueprint · {activePreset.riskProfile}
          </p>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
            {activePreset.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            {activePreset.description}
          </p>

          <div className="mt-4 space-y-3">
            {activePreset.allocations.map((alloc) => (
              <div key={alloc.ticker}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {alloc.ticker} · {alloc.sector}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {alloc.weightPct}% (Beta {alloc.beta})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400"
                    style={{ width: `${alloc.weightPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">Trade-off:</span> {activePreset.tradeOffSummary}
          </p>
        </div>
      </div>
    </div>
  );
};
