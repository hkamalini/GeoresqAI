import { Download, FileJson, FileSpreadsheet, FileText, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { DamageText, PriorityText } from '../components/SeverityText.tsx';
import { downloadAnnotatedImage } from '../lib/annotatedCanvas.ts';
import { downloadAuthenticatedExport } from '../lib/apiClient.ts';
import { downloadAssessmentPdf } from '../lib/pdfExport.ts';
import type { AssessmentRecord } from '../types/disaster.ts';

interface ReportsPageProps {
  assessments: AssessmentRecord[];
  activeAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
}

export function ReportsPage({
  assessments,
  activeAssessment,
  onSelectAssessment,
}: ReportsPageProps) {
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const runExport = async (kind: string, fn: () => Promise<void> | void) => {
    setExporting(kind);
    setExportError(null);
    try {
      await fn();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : `Failed to export ${kind}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Assessment Reports & Multi-Format Exports
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Generate structured emergency response reports in CSV, GeoJSON, PDF, and annotated PNG
            imagery.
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

      {/* Export Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          disabled={exporting !== null}
          onClick={() =>
            runExport('CSV', () =>
              downloadAuthenticatedExport(
                `/api/assessments/${encodeURIComponent(activeAssessment.id)}/export/csv`,
                `${activeAssessment.id}_detections.csv`
              )
            )
          }
          className="flex items-center justify-between p-4 bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors text-left"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">Export CSV Table</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              ID, class, bbox, confidence, lat/lng, damage
            </div>
          </div>
          <FileSpreadsheet className="w-5 h-5 text-teal-700 shrink-0" />
        </button>

        <button
          type="button"
          disabled={exporting !== null}
          onClick={() =>
            runExport('GeoJSON', () =>
              downloadAuthenticatedExport(
                `/api/assessments/${encodeURIComponent(activeAssessment.id)}/export/geojson`,
                `${activeAssessment.id}.geojson`
              )
            )
          }
          className="flex items-center justify-between p-4 bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors text-left"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">Export GeoJSON</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              WGS84 points & candidate route lines
            </div>
          </div>
          <FileJson className="w-5 h-5 text-teal-700 shrink-0" />
        </button>

        <button
          type="button"
          disabled={exporting !== null}
          onClick={() => runExport('PDF', () => downloadAssessmentPdf(activeAssessment))}
          className="flex items-center justify-between p-4 bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors text-left"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">Download PDF Report</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Full briefing, agents & limitations
            </div>
          </div>
          <FileText className="w-5 h-5 text-teal-700 shrink-0" />
        </button>

        <button
          type="button"
          disabled={exporting !== null}
          onClick={() =>
            runExport('Annotated PNG', () =>
              downloadAnnotatedImage(
                activeAssessment.imageUrl,
                activeAssessment.detections,
                `${activeAssessment.id}_annotated.png`
              )
            )
          }
          className="flex items-center justify-between p-4 bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors text-left"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">Annotated Image (PNG)</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              High-res imagery with bounding boxes
            </div>
          </div>
          <ImageIcon className="w-5 h-5 text-teal-700 shrink-0" />
        </button>
      </div>

      {exportError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {exportError}
        </div>
      )}

      {/* Printable Report Document Preview */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-teal-700">
              DisasterGuardAI Situation Report
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
              {activeAssessment.title}
            </h2>
            <div className="text-xs text-slate-500 mt-1">
              {activeAssessment.disasterType} · {activeAssessment.locationName} · Captured{' '}
              <span className="font-mono">{activeAssessment.capturedAt}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <PriorityText level={activeAssessment.overallSeverity} />
            <button
              type="button"
              onClick={() => runExport('PDF', () => downloadAssessmentPdf(activeAssessment))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Save PDF
            </button>
          </div>
        </div>

        <section className="space-y-2">
          <h3 className="font-display text-sm font-bold text-slate-900">
            01. Executive Summary & Image Metadata
          </h3>
          <p className="text-xs text-slate-700 leading-relaxed">
            {activeAssessment.executiveSummary}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 text-xs">
            <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Image Source</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {activeAssessment.imageSource}
              </div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Analysis Engine</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {activeAssessment.analysisMode}
              </div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Georeferencing</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {activeAssessment.georeferencingSummary.accuracyStatus}
              </div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-100">
              <div className="text-[11px] text-slate-500">Dataset Origin</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {activeAssessment.isDemoData ? 'Demonstration Dataset' : 'User Uploaded'}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-sm font-bold text-slate-900">
            02. Detection & Damage Classification Summary ({activeAssessment.detections.length})
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2 px-3">ID</th>
                  <th className="py-2 px-3">Class</th>
                  <th className="py-2 px-3">Label</th>
                  <th className="py-2 px-3 text-right">Conf</th>
                  <th className="py-2 px-3">Coordinates</th>
                  <th className="py-2 px-3">Damage Indicator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeAssessment.detections.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 px-3 font-mono text-slate-500">{d.id}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">{d.category}</td>
                    <td className="py-2 px-3 text-slate-700">{d.label}</td>
                    <td className="py-2 px-3 font-mono text-right">
                      {(d.confidence * 100).toFixed(0)}%
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                      {d.latitude !== null && d.longitude !== null
                        ? `${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}`
                        : 'Ungeoreferenced'}
                    </td>
                    <td className="py-2 px-3">
                      <DamageText classification={d.damageClassification} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-sm font-bold text-slate-900">
            03. Multi-Agent Reasoning & Recommended Actions
          </h3>
          <div className="space-y-2 text-xs">
            {activeAssessment.agents.map((ag) => (
              <div key={ag.id} className="p-3 bg-slate-50 rounded border border-slate-100">
                <span className="font-semibold text-slate-900">
                  {ag.stepOrder}. {ag.name}:
                </span>{' '}
                <span className="text-slate-700">{ag.outputSummary}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-1.5 pt-2 border-t border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            04. Limitations & Confidence Information
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
            {activeAssessment.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
