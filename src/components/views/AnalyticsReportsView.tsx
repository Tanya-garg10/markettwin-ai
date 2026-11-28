import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AIAnalysisResponse,
  CurrencyCode,
  DecisionReport,
  Portfolio,
  SimulationConfig,
  SimulationResult,
} from '../../types/finance';
import {
  calculatePortfolioSummary,
  exportDecisionReportCsv,
  exportPortfolioAndSimulationCsv,
  formatCurrency,
  formatPct,
  formatSignedCurrency,
  runWhatIfSimulation,
} from '../../utils/calculations';

interface AnalyticsReportsViewProps {
  portfolio: Portfolio;
  savedSimulations: SimulationConfig[];
  activeSimulationResult: SimulationResult | null;
  decisionReports: DecisionReport[];
  latestAiAnalysis: AIAnalysisResponse | null;
  onGenerateReport: (simulation: SimulationResult) => DecisionReport;
  onDeleteReport: (id: string) => void;
  currency: CurrencyCode;
}

export const AnalyticsReportsView: React.FC<AnalyticsReportsViewProps> = ({
  portfolio,
  savedSimulations,
  activeSimulationResult,
  decisionReports,
  onGenerateReport,
  onDeleteReport,
  currency,
}) => {
  const [copied, setCopied] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string>(
    decisionReports[0]?.id ?? ''
  );

  const summary = useMemo(() => calculatePortfolioSummary(portfolio), [portfolio]);

  const latestSim = useMemo(() => {
    if (activeSimulationResult) return activeSimulationResult;
    if (savedSimulations.length > 0) return runWhatIfSimulation(portfolio, savedSimulations[0]);
    return null;
  }, [activeSimulationResult, savedSimulations, portfolio]);

  const activeReport =
    decisionReports.find((r) => r.id === selectedReportId) ?? decisionReports[0] ?? null;

  const allScenarioBenchmarks = useMemo(
    () =>
      savedSimulations.map((cfg) => {
        const res = runWhatIfSimulation(portfolio, cfg);
        return {
          name: cfg.name,
          afterValue: res.afterValue,
          netDelta: res.netDelta,
          netDeltaPct: res.netDeltaPct,
        };
      }),
    [portfolio, savedSimulations]
  );

  const handleCreateNow = () => {
    if (!latestSim) return;
    const created = onGenerateReport(latestSim);
    setSelectedReportId(created.id);
  };

  const handleDownloadCsv = () => {
    const csvContent = exportPortfolioAndSimulationCsv(portfolio, summary, latestSim);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `markettwin-${portfolio.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDecisionReportCsv = (rep: DecisionReport) => {
    const csvContent = exportDecisionReportCsv(rep);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `markettwin-decision-report-${rep.id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    const lines = [
      `MarketTwin AI Decision Summary`,
      `Portfolio: ${portfolio.name} (${portfolio.isDemo ? 'DEMO DATA' : 'USER PORTFOLIO'})`,
      `Current Value: ${formatCurrency(summary.totalValue, currency)} | Cost Basis: ${formatCurrency(summary.totalCostBasis, currency)}`,
      `Weighted Beta: ${summary.weightedBeta} | Risk Score: ${summary.riskScore}/100 (${summary.riskTier}) | HHI: ${summary.hhiIndex}`,
    ];
    if (latestSim) {
      lines.push(
        `Scenario: ${latestSim.config.name} -> Simulated Value: ${formatCurrency(latestSim.afterValue, currency)} (${formatSignedCurrency(latestSim.netDelta, currency)}, ${formatPct(latestSim.netDeltaPct)})`
      );
    }
    lines.push('Note: Hypothetical simulation for educational decision support only.');

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export Header */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="w-6 h-6 text-cyan-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Decision Reports &amp; Portfolio Analytics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generate print-ready Decision Reports, revisit saved simulation audits, or export CSV
              ledgers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!latestSim}
            onClick={handleCreateNow}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Generate Decision Report
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Summary'}
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Portfolio CSV
          </button>
        </div>
      </div>

      {/* Saved AI Decision Reports Section + Print-Friendly Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="no-print lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Saved Decision Reports ({decisionReports.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Select any saved report to inspect or print
          </p>

          {decisionReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-6 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No Decision Reports saved yet. Click &ldquo;Generate Decision Report&rdquo; above or
                inside the What-If Simulator.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {decisionReports.map((rep) => {
                const isSelected = activeReport?.id === rep.id;
                return (
                  <div
                    key={rep.id}
                    onClick={() => setSelectedReportId(rep.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-500/15 dark:border-cyan-400'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {rep.title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {formatPct(rep.netDeltaPct)} · {new Date(rep.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteReport(rep.id);
                      }}
                      aria-label={`Delete report ${rep.title}`}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Print-Friendly Decision Report Sheet */}
        <div className="lg:col-span-8">
          {activeReport ? (
            <div className="print-report-sheet rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
                <div>
                  <p className="text-[11px] font-mono text-cyan-600 dark:text-cyan-300">
                    MARKETTWIN AI DECISION REPORT ·{' '}
                    {activeReport.isDemoData ? 'DEMO DATA' : 'USER PORTFOLIO'}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeReport.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Portfolio: {activeReport.portfolioName} · Generated{' '}
                    {new Date(activeReport.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadDecisionReportCsv(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintReport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Report
                  </button>
                </div>
              </div>

              {/* 4 Key Report Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Original Value</p>
                  <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {formatCurrency(activeReport.beforeValue, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Simulated Final</p>
                  <p className="font-mono text-lg font-bold text-cyan-600 dark:text-cyan-300 tabular-nums mt-0.5">
                    {formatCurrency(activeReport.afterValue, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Hypothetical P&amp;L</p>
                  <p
                    className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
                      activeReport.netDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedCurrency(activeReport.netDelta, currency)} ({formatPct(activeReport.netDeltaPct)})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Health &amp; Beta</p>
                  <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {activeReport.healthScore}/100 · β{activeReport.weightedBeta}
                  </p>
                </div>
              </div>

              {/* Asset Impact Table */}
              <div className="overflow-x-auto border border-slate-200 dark:border-white/10 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-semibold">Asset</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Shock</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Before</th>
                      <th className="py-2.5 px-3 font-semibold text-right">After</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/8">
                    {activeReport.assetImpacts.map((imp) => (
                      <tr key={imp.ticker}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                          {imp.ticker}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatPct(imp.appliedShockPct)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(imp.beforeValue, currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(imp.afterValue, currency)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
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

              {activeReport.aiExecutiveSummary && (
                <div className="rounded-xl border border-purple-500/25 bg-purple-500/8 p-4 text-xs">
                  <p className="font-semibold text-purple-600 dark:text-purple-300 mb-1">
                    AI Executive Summary Snapshot
                  </p>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeReport.aiExecutiveSummary}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-200 dark:border-white/10">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                    Risk Observations
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {activeReport.riskObservations.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                    Modeling Assumptions &amp; Limitations
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {activeReport.assumptions.map((a, i) => (
                      <li key={i}>• {a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
              <FileText className="w-10 h-10 text-indigo-400 mx-auto mb-3" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Generate Your First AI Decision Report
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Click &ldquo;Generate Decision Report&rdquo; above to snapshot your portfolio value,
                hypothetical scenario impacts, risk observations, and assumptions in a print-ready
                and CSV-exportable format.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Risk & Allocation Diagnostics */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Quantitative Risk Breakdown
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-white/10">
              <span className="text-slate-600 dark:text-slate-300">Composite Risk Score</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.riskScore}/100 ({summary.riskTier})
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-white/10">
              <span className="text-slate-600 dark:text-slate-300">Weighted Portfolio Beta</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.weightedBeta}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-white/10">
              <span className="text-slate-600 dark:text-slate-300">HHI Concentration Index</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.hhiIndex} ({summary.concentrationLabel})
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-white/10">
              <span className="text-slate-600 dark:text-slate-300">Single-Stock Max Weight</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.topHoldingTicker} ({summary.topHoldingWeightPct}%)
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600 dark:text-slate-300">Sector Count</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.sectorAllocations.length}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Saved Scenario Stress Benchmark
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Projected portfolio value across all saved simulation scenarios
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={allScenarioBenchmarks}>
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
                <Bar dataKey="afterValue" name="Simulated Value" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
