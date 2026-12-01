import {
  ArrowRight,
  Cpu,
  FileText,
  MapPin,
  UploadCloud,
} from 'lucide-react';
import { useMemo } from 'react';
import { DisasterMapView } from '../components/DisasterMapView.tsx';
import { PriorityText } from '../components/SeverityText.tsx';
import type { AssessmentRecord, PriorityLevel } from '../types/disaster.ts';

interface DashboardPageProps {
  assessments: AssessmentRecord[];
  activeAssessmentId: string;
  onSelectAssessment: (id: string) => void;
  onNavigate: (page: string) => void;
  gmpQuotaExceeded: boolean;
}

export function DashboardPage({
  assessments,
  activeAssessmentId,
  onSelectAssessment,
  onNavigate,
  gmpQuotaExceeded,
}: DashboardPageProps) {
  const stats = useMemo(() => {
    let people = 0;
    let affectedBuildings = 0;
    let highPriorityLocations = 0;
    let accessibleRoutes = 0;
    let blockedRoutes = 0;

    const bySeverity: Record<PriorityLevel, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };

    const byDisaster: Record<string, number> = {};

    for (const a of assessments) {
      bySeverity[a.overallSeverity] = (bySeverity[a.overallSeverity] || 0) + 1;
      byDisaster[a.disasterType] = (byDisaster[a.disasterType] || 0) + 1;

      for (const d of a.detections) {
        if (d.category === 'People') people += 1;
        if (
          (d.category === 'Buildings' || d.category === 'Damaged structures') &&
          d.damageClassification !== 'No visible damage'
        ) {
          affectedBuildings += 1;
        }
      }

      for (const ra of a.responseActions) {
        if (ra.priority === 'Critical' || ra.priority === 'High') {
          highPriorityLocations += 1;
        }
      }

      for (const r of a.routes) {
        if (r.status === 'Potentially Blocked') blockedRoutes += 1;
        else accessibleRoutes += 1;
      }
    }

    return {
      totalAssessments: assessments.length,
      activeIncidents: assessments.filter(
        (a) => a.overallSeverity === 'Critical' || a.overallSeverity === 'High'
      ).length,
      people,
      affectedBuildings,
      highPriorityLocations,
      accessibleRoutes,
      blockedRoutes,
      bySeverity,
      byDisaster,
    };
  }, [assessments]);

  const maxDisasterCount = Math.max(1, ...Object.values(stats.byDisaster));

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Operations Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live situational metrics from uploaded imagery and clearly labeled demonstration datasets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4" />
            Upload Disaster Data
          </button>
          <button
            type="button"
            onClick={() => onNavigate('agents')}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <Cpu className="w-4 h-4 text-slate-600" />
            Agent Workflow
          </button>
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-slate-600" />
            Geospatial Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-slate-600" />
            Exports
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Total Assessments</div>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            {stats.totalAssessments}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {assessments.filter((a) => !a.isDemoData).length} uploaded ·{' '}
            {assessments.filter((a) => a.isDemoData).length} demo
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Active High Incidents</div>
          <div className="font-mono text-2xl font-bold text-red-700 mt-1">
            {stats.activeIncidents}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Critical or High triage</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Detected People Clusters</div>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            {stats.people}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Visible in survey frames</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Affected Structures</div>
          <div className="font-mono text-2xl font-bold text-orange-700 mt-1">
            {stats.affectedBuildings}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Visible surface indicators</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Priority Zones</div>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            {stats.highPriorityLocations}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Requiring immediate dispatch</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 font-medium">Corridor Status</div>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            <span className="text-emerald-700">{stats.accessibleRoutes}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-red-700">{stats.blockedRoutes}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Suggested vs Blocked</div>
        </div>
      </div>

      {/* Charts & Map Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Severity & Activity Charts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Severity Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Breakdown across all active and demonstration assessments
            </p>
            <div className="mt-4 space-y-3">
              {(
                [
                  { label: 'Critical', count: stats.bySeverity.Critical, bar: 'bg-red-600' },
                  { label: 'High', count: stats.bySeverity.High, bar: 'bg-orange-500' },
                  { label: 'Medium', count: stats.bySeverity.Medium, bar: 'bg-amber-500' },
                  { label: 'Low', count: stats.bySeverity.Low, bar: 'bg-emerald-600' },
                ] as const
              ).map((item) => {
                const pct =
                  stats.totalAssessments > 0
                    ? Math.round((item.count / stats.totalAssessments) * 100)
                    : 0;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="font-mono text-slate-600">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.bar} rounded-full transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Disaster Activity by Hazard Type
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Assessments grouped by primary incident category
            </p>
            <div className="mt-4 space-y-2.5">
              {Object.entries(stats.byDisaster).map(([type, count]) => (
                <div key={type} className="flex items-center gap-3 text-xs">
                  <span className="w-32 text-slate-700 font-medium truncate">{type}</span>
                  <div className="flex-1 h-5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-slate-800 rounded transition-all"
                      style={{ width: `${(count / maxDisasterCount) * 100}%` }}
                    />
                  </div>
                  <span className="font-mono text-slate-800 w-6 text-right">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Geographic Overview Map */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Geographic Overview
              </h2>
              <p className="text-xs text-slate-500">
                All georeferenced detections across loaded assessments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              Full Map Inspector
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <DisasterMapView
            assessments={assessments}
            heightClass="h-[340px]"
            showRoutes={true}
            gmpQuotaExceeded={gmpQuotaExceeded}
          />
        </div>
      </div>

      {/* Recent Assessments Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Recent Disaster Assessments
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select an incident to inspect AI detections, agent reasoning, or response plans.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Incident Title</th>
                <th className="py-2.5 px-4">Hazard</th>
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4">Dataset Origin</th>
                <th className="py-2.5 px-4 text-right">Detections</th>
                <th className="py-2.5 px-4">Severity</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {assessments.map((a) => {
                const isActive = a.id === activeAssessmentId;
                return (
                  <tr
                    key={a.id}
                    className={`hover:bg-slate-50 transition-colors ${
                      isActive ? 'bg-teal-50/40' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">{a.title}</td>
                    <td className="py-3 px-4 text-slate-600">{a.disasterType}</td>
                    <td className="py-3 px-4 text-slate-600">{a.locationName}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {a.isDemoData ? (
                        <span className="text-amber-700 font-medium">Demonstration Data</span>
                      ) : (
                        <span className="text-teal-700 font-medium">User Uploaded</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-right text-slate-800">
                      {a.detections.length}
                    </td>
                    <td className="py-3 px-4">
                      <PriorityText level={a.overallSeverity} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAssessment(a.id);
                          onNavigate('assessment');
                        }}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
                      >
                        Inspect →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
