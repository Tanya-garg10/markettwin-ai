import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  FileText,
  FlaskConical,
  Play,
  Plus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SCENARIO_PRESETS } from '../../data/marketData';
import type {
  AppRoute,
  CurrencyCode,
  Portfolio,
  SimulationConfig,
  SimulationResult,
} from '../../types/finance';
import {
  formatCurrency,
  formatPct,
  formatSignedCurrency,
  runStressTestBatch,
} from '../../utils/calculations';

interface StressTestLabViewProps {
  portfolio: Portfolio;
  currency: CurrencyCode;
  onGenerateReport: (simulation: SimulationResult) => void;
  onSendToAI: (simulation: SimulationResult) => void;
  onNavigate: (route: AppRoute) => void;
  onLogActivity: (title: string, detail: string) => void;
}

const DEFAULT_LAB_KEYS = ['crash-20', 'crash-30', 'tech-decline', 'bull-20', 'recovery-18'];

export const StressTestLabView: React.FC<StressTestLabViewProps> = ({
  portfolio,
  currency,
  onGenerateReport,
  onSendToAI,
  onNavigate,
  onLogActivity,
}) => {
  const [selectedPresetKeys, setSelectedPresetKeys] = useState<string[]>(DEFAULT_LAB_KEYS);
  const [customScenarios, setCustomScenarios] = useState<SimulationConfig[]>([]);
  const [customName, setCustomName] = useState('Stagflation Shock (-15% / Tech -10%)');
  const [customMarket, setCustomMarket] = useState(-15);
  const [customTech, setCustomTech] = useState(-10);
  const [lastRunStamp, setLastRunStamp] = useState<string | null>(null);

  const activeConfigs: SimulationConfig[] = useMemo(() => {
    const presetConfigs: SimulationConfig[] = SCENARIO_PRESETS.filter((p) =>
      selectedPresetKeys.includes(p.key)
    ).map((p) => ({
      id: `lab-${p.key}`,
      name: p.label,
      presetKey: p.key,
      marketShockPct: p.marketShockPct,
      techSectorShockPct: p.techSectorShockPct,
      useBetaSensitivity: p.useBetaSensitivity,
      tickerOverrides: {},
      hypotheticalTrades: [],
      createdAt: new Date().toISOString(),
    }));
    return [...presetConfigs, ...customScenarios];
  }, [selectedPresetKeys, customScenarios]);

  const batchResult = useMemo(
    () => runStressTestBatch(portfolio, activeConfigs),
    [portfolio, activeConfigs]
  );

  const togglePreset = (key: string) => {
    setSelectedPresetKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleAddCustomScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customName.trim() || `Custom (${customMarket}% / Tech ${customTech}%)`;
    const cfg: SimulationConfig = {
      id: `lab-custom-${Date.now()}`,
      name: label,
      presetKey: 'custom',
      marketShockPct: customMarket,
      techSectorShockPct: customTech,
      useBetaSensitivity: true,
      tickerOverrides: {},
      hypotheticalTrades: [],
      createdAt: new Date().toISOString(),
    };
    setCustomScenarios((prev) => [...prev, cfg]);
  };

  const handleExecuteBatch = () => {
    const stamp = new Date().toLocaleTimeString();
    setLastRunStamp(stamp);
    onLogActivity(
      `Executed Stress Test Lab (${batchResult.scenarios.length} scenarios)`,
      batchResult.worstCase
        ? `Worst-case: ${batchResult.worstCase.config.name} (${formatPct(batchResult.worstCase.netDeltaPct)}).`
        : 'Batch evaluated.'
    );
  };

  const chartData = batchResult.scenarios.map((sc) => ({
    name: sc.config.name.replace(/\s*\([^)]*\)/, ''),
    fullName: sc.config.name,
    afterValue: sc.afterValue,
    netDelta: sc.netDelta,
    netDeltaPct: sc.netDeltaPct,
  }));

  if (portfolio.holdings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120] p-10 text-center max-w-2xl mx-auto">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Add Holdings to Run Stress Test Lab
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Your active portfolio twin has no positions yet. Add stocks or ETFs first.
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

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <FlaskConical className="w-6 h-6 text-purple-500 dark:text-purple-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Stress Test Lab — Multi-Scenario Engine
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Simultaneously benchmark {portfolio.name} across crashes, tech drawdowns, rallies, and
              recoveries. All outputs are hypothetical simulations, not forecasts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExecuteBatch}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:brightness-110 text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          Run Stress Batch ({activeConfigs.length})
        </button>
      </div>

      {lastRunStamp && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          Batch stress evaluation recorded at {lastRunStamp} across {batchResult.scenarios.length}{' '}
          hypothetical scenarios.
        </div>
      )}

      {/* Scenario Multi-Select & Custom Scenario Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Select Scenarios to Run Simultaneously
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SCENARIO_PRESETS.map((p) => {
              const active = selectedPresetKeys.includes(p.key);
              return (
                <label
                  key={p.key}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    active
                      ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-500/15 dark:border-cyan-400'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => togglePreset(p.key)}
                    className="mt-0.5 h-4 w-4 accent-cyan-500 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {p.label}
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          p.marketShockPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {p.marketShockPct > 0 ? `+${p.marketShockPct}%` : `${p.marketShockPct}%`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleAddCustomScenario}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 space-y-3.5"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Add Custom Scenario to Batch
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Scenario Label
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Market Shock %
              </label>
              <input
                type="number"
                min={-60}
                max={60}
                value={customMarket}
                onChange={(e) => setCustomMarket(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tech Overlay %
              </label>
              <input
                type="number"
                min={-50}
                max={50}
                value={customTech}
                onChange={(e) => setCustomTech(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Include in Stress Comparison
          </button>
        </form>
      </div>

      {/* Worst-Case Highlight & Loss Contributors */}
      {batchResult.worstCase && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-rose-500/30 bg-rose-500/8 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Worst-Case Hypothetical Scenario
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-2">
                {batchResult.worstCase.config.name}
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-4 py-3 border-y border-rose-500/20">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Simulated Value</p>
                  <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {formatCurrency(batchResult.worstCase.afterValue, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Worst Drawdown</p>
                  <p className="font-mono text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                    {formatSignedCurrency(batchResult.worstCase.netDelta, currency)} (
                    {formatPct(batchResult.worstCase.netDeltaPct)})
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onGenerateReport(batchResult.worstCase!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Generate Decision Report
              </button>
              <button
                type="button"
                onClick={() => onSendToAI(batchResult.worstCase!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                Ask AI About Worst Case
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Primary Loss Contributors (Worst-Case Breakdown)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Share of total simulated dollar loss driven by each holding under{' '}
              {batchResult.worstCase.config.name}
            </p>

            <div className="space-y-3">
              {batchResult.topLossContributors.map((item) => (
                <div key={item.ticker}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.ticker} · <span className="font-normal text-slate-500 dark:text-slate-400">{item.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {formatSignedCurrency(item.worstDeltaUsd, currency)} ({item.shareOfWorstLossPct}% of loss)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500"
                      style={{ width: `${Math.min(100, item.shareOfWorstLossPct)}%` }}
                    />
                  </div>
                </div>
              ))}
              {batchResult.topLossContributors.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  None of the selected scenarios produced a net position loss.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Scenario Outcome Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Simultaneous Scenario Outcome Comparison
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Baseline value <span className="font-mono">{formatCurrency(batchResult.baselineValue, currency)}</span> vs simulated outcomes
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            HYPOTHETICAL · NOT A PREDICTION
          </span>
        </div>

        {chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Select at least one scenario above to view outcomes.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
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
                  formatter={(value: unknown) => [formatCurrency(Number(value), currency)]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="afterValue" name="Simulated Value" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.netDelta >= 0 ? '#10B981' : '#F43F5E'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <p className="font-semibold text-slate-700 dark:text-slate-300">Modeling Assumptions:</p>
          {batchResult.assumptions.map((a, idx) => (
            <p key={idx}>• {a}</p>
          ))}
        </div>
      </div>
    </div>
  );
};
