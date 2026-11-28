import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import type { AppRoute } from '../types/finance';

interface GuidedWalkthroughModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const WALKTHROUGH_STEPS: Array<{
  route: AppRoute;
  title: string;
  actionLabel: string;
  description: string;
}> = [
  {
    route: 'dashboard',
    title: '01. Inspect Digital Twin & Health Score',
    actionLabel: 'Open Dashboard & Health',
    description:
      'Review the $10,000 DEMO DATA twin, 0–100 Portfolio Health Score breakdown, Recent Activity Timeline, and asset risk contribution shares.',
  },
  {
    route: 'stress-lab',
    title: '02. Run Multi-Scenario Stress Test Lab',
    actionLabel: 'Open Stress Test Lab',
    description:
      'Evaluate crashes, rallies, and tech sector declines simultaneously, identify the worst-case scenario, and see which holdings drive losses.',
  },
  {
    route: 'reverse-risk',
    title: '03. Solve Thresholds in Reverse Risk Sim',
    actionLabel: 'Open Reverse Risk Sim',
    description:
      'Set a maximum acceptable hypothetical loss (e.g., -15%) and calculate which single-stock or multi-factor shocks would trigger that limit.',
  },
  {
    route: 'intelligence',
    title: '04. Ask Your Portfolio AI (Gemini)',
    actionLabel: 'Open Ask Portfolio AI',
    description:
      'Ask conversational questions like "What happens if NVIDIA falls by 25%?" or "Compare my portfolio with an equally weighted portfolio."',
  },
  {
    route: 'analytics',
    title: '05. Generate Print & CSV Decision Reports',
    actionLabel: 'Open Decision Reports',
    description:
      'Generate, save, revisit, print, or export structured Decision Reports capturing before/after valuations, asset impacts, and assumptions.',
  },
  {
    route: 'gateway',
    title: '06. Inspect True Markets Gateway',
    actionLabel: 'Open True Markets API',
    description:
      'Verify server-side credential isolation, asset discovery, stale-quote checks, and wallet-gated order preparation with auto-execute disabled.',
  },
];

export const GuidedWalkthroughModal: React.FC<GuidedWalkthroughModalProps> = ({
  isOpen,
  onClose,
  currentRoute,
  onNavigate,
}) => {
  const [completedRoutes, setCompletedRoutes] = useState<AppRoute[]>(['dashboard']);

  if (!isOpen) return null;

  const handleJump = (route: AppRoute) => {
    if (!completedRoutes.includes(route)) {
      setCompletedRoutes((prev) => [...prev, route]);
    }
    onNavigate(route);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Guided Demo Walkthrough"
    >
      <div className="w-full max-w-md h-full bg-[#0B1120] border-l border-white/15 p-6 overflow-y-auto text-slate-100 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-cyan-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Guided Judge Walkthrough
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close walkthrough"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-400 mt-3 leading-relaxed">
            Follow this 6-step acceptance tour to test Health Scoring, the Stress Test Lab, Reverse
            Risk solving, conversational Gemini AI, Decision Reports, and True Markets Gateway.
          </p>

          <div className="mt-5 space-y-3">
            {WALKTHROUGH_STEPS.map((step) => {
              const isCurrent = currentRoute === step.route;
              const isVisited = completedRoutes.includes(step.route);
              return (
                <div
                  key={step.route}
                  className={`rounded-xl border p-4 transition-colors ${
                    isCurrent
                      ? 'border-cyan-400/50 bg-cyan-500/10'
                      : 'border-white/10 bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold text-white">
                      {step.title}
                    </h3>
                    {isVisited && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {step.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleJump(step.route)}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    {step.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-5 mt-6 border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {completedRoutes.length}/{WALKTHROUGH_STEPS.length} modules visited
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
