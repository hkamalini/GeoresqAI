import { CheckCircle2, RefreshCw, Server, Trash2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  clearUploadedData,
  fetchSystemStatus,
  resetDemoData,
} from '../lib/apiClient.ts';
import type { AssessmentRecord, SystemStatus, UserSession } from '../types/disaster.ts';

interface SettingsPageProps {
  user: UserSession;
  onAssessmentsUpdated: (next: AssessmentRecord[]) => void;
}

export function SettingsPage({ user, onAssessmentsUpdated }: SettingsPageProps) {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const s = await fetchSystemStatus();
      setStatus(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleResetDemo = async () => {
    setBusyAction('reset');
    setNotice(null);
    try {
      const next = await resetDemoData();
      onAssessmentsUpdated(next);
      await loadStatus();
      setNotice('Demonstration datasets restored.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearUploads = async () => {
    setBusyAction('clear');
    setNotice(null);
    try {
      const next = await clearUploadedData();
      onAssessmentsUpdated(next);
      await loadStatus();
      setNotice('User-uploaded assessments cleared; baseline demo datasets retained.');
    } finally {
      setBusyAction(null);
    }
  };

  const StatusIndicator = ({ ok, label }: { ok: boolean; label: string }) => (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        ok ? 'text-emerald-700' : 'text-amber-700'
      }`}
    >
      {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      {label}
    </span>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Settings & System Information
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Server-side API integration checks, model availability, runtime diagnostics, and
            dataset management.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* API & Model Integration Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            API & Model Configuration Status
          </h2>
          <p className="text-xs text-slate-500">
            Credentials are read exclusively from server environment variables and are never exposed
            to browser bundles.
          </p>

          {status ? (
            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">Gemini Vision & Agentic API</div>
                  <div className="text-[11px] text-slate-500">
                    Model: <span className="font-mono">{status.activeModel}</span>
                  </div>
                </div>
                <StatusIndicator
                  ok={status.geminiConfigured}
                  label={status.geminiConfigured ? 'Connected' : 'Fallback Demo Mode'}
                />
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">Google Maps Platform</div>
                  <div className="text-[11px] text-slate-500">
                    Maps JS SDK, AdvancedMarker & Routes API
                  </div>
                </div>
                <StatusIndicator
                  ok={status.mapsConfigured}
                  label={status.mapsConfigured ? 'Configured' : 'Offline Grid Fallback'}
                />
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">
                    Georeferencing & Earth Observation
                  </div>
                  <div className="text-[11px] text-slate-500">
                    WGS84 pinhole camera projection & GeoJSON export
                  </div>
                </div>
                <StatusIndicator ok={status.earthObservationAvailable} label="Active" />
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 py-4">Loading configuration status...</div>
          )}
        </div>

        {/* Runtime & Session Info */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900 inline-flex items-center gap-2">
            <Server className="w-4 h-4 text-teal-700" />
            Runtime & Operator Session
          </h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Authenticated Operator</div>
              <div className="font-semibold text-slate-900 mt-0.5 truncate">{user.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{user.role}</div>
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Session Type</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {user.isDemo ? 'Demo Access' : 'Registered Account'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Runtime Environment</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                Node {status?.nodeVersion || '—'} ({status?.environment || '—'})
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Stored Assessments</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {status?.totalAssessments ?? '—'} total ({status?.uploadedAssessments ?? 0} user)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Management */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900">Data Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Restore demonstration scenarios or clear user-uploaded assessments from workspace storage.
          </p>
        </div>

        {notice && (
          <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-800">
            {notice}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleResetDemo}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {busyAction === 'reset' ? 'Restoring...' : 'Restore Demo Datasets'}
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleClearUploads}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-red-300 hover:bg-red-50 text-red-700 text-xs font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {busyAction === 'clear' ? 'Clearing...' : 'Clear User Uploads'}
          </button>
        </div>
      </div>
    </div>
  );
}
