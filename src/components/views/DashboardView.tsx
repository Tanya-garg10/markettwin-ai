import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Clock,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMO_MARKET_ASSETS } from '../../data/marketData';
import { analyzePortfolioWithAI } from '../../services/apiClient';
import type {
  ActivityEvent,
  AIAnalysisResponse,
  AppRoute,
  CurrencyCode,
  Portfolio,
  SimulationConfig,
} from '../../types/finance';
import {
  buildPortfolioHistorySeries,
  calculatePortfolioHealth,
  calculatePortfolioSummary,
  formatCurrency,
  formatPct,
  formatSignedCurrency,
  runWhatIfSimulation,
} from '../../utils/calculations';
import { InfoTooltip } from '../InfoTooltip';
import { PortfolioHealthPanel } from '../PortfolioHealthPanel';

interface DashboardViewProps {
  portfolio: Portfolio;
  savedSimulations: SimulationConfig[];
  activityTimeline: ActivityEvent[];
  currency: CurrencyCode;
  onNavigate: (route: AppRoute) => void;
  latestAiAnalysis: AIAnalysisResponse | null;
  onSaveAiAnalysis: (analysis: AIAnalysisResponse) => void;
}

const CHART_COLORS = ['#6366F1', '#06B6D4', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  portfolio,
  savedSimulations,
  activityTimeline,
  currency,
  onNavigate,
  latestAiAnalysis,
  onSaveAiAnalysis,
}) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const summary = useMemo(() => calculatePortfolioSummary(portfolio), [portfolio]);
  const health = useMemo(() => calculatePortfolioHealth(portfolio), [portfolio]);
  const historySeries = useMemo(() => buildPortfolioHistorySeries(portfolio), [portfolio]);

  const recentSimulationResults = useMemo(
    () => savedSimulations.slice(0, 3).map((cfg) => runWhatIfSimulation(portfolio, cfg)),
    [portfolio, savedSimulations]
  );

  const primarySim = recentSimulationResults[0] ?? null;

  const handleGenerateInsight = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await analyzePortfolioWithAI({
        portfolioName: portfolio.name,
        isDemoData: portfolio.isDemo,
        summary,
        health,
        simulation: primarySim,
      });
      onSaveAiAnalysis(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI insights.');
    } finally {
      setAiLoading(false);
    }
  };

  if (summary.holdingsWithMetrics.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120] p-10 text-center max-w-2xl mx-auto">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          This Portfolio Twin Has No Holdings Yet
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          Add stocks or ETFs with ticker, share quantity, and purchase price—or pick a quick-start
          allocation inside Portfolio Twin—to activate live valuation, health scoring, and What-If
          stress simulations.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('portfolio')}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-indigo-600 hover:bg-indigo-500 cursor-pointer"
        >
          Add First Holding
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Portfolio Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-white/10">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {portfolio.isDemo ? 'DEMO DATA · Illustrative Valuation' : 'USER PORTFOLIO'} ·{' '}
            {summary.holdingsWithMetrics.length} positions · Updated{' '}
            {new Date(portfolio.updatedAt).toLocaleDateString()}
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {portfolio.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('portfolio')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            Edit Holdings
          </button>
          <button
            type="button"
            onClick={() => onNavigate('stress-lab')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-200 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Stress Lab
          </button>
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Stress-Test Twin
          </button>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total Portfolio Value
            <InfoTooltip
              term="Cost Basis vs. Market Value"
              explanation="Market value sums shares × current reference price. Cost basis sums shares × original purchase price."
            />
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1.5">
            {formatCurrency(summary.totalValue, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            Cost Basis {formatCurrency(summary.totalCostBasis, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Unrealized Gain / Loss</p>
          <div className="flex items-center gap-2 mt-1.5">
            {summary.totalPnl >= 0 ? (
              <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <TrendingDown className="w-5 h-5 text-rose-500 shrink-0" />
            )}
            <p
              className={`font-mono text-2xl font-bold tabular-nums ${
                summary.totalPnl >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatSignedCurrency(summary.totalPnl, currency)}
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            Return {formatPct(summary.totalPnlPct)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Latest Stress Scenario Impact
          </p>
          <p
            className={`font-mono text-2xl font-bold tabular-nums mt-1.5 ${
              primarySim && primarySim.netDelta >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {primarySim ? formatSignedCurrency(primarySim.netDelta, currency) : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 truncate">
            {primarySim
              ? `${primarySim.config.name} (${formatPct(primarySim.netDeltaPct)})`
              : 'Run a simulation'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Weighted Beta &amp; HHI
            <InfoTooltip
              term="Portfolio Beta & HHI"
              explanation="Beta > 1.0 amplifies broad market swings. HHI (Herfindahl-Hirschman Index) above 2,500 indicates high concentration."
            />
          </p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              β {summary.weightedBeta}
            </p>
            <span className="text-xs font-semibold text-indigo-600 dark:text-cyan-300">
              {summary.riskTier}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            HHI {summary.hhiIndex} · {summary.concentrationLabel}
          </p>
        </div>
      </div>

      {/* Portfolio Health Score (0-100) */}
      <PortfolioHealthPanel
        health={health}
        portfolioName={portfolio.name}
        isDemo={portfolio.isDemo}
        onNavigate={onNavigate}
      />

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 30D Portfolio Value Trajectory */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                30-Day Portfolio Twin Value Curve
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {portfolio.isDemo ? 'DEMO DATA · ' : ''}Reconstructed from constituent 30-day series
                vs cost basis
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Top Position: {summary.topHoldingTicker} ({summary.topHoldingWeightPct}%)
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashValGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366F1" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis
                  dataKey="day"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={22}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  width={68}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `$${v.toLocaleString()}`}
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
                  dataKey="portfolioValue"
                  name="Portfolio Value"
                  stroke="#06B6D4"
                  strokeWidth={2.5}
                  fill="url(#dashValGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="costBasis"
                  name="Cost Basis"
                  stroke="#8B5CF6"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Portfolio Allocation Donut */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Asset Allocation
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Risk contribution vs portfolio weight
            </p>
          </div>

          <div className="h-48 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.holdingsWithMetrics}
                  dataKey="marketValue"
                  nameKey="ticker"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {summary.holdingsWithMetrics.map((entry, idx) => (
                    <Cell key={entry.id} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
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
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 border-t border-slate-200 dark:border-white/10 pt-3">
            {summary.holdingsWithMetrics.slice(0, 5).map((h, idx) => (
              <div key={h.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="font-semibold text-slate-900 dark:text-white">{h.ticker}</span>
                  <span className="text-slate-500 dark:text-slate-400 truncate max-w-[95px]">
                    Risk {h.riskContributionPct}%
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {h.weightPct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Insights + Activity Timeline Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Gemini AI Portfolio Insight Card */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <BrainCircuit className="w-5 h-5 text-purple-500 dark:text-purple-400" />
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    AI Portfolio Intelligence Brief
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Powered by server-side Gemini API using your holdings &amp; health score
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateInsight}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
                {aiLoading ? 'Analyzing...' : latestAiAnalysis ? 'Refresh Brief' : 'Generate AI Brief'}
              </button>
            </div>

            {aiError && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <div>
                  <p className="font-semibold">AI Analysis Unavailable</p>
                  <p className="mt-0.5">{aiError}</p>
                </div>
              </div>
            )}

            {latestAiAnalysis ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {latestAiAnalysis.executiveSummary}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {latestAiAnalysis.riskObservations.slice(0, 3).map((obs, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-indigo-500 dark:text-cyan-400 font-semibold">
                        0{idx + 1}.
                      </span>
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-white/10">
                  {latestAiAnalysis.importantLimitations}
                </p>
              </div>
            ) : (
              <div className="mt-5 py-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-white/15">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No AI brief generated for this session yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Click &ldquo;Generate AI Brief&rdquo; or open Ask Your Portfolio AI to interrogate
                  your holdings conversationally.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex justify-between items-center">
            <button
              type="button"
              onClick={() => onNavigate('reverse-risk')}
              className="text-xs font-semibold text-amber-600 dark:text-amber-300 hover:underline cursor-pointer"
            >
              Reverse Risk Solver →
            </button>
            <button
              type="button"
              onClick={() => onNavigate('intelligence')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline cursor-pointer"
            >
              Ask Your Portfolio AI
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-500" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Recent Activity Timeline
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {activityTimeline.length} events
              </span>
            </div>

            <div className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1">
              {activityTimeline.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {act.title}
                    </p>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {new Date(act.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {act.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400">
            Session actions persist automatically in local storage.
          </p>
        </div>
      </div>

      {/* Asset Performance Cards & Market Overview Strip */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active Holdings Performance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {portfolio.isDemo ? 'DEMO DATA · ' : ''}Individual twin position metrics &amp; risk share
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className="text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            Market Explorer →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summary.holdingsWithMetrics.map((h) => (
            <div
              key={h.id}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {h.ticker}
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {h.weightPct.toFixed(1)}% wt · {h.riskContributionPct}% risk
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {h.name} · {h.quantity} sh
              </p>
              <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/10 flex items-baseline justify-between">
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(h.marketValue, currency)}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    h.unrealizedPnl >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(h.unrealizedPnlPct)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Market Overview Strip */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Reference Market Overview (DEMO DATA)
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Snapshot 2026-11-28 · Connect True Markets Gateway for live quotes
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {DEMO_MARKET_ASSETS.slice(0, 6).map((asset) => (
              <div
                key={asset.ticker}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{asset.ticker}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      asset.change24hPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatPct(asset.change24hPct)}
                  </span>
                </div>
                <p className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100 tabular-nums mt-1">
                  {formatCurrency(asset.price, currency)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
