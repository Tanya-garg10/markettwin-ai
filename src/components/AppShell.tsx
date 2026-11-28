import React, { useState } from 'react';
import {
  Activity,
  BarChart2,
  BrainCircuit,
  Compass,
  FileSpreadsheet,
  FlaskConical,
  Globe,
  Layers,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCircle2,
  X,
} from 'lucide-react';
import type { AppRoute, Portfolio, UserProfile, UserSettings } from '../types/finance';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  portfolios: Portfolio[];
  activePortfolioId: string;
  onSelectPortfolio: (id: string) => void;
  profile: UserProfile;
  settings: UserSettings;
  onOpenAuth: () => void;
  onOpenWalkthrough: () => void;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{
    route: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    heading: 'Core Twin',
    items: [
      { route: 'dashboard', label: 'Dashboard & Health', icon: LayoutDashboard },
      { route: 'portfolio', label: 'Portfolio Twin', icon: Activity },
      { route: 'strategies', label: 'Strategy Compare', icon: Layers },
    ],
  },
  {
    heading: 'Simulation & AI',
    items: [
      { route: 'simulator', label: 'What-If Simulator', icon: SlidersHorizontal },
      { route: 'stress-lab', label: 'Stress Test Lab', icon: FlaskConical },
      { route: 'reverse-risk', label: 'Reverse Risk Sim', icon: ShieldAlert },
      { route: 'intelligence', label: 'Ask Portfolio AI', icon: BrainCircuit },
    ],
  },
  {
    heading: 'Markets & Reports',
    items: [
      { route: 'explorer', label: 'Market Explorer', icon: Globe },
      { route: 'gateway', label: 'True Markets API', icon: ShieldCheck },
      { route: 'analytics', label: 'Decision Reports', icon: FileSpreadsheet },
      { route: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  portfolios,
  activePortfolioId,
  onSelectPortfolio,
  profile,
  settings,
  onOpenAuth,
  onOpenWalkthrough,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activePortfolio = portfolios.find((p) => p.id === activePortfolioId) ?? portfolios[0];
  const allNavItems = NAV_GROUPS.flatMap((g) => g.items);
  const currentNav = allNavItems.find((n) => n.route === activeRoute);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#060913] dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col justify-between border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#090E1C] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
              title="Back to MarketTwin AI Landing Page"
            >
              <BrandLogo size="sm" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-4" aria-label="Workspace Navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {group.heading}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeRoute === item.route;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => handleNav(item.route)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/8 dark:hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-cyan-200' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-2 shrink-0">
          <button
            type="button"
            onClick={onOpenWalkthrough}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:text-cyan-300 dark:bg-cyan-500/10 dark:hover:bg-cyan-500/15 transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Guided Judge Tour</span>
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
          >
            <UserCircle2 className="w-8 h-8 text-indigo-500 dark:text-cyan-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {profile.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {profile.mode === 'demo' ? 'Demo Mode' : 'Firebase User'} · {settings.currency}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#060913]/90 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  MarketTwin AI / {currentNav?.label ?? 'Workspace'}
                  {activePortfolio?.isDemo ? ' · DEMO DATA' : ''}
                </p>
                <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  {currentNav?.label ?? 'Dashboard'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <select
                value={activePortfolioId}
                onChange={(e) => onSelectPortfolio(e.target.value)}
                aria-label="Active Portfolio Twin"
                className="hidden sm:block max-w-[210px] truncate rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onNavigate('stress-lab')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BarChart2 className="w-3.5 h-3.5" />
                Stress Lab
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <div key={activeRoute} className="animate-view-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
