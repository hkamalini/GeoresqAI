import type { CameraMetadata, Detection } from '../../src/types/disaster.ts';

const EARTH_RADIUS_METERS = 6371000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Projects a normalized image bounding box center [ymin, xmin, ymax, xmax] (0..1000)
 * into real-world WGS84 latitude/longitude using pinhole camera intrinsic geometry,
 * camera altitude above ground, heading, and pitch.
 *
 * IMPORTANT: Never assumes image pixel coordinates automatically represent geographic coordinates.
 * If GNSS coordinates are absent, returns null coordinates and marks accuracy as Unverified.
 */
export function georeferencePixelPoint(
  normX: number, // 0..1000 left-to-right
  normY: number, // 0..1000 top-to-bottom
  meta: CameraMetadata
): { lat: number | null; lng: number | null; georeferenced: boolean } {
  if (
    meta.latitude === null ||
    meta.longitude === null ||
    !Number.isFinite(meta.latitude) ||
    !Number.isFinite(meta.longitude)
  ) {
    return { lat: null, lng: null, georeferenced: false };
  }

  const altitude = meta.altitudeMeters && meta.altitudeMeters > 5 ? meta.altitudeMeters : 150;
  const hfovDeg =
    meta.horizontalFovDegrees && meta.horizontalFovDegrees > 5 && meta.horizontalFovDegrees < 150
      ? meta.horizontalFovDegrees
      : 78;
  const headingDeg = meta.headingDegrees ?? 0;
  const pitchDeg = meta.pitchDegrees ?? 90; // 90 = nadir straight down

  const aspect =
    meta.imageHeight > 0 && meta.imageWidth > 0 ? meta.imageHeight / meta.imageWidth : 9 / 16;

  // Ground footprint width & height at nadir; adjust slant range when pitch < 90 deg
  const pitchRad = (Math.max(25, Math.min(90, pitchDeg)) * Math.PI) / 180;
  const effectiveRange = altitude / Math.sin(pitchRad);
  const hfovRad = (hfovDeg * Math.PI) / 180;

  const groundWidthMeters = 2 * effectiveRange * Math.tan(hfovRad / 2);
  const groundHeightMeters = groundWidthMeters * aspect;

  // Camera frame offsets (right = +x, forward/up in image = +y)
  const dxNormalized = (normX - 500) / 1000;
  const dyNormalized = (500 - normY) / 1000; // top of image is forward

  const localRightMeters = dxNormalized * groundWidthMeters;
  const localForwardMeters = dyNormalized * groundHeightMeters;

  // Rotate local camera frame by camera compass heading (clockwise from North)
  const headingRad = (headingDeg * Math.PI) / 180;
  const eastMeters =
    localForwardMeters * Math.sin(headingRad) + localRightMeters * Math.cos(headingRad);
  const northMeters =
    localForwardMeters * Math.cos(headingRad) - localRightMeters * Math.sin(headingRad);

  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos((meta.latitude * Math.PI) / 180);

  const lat = Number((meta.latitude + northMeters / metersPerDegLat).toFixed(6));
  const lng = Number(
    (meta.longitude + eastMeters / Math.max(1e-6, metersPerDegLng)).toFixed(6)
  );

  return { lat, lng, georeferenced: true };
}

/**
 * Computes positional error in meters ONLY when Ground Control Point (GCP) validation
 * reference coordinates exist. Otherwise keeps positionalErrorMeters null and status Unverified.
 */
export function evaluatePositionalAccuracy(meta: CameraMetadata): {
  accuracyStatus: 'Verified' | 'Unverified';
  meanPositionalErrorMeters: number | null;
  methodDescription: string;
} {
  if (meta.latitude === null || meta.longitude === null) {
    return {
      accuracyStatus: 'Unverified',
      meanPositionalErrorMeters: null,
      methodDescription:
        'No GNSS sensor coordinates supplied. Detections remain in pixel-space only (not assumed to be geographic coordinates).',
    };
  }

  if (
    meta.gcpReferenceLat != null &&
    meta.gcpReferenceLng != null &&
    meta.gcpPixelX != null &&
    meta.gcpPixelY != null
  ) {
    const projected = georeferencePixelPoint(meta.gcpPixelX, meta.gcpPixelY, meta);
    if (projected.lat !== null && projected.lng !== null) {
      const errorMeters = Number(
        haversineDistanceMeters(
          projected.lat,
          projected.lng,
          meta.gcpReferenceLat,
          meta.gcpReferenceLng
        ).toFixed(2)
      );
      return {
        accuracyStatus: 'Verified',
        meanPositionalErrorMeters: errorMeters,
        methodDescription: `Pinhole GNSS projection validated against Ground Control Point (measured error: ${errorMeters}m; target <= 10.0m).`,
      };
    }
  }

  return {
    accuracyStatus: 'Unverified',
    meanPositionalErrorMeters: null,
    methodDescription:
      'Projected using GNSS metadata, altitude, camera orientation, and FOV intrinsics. Positional accuracy is unverified because no ground-truth reference points (GCPs) were provided.',
  };
}

export function applyGeoreferencingToDetections(
  detections: Detection[],
  meta: CameraMetadata
): {
  detections: Detection[];
  summary: {
    georeferenced: boolean;
    accuracyStatus: 'Verified' | 'Unverified';
    meanPositionalErrorMeters: number | null;
    targetMaxErrorMeters: number;
    methodDescription: string;
  };
} {
  const accuracy = evaluatePositionalAccuracy(meta);
  const hasGnss = meta.latitude !== null && meta.longitude !== null;

  const updated = detections.map((det) => {
    const [ymin, xmin, ymax, xmax] = det.bbox;
    const cx = (xmin + xmax) / 2;
    const cy = (ymin + ymax) / 2;
    const projected = georeferencePixelPoint(cx, cy, meta);

    return {
      ...det,
      latitude: projected.lat,
      longitude: projected.lng,
      georeferenced: projected.georeferenced,
      accuracyStatus: accuracy.accuracyStatus,
      positionalErrorMeters: accuracy.meanPositionalErrorMeters,
    };
  });

  return {
    detections: updated,
    summary: {
      georeferenced: hasGnss,
      accuracyStatus: accuracy.accuracyStatus,
      meanPositionalErrorMeters: accuracy.meanPositionalErrorMeters,
      targetMaxErrorMeters: 10,
      methodDescription: accuracy.methodDescription,
    },
  };
}
