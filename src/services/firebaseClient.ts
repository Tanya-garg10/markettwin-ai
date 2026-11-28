import {
  INITIAL_DEMO_PORTFOLIOS,
  INITIAL_SAVED_SIMULATIONS,
} from '../data/marketData';
import type {
  ActivityEvent,
  DecisionReport,
  Portfolio,
  SimulationConfig,
  UserProfile,
  UserSettings,
} from '../types/finance';

const STORAGE_KEYS = {
  portfolios: 'markettwin_portfolios_v1',
  activePortfolioId: 'markettwin_active_portfolio_v1',
  simulations: 'markettwin_simulations_v1',
  watchlist: 'markettwin_watchlist_v1',
  profile: 'markettwin_profile_v1',
  settings: 'markettwin_settings_v1',
  sessionActive: 'markettwin_session_active_v1',
  reports: 'markettwin_decision_reports_v1',
  activity: 'markettwin_activity_timeline_v1',
};

export interface FirebaseReadiness {
  configured: boolean;
  projectId: string | null;
  authDomain: string | null;
  statusMessage: string;
}

export function getFirebaseReadiness(): FirebaseReadiness {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();

  const configured = Boolean(apiKey && projectId);

  return {
    configured,
    projectId: configured ? projectId : null,
    authDomain: configured ? authDomain || `${projectId}.firebaseapp.com` : null,
    statusMessage: configured
      ? `Firebase project "${projectId}" web config detected.`
      : 'Firebase Authentication & Firestore are not configured (missing VITE_FIREBASE_* environment variables). Using local browser persistence and Demo Mode.',
  };
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Alex Morgan (Demo Judge)',
  email: 'demo@markettwin.ai',
  mode: 'demo',
  investorObjective: 'Growth',
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  currency: 'USD',
  theme: 'dark',
  defaultBetaMode: true,
  compactTables: false,
};

export const DEFAULT_WATCHLIST = ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'SPY', 'AMZN'];

export const INITIAL_ACTIVITY_TIMELINE: ActivityEvent[] = [
  {
    id: 'act-init-1',
    type: 'PORTFOLIO_UPDATED',
    title: 'Loaded Flagship Demo Twin ($10,000 Cost Basis)',
    detail: 'AAPL, NVDA, MSFT, and TSLA initialized with illustrative DEMO DATA pricing.',
    timestamp: '2026-11-28T09:00:00Z',
  },
  {
    id: 'act-init-2',
    type: 'SIMULATION_RUN',
    title: 'Preconfigured Bear Drawdown (-20%) & Tech Shock (-25%)',
    detail: 'Available immediately in What-If Simulator and AI Stress Test Lab.',
    timestamp: '2026-11-28T09:05:00Z',
  },
];

export function loadPersistedState(): {
  portfolios: Portfolio[];
  activePortfolioId: string;
  simulations: SimulationConfig[];
  watchlist: string[];
  profile: UserProfile;
  settings: UserSettings;
  sessionActive: boolean;
  reports: DecisionReport[];
  activity: ActivityEvent[];
} {
  try {
    const rawPortfolios = localStorage.getItem(STORAGE_KEYS.portfolios);
    const parsedPortfolios = rawPortfolios ? (JSON.parse(rawPortfolios) as Portfolio[]) : null;
    const portfolios =
      Array.isArray(parsedPortfolios) && parsedPortfolios.length > 0
        ? parsedPortfolios
        : INITIAL_DEMO_PORTFOLIOS;

    const storedActiveId = localStorage.getItem(STORAGE_KEYS.activePortfolioId);
    const activePortfolioId =
      storedActiveId && portfolios.some((p) => p.id === storedActiveId)
        ? storedActiveId
        : portfolios[0].id;

    const rawSims = localStorage.getItem(STORAGE_KEYS.simulations);
    const parsedSims = rawSims ? (JSON.parse(rawSims) as SimulationConfig[]) : null;
    const simulations =
      Array.isArray(parsedSims) && parsedSims.length > 0
        ? parsedSims
        : INITIAL_SAVED_SIMULATIONS;

    const rawWatchlist = localStorage.getItem(STORAGE_KEYS.watchlist);
    const parsedWatchlist = rawWatchlist ? (JSON.parse(rawWatchlist) as string[]) : null;
    const watchlist = Array.isArray(parsedWatchlist) ? parsedWatchlist : DEFAULT_WATCHLIST;

    const rawProfile = localStorage.getItem(STORAGE_KEYS.profile);
    const profile = rawProfile
      ? { ...DEFAULT_USER_PROFILE, ...(JSON.parse(rawProfile) as Partial<UserProfile>) }
      : DEFAULT_USER_PROFILE;

    const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);
    const settings = rawSettings
      ? { ...DEFAULT_USER_SETTINGS, ...(JSON.parse(rawSettings) as Partial<UserSettings>) }
      : DEFAULT_USER_SETTINGS;

    const rawReports = localStorage.getItem(STORAGE_KEYS.reports);
    const parsedReports = rawReports ? (JSON.parse(rawReports) as DecisionReport[]) : [];
    const reports = Array.isArray(parsedReports) ? parsedReports : [];

    const rawActivity = localStorage.getItem(STORAGE_KEYS.activity);
    const parsedActivity = rawActivity ? (JSON.parse(rawActivity) as ActivityEvent[]) : null;
    const activity =
      Array.isArray(parsedActivity) && parsedActivity.length > 0
        ? parsedActivity
        : INITIAL_ACTIVITY_TIMELINE;

    const sessionActive = localStorage.getItem(STORAGE_KEYS.sessionActive) === 'true';

    return {
      portfolios,
      activePortfolioId,
      simulations,
      watchlist,
      profile,
      settings,
      sessionActive,
      reports,
      activity,
    };
  } catch {
    return {
      portfolios: INITIAL_DEMO_PORTFOLIOS,
      activePortfolioId: INITIAL_DEMO_PORTFOLIOS[0].id,
      simulations: INITIAL_SAVED_SIMULATIONS,
      watchlist: DEFAULT_WATCHLIST,
      profile: DEFAULT_USER_PROFILE,
      settings: DEFAULT_USER_SETTINGS,
      sessionActive: false,
      reports: [],
      activity: INITIAL_ACTIVITY_TIMELINE,
    };
  }
}

export function savePortfolios(portfolios: Portfolio[]): void {
  localStorage.setItem(STORAGE_KEYS.portfolios, JSON.stringify(portfolios));
}

export function saveActivePortfolioId(id: string): void {
  localStorage.setItem(STORAGE_KEYS.activePortfolioId, id);
}

export function saveSimulations(simulations: SimulationConfig[]): void {
  localStorage.setItem(STORAGE_KEYS.simulations, JSON.stringify(simulations));
}

export function saveWatchlist(watchlist: string[]): void {
  localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
}

export function saveUserProfile(profile: UserProfile): void {
  localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
}

export function saveUserSettings(settings: UserSettings): void {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function saveSessionActive(active: boolean): void {
  localStorage.setItem(STORAGE_KEYS.sessionActive, String(active));
}

export function saveDecisionReports(reports: DecisionReport[]): void {
  localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
}

export function saveActivityTimeline(activity: ActivityEvent[]): void {
  localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(activity));
}

export function resetAllDemoData(): void {
  savePortfolios(INITIAL_DEMO_PORTFOLIOS);
  saveActivePortfolioId(INITIAL_DEMO_PORTFOLIOS[0].id);
  saveSimulations(INITIAL_SAVED_SIMULATIONS);
  saveWatchlist(DEFAULT_WATCHLIST);
  saveUserProfile(DEFAULT_USER_PROFILE);
  saveDecisionReports([]);
  saveActivityTimeline(INITIAL_ACTIVITY_TIMELINE);
}
