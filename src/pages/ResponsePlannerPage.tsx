import { AlertTriangle, CheckCircle2, HelpCircle, Navigation } from 'lucide-react';
import { useState } from 'react';
import { PriorityText } from '../components/SeverityText.tsx';
import type { AssessmentRecord, PriorityLevel } from '../types/disaster.ts';

interface ResponsePlannerPageProps {
  assessments: AssessmentRecord[];
  activeAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
}

export function ResponsePlannerPage({
  assessments,
  activeAssessment,
  onSelectAssessment,
}: ResponsePlannerPageProps) {
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');

  const filteredActions =
    priorityFilter === 'All'
      ? activeAssessment.responseActions
      : activeAssessment.responseActions.filter((ra) => ra.priority === priorityFilter);

  const suggestedRoutes = activeAssessment.routes.filter(
    (r) => r.status === 'Suggested Route'
  );
  const verifiedRoutes = activeAssessment.routes.filter(
    (r) => r.status === 'Verified Safe'
  );
  const blockedRoutes = activeAssessment.routes.filter(
    (r) => r.status === 'Potentially Blocked'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Emergency Response Planner
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Triage priorities, response team dispatch recommendations, equipment checklists, and
            route verification status.
          </p>
        </div>

        <select
          aria-label="Select Assessment"
          value={activeAssessment.id}
          onChange={(e) => onSelectAssessment(e.target.value)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg max-w-xs"
        >
          {assessments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
      </div>

      {/* Priority Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setPriorityFilter(level)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                priorityFilter === level
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-600">
          Showing <span className="font-mono font-semibold">{filteredActions.length}</span>{' '}
          prioritized sector(s)
        </div>
      </div>

      {/* Required Priority Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Prioritized Assessment & Dispatch Matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4">Severity</th>
                <th className="py-2.5 px-4">Reason</th>
                <th className="py-2.5 px-4">Recommended Action</th>
                <th className="py-2.5 px-4">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredActions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                    No response actions match the selected priority filter.
                  </td>
                </tr>
              ) : (
                filteredActions.map((ra) => (
                  <tr key={ra.id} className="align-top hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div>{ra.location}</div>
                      {ra.investigationRequired && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                          <HelpCircle className="w-3 h-3" />
                          Further field investigation required
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <PriorityText level={ra.severity} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 max-w-xs leading-relaxed">
                      {ra.reason}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 max-w-md leading-relaxed">
                      <div>{ra.recommendedAction}</div>
                      <div className="mt-2 text-[11px] text-slate-500">
                        <strong className="text-slate-700">Teams:</strong>{' '}
                        {ra.recommendedTeams.join(' · ')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        <strong className="text-slate-700">Equipment:</strong>{' '}
                        {ra.equipment.join(' · ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <PriorityText level={ra.priority} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Route Distinction: Suggested Routes vs Verified Safe Routes vs Potentially Blocked */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <Navigation className="w-4 h-4 text-teal-700" />
              Suggested vs. Verified Safe Routes
            </h2>
            <span className="font-mono text-xs text-slate-500">
              {verifiedRoutes.length} verified · {suggestedRoutes.length} suggested
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Aerial visibility alone cannot guarantee bridge load capacity or downed power lines.
            Suggested routes require ground scout confirmation before being upgraded to Verified Safe.
          </p>

          <div className="space-y-3 pt-1">
            {[...verifiedRoutes, ...suggestedRoutes].length === 0 ? (
              <div className="text-xs text-slate-500 py-4">
                No passable candidate approach corridors identified yet.
              </div>
            ) : (
              [...verifiedRoutes, ...suggestedRoutes].map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{r.name}</span>
                    {r.status === 'Verified Safe' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Safe Route
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                        <Navigation className="w-3.5 h-3.5" />
                        Suggested Route (Unverified)
                      </span>
                    )}
                  </div>
                  <div className="text-slate-600">
                    {r.originLabel} → {r.destinationLabel} ·{' '}
                    <span className="font-mono">
                      {r.distanceKm.toFixed(1)} km (~{r.estimatedMinutes} min)
                    </span>
                  </div>
                  <p className="text-slate-700">{r.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Potentially Blocked Corridors
            </h2>
            <span className="font-mono text-xs text-red-700">{blockedRoutes.length} blocked</span>
          </div>
          <p className="text-xs text-slate-500">
            Routes obstructed by visible floodwater, structural rubble, or slope failure debris.
          </p>

          <div className="space-y-3 pt-1">
            {blockedRoutes.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">
                No blocked corridors flagged in this assessment.
              </div>
            ) : (
              blockedRoutes.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-lg border border-red-200 bg-red-50/40 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{r.name}</span>
                    <span className="font-semibold text-red-700">Potentially Blocked</span>
                  </div>
                  <div className="text-slate-600">
                    {r.originLabel} → {r.destinationLabel}
                  </div>
                  <p className="text-red-800">{r.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
