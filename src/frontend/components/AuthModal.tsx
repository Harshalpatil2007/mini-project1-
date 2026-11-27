import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../api/client';
import type { User } from '../types';

export type AuthMode = 'login' | 'register' | 'admin';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthMode;
  onClose: () => void;
  onSuccess: (token: string, user: User) => void;
}

interface AdminStatus {
  hasAdmin: boolean;
  hasEnvPasscode: boolean;
  needsSetup: boolean;
}

export function AuthModal({ isOpen, initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen || mode !== 'admin') return;
    let active = true;
    apiRequest<AdminStatus>('/api/auth/admin-status')
      .then((status) => {
        if (active) setAdminStatus(status);
      })
      .catch(() => {
        if (active) setAdminStatus(null);
      });
    return () => {
      active = false;
    };
  }, [isOpen, mode]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, phone, address }),
        });
        onSuccess(res.token, res.user);
      } else if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onSuccess(res.token, res.user);
      } else {
        if (adminStatus?.needsSetup) {
          const res = await apiRequest<{ token: string; user: User }>('/api/auth/admin-setup', {
            method: 'POST',
            body: JSON.stringify({ name, email, password }),
          });
          onSuccess(res.token, res.user);
        } else {
          const res = await apiRequest<{ token: string; user: User }>('/api/auth/admin-login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          });
          onSuccess(res.token, res.user);
        }
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach server. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-slate-900">
              {mode === 'register'
                ? 'Create Citizen Account'
                : mode === 'admin'
                ? adminStatus?.needsSetup
                  ? 'First-Run Admin Setup'
                  : 'Administrator Sign In'
                : 'Citizen Sign In'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {mode === 'admin'
                ? adminStatus?.needsSetup
                  ? 'Claim the initial administrator account for this system.'
                  : 'Access municipal fleet scheduling, user oversight, and reports.'
                : 'Classify waste items and manage pickup requests.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              User Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError('');
              }}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Login
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5"
            >
              <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'admin' && adminStatus?.needsSetup && (
            <div className="p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
              No administrator account is configured yet. Complete this form once to create your primary administrator credentials.
            </div>
          )}

          {(mode === 'register' || (mode === 'admin' && adminStatus?.needsSetup)) && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1">
              {mode === 'admin' && adminStatus?.hasEnvPasscode
                ? 'Administrator Email (Optional if using Passcode)'
                : 'Email Address'}
            </label>
            <input
              id="auth-email"
              type="email"
              required={!(mode === 'admin' && adminStatus?.hasEnvPasscode)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'admin' ? 'admin@ecosort.local' : 'citizen@example.com'}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1">
              {mode === 'admin' && adminStatus?.hasEnvPasscode ? 'Password or Admin Passcode' : 'Password'}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'admin' && adminStatus?.needsSetup ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'admin' && adminStatus?.needsSetup
                  ? 'Minimum 8 characters'
                  : 'Enter your password'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                />
              </div>
              <div>
                <label htmlFor="auth-address" className="block text-sm font-medium text-slate-700 mb-1">
                  Default Address
                </label>
                <input
                  id="auth-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Sector 4, Green Park"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading
              ? 'Verifying...'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'admin'
              ? adminStatus?.needsSetup
                ? 'Claim Administrator Account'
                : 'Sign In to Admin Console'
              : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
