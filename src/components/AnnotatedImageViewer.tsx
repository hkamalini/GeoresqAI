import { ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_COLOR_MAP } from '../lib/annotatedCanvas.ts';
import type { Detection, DetectionCategory } from '../types/disaster.ts';

interface AnnotatedImageViewerProps {
  imageUrl: string;
  alt: string;
  detections: Detection[];
  visibleCategories: Set<DetectionCategory>;
  selectedDetectionId: string | null;
  onSelectDetection: (det: Detection) => void;
  showBoxes?: boolean;
}

export function AnnotatedImageViewer({
  imageUrl,
  alt,
  detections,
  visibleCategories,
  selectedDetectionId,
  onSelectDetection,
  showBoxes = true,
}: AnnotatedImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [imgError, setImgError] = useState(false);

  const filtered = detections.filter((d) => visibleCategories.has(d.category));

  return (
    <div className="border border-slate-200 rounded-lg bg-slate-950 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs text-slate-300">
        <span className="font-medium">
          {showBoxes ? `Annotated Detections (${filtered.length})` : 'Original Imagery'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative overflow-auto max-h-[480px] flex items-center justify-center bg-slate-950">
        {imgError ? (
          <div className="py-20 px-6 text-center text-slate-400 text-sm">
            Unable to render imagery preview for {alt}.
          </div>
        ) : (
          <div
            className="relative inline-block origin-top-left transition-transform duration-150"
            style={{ transform: `scale(${zoom})` }}
          >
            <img
              src={imageUrl}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="block max-w-full h-auto max-h-[460px] object-contain"
            />
            {showBoxes && (
              <svg
                viewBox="0 0 1000 1000"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-auto"
              >
                {filtered.map((det) => {
                  const [ymin, xmin, ymax, xmax] = det.bbox;
                  const color = CATEGORY_COLOR_MAP[det.category] || '#0D9488';
                  const isSelected = det.id === selectedDetectionId;
                  const w = Math.max(8, xmax - xmin);
                  const h = Math.max(8, ymax - ymin);
                  const labelY = ymin > 34 ? ymin - 26 : ymin;

                  return (
                    <g
                      key={det.id}
                      onClick={() => onSelectDetection(det)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={xmin}
                        y={ymin}
                        width={w}
                        height={h}
                        fill={color}
                        fillOpacity={isSelected ? 0.24 : 0.1}
                        stroke={color}
                        strokeWidth={isSelected ? 5 : 3}
                      />
                      <rect
                        x={xmin}
                        y={labelY}
                        width={Math.min(990 - xmin, det.category.length * 11 + 64)}
                        height={24}
                        fill={color}
                      />
                      <text
                        x={xmin + 6}
                        y={labelY + 17}
                        fill="#FFFFFF"
                        fontSize="16"
                        fontWeight="600"
                        fontFamily="Public Sans, system-ui, sans-serif"
                      >
                        {det.category} {(det.confidence * 100).toFixed(0)}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
