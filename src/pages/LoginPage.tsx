import { ShieldAlert, UserCheck } from 'lucide-react';
import { useState } from 'react';
import {
  loginWithCredentials,
  registerAccount,
  startDemoSession,
} from '../lib/apiClient.ts';
import type { UserRole, UserSession } from '../types/disaster.ts';

interface LoginPageProps {
  onAuthenticated: (user: UserSession) => void;
}

const ROLES: Array<{ role: UserRole; description: string }> = [
  {
    role: 'Administrator',
    description: 'Full system configuration, data governance, and multi-incident oversight.',
  },
  {
    role: 'Disaster Analyst',
    description: 'Imagery upload, AI vision verification, georeferencing, and agent auditing.',
  },
  {
    role: 'Emergency Responder',
    description: 'Field triage priorities, accessible route planning, and dispatch exports.',
  },
];

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('Disaster Analyst');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await loginWithCredentials(email, password, role)
          : await registerAccount(email, password, name, role);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await startDemoSession(role);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-between">
      <header className="bg-slate-900 text-white border-b border-slate-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
              DisasterGuardAI
            </span>
          </div>
          <span className="text-xs text-slate-300 hidden sm:inline">
            Emergency Assessment & Geospatial Intelligence Operations
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          {/* Left Context Panel */}
          <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-teal-400">
                Multi-Modal Crisis Intelligence
              </p>
              <h1 className="font-display text-2xl font-bold text-white mt-2 leading-snug">
                Rapid assessment from satellite, UAV, and field imagery.
              </h1>
              <p className="text-sm text-slate-300 mt-4 leading-relaxed">
                Identify affected structures, stranded vehicles, flood boundaries, and candidate
                access routes through a transparent six-agent reasoning pipeline.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800 space-y-3 text-xs text-slate-300">
              <p>01. Computer vision detection with surface-damage caveats</p>
              <p>02. GNSS pinhole georeferencing & GCP accuracy reporting</p>
              <p>03. Six-agent triage, response planning & GeoJSON/CSV/PDF exports</p>
            </div>
          </div>

          {/* Right Auth Form */}
          <div className="lg:col-span-7 p-8">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {mode === 'login' ? 'Operator Sign In' : 'Create Operator Account'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Passwords are salted and hashed with scrypt on the server.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="op-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="op-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}

              <div>
                <label htmlFor="op-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="op-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@agency.gov"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label htmlFor="op-pass" className="block text-xs font-medium text-slate-700 mb-1">
                  Password {mode === 'register' && '(minimum 8 characters)'}
                </label>
                <input
                  id="op-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Operational Role
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ROLES.map((r) => {
                    const active = role === r.role;
                    return (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => setRole(r.role)}
                        className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'border-teal-600 bg-teal-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <div className="font-semibold text-slate-900">{r.role}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {r.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {loading
                    ? 'Authenticating...'
                    : mode === 'login'
                    ? 'Sign In to Control Room'
                    : 'Create Account & Enter'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDemoAccess}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-teal-700 hover:bg-teal-600 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4" />
                  Demo Access ({role.split(' ')[0]})
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>

      <footer className="px-6 py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
        DisasterGuardAI · Academic & Emergency Response Assessment Platform
      </footer>
    </div>
  );
}
