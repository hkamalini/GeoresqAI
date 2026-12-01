import { Compass, Download, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useState } from 'react';
import { DisasterMapView } from '../components/DisasterMapView.tsx';
import { DamageText } from '../components/SeverityText.tsx';
import { CATEGORY_COLOR_MAP } from '../lib/annotatedCanvas.ts';
import { downloadAuthenticatedExport } from '../lib/apiClient.ts';
import type {
  AssessmentRecord,
  Detection,
  DetectionCategory,
} from '../types/disaster.ts';

interface GeospatialMapPageProps {
  assessments: AssessmentRecord[];
  activeAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
  gmpQuotaExceeded: boolean;
}

const ALL_CATEGORIES: DetectionCategory[] = [
  'People',
  'Vehicles',
  'Buildings',
  'Roads',
  'Water-affected regions',
  'Damaged structures',
  'Inaccessible areas',
];

export function GeospatialMapPage({
  assessments,
  activeAssessment,
  onSelectAssessment,
  gmpQuotaExceeded,
}: GeospatialMapPageProps) {
  const [selectedCategories, setSelectedCategories] = useState<Set<DetectionCategory>>(
    () => new Set(ALL_CATEGORIES)
  );
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [scopeAll, setScopeAll] = useState(false);

  const toggleCategory = (cat: DetectionCategory) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleExportGeoJson = async () => {
    await downloadAuthenticatedExport(
      `/api/assessments/${encodeURIComponent(activeAssessment.id)}/export/geojson`,
      `${activeAssessment.id}.geojson`
    );
  };

  const geo = activeAssessment.georeferencingSummary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Geospatial Map & Location Intelligence
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            GNSS sensor projection, camera-intrinsic coordinate mapping, and emergency corridor
            visualization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setScopeAll(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !scopeAll ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Active Incident
            </button>
            <button
              type="button"
              onClick={() => setScopeAll(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scopeAll ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              All Incidents
            </button>
          </div>

          {!scopeAll && (
            <select
              aria-label="Select Assessment"
              value={activeAssessment.id}
              onChange={(e) => {
                setSelectedDetection(null);
                onSelectAssessment(e.target.value);
              }}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg max-w-xs"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportGeoJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export GeoJSON
          </button>
        </div>
      </div>

      {/* Category Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-2.5">
        <span className="text-xs font-semibold text-slate-700 mr-2">Map Markers:</span>
        {ALL_CATEGORIES.map((cat) => {
          const active = selectedCategories.has(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => toggleCategory(cat)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: CATEGORY_COLOR_MAP[cat] }}
              />
              {cat}
            </button>
          );
        })}
      </div>

      {/* Map + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <DisasterMapView
            assessments={assessments}
            activeAssessment={scopeAll ? null : activeAssessment}
            selectedCategories={selectedCategories}
            selectedDetectionId={selectedDetection?.id || null}
            onSelectDetection={setSelectedDetection}
            heightClass="h-[480px]"
            showRoutes={true}
            gmpQuotaExceeded={gmpQuotaExceeded}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Georeferencing & Positional Accuracy Panel */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-teal-700" />
                Georeferencing & Accuracy
              </span>
              {geo.accuracyStatus === 'Verified' ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                  <ShieldQuestion className="w-3.5 h-3.5" />
                  Unverified
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="bg-slate-50 p-2 rounded border border-slate-100">
                <div className="text-[11px] text-slate-500">Measured Error</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {geo.meanPositionalErrorMeters !== null
                    ? `${geo.meanPositionalErrorMeters.toFixed(2)} m`
                    : 'Unverified'}
                </div>
              </div>
              <div className="bg-slate-50 p-2 rounded border border-slate-100">
                <div className="text-[11px] text-slate-500">Target Max Error</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  ≤ {geo.targetMaxErrorMeters} m
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{geo.methodDescription}</p>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-[11px] font-mono text-slate-600">
              <div>
                Sensor Lat:{' '}
                {activeAssessment.cameraMetadata.latitude !== null
                  ? activeAssessment.cameraMetadata.latitude.toFixed(5)
                  : 'N/A'}
              </div>
              <div>
                Sensor Lng:{' '}
                {activeAssessment.cameraMetadata.longitude !== null
                  ? activeAssessment.cameraMetadata.longitude.toFixed(5)
                  : 'N/A'}
              </div>
              <div>Alt: {activeAssessment.cameraMetadata.altitudeMeters ?? 'N/A'} m</div>
              <div>Pitch: {activeAssessment.cameraMetadata.pitchDegrees ?? 'N/A'}°</div>
            </div>
          </div>

          {/* Selected Detection Inspector */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <h2 className="font-display text-xs font-bold text-slate-900 mb-2">
              Marker Coordinate Inspector
            </h2>
            {selectedDetection ? (
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-900">{selectedDetection.label}</div>
                <div className="text-slate-600">
                  Category: {selectedDetection.category} · Confidence:{' '}
                  <span className="font-mono">{(selectedDetection.confidence * 100).toFixed(0)}%</span>
                </div>
                <div>
                  <DamageText classification={selectedDetection.damageClassification} />
                </div>
                <div className="font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200 text-slate-800">
                  Lat:{' '}
                  {selectedDetection.latitude !== null
                    ? selectedDetection.latitude.toFixed(6)
                    : 'Ungeoreferenced'}{' '}
                  | Lng:{' '}
                  {selectedDetection.longitude !== null
                    ? selectedDetection.longitude.toFixed(6)
                    : 'Ungeoreferenced'}
                </div>
                <p className="text-slate-600 leading-relaxed">{selectedDetection.notes}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Click any map pin or select a detection row below to inspect its projected WGS84
                coordinates and damage notes.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Georeferenced Features List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 text-xs font-bold text-slate-900">
          Detection Coordinate Ledger ({activeAssessment.locationName})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2 px-4">ID</th>
                <th className="py-2 px-4">Class</th>
                <th className="py-2 px-4">Label</th>
                <th className="py-2 px-4 font-mono">Latitude</th>
                <th className="py-2 px-4 font-mono">Longitude</th>
                <th className="py-2 px-4">Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeAssessment.detections
                .filter((d) => selectedCategories.has(d.category))
                .map((d) => (
                  <tr
                    key={d.id}
                    onClick={() => setSelectedDetection(d)}
                    className={`cursor-pointer hover:bg-slate-50 ${
                      selectedDetection?.id === d.id ? 'bg-teal-50/50' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono text-slate-500">{d.id}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{d.category}</td>
                    <td className="py-2.5 px-4 text-slate-700">{d.label}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-800">
                      {d.latitude !== null ? d.latitude.toFixed(6) : 'Ungeoreferenced'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-800">
                      {d.longitude !== null ? d.longitude.toFixed(6) : 'Ungeoreferenced'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{d.accuracyStatus}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
