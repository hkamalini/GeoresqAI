import assert from 'node:assert/strict';
import test from 'node:test';
import {
  authenticateUser,
  createDemoSession,
  hashPassword,
  registerUser,
  verifyPassword,
  verifySessionToken,
} from '../server/auth/authService.ts';
import { getInitialDemoAssessments } from '../server/data/demoAssessments.ts';
import {
  applyGeoreferencingToDetections,
  evaluatePositionalAccuracy,
  georeferencePixelPoint,
  haversineDistanceMeters,
} from '../server/geospatial/georeference.ts';
import {
  generateAssessmentGeoJson,
  generateDetectionsCsv,
} from '../server/reports/exportService.ts';
import type { CameraMetadata, Detection } from '../src/types/disaster.ts';

test('Auth: scrypt password hashing and timing-safe verification', () => {
  const { salt, hash } = hashPassword('ResponderPass!2026');
  assert.notEqual(hash, 'ResponderPass!2026');
  assert.equal(verifyPassword('ResponderPass!2026', salt, hash), true);
  assert.equal(verifyPassword('WrongPass!2026', salt, hash), false);
});

test('Auth: demo session creation and HMAC token verification', () => {
  const { user, token } = createDemoSession('Emergency Responder');
  assert.equal(user.role, 'Emergency Responder');
  assert.equal(user.isDemo, true);

  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified.email, user.email);
  assert.equal(verifySessionToken(`${token}tampered`), null);
});

test('Auth: user registration and login round-trip', () => {
  const uniqueEmail = `test_${Date.now()}@disasterguard.local`;
  const reg = registerUser(uniqueEmail, 'StrongPass99!', 'Test Analyst', 'Disaster Analyst');
  assert.ok(reg.user);
  assert.ok(reg.token);

  const login = authenticateUser(uniqueEmail, 'StrongPass99!');
  assert.ok(login.user);
  assert.equal(login.user.role, 'Disaster Analyst');

  const badLogin = authenticateUser(uniqueEmail, 'IncorrectPassword');
  assert.equal(badLogin.user, undefined);
  assert.ok(badLogin.error);
});

test('Geospatial: refuses to fabricate coordinates when GNSS metadata is missing', () => {
  const metaNoGnss: CameraMetadata = {
    latitude: null,
    longitude: null,
    altitudeMeters: 120,
    headingDegrees: 0,
    pitchDegrees: 90,
    horizontalFovDegrees: 78,
    imageWidth: 1280,
    imageHeight: 720,
  };
  const pt = georeferencePixelPoint(500, 500, metaNoGnss);
  assert.equal(pt.georeferenced, false);
  assert.equal(pt.lat, null);
  assert.equal(pt.lng, null);

  const acc = evaluatePositionalAccuracy(metaNoGnss);
  assert.equal(acc.accuracyStatus, 'Unverified');
  assert.equal(acc.meanPositionalErrorMeters, null);
});

test('Geospatial: projects nadir/oblique coordinates and validates GCP error <= 10m', () => {
  const metaWithGcp: CameraMetadata = {
    latitude: 29.5822,
    longitude: -95.7607,
    altitudeMeters: 135,
    headingDegrees: 35,
    pitchDegrees: 82,
    horizontalFovDegrees: 78,
    imageWidth: 1408,
    imageHeight: 792,
    gcpReferenceLat: 29.58215,
    gcpReferenceLng: -95.76074,
    gcpPixelX: 495,
    gcpPixelY: 505,
  };

  const sampleDet: Detection[] = [
    {
      id: 'd1',
      category: 'Buildings',
      label: 'Test Residence',
      confidence: 0.9,
      bbox: [200, 200, 400, 400],
      damageClassification: 'Possible moderate damage',
      latitude: null,
      longitude: null,
      georeferenced: false,
      accuracyStatus: 'Unverified',
      positionalErrorMeters: null,
      notes: 'Test detection',
    },
  ];

  const geo = applyGeoreferencingToDetections(sampleDet, metaWithGcp);
  assert.equal(geo.summary.georeferenced, true);
  assert.equal(geo.summary.accuracyStatus, 'Verified');
  assert.ok(geo.summary.meanPositionalErrorMeters !== null);
  assert.ok(geo.summary.meanPositionalErrorMeters <= 10);
  assert.ok(geo.detections[0].latitude !== null);
  assert.ok(geo.detections[0].longitude !== null);
  assert.ok(haversineDistanceMeters(29.5822, -95.7607, 29.5822, -95.7607) === 0);
});

test('Exports: CSV and GeoJSON include required fields and valid structure', () => {
  const demos = getInitialDemoAssessments();
  assert.ok(demos.length >= 4);

  const flood = demos[0];
  assert.equal(flood.agents.length, 6);

  const csv = generateDetectionsCsv(flood);
  const firstLine = csv.split('\n')[0];
  assert.ok(firstLine.includes('Detection ID'));
  assert.ok(firstLine.includes('Object class'));
  assert.ok(firstLine.includes('Bounding box'));
  assert.ok(firstLine.includes('Confidence'));
  assert.ok(firstLine.includes('Latitude'));
  assert.ok(firstLine.includes('Longitude'));
  assert.ok(firstLine.includes('Timestamp'));
  assert.ok(firstLine.includes('Damage category'));

  const geojson = generateAssessmentGeoJson(flood) as {
    type: string;
    features: Array<{ geometry: { type: string } }>;
  };
  assert.equal(geojson.type, 'FeatureCollection');
  assert.ok(geojson.features.length > 0);
  assert.ok(geojson.features.some((f) => f.geometry.type === 'Point'));
  assert.ok(geojson.features.some((f) => f.geometry.type === 'LineString'));
});
