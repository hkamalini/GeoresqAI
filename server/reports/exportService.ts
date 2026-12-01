import type { AssessmentRecord } from '../../src/types/disaster.ts';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateDetectionsCsv(assessment: AssessmentRecord): string {
  const headers = [
    'Detection ID',
    'Object class',
    'Label',
    'Bounding box [ymin,xmin,ymax,xmax]',
    'Confidence',
    'Latitude',
    'Longitude',
    'Accuracy Status',
    'Positional Error (m)',
    'Timestamp',
    'Damage category',
    'Analysis Mode',
  ];

  const rows = assessment.detections.map((d) => [
    d.id,
    d.category,
    d.label,
    `[${d.bbox.join(', ')}]`,
    d.confidence.toFixed(2),
    d.latitude !== null ? d.latitude.toFixed(6) : 'N/A (Ungeoreferenced)',
    d.longitude !== null ? d.longitude.toFixed(6) : 'N/A (Ungeoreferenced)',
    d.accuracyStatus,
    d.positionalErrorMeters !== null ? d.positionalErrorMeters.toFixed(2) : 'Unverified',
    assessment.capturedAt,
    d.damageClassification,
    assessment.analysisMode,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function generateAssessmentGeoJson(assessment: AssessmentRecord): object {
  const detectionFeatures = assessment.detections
    .filter((d) => d.georeferenced && d.latitude !== null && d.longitude !== null)
    .map((d) => ({
      type: 'Feature',
      id: d.id,
      geometry: {
        type: 'Point',
        coordinates: [d.longitude, d.latitude],
      },
      properties: {
        assessmentId: assessment.id,
        disasterType: assessment.disasterType,
        locationName: assessment.locationName,
        category: d.category,
        label: d.label,
        confidence: d.confidence,
        damageClassification: d.damageClassification,
        accuracyStatus: d.accuracyStatus,
        positionalErrorMeters: d.positionalErrorMeters,
        capturedAt: assessment.capturedAt,
        notes: d.notes,
        isDemoData: assessment.isDemoData,
      },
    }));

  const routeFeatures = assessment.routes.map((r) => ({
    type: 'Feature',
    id: r.id,
    geometry: {
      type: 'LineString',
      coordinates: [
        [r.origin.lng, r.origin.lat],
        [r.destination.lng, r.destination.lat],
      ],
    },
    properties: {
      featureKind: 'EmergencyRoute',
      name: r.name,
      status: r.status,
      reason: r.reason,
      distanceKm: r.distanceKm,
      estimatedMinutes: r.estimatedMinutes,
    },
  }));

  return {
    type: 'FeatureCollection',
    metadata: {
      assessmentId: assessment.id,
      title: assessment.title,
      disasterType: assessment.disasterType,
      accuracyStatus: assessment.georeferencingSummary.accuracyStatus,
      meanPositionalErrorMeters: assessment.georeferencingSummary.meanPositionalErrorMeters,
      targetMaxErrorMeters: assessment.georeferencingSummary.targetMaxErrorMeters,
      generatedAt: new Date().toISOString(),
    },
    features: [...detectionFeatures, ...routeFeatures],
  };
}
