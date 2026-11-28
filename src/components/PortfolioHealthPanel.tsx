import React from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, HeartPulse, Lightbulb } from 'lucide-react';
import type { AppRoute, PortfolioHealthReport } from '../types/finance';
import { InfoTooltip } from './InfoTooltip';

interface PortfolioHealthPanelProps {
  health: PortfolioHealthReport;
  portfolioName: string;
  isDemo: boolean;
  onNavigate?: (route: AppRoute) => void;
}

export const PortfolioHealthPanel: React.FC<PortfolioHealthPanelProps> = ({
  health,
  portfolioName,
  isDemo,
  onNavigate,
}) => {
  const scoreColor =
    health.overallScore >= 80
      ? 'text-emerald-500 dark:text-emerald-400'
      : health.overallScore >= 60
        ? 'text-cyan-600 dark:text-cyan-300'
        : health.overallScore >= 42
          ? 'text-amber-500 dark:text-amber-300'
          : 'text-rose-500 dark:text-rose-400';

  const ringStroke =
    health.overallScore >= 80
      ? '#10B981'
      : health.overallScore >= 60
        ? '#06B6D4'
        : health.overallScore >= 42
          ? '#F59E0B'
          : '#F43F5E';

  const circumference = 2 * Math.PI * 42;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, health.overallScore)) / 100);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <HeartPulse className="w-5 h-5 text-cyan-500" />
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center">
              Portfolio Health Score
              <InfoTooltip
                term="Portfolio Health Score (0–100)"
                explanation="Transparent composite of Diversification Breadth (25), Concentration Discipline (25), Allocation & Beta Balance (25), and -20% Stress Resilience (25). Measures structural balance, not future returns."
              />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isDemo ? 'DEMO DATA · ' : ''}Explainable structural rubric for {portfolioName}
            </p>
          </div>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('stress-lab')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            Test in Stress Lab
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Radial Score Gauge */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center text-center py-2">
          <div className="relative w-32 h-32">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-slate-200 dark:text-white/10"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={ringStroke}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`font-mono text-3xl font-bold tabular-nums ${scoreColor}`}>
                {health.overallScore}
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                / 100
              </span>
            </div>
          </div>

          <p className="font-display text-sm font-bold text-slate-900 dark:text-white mt-3">
            {health.gradeLabel}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
            {health.disclaimer}
          </p>
        </div>

        {/* 4 Pillar Breakdown */}
        <div className="lg:col-span-8 space-y-3.5">
          {health.components.map((comp) => {
            const pct = Math.round((comp.score / comp.maxScore) * 100);
            const barClass =
              comp.status === 'Strong'
                ? 'from-emerald-500 to-cyan-400'
                : comp.status === 'Moderate'
                  ? 'from-indigo-500 to-cyan-400'
                  : 'from-amber-500 to-rose-500';
            return (
              <div
                key={comp.id}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {comp.label}
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {comp.status}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {comp.score}/{comp.maxScore}
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${barClass} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {comp.explanation}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weaknesses & Actionable Improvements */}
      <div className="mt-5 pt-5 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1.5">
          <p className="font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Observed Structural Weaknesses
          </p>
          <ul className="space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
            {health.weaknesses.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <p className="font-semibold text-emerald-600 dark:text-emerald-300 flex items-center gap-1.5">
            {health.overallScore >= 80 ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Lightbulb className="w-3.5 h-3.5" />
            )}
            Potential Diversification Tests
          </p>
          <ul className="space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
            {health.improvements.map((imp, i) => (
              <li key={i}>• {imp}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
