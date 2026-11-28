import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { INITIAL_DEMO_PORTFOLIOS } from '../data/marketData';
import type { AppRoute, CurrencyCode } from '../types/finance';
import {
  calculatePortfolioSummary,
  formatCurrency,
  formatPct,
  runWhatIfSimulation,
} from '../utils/calculations';
import { BrandLogo } from './BrandLogo';

interface LandingPageProps {
  onEnterApp: (route: AppRoute) => void;
  onOpenAuth: () => void;
  currency: CurrencyCode;
}

const PREVIEW_SCENARIOS = [
  { id: 'base', label: 'Current Twin', marketShockPct: 0, techSectorShockPct: 0 },
  { id: 'crash-20', label: 'Crash -20%', marketShockPct: -20, techSectorShockPct: 0 },
  { id: 'tech-rally', label: 'AI Rally +25%', marketShockPct: 15, techSectorShockPct: 12 },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterApp,
  onOpenAuth,
  currency,
}) => {
  const [previewScenarioId, setPreviewScenarioId] = useState<string>('crash-20');

  const demoPortfolio = INITIAL_DEMO_PORTFOLIOS[0];
  const demoSummary = useMemo(() => calculatePortfolioSummary(demoPortfolio), [demoPortfolio]);

  const activePreview = useMemo(() => {
    const chosen =
      PREVIEW_SCENARIOS.find((s) => s.id === previewScenarioId) ?? PREVIEW_SCENARIOS[1];
    return runWhatIfSimulation(demoPortfolio, {
      id: `preview-${chosen.id}`,
      name: chosen.label,
      presetKey: chosen.id,
      marketShockPct: chosen.marketShockPct,
      techSectorShockPct: chosen.techSectorShockPct,
      useBetaSensitivity: true,
      tickerOverrides: {},
      hypotheticalTrades: [],
      createdAt: '2026-11-28T00:00:00Z',
    });
  }, [demoPortfolio, previewScenarioId]);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 relative overflow-x-hidden">
      {/* Subtle animated ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-ambient-drift absolute -top-40 -left-24 h-[520px] w-[520px] rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="animate-ambient-drift absolute top-1/3 -right-32 h-[460px] w-[460px] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-purple-600/10 blur-[130px]" />
      </div>

      {/* Top Bar Contract: 3 zones, gap-8, single-line controls */}
      <header className="relative z-20 border-b border-white/10 bg-[#060913]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a href="#top" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg">
            <BrandLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#platform" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#intelligence" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              AI Intelligence
            </a>
            <a href="#gateway" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              True Markets
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Explore Demo
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10">
        {/* Hero Split Section */}
        <section className="mx-auto max-w-7xl px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium tracking-wide text-cyan-300 mb-4">
                Simulate the Market. Master Your Decisions.
              </p>

              <h1
                className="font-display font-extrabold tracking-tight text-white leading-[1.08] mb-6"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
              >
                Your Portfolio. Your Digital Twin.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                Build an interactive digital twin of your holdings, stress-test crashes and sector
                rotations with mathematical transparency, and uncover concentration risks with
                Gemini-powered portfolio intelligence before risking capital.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-6">
                <button
                  type="button"
                  onClick={() => onEnterApp('dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-indigo-950/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  Explore Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterApp('simulator')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-100 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
                  Run a Simulation
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                <span>$10,000 Illustrative Demo Ready</span>
                <span aria-hidden="true">·</span>
                <span>No Registration Required</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer"
                >
                  Sign In / Firebase Status
                </button>
              </div>
            </div>

            {/* Interactive Animated Dashboard Preview */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="flex-1 rounded-2xl border border-white/10 bg-[#0B1120]/80 backdrop-blur-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                    <div>
                      <p className="text-xs text-slate-400">
                        DEMO DATA · Illustrative Twin Preview
                      </p>
                      <h2 className="font-display text-lg font-semibold text-white mt-0.5">
                        Flagship Twin ($10K Cost Basis)
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-white/10">
                      {PREVIEW_SCENARIOS.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setPreviewScenarioId(sc.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            previewScenarioId === sc.id
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Preview KPI Strip */}
                  <div className="grid grid-cols-3 gap-4 py-4 border-b border-white/10">
                    <div>
                      <p className="text-xs text-slate-400">Current Twin Value</p>
                      <p className="font-mono text-lg sm:text-xl font-semibold text-white tabular-nums mt-0.5">
                        {formatCurrency(demoSummary.totalValue, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Simulated Outcome</p>
                      <p className="font-mono text-lg sm:text-xl font-semibold text-cyan-300 tabular-nums mt-0.5">
                        {formatCurrency(activePreview.afterValue, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Hypothetical Delta</p>
                      <p
                        className={`font-mono text-lg sm:text-xl font-semibold tabular-nums mt-0.5 ${
                          activePreview.netDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatPct(activePreview.netDeltaPct)}
                      </p>
                    </div>
                  </div>

                  {/* Live Recharts Trajectory */}
                  <div className="h-56 w-full pt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={activePreview.projectionCurve}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="heroSimGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="#06B6D4" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="heroBaseGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.22} />
                            <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                        <XAxis
                          dataKey="month"
                          stroke="#94A3B8"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#94A3B8"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          width={64}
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
                          formatter={(value: unknown) => [
                            formatCurrency(Number(value), currency),
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="baseline"
                          name="Baseline Trajectory"
                          stroke="#8B5CF6"
                          strokeWidth={2}
                          fill="url(#heroBaseGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="simulated"
                          name="Simulated Twin"
                          stroke="#06B6D4"
                          strokeWidth={2.5}
                          fill="url(#heroSimGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Holdings Mini-Strip */}
                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    AAPL 28.0% · NVDA 31.2% · MSFT 20.1% · TSLA 20.7%
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    Beta {demoSummary.weightedBeta} · Risk {demoSummary.riskScore}/100
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Capabilities Strip below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/10 pt-8">
            <div>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">8+</p>
              <p className="text-sm text-slate-400 mt-1">Preconfigured Crash & Rally Scenarios</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">HHI + Beta</p>
              <p className="text-sm text-slate-400 mt-1">Deterministic Concentration & Risk Scoring</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-indigo-300 tabular-nums">Gemini AI</p>
              <p className="text-sm text-slate-400 mt-1">Grounded Server-Side Portfolio Briefs</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-purple-300 tabular-nums">True Markets</p>
              <p className="text-sm text-slate-400 mt-1">Read-Only Gateway & Wallet Order Prep</p>
            </div>
          </div>
        </section>

        {/* Core Modules Bento Grid */}
        <section id="platform" className="mx-auto max-w-7xl px-6 py-16 border-t border-white/10">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-cyan-300 mb-2">Core Architecture</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white">
              Four Integrated Intelligence Engines
            </h2>
            <p className="text-slate-300 mt-3 leading-relaxed">
              Every figure in MarketTwin AI flows directly from your holdings and verified
              mathematical models. Explore any module directly in the workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Marquee Card 1 */}
            <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#0B1120]/70 backdrop-blur-lg p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-xs font-medium text-slate-400">
                    01. Digital Twin & Stress Engine
                  </span>
                  <SlidersHorizontal className="w-5 h-5 text-cyan-400" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-white mb-3">
                  Simulate Market Crashes, Sector Rotations & Custom Trades
                </h3>
                <p className="text-slate-300 leading-relaxed max-w-2xl">
                  Test -10%, -20%, and -30% drawdowns, isolated Technology sector compression, or
                  bull breakouts alongside hypothetical asset additions and removals. Compare
                  scenarios side-by-side before executing a single order.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Beta-weighted sensitivity · Per-ticker overrides · Saved scenario history
                </span>
                <button
                  type="button"
                  onClick={() => onEnterApp('simulator')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Simulator
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card 2 */}
            <div
              id="intelligence"
              className="rounded-2xl border border-white/10 bg-[#0B1120]/70 backdrop-blur-lg p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-xs font-medium text-slate-400">
                    02. Gemini Financial Intelligence
                  </span>
                  <BrainCircuit className="w-5 h-5 text-purple-400" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-3">
                  Structured Risk Briefs Without Hallucinated Prices
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Server-side Gemini analysis inspects your exact weights, HHI concentration, and
                  active simulation outcomes to surface blind spots and alternative allocation ideas.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onEnterApp('intelligence')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-purple-300 hover:text-purple-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ask AI Analyst
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card 3 */}
            <div className="rounded-2xl border border-white/10 bg-[#0B1120]/70 backdrop-blur-lg p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-xs font-medium text-slate-400">
                    03. Strategy Comparison
                  </span>
                  <Layers className="w-5 h-5 text-indigo-400" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-3">
                  Benchmark Allocation Trade-Offs
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Pit your live holdings against Balanced Core 60/40, Defensive Low-Beta, or AI
                  Conviction allocations under identical market stress tests.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onEnterApp('strategies')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Compare Strategies
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card 4 */}
            <div
              id="gateway"
              className="md:col-span-2 rounded-2xl border border-white/10 bg-[#0B1120]/70 backdrop-blur-lg p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-xs font-medium text-slate-400">
                    04. True Markets Gateway Integration
                  </span>
                  <ShieldCheck className="w-5 h-5 text-cyan-400" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-white mb-3">
                  Server-Side Organization Auth & Wallet-Gated Order Preparation
                </h3>
                <p className="text-slate-300 leading-relaxed max-w-2xl">
                  Built with a modular server layer for <code className="font-mono text-cyan-300 text-sm">GET /v1/gateway/assets</code> and{' '}
                  <code className="font-mono text-cyan-300 text-sm">POST /v1/gateway/quotes</code>.
                  Organization secrets never reach the browser, and order preparation enforces
                  explicit user wallet approval with zero automatic execution.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Read-only discovery first · Stale quote detection · Demo fallback when unconfigured
                </span>
                <button
                  type="button"
                  onClick={() => onEnterApp('gateway')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect Gateway
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Product Workflow Section */}
        <section id="workflow" className="mx-auto max-w-7xl px-6 py-16 border-t border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-sm font-medium text-indigo-300 mb-2">End-to-End Decision Loop</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                From Holdings to Verified Stress Intelligence
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterApp('portfolio')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              <BarChart3 className="w-4 h-4 text-cyan-300" />
              Manage Digital Twin
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01. Sync or Build Twin',
                desc: 'Start with the $10,000 AAPL, NVDA, MSFT, TSLA demo portfolio or enter custom tickers, quantities, and purchase prices.',
              },
              {
                step: '02. Shock & Rebalance',
                desc: 'Apply -20% drawdowns, Tech sector compression, or hypothetical buys/sells without touching live capital.',
              },
              {
                step: '03. Interrogate with AI',
                desc: 'Send your exact portfolio metrics and simulation delta to Gemini for structured concentration and hedge insights.',
              },
              {
                step: '04. Export or Prepare',
                desc: 'Download CSV audit reports, share simulation summaries, or prepare wallet-approved True Markets Gateway orders.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-white/10 bg-slate-950/50 p-6"
              >
                <h3 className="font-display text-base font-semibold text-white mb-2">
                  {item.step}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050811] py-10">
        <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <BrandLogo size="sm" />
            <p className="text-xs text-slate-400 mt-2 max-w-xl">
              MarketTwin AI provides educational portfolio simulation tools and AI-assisted risk
              analysis. Simulated outputs are hypothetical and do not constitute investment advice.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="hover:text-white cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('simulator')}
              className="hover:text-white cursor-pointer"
            >
              What-If Simulator
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('gateway')}
              className="hover:text-white cursor-pointer"
            >
              True Markets Gateway
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('settings')}
              className="hover:text-white cursor-pointer"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
