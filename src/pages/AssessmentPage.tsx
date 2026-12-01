import { Download, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { AnnotatedImageViewer } from '../components/AnnotatedImageViewer.tsx';
import { DamageText, PriorityText } from '../components/SeverityText.tsx';
import { CATEGORY_COLOR_MAP, downloadAnnotatedImage } from '../lib/annotatedCanvas.ts';
import type {
  AssessmentRecord,
  Detection,
  DetectionCategory,
} from '../types/disaster.ts';

interface AssessmentPageProps {
  assessments: AssessmentRecord[];
  activeAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
  onRerunAgents: (id: string) => Promise<void>;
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

export function AssessmentPage({
  assessments,
  activeAssessment,
  onSelectAssessment,
  onRerunAgents,
}: AssessmentPageProps) {
  const [visibleCategories, setVisibleCategories] = useState<Set<DetectionCategory>>(
    () => new Set(ALL_CATEGORIES)
  );
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [rerunning, setRerunning] = useState(false);

  const toggleCategory = (cat: DetectionCategory) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleRerun = async () => {
    setRerunning(true);
    try {
      await onRerunAgents(activeAssessment.id);
    } finally {
      setRerunning(false);
    }
  };

  const handleDownloadAnnotated = async () => {
    await downloadAnnotatedImage(
      activeAssessment.imageUrl,
      activeAssessment.detections,
      `${activeAssessment.id}_annotated.png`,
      visibleCategories
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Assessment Picker */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            AI Disaster Assessment & Vision Detection
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
            <span>{activeAssessment.disasterType}</span>
            <span aria-hidden="true">·</span>
            <span>{activeAssessment.locationName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-800">{activeAssessment.analysisMode}</span>
            {activeAssessment.isDemoData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">Demonstration Dataset</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                {a.title} {a.isDemoData ? '(Demo)' : '(Uploaded)'}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRerun}
            disabled={rerunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rerunning ? 'animate-spin' : ''}`} />
            {rerunning ? 'Running Gemini AI...' : 'Run Live Gemini Vision'}
          </button>

          <button
            type="button"
            onClick={handleDownloadAnnotated}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Annotated PNG
          </button>
        </div>
      </div>

      {/* Explainability & Honest Limitations Notice */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-900">Assessment Summary</span>
            <PriorityText level={activeAssessment.overallSeverity} />
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            {activeAssessment.executiveSummary}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            Note: Visual object detection classifies surface indicators only; it cannot verify hidden internal structural integrity without field inspection.
          </p>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-2.5">
        <span className="text-xs font-semibold text-slate-700 mr-2">Detection Layers:</span>
        {ALL_CATEGORIES.map((cat) => {
          const active = visibleCategories.has(cat);
          const count = activeAssessment.detections.filter((d) => d.category === cat).length;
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
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Original vs Annotated Imagery Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <AnnotatedImageViewer
          imageUrl={activeAssessment.imageUrl}
          alt={`${activeAssessment.title} original`}
          detections={activeAssessment.detections}
          visibleCategories={visibleCategories}
          selectedDetectionId={selectedDetection?.id || null}
          onSelectDetection={setSelectedDetection}
          showBoxes={false}
        />
        <AnnotatedImageViewer
          imageUrl={activeAssessment.imageUrl}
          alt={`${activeAssessment.title} annotated`}
          detections={activeAssessment.detections}
          visibleCategories={visibleCategories}
          selectedDetectionId={selectedDetection?.id || null}
          onSelectDetection={setSelectedDetection}
          showBoxes={true}
        />
      </div>

      {activeAssessment.comparisonImageUrl && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="font-display text-sm font-bold text-slate-900 mb-2">
            Pre-Disaster Reference Imagery (Change Comparison)
          </h2>
          <img
            src={activeAssessment.comparisonImageUrl}
            alt="Pre-disaster baseline"
            className="max-h-72 rounded border border-slate-200 object-contain"
          />
        </div>
      )}

      {/* Detections Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Detected Objects & Explainable Damage Indicators
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {activeAssessment.detections.length} detections
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Label & Visual Note</th>
                <th className="py-2.5 px-4 text-right">Confidence</th>
                <th className="py-2.5 px-4">Damage Classification</th>
                <th className="py-2.5 px-4 font-mono">BBox [y1,x1,y2,x2]</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {activeAssessment.detections
                .filter((d) => visibleCategories.has(d.category))
                .map((det) => {
                  const isSelected = selectedDetection?.id === det.id;
                  return (
                    <tr
                      key={det.id}
                      onClick={() => setSelectedDetection(det)}
                      className={`cursor-pointer hover:bg-slate-50 transition-colors ${
                        isSelected ? 'bg-teal-50/50' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-slate-600">{det.id}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {det.category}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{det.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{det.notes}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-800">
                        {(det.confidence * 100).toFixed(0)}%
                      </td>
                      <td className="py-3 px-4">
                        <DamageText classification={det.damageClassification} />
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        [{det.bbox.join(', ')}]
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
