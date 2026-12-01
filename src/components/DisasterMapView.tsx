import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Layers, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_COLOR_MAP } from '../lib/annotatedCanvas.ts';
import type {
  AssessmentRecord,
  Detection,
  DetectionCategory,
  RouteSuggestion,
} from '../types/disaster.ts';

interface DisasterMapViewProps {
  assessments: AssessmentRecord[];
  activeAssessment?: AssessmentRecord | null;
  selectedCategories?: Set<DetectionCategory>;
  selectedDetectionId?: string | null;
  onSelectDetection?: (det: Detection | null) => void;
  heightClass?: string;
  showRoutes?: boolean;
  gmpQuotaExceeded?: boolean;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

interface PolylineLike {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

function RouteOverlayLayer({
  routes,
  onQuotaError,
}: {
  routes: RouteSuggestion[];
  onQuotaError: () => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<PolylineLike[]>([]);

  useEffect(() => {
    if (!map || !routesLib || routes.length === 0) return;

    let cancelled = false;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const drawRoutes = async () => {
      for (const route of routes) {
        if (cancelled) return;
        const strokeColor =
          route.status === 'Potentially Blocked'
            ? '#DC2626'
            : route.status === 'Verified Safe'
            ? '#16A34A'
            : '#0D9488';

        try {
          const request = {
            origin: route.origin,
            destination: route.destination,
            travelMode: 'DRIVING',
            fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
          };
          const result = await (routesLib.Route as any).computeRoutes(request);
          if (cancelled) return;
          const primaryRoute = result?.routes?.[0];
          if (primaryRoute && typeof primaryRoute.createPolylines === 'function') {
            const lines: PolylineLike[] = primaryRoute.createPolylines();
            lines.forEach((pl) => {
              pl.setOptions({
                strokeColor,
                strokeWeight: route.status === 'Potentially Blocked' ? 4 : 5,
                strokeOpacity: 0.9,
              });
              pl.setMap(map);
            });
            polylinesRef.current.push(...lines);
            continue;
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('OVER_QUERY_LIMIT') ||
            msg.includes('429')
          ) {
            onQuotaError();
          }
        }

        // Direct straight-line geodesic fallback polyline if computeRoutes has no road match
        const googleGlobal = (
          window as unknown as {
            google?: { maps?: { Polyline?: new (opts: Record<string, unknown>) => PolylineLike } };
          }
        ).google;
        if (!cancelled && googleGlobal?.maps?.Polyline) {
          const line = new googleGlobal.maps.Polyline({
            path: [route.origin, route.destination],
            strokeColor,
            strokeOpacity: route.status === 'Potentially Blocked' ? 0.85 : 0.9,
            strokeWeight: 4,
            geodesic: true,
          });
          line.setMap(map);
          polylinesRef.current.push(line);
        }
      }
    };

    drawRoutes();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, routes, onQuotaError]);

  return null;
}

function GoogleMapInner({
  markers,
  routes,
  center,
  zoom,
  selectedDetectionId,
  onSelectDetection,
  onFallbackTriggered,
}: {
  markers: Array<{ det: Detection; assessment: AssessmentRecord }>;
  routes: RouteSuggestion[];
  center: { lat: number; lng: number };
  zoom: number;
  selectedDetectionId?: string | null;
  onSelectDetection?: (det: Detection | null) => void;
  onFallbackTriggered: () => void;
}) {
  const status = useApiLoadingStatus();
  const [activeInfo, setActiveInfo] = useState<{
    det: Detection;
    assessment: AssessmentRecord;
  } | null>(null);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onFallbackTriggered();
    }
  }, [status, onFallbackTriggered]);

  useEffect(() => {
    if (selectedDetectionId) {
      const match = markers.find((m) => m.det.id === selectedDetectionId);
      if (match) setActiveInfo(match);
    }
  }, [selectedDetectionId, markers]);

  const handleQuotaError = useCallback(() => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    onFallbackTriggered();
  }, [onFallbackTriggered]);

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={center}
      center={center}
      defaultZoom={zoom}
      gestureHandling="greedy"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      className="w-full h-full"
    >
      <RouteOverlayLayer routes={routes} onQuotaError={handleQuotaError} />

      {markers.map(({ det, assessment }) => {
        if (det.latitude === null || det.longitude === null) return null;
        const color = CATEGORY_COLOR_MAP[det.category] || '#0D9488';
        const isSelected = det.id === selectedDetectionId || activeInfo?.det.id === det.id;

        return (
          <AdvancedMarker
            key={`${assessment.id}_${det.id}`}
            position={{ lat: det.latitude, lng: det.longitude }}
            title={`${det.category}: ${det.label}`}
            zIndex={isSelected ? 500 : 10}
            onClick={() => {
              setActiveInfo({ det, assessment });
              onSelectDetection?.(det);
            }}
          >
            <Pin
              background={color}
              borderColor={isSelected ? '#0F172A' : '#FFFFFF'}
              glyphColor="#FFFFFF"
              scale={isSelected ? 1.25 : 0.95}
            />
          </AdvancedMarker>
        );
      })}

      {activeInfo && activeInfo.det.latitude !== null && activeInfo.det.longitude !== null && (
        <InfoWindow
          position={{ lat: activeInfo.det.latitude, lng: activeInfo.det.longitude }}
          onCloseClick={() => {
            setActiveInfo(null);
            onSelectDetection?.(null);
          }}
        >
          <div className="p-1 max-w-[240px] text-slate-900">
            <p className="text-xs font-semibold text-slate-900">{activeInfo.det.label}</p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {activeInfo.det.category} · {(activeInfo.det.confidence * 100).toFixed(0)}% conf
            </p>
            <p className="text-[11px] font-medium text-orange-700 mt-1">
              {activeInfo.det.damageClassification}
            </p>
            <p className="text-[11px] font-mono text-slate-500 mt-1">
              {activeInfo.det.latitude.toFixed(5)}, {activeInfo.det.longitude.toFixed(5)}
            </p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}

function OfflineVectorMap({
  markers,
  routes,
  center,
  selectedDetectionId,
  onSelectDetection,
}: {
  markers: Array<{ det: Detection; assessment: AssessmentRecord }>;
  routes: RouteSuggestion[];
  center: { lat: number; lng: number };
  selectedDetectionId?: string | null;
  onSelectDetection?: (det: Detection | null) => void;
}) {
  const [zoomFactor, setZoomFactor] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Compute bounding box of all markers & routes around center
  const bounds = useMemo(() => {
    const lats: number[] = [center.lat];
    const lngs: number[] = [center.lng];
    markers.forEach(({ det }) => {
      if (det.latitude !== null && det.longitude !== null) {
        lats.push(det.latitude);
        lngs.push(det.longitude);
      }
    });
    routes.forEach((r) => {
      lats.push(r.origin.lat, r.destination.lat);
      lngs.push(r.origin.lng, r.destination.lng);
    });
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(0.008, (maxLat - minLat) * 1.45);
    const spanLng = Math.max(0.012, (maxLng - minLng) * 1.45);
    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;
    return { midLat, midLng, spanLat, spanLng };
  }, [markers, routes, center]);

  const project = useCallback(
    (lat: number, lng: number) => {
      const w = 800;
      const h = 440;
      const normX = (lng - bounds.midLng) / bounds.spanLng + 0.5;
      const normY = 0.5 - (lat - bounds.midLat) / bounds.spanLat;
      const cx = (normX - 0.5) * zoomFactor * w + w / 2 + pan.x;
      const cy = (normY - 0.5) * zoomFactor * h + h / 2 + pan.y;
      return { x: cx, y: cy };
    },
    [bounds, zoomFactor, pan]
  );

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-hidden select-none">
      {/* Zoom controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white/95 border border-slate-200 rounded-md p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setZoomFactor((z) => Math.min(4, z * 1.3))}
          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoomFactor((z) => Math.max(0.6, z / 1.3))}
          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoomFactor(1);
            setPan({ x: 0, y: 0 });
          }}
          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
          title="Reset view"
          aria-label="Reset view"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <svg viewBox="0 0 800 440" className="w-full h-full">
        {/* Coordinate Graticule */}
        <defs>
          <pattern id="geo-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="800" height="440" fill="#0f172a" />
        <rect width="800" height="440" fill="url(#geo-grid)" />

        {/* Graticule center crosshairs */}
        <line x1="0" y1="220" x2="800" y2="220" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />
        <line x1="400" y1="0" x2="400" y2="440" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />

        {/* Route Corridors */}
        {routes.map((r) => {
          const p1 = project(r.origin.lat, r.origin.lng);
          const p2 = project(r.destination.lat, r.destination.lng);
          const color =
            r.status === 'Potentially Blocked'
              ? '#EF4444'
              : r.status === 'Verified Safe'
              ? '#22C55E'
              : '#14B8A6';
          return (
            <g key={r.id}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={color}
                strokeWidth="3.5"
                strokeDasharray={r.status === 'Potentially Blocked' ? '6 4' : undefined}
              />
              <circle cx={p1.x} cy={p1.y} r="4.5" fill={color} stroke="#0F172A" strokeWidth="1.5" />
              <circle cx={p2.x} cy={p2.y} r="4.5" fill={color} stroke="#0F172A" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Detection Markers */}
        {markers.map(({ det, assessment }) => {
          if (det.latitude === null || det.longitude === null) return null;
          const pt = project(det.latitude, det.longitude);
          const color = CATEGORY_COLOR_MAP[det.category] || '#14B8A6';
          const isSelected = det.id === selectedDetectionId;
          return (
            <g
              key={`${assessment.id}_${det.id}`}
              className="cursor-pointer"
              onClick={() => onSelectDetection?.(det)}
            >
              {isSelected && (
                <circle cx={pt.x} cy={pt.y} r="14" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.5" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 7.5 : 6}
                fill={color}
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
            </g>
          );
        })}
      </svg>

      {/* Coordinate Frame Info */}
      <div className="absolute bottom-2.5 left-3 bg-slate-950/85 border border-slate-700 rounded px-2.5 py-1 text-[11px] font-mono text-slate-300">
        WGS84 Fallback Grid · Center {bounds.midLat.toFixed(4)}, {bounds.midLng.toFixed(4)}
      </div>
    </div>
  );
}

export function DisasterMapView({
  assessments,
  activeAssessment,
  selectedCategories,
  selectedDetectionId,
  onSelectDetection,
  heightClass = 'h-[420px]',
  showRoutes = true,
  gmpQuotaExceeded = false,
}: DisasterMapViewProps) {
  const [preferOfflineMap, setPreferOfflineMap] = useState(false);

  const sourceList = activeAssessment ? [activeAssessment] : assessments;

  const markers = useMemo(() => {
    const out: Array<{ det: Detection; assessment: AssessmentRecord }> = [];
    for (const a of sourceList) {
      for (const d of a.detections) {
        if (d.latitude === null || d.longitude === null) continue;
        if (selectedCategories && !selectedCategories.has(d.category)) continue;
        out.push({ det: d, assessment: a });
      }
    }
    return out;
  }, [sourceList, selectedCategories]);

  const routes = useMemo(() => {
    if (!showRoutes) return [];
    return sourceList.flatMap((a) => a.routes);
  }, [sourceList, showRoutes]);

  const center = useMemo(() => {
    if (
      activeAssessment?.cameraMetadata.latitude != null &&
      activeAssessment?.cameraMetadata.longitude != null
    ) {
      return {
        lat: activeAssessment.cameraMetadata.latitude,
        lng: activeAssessment.cameraMetadata.longitude,
      };
    }
    if (markers.length > 0 && markers[0].det.latitude != null && markers[0].det.longitude != null) {
      return { lat: markers[0].det.latitude, lng: markers[0].det.longitude };
    }
    return { lat: 29.5822, lng: -95.7607 };
  }, [activeAssessment, markers]);

  const useGoogleMaps = Boolean(MAPS_API_KEY) && !gmpQuotaExceeded && !preferOfflineMap;

  return (
    <div className="w-full border border-slate-200 rounded-lg overflow-hidden bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs">
        <div className="flex items-center gap-2 text-slate-700 font-medium">
          <Maximize2 className="w-3.5 h-3.5 text-teal-700" />
          <span>
            {useGoogleMaps
              ? 'Google Maps Platform (Interactive Satellite / Vector)'
              : 'WGS84 Coordinate Fallback Viewport'}
          </span>
          <span className="text-slate-400">·</span>
          <span className="font-mono text-slate-500">{markers.length} georeferenced markers</span>
        </div>

        {MAPS_API_KEY && !gmpQuotaExceeded && (
          <button
            type="button"
            onClick={() => setPreferOfflineMap((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            {preferOfflineMap ? 'Switch to Google Maps' : 'Switch to Offline Grid'}
          </button>
        )}
      </div>

      <div className={`w-full ${heightClass}`}>
        {useGoogleMaps ? (
          <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'routes']} language="en" region="US">
            <GoogleMapInner
              markers={markers}
              routes={routes}
              center={center}
              zoom={activeAssessment ? 16 : 4}
              selectedDetectionId={selectedDetectionId}
              onSelectDetection={onSelectDetection}
              onFallbackTriggered={() => setPreferOfflineMap(true)}
            />
          </APIProvider>
        ) : (
          <OfflineVectorMap
            markers={markers}
            routes={routes}
            center={center}
            selectedDetectionId={selectedDetectionId}
            onSelectDetection={onSelectDetection}
          />
        )}
      </div>
    </div>
  );
}
