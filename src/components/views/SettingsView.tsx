import React, { useEffect, useState } from 'react';
import { CheckCircle2, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { fetchSystemHealth, type SystemHealthResponse } from '../../services/apiClient';
import { getFirebaseReadiness } from '../../services/firebaseClient';
import type {
  CurrencyCode,
  SimulationConfig,
  UserProfile,
  UserSettings,
} from '../../types/finance';

interface SettingsViewProps {
  profile: UserProfile;
  settings: UserSettings;
  savedSimulations: SimulationConfig[];
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: UserSettings) => void;
  onDeleteSimulation: (id: string) => void;
  onResetDemo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  settings,
  savedSimulations,
  onUpdateProfile,
  onUpdateSettings,
  onDeleteSimulation,
  onResetDemo,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [objectiveInput, setObjectiveInput] = useState(profile.investorObjective);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);

  const firebaseReadiness = getFirebaseReadiness();

  useEffect(() => {
    fetchSystemHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      name: nameInput.trim() || profile.name,
      email: emailInput.trim() || profile.email,
      investorObjective: objectiveInput,
    });
    setSavedToast('Profile preferences saved.');
    setTimeout(() => setSavedToast(null), 2500);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* User Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Investor Profile
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Primary Objective
            </label>
            <select
              value={objectiveInput}
              onChange={(e) =>
                setObjectiveInput(e.target.value as UserProfile['investorObjective'])
              }
              className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="Growth">Growth</option>
              <option value="Balanced">Balanced</option>
              <option value="Capital Preservation">Capital Preservation</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              Save Profile
            </button>
            {savedToast && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savedToast}
              </span>
            )}
          </div>
        </form>

        {/* Currency, Theme & Simulation Preferences */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Display & Portfolio Preferences
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Display Currency
            </label>
            <div className="flex gap-2">
              {(['USD', 'EUR', 'GBP'] as CurrencyCode[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, currency: cur })}
                  className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border cursor-pointer ${
                    settings.currency === cur
                      ? 'border-cyan-500 bg-cyan-50 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Interface Theme
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Midnight Navy
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  settings.theme === 'light'
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Crisp Slate Light
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-white/10 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Default Beta-Weighted Simulations
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Enable beta scaling automatically when launching What-If Simulator
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.defaultBetaMode}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultBetaMode: e.target.checked })
              }
              className="h-4 w-4 accent-indigo-600 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* API Integration Readiness & Demo Reset */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Integration Readiness & Demo Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live server capability flags (secrets remain isolated on the backend)
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Account ($10,000)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
            <p className="text-slate-500 dark:text-slate-400">Google Gemini API</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">
              {health
                ? health.integrations.geminiConfigured
                  ? 'Configured (Server-Side)'
                  : 'Key Not Set in Environment'
                : 'Checking server...'}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
            <p className="text-slate-500 dark:text-slate-400">True Markets Gateway</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">
              {health
                ? health.integrations.trueMarketsConfigured
                  ? 'Live Org Auth Configured'
                  : 'Demo Mode (Credentials Unset)'
                : 'Checking server...'}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
            <p className="text-slate-500 dark:text-slate-400">Firebase Auth & Firestore</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">
              {firebaseReadiness.configured
                ? `Configured (${firebaseReadiness.projectId})`
                : 'Local Storage Mode (Firebase Unset)'}
            </p>
          </div>
        </div>
      </div>

      {/* Saved Simulations Management */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120]/85 p-6">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
          Saved Simulations ({savedSimulations.length})
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-white/8">
          {savedSimulations.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                <p className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Market {s.marketShockPct}% · Tech {s.techSectorShockPct}% · Saved{' '}
                  {new Date(s.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteSimulation(s.id)}
                className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                aria-label={`Remove simulation ${s.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
