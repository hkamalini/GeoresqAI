import {
  Activity,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Route,
  Settings,
  ShieldAlert,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchAssessments,
  rerunAssessmentAgents,
  setAuthToken,
} from './lib/apiClient.ts';
import { AgentsPage } from './pages/AgentsPage.tsx';
import { AssessmentPage } from './pages/AssessmentPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { GeospatialMapPage } from './pages/GeospatialMapPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { ResponsePlannerPage } from './pages/ResponsePlannerPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { UploadPage } from './pages/UploadPage.tsx';
import type { AssessmentRecord, UserSession } from './types/disaster.ts';

type PageId =
  | 'dashboard'
  | 'upload'
  | 'assessment'
  | 'agents'
  | 'map'
  | 'planner'
  | 'reports'
  | 'settings';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Disaster Data Upload', icon: UploadCloud },
  { id: 'assessment', label: 'AI Assessment', icon: Activity },
  { id: 'agents', label: 'Agentic Workflow', icon: Cpu },
  { id: 'map', label: 'Geospatial Map', icon: MapPin },
  { id: 'planner', label: 'Response Planner', icon: Route },
  { id: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings & System', icon: Settings },
];

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [activeAssessmentId, setActiveAssessmentId] = useState<string>('');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform Demo Key quota exhaustion events
  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const loadAssessments = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const list = await fetchAssessments();
      setAssessments(list);
      if (list.length > 0) {
        setActiveAssessmentId((prev) =>
          prev && list.some((item) => item.id === prev) ? prev : list[0].id
        );
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load assessments.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadAssessments();
    }
  }, [user, loadAssessments]);

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setAssessments([]);
    setActiveAssessmentId('');
    setActivePage('dashboard');
  };

  const handleAssessmentCreated = (record: AssessmentRecord) => {
    setAssessments((prev) => [record, ...prev]);
    setActiveAssessmentId(record.id);
    setActivePage('assessment');
  };

  const handleRerunAgents = async (id: string) => {
    const updated = await rerunAssessmentAgents(id);
    setAssessments((prev) => prev.map((a) => (a.id === id ? updated : a)));
  };

  if (!user) {
    return (
      <>
        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <LoginPage onAuthenticated={(u) => setUser(u)} />
      </>
    );
  }

  const activeAssessment =
    assessments.find((a) => a.id === activeAssessmentId) || assessments[0] || null;

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-slate-900 text-slate-100 border-r border-slate-800 shrink-0">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              DisasterGuardAI
            </span>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-800 text-xs">
            <div className="font-semibold text-white truncate">{user.name}</div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {user.role} {user.isDemo ? '· Demo' : ''}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-64 max-w-[80vw] bg-slate-900 text-slate-100 flex flex-col z-50">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <span className="font-display text-base font-bold text-white">
                  DisasterGuardAI
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-300 hover:text-white"
                  aria-label="Close navigation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActivePage(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-800 text-slate-200 text-xs font-medium rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Contextual Bar */}
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span className="font-semibold text-slate-900">Control Room</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-700 font-medium truncate">
                  {currentNav?.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActivePage('upload')}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                New Assessment
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {dataError && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center justify-between">
                <span>{dataError}</span>
                <button
                  type="button"
                  onClick={loadAssessments}
                  className="font-semibold underline ml-4"
                >
                  Retry
                </button>
              </div>
            )}

            {loadingData && assessments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
                Loading assessment workspace...
              </div>
            ) : (
              <>
                {activePage === 'dashboard' && (
                  <DashboardPage
                    assessments={assessments}
                    activeAssessmentId={activeAssessmentId}
                    onSelectAssessment={setActiveAssessmentId}
                    onNavigate={(p) => setActivePage(p as PageId)}
                    gmpQuotaExceeded={gmpQuotaExceeded}
                  />
                )}

                {activePage === 'upload' && (
                  <UploadPage onAssessmentCreated={handleAssessmentCreated} />
                )}

                {activePage === 'assessment' && activeAssessment && (
                  <AssessmentPage
                    assessments={assessments}
                    activeAssessment={activeAssessment}
                    onSelectAssessment={setActiveAssessmentId}
                    onRerunAgents={handleRerunAgents}
                  />
                )}

                {activePage === 'agents' && activeAssessment && (
                  <AgentsPage
                    assessments={assessments}
                    activeAssessment={activeAssessment}
                    onSelectAssessment={setActiveAssessmentId}
                    onRerunAgents={handleRerunAgents}
                  />
                )}

                {activePage === 'map' && activeAssessment && (
                  <GeospatialMapPage
                    assessments={assessments}
                    activeAssessment={activeAssessment}
                    onSelectAssessment={setActiveAssessmentId}
                    gmpQuotaExceeded={gmpQuotaExceeded}
                  />
                )}

                {activePage === 'planner' && activeAssessment && (
                  <ResponsePlannerPage
                    assessments={assessments}
                    activeAssessment={activeAssessment}
                    onSelectAssessment={setActiveAssessmentId}
                  />
                )}

                {activePage === 'reports' && activeAssessment && (
                  <ReportsPage
                    assessments={assessments}
                    activeAssessment={activeAssessment}
                    onSelectAssessment={setActiveAssessmentId}
                  />
                )}

                {activePage === 'settings' && (
                  <SettingsPage
                    user={user}
                    onAssessmentsUpdated={(next) => {
                      setAssessments(next);
                      if (next.length > 0) setActiveAssessmentId(next[0].id);
                    }}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
