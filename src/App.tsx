/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { GuidedWalkthroughModal } from './components/GuidedWalkthroughModal';
import { LandingPage } from './components/LandingPage';
import { AIIntelligenceView } from './components/views/AIIntelligenceView';
import { AnalyticsReportsView } from './components/views/AnalyticsReportsView';
import { DashboardView } from './components/views/DashboardView';
import { MarketExplorerView } from './components/views/MarketExplorerView';
import { PortfolioTwinView } from './components/views/PortfolioTwinView';
import { ReverseRiskView } from './components/views/ReverseRiskView';
import { SettingsView } from './components/views/SettingsView';
import { StrategyComparisonView } from './components/views/StrategyComparisonView';
import { StressTestLabView } from './components/views/StressTestLabView';
import { TrueMarketsGatewayView } from './components/views/TrueMarketsGatewayView';
import { WhatIfSimulatorView } from './components/views/WhatIfSimulatorView';
import {
  DEFAULT_USER_PROFILE,
  DEFAULT_WATCHLIST,
  INITIAL_ACTIVITY_TIMELINE,
  loadPersistedState,
  resetAllDemoData,
  saveActivePortfolioId,
  saveActivityTimeline,
  saveDecisionReports,
  savePortfolios,
  saveSessionActive,
  saveSimulations,
  saveUserProfile,
  saveUserSettings,
  saveWatchlist,
} from './services/firebaseClient';
import {
  INITIAL_DEMO_PORTFOLIOS,
  INITIAL_SAVED_SIMULATIONS,
} from './data/marketData';
import type {
  ActivityEvent,
  AIAnalysisResponse,
  AppRoute,
  DecisionReport,
  GatewayAssetItem,
  Holding,
  Portfolio,
  SimulationConfig,
  SimulationResult,
  UserProfile,
  UserSettings,
} from './types/finance';
import { buildDecisionReportFromSimulation } from './utils/calculations';

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), []);

  const [activeRoute, setActiveRoute] = useState<AppRoute>('landing');
  const [portfolios, setPortfolios] = useState<Portfolio[]>(initialState.portfolios);
  const [activePortfolioId, setActivePortfolioId] = useState<string>(
    initialState.activePortfolioId
  );
  const [savedSimulations, setSavedSimulations] = useState<SimulationConfig[]>(
    initialState.simulations
  );
  const [decisionReports, setDecisionReports] = useState<DecisionReport[]>(
    initialState.reports
  );
  const [activityTimeline, setActivityTimeline] = useState<ActivityEvent[]>(
    initialState.activity
  );
  const [watchlist, setWatchlist] = useState<string[]>(initialState.watchlist);
  const [profile, setProfile] = useState<UserProfile>(initialState.profile);
  const [settings, setSettings] = useState<UserSettings>(initialState.settings);

  const [activeSimulationResult, setActiveSimulationResult] =
    useState<SimulationResult | null>(null);
  const [latestAiAnalysis, setLatestAiAnalysis] = useState<AIAnalysisResponse | null>(null);
  const [gatewayLiveAssets, setGatewayLiveAssets] = useState<GatewayAssetItem[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);

  // Sync HTML .dark class with settings.theme
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activePortfolioId) ?? portfolios[0],
    [portfolios, activePortfolioId]
  );

  const logActivity = (
    type: ActivityEvent['type'],
    title: string,
    detail: string
  ) => {
    const event: ActivityEvent = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      title,
      detail,
      timestamp: new Date().toISOString(),
    };
    setActivityTimeline((prev) => {
      const next = [event, ...prev].slice(0, 20);
      saveActivityTimeline(next);
      return next;
    });
  };

  const handleSelectPortfolio = (id: string) => {
    setActivePortfolioId(id);
    saveActivePortfolioId(id);
    setActiveSimulationResult(null);
    setLatestAiAnalysis(null);
  };

  const handleCreatePortfolio = (name: string, description: string) => {
    const newPortfolio: Portfolio = {
      id: `pf-${Date.now()}`,
      name,
      description,
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      holdings: [],
    };
    const next = [...portfolios, newPortfolio];
    setPortfolios(next);
    savePortfolios(next);
    handleSelectPortfolio(newPortfolio.id);
    logActivity('PORTFOLIO_UPDATED', `Created portfolio "${name}"`, 'Ready for holdings.');
  };

  const handleDeletePortfolio = (id: string) => {
    if (portfolios.length <= 1) return;
    const next = portfolios.filter((p) => p.id !== id);
    setPortfolios(next);
    savePortfolios(next);
    if (activePortfolioId === id) {
      handleSelectPortfolio(next[0].id);
    }
  };

  const handleAddHolding = (holding: Omit<Holding, 'id'>) => {
    const next = portfolios.map((pf) => {
      if (pf.id !== activePortfolio.id) return pf;
      const existing = pf.holdings.find(
        (h) => h.ticker.toUpperCase() === holding.ticker.toUpperCase()
      );
      let nextHoldings: Holding[];
      if (existing) {
        const totalQty = existing.quantity + holding.quantity;
        const weightedCost =
          (existing.quantity * existing.purchasePrice +
            holding.quantity * holding.purchasePrice) /
          totalQty;
        nextHoldings = pf.holdings.map((h) =>
          h.id === existing.id
            ? {
                ...h,
                quantity: Number(totalQty.toFixed(4)),
                purchasePrice: Number(weightedCost.toFixed(2)),
                currentPrice: holding.currentPrice,
              }
            : h
        );
      } else {
        nextHoldings = [
          ...pf.holdings,
          {
            ...holding,
            id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          },
        ];
      }
      return {
        ...pf,
        isDemo: false,
        updatedAt: new Date().toISOString(),
        holdings: nextHoldings,
      };
    });

    setPortfolios(next);
    savePortfolios(next);
    logActivity(
      'PORTFOLIO_UPDATED',
      `Updated ${holding.ticker} in ${activePortfolio.name}`,
      `Added ${holding.quantity} shares @ $${holding.purchasePrice.toFixed(2)}.`
    );
  };

  const handleUpdateHolding = (holdingId: string, updates: Partial<Holding>) => {
    const next = portfolios.map((pf) => {
      if (pf.id !== activePortfolio.id) return pf;
      return {
        ...pf,
        isDemo: false,
        updatedAt: new Date().toISOString(),
        holdings: pf.holdings.map((h) => (h.id === holdingId ? { ...h, ...updates } : h)),
      };
    });
    setPortfolios(next);
    savePortfolios(next);
  };

  const handleRemoveHolding = (holdingId: string) => {
    const removed = activePortfolio.holdings.find((h) => h.id === holdingId);
    const next = portfolios.map((pf) => {
      if (pf.id !== activePortfolio.id) return pf;
      return {
        ...pf,
        isDemo: false,
        updatedAt: new Date().toISOString(),
        holdings: pf.holdings.filter((h) => h.id !== holdingId),
      };
    });
    setPortfolios(next);
    savePortfolios(next);
    if (removed) {
      logActivity(
        'PORTFOLIO_UPDATED',
        `Removed ${removed.ticker}`,
        `Deleted from ${activePortfolio.name}.`
      );
    }
  };

  const handleSaveSimulation = (config: SimulationConfig) => {
    const next = [config, ...savedSimulations.filter((s) => s.id !== config.id)];
    setSavedSimulations(next);
    saveSimulations(next);
    logActivity(
      'SIMULATION_RUN',
      `Saved scenario "${config.name}"`,
      `Market ${config.marketShockPct}% · Tech ${config.techSectorShockPct}%`
    );
  };

  const handleDeleteSimulation = (id: string) => {
    const next = savedSimulations.filter((s) => s.id !== id);
    setSavedSimulations(next);
    saveSimulations(next);
  };

  const handleGenerateDecisionReport = (simulation: SimulationResult): DecisionReport => {
    const report = buildDecisionReportFromSimulation(
      activePortfolio,
      simulation,
      latestAiAnalysis?.executiveSummary
    );
    const next = [report, ...decisionReports];
    setDecisionReports(next);
    saveDecisionReports(next);
    logActivity(
      'REPORT_SAVED',
      `Generated Decision Report`,
      `${report.scenarioName} on ${report.portfolioName}.`
    );
    return report;
  };

  const handleDeleteDecisionReport = (id: string) => {
    const next = decisionReports.filter((r) => r.id !== id);
    setDecisionReports(next);
    saveDecisionReports(next);
  };

  const handleToggleWatchlist = (ticker: string) => {
    const upper = ticker.toUpperCase();
    const next = watchlist.includes(upper)
      ? watchlist.filter((t) => t !== upper)
      : [...watchlist, upper];
    setWatchlist(next);
    saveWatchlist(next);
  };

  const handleUpdateProfile = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    saveUserProfile(nextProfile);
  };

  const handleUpdateSettings = (nextSettings: UserSettings) => {
    setSettings(nextSettings);
    saveUserSettings(nextSettings);
  };

  const handleContinueDemo = (
    name?: string,
    objective?: UserProfile['investorObjective']
  ) => {
    const updated: UserProfile = {
      ...profile,
      name: name || profile.name,
      investorObjective: objective || profile.investorObjective,
      mode: 'demo',
    };
    handleUpdateProfile(updated);
    saveSessionActive(true);
    setAuthModalOpen(false);
    if (activeRoute === 'landing') {
      setActiveRoute('dashboard');
    }
  };

  const handleResetDemo = () => {
    resetAllDemoData();
    setPortfolios(INITIAL_DEMO_PORTFOLIOS);
    setActivePortfolioId(INITIAL_DEMO_PORTFOLIOS[0].id);
    setSavedSimulations(INITIAL_SAVED_SIMULATIONS);
    setDecisionReports([]);
    setActivityTimeline(INITIAL_ACTIVITY_TIMELINE);
    setWatchlist(DEFAULT_WATCHLIST);
    setProfile(DEFAULT_USER_PROFILE);
    setActiveSimulationResult(null);
    setLatestAiAnalysis(null);
  };

  const enterApp = (route: AppRoute) => {
    saveSessionActive(true);
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (activeRoute === 'landing') {
    return (
      <>
        <LandingPage
          onEnterApp={enterApp}
          onOpenAuth={() => setAuthModalOpen(true)}
          currency={settings.currency}
        />
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          profile={profile}
          onContinueDemo={handleContinueDemo}
        />
      </>
    );
  }

  return (
    <>
      <AppShell
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        portfolios={portfolios}
        activePortfolioId={activePortfolio.id}
        onSelectPortfolio={handleSelectPortfolio}
        profile={profile}
        settings={settings}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenWalkthrough={() => setWalkthroughOpen(true)}
      >
        {activeRoute === 'dashboard' && (
          <DashboardView
            portfolio={activePortfolio}
            savedSimulations={savedSimulations}
            activityTimeline={activityTimeline}
            currency={settings.currency}
            onNavigate={setActiveRoute}
            latestAiAnalysis={latestAiAnalysis}
            onSaveAiAnalysis={setLatestAiAnalysis}
          />
        )}

        {activeRoute === 'portfolio' && (
          <PortfolioTwinView
            portfolios={portfolios}
            activePortfolio={activePortfolio}
            onSelectPortfolio={handleSelectPortfolio}
            onCreatePortfolio={handleCreatePortfolio}
            onDeletePortfolio={handleDeletePortfolio}
            onAddHolding={handleAddHolding}
            onUpdateHolding={handleUpdateHolding}
            onRemoveHolding={handleRemoveHolding}
            currency={settings.currency}
          />
        )}

        {activeRoute === 'simulator' && (
          <WhatIfSimulatorView
            portfolio={activePortfolio}
            savedSimulations={savedSimulations}
            onSaveSimulation={handleSaveSimulation}
            onDeleteSimulation={handleDeleteSimulation}
            onSelectActiveSimulationResult={setActiveSimulationResult}
            onGenerateReport={(sim) => {
              handleGenerateDecisionReport(sim);
              setActiveRoute('analytics');
            }}
            onNavigate={setActiveRoute}
            currency={settings.currency}
            defaultBetaMode={settings.defaultBetaMode}
          />
        )}

        {activeRoute === 'stress-lab' && (
          <StressTestLabView
            portfolio={activePortfolio}
            currency={settings.currency}
            onGenerateReport={(sim) => {
              setActiveSimulationResult(sim);
              handleGenerateDecisionReport(sim);
              setActiveRoute('analytics');
            }}
            onSendToAI={(sim) => {
              setActiveSimulationResult(sim);
              setActiveRoute('intelligence');
            }}
            onNavigate={setActiveRoute}
            onLogActivity={(title, detail) => logActivity('STRESS_LAB_RUN', title, detail)}
          />
        )}

        {activeRoute === 'reverse-risk' && (
          <ReverseRiskView
            portfolio={activePortfolio}
            currency={settings.currency}
            onNavigate={setActiveRoute}
          />
        )}

        {activeRoute === 'intelligence' && (
          <AIIntelligenceView
            portfolio={activePortfolio}
            savedSimulations={savedSimulations}
            activeSimulationResult={activeSimulationResult}
            latestAnalysis={latestAiAnalysis}
            onSaveAnalysis={setLatestAiAnalysis}
            currency={settings.currency}
            onLogActivity={(title, detail) => logActivity('AI_QUERY', title, detail)}
          />
        )}

        {activeRoute === 'strategies' && (
          <StrategyComparisonView
            portfolio={activePortfolio}
            currency={settings.currency}
          />
        )}

        {activeRoute === 'explorer' && (
          <MarketExplorerView
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
            onAddToPortfolio={handleAddHolding}
            currency={settings.currency}
            gatewayLiveAssets={gatewayLiveAssets}
          />
        )}

        {activeRoute === 'gateway' && (
          <TrueMarketsGatewayView
            currency={settings.currency}
            onSyncLiveAssets={setGatewayLiveAssets}
          />
        )}

        {activeRoute === 'analytics' && (
          <AnalyticsReportsView
            portfolio={activePortfolio}
            savedSimulations={savedSimulations}
            activeSimulationResult={activeSimulationResult}
            decisionReports={decisionReports}
            latestAiAnalysis={latestAiAnalysis}
            onGenerateReport={handleGenerateDecisionReport}
            onDeleteReport={handleDeleteDecisionReport}
            currency={settings.currency}
          />
        )}

        {activeRoute === 'settings' && (
          <SettingsView
            profile={profile}
            settings={settings}
            savedSimulations={savedSimulations}
            onUpdateProfile={handleUpdateProfile}
            onUpdateSettings={handleUpdateSettings}
            onDeleteSimulation={handleDeleteSimulation}
            onResetDemo={handleResetDemo}
          />
        )}
      </AppShell>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        profile={profile}
        onContinueDemo={handleContinueDemo}
      />

      <GuidedWalkthroughModal
        isOpen={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        currentRoute={activeRoute}
        onNavigate={setActiveRoute}
      />
    </>
  );
}
