import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BrainCircuit,
  FileText,
  GitCompare,
  PlusCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMO_MARKET_ASSETS, SCENARIO_PRESETS } from '../../data/marketData';
import type {
  AppRoute,
  CurrencyCode,
  HypotheticalTrade,
  Portfolio,
  SimulationConfig,
  SimulationResult,
} from '../../types/finance';
import {
  formatCurrency,
  formatPct,
  formatSignedCurrency,
  runWhatIfSimulation,
} from '../../utils/calculations';

interface WhatIfSimulatorViewProps {
  portfolio: Portfolio;
  savedSimulations: SimulationConfig[];
  onSaveSimulation: (config: SimulationConfig) => void;
  onDeleteSimulation: (id: string) => void;
  onSelectActiveSimulationResult: (result: SimulationResult) => void;
  onGenerateReport: (result: SimulationResult) => void;
  onNavigate: (route: AppRoute) => void;
  currency: CurrencyCode;
  defaultBetaMode: boolean;
}

export const WhatIfSimulatorView: React.FC<WhatIfSimulatorViewProps> = ({
  portfolio,
  savedSimulations,
  onSaveSimulation,
  onDeleteSimulation,
  onSelectActiveSimulationResult,
  onGenerateReport,
  onNavigate,
  currency,
  defaultBetaMode,
}) => {
  const [scenarioName, setScenarioName] = useState('Bear Drawdown (-20%)');
  const [presetKey, setPresetKey] = useState('crash-20');
  const [marketShockPct, setMarketShockPct] = useState(-20);
  const [techSectorShockPct, setTechSectorShockPct] = useState(0);
  const [useBetaSensitivity, setUseBetaSensitivity] = useState(defaultBetaMode);
  const [tickerOverrides, setTickerOverrides] = useState<Record<string, number>>({});
  const [hypotheticalTrades, setHypotheticalTrades] = useState<HypotheticalTrade[]>([]);

  // Hypothetical trade builder inputs
  const [tradeAction, setTradeAction] = useState<'ADD' | 'REMOVE'>('ADD');
  const [tradeTicker, setTradeTicker] = useState('BND');
  const [tradeQty, setTradeQty] = useState('20');

  // Side-by-side comparison selection
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    savedSimulations.slice(0, 3).map((s) => s.id)
  );
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const activeConfig: SimulationConfig = useMemo(
    () => ({
      id: `live-${presetKey}`,
      name: scenarioName.trim() || 'Custom Stress Test',
      presetKey,
      marketShockPct,
      techSectorShockPct,
      useBetaSensitivity,
      tickerOverrides,
      hypotheticalTrades,
      createdAt: new Date().toISOString(),
    }),
    [
      scenarioName,
      presetKey,
      marketShockPct,
      techSectorShockPct,
      useBetaSensitivity,
      tickerOverrides,
      hypotheticalTrades,
    ]
  );

  const currentResult = useMemo(
    () => runWhatIfSimulation(portfolio, activeConfig),
    [portfolio, activeConfig]
  );

  const comparedResults = useMemo(() => {
    const selected = savedSimulations.filter((s) => compareIds.includes(s.id));
    return selected.map((cfg) => runWhatIfSimulation(portfolio, cfg));
  }, [portfolio, savedSimulations, compareIds]);

  const applyPreset = (key: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    setPresetKey(preset.key);
    setScenarioName(preset.label);
    setMarketShockPct(preset.marketShockPct);
    setTechSectorShockPct(preset.techSectorShockPct);
    setUseBetaSensitivity(preset.useBetaSensitivity);
  };

  const loadSavedScenario = (cfg: SimulationConfig) => {
    setPresetKey(cfg.presetKey);
    setScenarioName(cfg.name);
    setMarketShockPct(cfg.marketShockPct);
    setTechSectorShockPct(cfg.techSectorShockPct);
    setUseBetaSensitivity(cfg.useBetaSensitivity);
    setTickerOverrides(cfg.tickerOverrides || {});
    setHypotheticalTrades(cfg.hypotheticalTrades || []);
  };

  const handleResetControls = () => {
    setPresetKey('custom');
    setScenarioName('Custom What-If Scenario');
    setMarketShockPct(0);
    setTechSectorShockPct(0);
    setTickerOverrides({});
    setHypotheticalTrades([]);
  };

  const handleAddHypotheticalTrade = () => {
    const qty = Number(tradeQty);
    const ticker = tradeTicker.trim().toUpperCase();
    if (!ticker || !Number.isFinite(qty) || qty <= 0) return;

    const existingHolding = portfolio.holdings.find((h) => h.ticker === ticker);
    const refAsset = DEMO_MARKET_ASSETS.find((a) => a.ticker === ticker);
    const price = existingHolding?.currentPrice ?? refAsset?.price ?? 100;

    setHypotheticalTrades((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: tradeAction,
        ticker,
        quantity: qty,
        price,
      },
    ]);
  };

  const handleSaveCurrent = () => {
    const newId = `sim-${Date.now()}`;
    const saved: SimulationConfig = {
      ...activeConfig,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    onSaveSimulation(saved);
    setCompareIds((prev) => [newId, ...prev].slice(0, 4));
    setSaveNotice(`Saved "${saved.name}" to scenario history.`);
    setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleAskGemini = () => {
    onSelectActiveSimulationResult(currentResult);
    onNavigate('intelligence');
  };

  const handleCreateReport = () => {
    onSelectActiveSimulationResult(currentResult);
    onGenerateReport(currentResult);
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 4)
    );
  };

  return (
    <div className="space-y-6">
      {/* Hypothetical Disclosure Banner */}
      <div className="rounded-xl border border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-indigo-900 dark:text-indigo-200">
          <span className="font-semibold">HYPOTHETICAL SIMULATION ENGINE:</span> Stress tests model
          mathematical price shocks on{' '}
          <span className="font-semibold">{portfolio.name}</span>. Outputs are illustrative scenarios,
          not guaranteed market predictions.
        </p>
        <button
          type="button"
          onClick={handleAskGemini}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-500 text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrainCircuit className="w-3.5 h-3.5" />
          Interpret with Gemini AI
        </button>
      </div>

      {/* Preset Scenario Selector */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            One-Click Market & Sector Scenarios
          </h2>
          <button
            type="button"
            onClick={handleResetControls}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Sliders
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {SCENARIO_PRESETS.map((preset) => {
            const isSelected = presetKey === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset.key)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-500/15 dark:border-cyan-400'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 hover:bg-slate-100 dark:hover:bg-white/8'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {preset.category}
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      preset.marketShockPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {preset.marketShockPct >= 0 ? `+${preset.marketShockPct}%` : `${preset.marketShockPct}%`}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                  {preset.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls + Live Output Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Simulation Parameters */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Scenario Name
              </label>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => {
                  setScenarioName(e.target.value);
                  setPresetKey('custom');
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Broad Market Shock
                </span>
                <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-300 tabular-nums">
                  {marketShockPct > 0 ? `+${marketShockPct}%` : `${marketShockPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={60}
                step={1}
                value={marketShockPct}
                onChange={(e) => {
                  setMarketShockPct(Number(e.target.value));
                  setPresetKey('custom');
                }}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Additional Tech Sector Shock
                </span>
                <span className="font-mono font-semibold text-purple-600 dark:text-purple-300 tabular-nums">
                  {techSectorShockPct > 0 ? `+${techSectorShockPct}%` : `${techSectorShockPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-40}
                max={40}
                step={1}
                value={techSectorShockPct}
                onChange={(e) => {
                  setTechSectorShockPct(Number(e.target.value));
                  setPresetKey('custom');
                }}
                className="w-full accent-purple-500 cursor-pointer"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-white/10 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Beta-Weighted Sensitivity
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Scale market shock by each asset&apos;s historical beta
                </p>
              </div>
              <input
                type="checkbox"
                checked={useBetaSensitivity}
                onChange={(e) => setUseBetaSensitivity(e.target.checked)}
                className="h-4 w-4 accent-indigo-600 cursor-pointer"
              />
            </label>

            {/* Individual Stock Overrides */}
            <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Individual Stock Price Overrides (%)
              </p>
              {portfolio.holdings.map((h) => {
                const overrideVal = tickerOverrides[h.ticker] ?? 0;
                return (
                  <div key={h.id} className="flex items-center gap-3">
                    <span className="w-14 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {h.ticker}
                    </span>
                    <input
                      type="range"
                      min={-50}
                      max={60}
                      step={1}
                      value={overrideVal}
                      onChange={(e) =>
                        setTickerOverrides((prev) => ({
                          ...prev,
                          [h.ticker]: Number(e.target.value),
                        }))
                      }
                      className="flex-1 accent-indigo-500 cursor-pointer"
                    />
                    <span className="w-12 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {overrideVal > 0 ? `+${overrideVal}%` : `${overrideVal}%`}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Hypothetical Asset Add/Remove */}
            <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Hypothetical Rebalance (Add / Remove Shares)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={tradeAction}
                  onChange={(e) => setTradeAction(e.target.value as 'ADD' | 'REMOVE')}
                  className="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="ADD">Add</option>
                  <option value="REMOVE">Remove</option>
                </select>
                <select
                  value={tradeTicker}
                  onChange={(e) => setTradeTicker(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                >
                  {DEMO_MARKET_ASSETS.map((a) => (
                    <option key={a.ticker} value={a.ticker}>
                      {a.ticker} (${a.price})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={tradeQty}
                  onChange={(e) => setTradeQty(e.target.value)}
                  className="w-16 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddHypotheticalTrade}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Apply
                </button>
              </div>

              {hypotheticalTrades.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {hypotheticalTrades.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5"
                    >
                      <span className="font-mono">
                        {t.action} {t.quantity} {t.ticker} @ ${t.price}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setHypotheticalTrades((prev) => prev.filter((item) => item.id !== t.id))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveCurrent}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 text-white cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4" />
                Save Simulation
              </button>
              <button
                type="button"
                onClick={handleCreateReport}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white cursor-pointer"
              >
                <FileText className="w-4 h-4 text-cyan-500" />
                Decision Report
              </button>
            </div>
            {saveNotice && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {saveNotice}
              </p>
            )}
          </div>
        </div>

        {/* Right: Before/After Metrics & Charts */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Before Simulation</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {formatCurrency(currentResult.beforeValue, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated After Value
              </p>
              <p className="font-mono text-xl font-bold text-cyan-600 dark:text-cyan-300 tabular-nums mt-1">
                {formatCurrency(currentResult.afterValue, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Simulated Net Impact</p>
              <p
                className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                  currentResult.netDelta >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatSignedCurrency(currentResult.netDelta, currency)} ({formatPct(currentResult.netDeltaPct)})
              </p>
            </div>
          </div>

          {/* Before vs After Per-Asset Bar Chart */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1">
              Before vs. Simulated Position Values
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Asset-level sensitivity under &ldquo;{currentResult.config.name}&rdquo;
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentResult.assetImpacts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="ticker" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${Math.round(v)}`}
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
                  <Bar dataKey="beforeValue" name="Before" fill="#6366F1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="afterValue" name="Simulated" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Trajectory Comparison */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
              6-Month Illustrative Horizon Path (Baseline vs. Shocked Twin)
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={currentResult.projectionCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    domain={['auto', 'auto']}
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
                  <Area
                    type="monotone"
                    dataKey="baseline"
                    name="Baseline Path"
                    stroke="#8B5CF6"
                    fill="#8B5CF6"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="simulated"
                    name="Simulated Path"
                    stroke="#06B6D4"
                    fill="#06B6D4"
                    fillOpacity={0.22}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Individual Asset Impact Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Individual Asset Impact Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/3">
                <th className="py-3 px-4 font-semibold">Ticker</th>
                <th className="py-3 px-4 font-semibold">Sector</th>
                <th className="py-3 px-4 font-semibold text-right">Applied Shock</th>
                <th className="py-3 px-4 font-semibold text-right">Before Value</th>
                <th className="py-3 px-4 font-semibold text-right">Simulated Value</th>
                <th className="py-3 px-4 font-semibold text-right">Dollar Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/8 text-sm">
              {currentResult.assetImpacts.map((imp) => (
                <tr key={imp.ticker} className="hover:bg-slate-50 dark:hover:bg-white/4">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                    {imp.ticker}{' '}
                    {imp.status !== 'existing' && (
                      <span className="text-[11px] font-normal text-cyan-600 dark:text-cyan-300">
                        ({imp.status})
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {imp.sector}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatPct(imp.appliedShockPct)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatCurrency(imp.beforeValue, currency)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                    {formatCurrency(imp.afterValue, currency)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                      imp.deltaValue >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedCurrency(imp.deltaValue, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scenario History & Side-by-Side Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Saved Scenario History
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Click to load into the simulator or check boxes to compare side-by-side
          </p>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {savedSimulations.map((cfg) => {
              const checked = compareIds.includes(cfg.id);
              return (
                <div
                  key={cfg.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCompareId(cfg.id)}
                      aria-label={`Compare ${cfg.name}`}
                      className="h-4 w-4 accent-cyan-500 cursor-pointer shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => loadSavedScenario(cfg)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {cfg.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        Mkt {cfg.marketShockPct}% · Tech {cfg.techSectorShockPct}%
                      </p>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteSimulation(cfg.id)}
                    aria-label={`Delete ${cfg.name}`}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <div className="flex items-center gap-2 mb-1">
            <GitCompare className="w-4 h-4 text-cyan-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Side-by-Side Scenario Comparison
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing {comparedResults.length} selected scenarios on {portfolio.name}
          </p>

          {comparedResults.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Select up to 4 scenarios from Saved Scenario History to compare side-by-side.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {comparedResults.map((res) => (
                <div
                  key={res.config.id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-4"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {res.config.name}
                  </p>
                  <p className="font-mono text-lg font-bold text-cyan-600 dark:text-cyan-300 tabular-nums mt-1.5">
                    {formatCurrency(res.afterValue, currency)}
                  </p>
                  <p
                    className={`font-mono text-xs font-semibold tabular-nums mt-0.5 ${
                      res.netDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedCurrency(res.netDelta, currency)} ({formatPct(res.netDeltaPct)})
                  </p>
                  <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Largest driver: {res.assetImpacts[0]?.ticker ?? '—'}{' '}
                    {res.assetImpacts[0] ? formatSignedCurrency(res.assetImpacts[0].deltaValue, currency) : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
