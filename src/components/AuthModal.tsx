import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Shield, UserCheck, X } from 'lucide-react';
import { getFirebaseReadiness } from '../services/firebaseClient';
import type { UserProfile } from '../types/finance';
import { BrandLogo } from './BrandLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onContinueDemo: (name?: string, objective?: UserProfile['investorObjective']) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  profile,
  onContinueDemo,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(profile.name.replace(' (Demo Judge)', ''));
  const [objective, setObjective] = useState<UserProfile['investorObjective']>(
    profile.investorObjective
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const firebaseStatus = getFirebaseReadiness();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setFeedback('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFeedback('Password must be at least 6 characters.');
      return;
    }
    if (!firebaseStatus.configured) {
      setFeedback(
        'Firebase Authentication is not configured in this environment (VITE_FIREBASE_API_KEY is unset). MarketTwin AI will never simulate a fake Firebase sign-in—use Demo Mode below to explore the full workspace.'
      );
      return;
    }
    setFeedback(
      'Firebase web configuration detected. Connect your Firebase Auth SDK handler to complete live sign-in, or use Demo Mode immediately.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B1120] p-6 sm:p-7 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5">
          <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
            {mode === 'signin' ? 'Sign In to MarketTwin AI' : 'Create Investor Twin Account'}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Firebase-ready authentication architecture with instant unauthenticated Demo Mode.
          </p>
        </div>

        {/* Honest Firebase Readiness Banner */}
        <div
          className={`mt-4 rounded-xl border p-3.5 text-xs flex items-start gap-3 ${
            firebaseStatus.configured
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
          }`}
        >
          {firebaseStatus.configured ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          )}
          <div>
            <p className="font-semibold">
              {firebaseStatus.configured
                ? `Firebase Auth Configured (${firebaseStatus.projectId})`
                : 'Firebase Auth Not Configured'}
            </p>
            <p className="mt-0.5 opacity-90 leading-relaxed">{firebaseStatus.statusMessage}</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 flex p-1 rounded-lg bg-slate-900 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setFeedback(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'signin' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setFeedback(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jordan Taylor"
                className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="investor@domain.com"
              className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>

          {feedback && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{feedback}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg border border-white/15 bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            {mode === 'signin' ? 'Sign In with Firebase Auth' : 'Create Firebase Account'}
          </button>
        </form>

        {/* Instant Demo Entry */}
        <div className="mt-5 pt-5 border-t border-white/10">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div>
              <p className="text-sm font-semibold text-white">Hackathon Demo Mode</p>
              <p className="text-xs text-slate-400">
                Explore with $10,000 sample portfolio and local browser persistence.
              </p>
            </div>
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value as UserProfile['investorObjective'])}
              aria-label="Demo investor objective"
              className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="Growth">Growth</option>
              <option value="Balanced">Balanced</option>
              <option value="Capital Preservation">Capital Preservation</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => onContinueDemo(fullName.trim() || 'Alex Morgan (Demo Judge)', objective)}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:brightness-110 text-white transition-all cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            Enter Demo Workspace Immediately
          </button>
        </div>
      </div>
    </div>
  );
};
