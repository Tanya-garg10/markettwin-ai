import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { analyzePortfolioWithAI, askPortfolioAI } from '../../services/apiClient';
import type {
  AIAnalysisResponse,
  CurrencyCode,
  Portfolio,
  PortfolioChatMessage,
  SimulationConfig,
  SimulationResult,
} from '../../types/finance';
import {
  calculatePortfolioHealth,
  calculatePortfolioSummary,
  formatCurrency,
  formatPct,
  runWhatIfSimulation,
} from '../../utils/calculations';

interface AIIntelligenceViewProps {
  portfolio: Portfolio;
  savedSimulations: SimulationConfig[];
  activeSimulationResult: SimulationResult | null;
  latestAnalysis: AIAnalysisResponse | null;
  onSaveAnalysis: (analysis: AIAnalysisResponse) => void;
  currency: CurrencyCode;
  onLogActivity?: (title: string, detail: string) => void;
}

const CHAT_SUGGESTIONS = [
  'What happens if NVIDIA falls by 25%?',
  'Which holding contributes most to my portfolio risk?',
  'Compare my current portfolio with an equally weighted portfolio.',
  'How would a -20% market drawdown affect my holdings and why?',
];

export const AIIntelligenceView: React.FC<AIIntelligenceViewProps> = ({
  portfolio,
  savedSimulations,
  activeSimulationResult,
  latestAnalysis,
  onSaveAnalysis,
  currency,
  onLogActivity,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'brief'>('chat');

  // Conversational "Ask Your Portfolio AI" state
  const [chatMessages, setChatMessages] = useState<PortfolioChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Structured Executive Brief state
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSimId, setSelectedSimId] = useState<string>(
    activeSimulationResult?.config.id ?? savedSimulations[0]?.id ?? ''
  );

  const summary = useMemo(() => calculatePortfolioSummary(portfolio), [portfolio]);
  const health = useMemo(() => calculatePortfolioHealth(portfolio), [portfolio]);

  const contextSimulation: SimulationResult | null = useMemo(() => {
    if (activeSimulationResult && activeSimulationResult.config.id === selectedSimId) {
      return activeSimulationResult;
    }
    const cfg = savedSimulations.find((s) => s.id === selectedSimId);
    return cfg ? runWhatIfSimulation(portfolio, cfg) : activeSimulationResult;
  }, [activeSimulationResult, savedSimulations, selectedSimId, portfolio]);

  const savedSimsSummary = useMemo(
    () =>
      savedSimulations.slice(0, 6).map((cfg) => {
        const res = runWhatIfSimulation(portfolio, cfg);
        return {
          name: cfg.name,
          afterValue: res.afterValue,
          netDelta: res.netDelta,
          netDeltaPct: res.netDeltaPct,
          marketShockPct: cfg.marketShockPct,
          techSectorShockPct: cfg.techSectorShockPct,
        };
      }),
    [portfolio, savedSimulations]
  );

  const handleAskChat = async (customText?: string) => {
    const prompt = (customText ?? chatInput).trim();
    if (!prompt || chatLoading) return;

    const userMsg: PortfolioChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!customText) setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const response = await askPortfolioAI({
        portfolioName: portfolio.name,
        isDemoData: portfolio.isDemo,
        summary,
        health,
        simulation: contextSimulation,
        savedSimulations: savedSimsSummary,
        history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        question: prompt,
      });

      const assistantMsg: PortfolioChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        assumptionsUsed: response.assumptionsUsed,
        dataPointsReferenced: response.dataPointsReferenced,
        disclaimer: response.disclaimer,
        timestamp: response.timestamp,
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
      if (onLogActivity) {
        onLogActivity('Asked Portfolio AI', prompt.slice(0, 90));
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to reach Gemini chat endpoint.'
      );
    } finally {
      setChatLoading(false);
    }
  };

  const runAnalysis = async (customQuestion?: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyzePortfolioWithAI({
        portfolioName: portfolio.name,
        isDemoData: portfolio.isDemo,
        summary,
        health,
        simulation: contextSimulation,
        question: customQuestion ?? (question.trim() || undefined),
      });
      onSaveAnalysis(response);
      if (onLogActivity) {
        onLogActivity('Generated Structured AI Brief', `Analyzed ${portfolio.name}.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to connect to the server-side Gemini analysis endpoint.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BrainCircuit className="w-6 h-6 text-purple-500 dark:text-purple-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Gemini Portfolio Intelligence
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded in {portfolio.name} (
                <span className="font-mono tabular-nums">
                  {formatCurrency(summary.totalValue, currency)}
                </span>
                , Health {health.overallScore}/100, Beta {summary.weightedBeta}, HHI{' '}
                {summary.hhiIndex}).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  activeTab === 'chat'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Ask Your Portfolio AI
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('brief')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  activeTab === 'brief'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Executive Risk Brief
              </button>
            </div>

            <select
              value={selectedSimId}
              onChange={(e) => setSelectedSimId(e.target.value)}
              aria-label="Simulation context for AI"
              className="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              {activeSimulationResult && (
                <option value={activeSimulationResult.config.id}>
                  Latest: {activeSimulationResult.config.name}
                </option>
              )}
              {savedSimulations.map((s) => (
                <option key={s.id} value={s.id}>
                  Saved: {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* TAB 1: CONVERSATIONAL ASK YOUR PORTFOLIO AI */}
      {activeTab === 'chat' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Conversational Portfolio Q&amp;A
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ask hypothetical single-stock drops, risk attribution, or equal-weight comparisons
                backed by live twin calculations.
              </p>
            </div>
            {chatMessages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setChatMessages([]);
                  setChatError(null);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                Clear Conversation
              </button>
            )}
          </div>

          {/* Suggested Prompts */}
          <div className="flex flex-wrap gap-2">
            {CHAT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={chatLoading}
                onClick={() => handleAskChat(s)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-left cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Messages Thread */}
          <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
            {chatMessages.length === 0 && !chatLoading && (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center">
                <MessageSquare className="w-8 h-8 text-cyan-400 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Ask a question about {portfolio.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Select one of the example prompts above or type your own question below. Responses
                  use your exact holdings and explicitly state modeling assumptions.
                </p>
              </div>
            )}

            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl p-4 text-sm ${
                  msg.role === 'user'
                    ? 'ml-auto max-w-2xl bg-indigo-600 text-white'
                    : 'mr-auto max-w-3xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-slate-100'
                }`}
              >
                <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>

                {msg.role === 'assistant' && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/10 space-y-2 text-xs">
                    {msg.dataPointsReferenced && msg.dataPointsReferenced.length > 0 && (
                      <div>
                        <span className="font-semibold text-cyan-600 dark:text-cyan-300">
                          Data Referenced:{' '}
                        </span>
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {msg.dataPointsReferenced.join(' · ')}
                        </span>
                      </div>
                    )}
                    {msg.assumptionsUsed && msg.assumptionsUsed.length > 0 && (
                      <div className="text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Assumptions:{' '}
                        </span>
                        {msg.assumptionsUsed.join(' ')}
                      </div>
                    )}
                    {msg.disclaimer && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300/90">
                        {msg.disclaimer}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {chatLoading && (
              <div className="max-w-md rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                Evaluating your portfolio metrics with Gemini...
              </div>
            )}
          </div>

          {chatError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{chatError}</span>
            </div>
          )}

          {/* Chat Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskChat();
            }}
            className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder='e.g. "What happens if NVIDIA falls by 25%?"'
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 disabled:opacity-50 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send Question
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: STRUCTURED EXECUTIVE RISK BRIEF */}
      {activeTab === 'brief' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAnalysis();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Optional focus area for the structured brief (e.g., concentration hedges)..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 disabled:opacity-60 text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Analyzing...' : 'Generate Executive Brief'}
              </button>
            </form>
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-800 dark:text-rose-200 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
              <div className="flex-1">
                <p className="font-semibold">Unable to Complete AI Analysis</p>
                <p className="text-xs mt-1 leading-relaxed">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => runAnalysis()}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {latestAnalysis ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
                  <p className="text-xs font-semibold text-purple-600 dark:text-purple-300 mb-1.5">
                    Executive Summary · {latestAnalysis.model}
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                    {latestAnalysis.executiveSummary}
                  </p>
                  {latestAnalysis.directAnswer && (
                    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
                      <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 mb-1">
                        Direct Takeaway
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {latestAnalysis.directAnswer}
                      </p>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-300 mb-3">
                    Key Risk Observations
                  </p>
                  <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {latestAnalysis.riskObservations.map((obs, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-indigo-500 dark:text-cyan-400">
                          0{idx + 1}.
                        </span>
                        <span>{obs}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
                    Portfolio Composition &amp; Diversification Analysis
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {latestAnalysis.portfolioAnalysis}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
                    What-If Scenario Interpretation
                  </h3>
                  {contextSimulation && (
                    <p className="text-xs font-mono text-cyan-600 dark:text-cyan-300 mb-2 tabular-nums">
                      {contextSimulation.config.name}:{' '}
                      {formatCurrency(contextSimulation.beforeValue, currency)} →{' '}
                      {formatCurrency(contextSimulation.afterValue, currency)} (
                      {formatPct(contextSimulation.netDeltaPct)})
                    </p>
                  )}
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {latestAnalysis.scenarioInterpretation}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                  Alternative Educational Allocation Strategies
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {latestAnalysis.alternativeStrategies.map((alt, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4 p-4"
                    >
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {alt.name}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                        {alt.rationale}
                      </p>
                      <p className="text-xs text-indigo-700 dark:text-cyan-300 mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10">
                        Trade-off: {alt.tradeOff}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <div>
                  <p className="font-semibold">Important Limitations &amp; Assumptions</p>
                  <p className="mt-1 leading-relaxed">{latestAnalysis.importantLimitations}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
              <BrainCircuit className="w-10 h-10 text-purple-400 mx-auto mb-3" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Generate Executive Risk Brief for {portfolio.name}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-lg mx-auto">
                Click &ldquo;Generate Executive Brief&rdquo; above to synthesize portfolio health,
                concentration, and stress simulation outcomes into a structured report.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
