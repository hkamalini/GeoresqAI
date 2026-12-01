import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { runMultiAgentWorkflow } from '../agents/multiAgentOrchestrator.ts';
import { analyzeDisasterImagery } from '../ai/geminiVisionService.ts';
import {
  authenticateUser,
  createDemoSession,
  registerUser,
  verifySessionToken,
} from '../auth/authService.ts';
import { SERVER_CONFIG } from '../config/env.ts';
import {
  clearUploadedAssessments,
  deleteAssessmentById,
  getAssessmentById,
  listAssessments,
  resetDemoAssessments,
  saveAssessment,
} from '../data/assessmentStore.ts';
import { applyGeoreferencingToDetections } from '../geospatial/georeference.ts';
import { generateAssessmentGeoJson, generateDetectionsCsv } from '../reports/exportService.ts';
import type {
  AssessmentRecord,
  CameraMetadata,
  DisasterType,
  ImageSourceType,
  UserRole,
  UserSession,
} from '../../src/types/disaster.ts';

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
    }
  }
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

if (!fs.existsSync(SERVER_CONFIG.uploadsDir)) {
  fs.mkdirSync(SERVER_CONFIG.uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, SERVER_CONFIG.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
    cb(null, `upload_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: SERVER_CONFIG.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Upload JPG, JPEG, PNG, or WEBP imagery (or extract video keyframes client-side).'));
    }
  },
});

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = session;
  next();
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

const RoleSchema = z.enum(['Administrator', 'Disaster Analyst', 'Emergency Responder']);
const DisasterSchema = z.enum([
  'Flood',
  'Earthquake',
  'Cyclone',
  'Landslide',
  'Other Natural Disaster',
]);
const SourceSchema = z.enum([
  'Satellite Imagery',
  'UAV / Drone Survey',
  'Aerial Photograph',
  'Disaster Video Frame',
]);

function resolveSafeAssetPath(relativeUrl: string): string | null {
  if (relativeUrl.startsWith('/uploads/')) {
    const filename = path.basename(relativeUrl);
    const resolved = path.resolve(SERVER_CONFIG.uploadsDir, filename);
    if (!resolved.startsWith(SERVER_CONFIG.uploadsDir + path.sep)) return null;
    return fs.existsSync(resolved) ? resolved : null;
  }
  if (relativeUrl.startsWith('/src/assets/images/')) {
    const filename = path.basename(relativeUrl);
    const baseDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
    const resolved = path.resolve(baseDir, filename);
    if (!resolved.startsWith(baseDir + path.sep)) return null;
    return fs.existsSync(resolved) ? resolved : null;
  }
  return null;
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Health check for Google Cloud Run
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'DisasterGuardAI',
      timestamp: new Date().toISOString(),
    });
  });

  // Authentication endpoints
  router.post('/auth/login', (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
      role: RoleSchema.optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }
    const result = authenticateUser(parsed.data.email, parsed.data.password, parsed.data.role);
    if (result.error || !result.user || !result.token) {
      res.status(401).json({ error: result.error || 'Authentication failed.' });
      return;
    }
    res.json({ user: result.user, token: result.token });
  });

  router.post('/auth/register', (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      name: z.string().min(1).max(80).optional(),
      role: RoleSchema,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Valid email, role, and password (at least 8 characters) are required.',
      });
      return;
    }
    const result = registerUser(
      parsed.data.email,
      parsed.data.password,
      parsed.data.name || '',
      parsed.data.role
    );
    if (result.error || !result.user || !result.token) {
      res.status(400).json({ error: result.error || 'Registration failed.' });
      return;
    }
    res.status(201).json({ user: result.user, token: result.token });
  });

  router.post('/auth/demo', (req, res) => {
    const schema = z.object({ role: RoleSchema });
    const parsed = schema.safeParse(req.body);
    const role: UserRole = parsed.success ? parsed.data.role : 'Emergency Responder';
    const result = createDemoSession(role);
    res.json(result);
  });

  router.get('/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // System information & config status (never returns key material)
  router.get('/system/status', requireAuth, (_req, res) => {
    const all = listAssessments();
    res.json({
      geminiConfigured: Boolean(SERVER_CONFIG.geminiApiKey),
      mapsConfigured: SERVER_CONFIG.mapsApiKeyConfigured,
      earthObservationAvailable: true,
      activeModel: SERVER_CONFIG.geminiModel,
      fallbackModeActive: !SERVER_CONFIG.geminiApiKey,
      totalAssessments: all.length,
      demoAssessments: all.filter((a) => a.isDemoData).length,
      uploadedAssessments: all.filter((a) => !a.isDemoData).length,
      nodeVersion: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      environment: SERVER_CONFIG.nodeEnv,
    });
  });

  router.post('/system/reset-demo', requireAuth, (_req, res) => {
    const assessments = resetDemoAssessments();
    res.json({ assessments });
  });

  router.post('/system/clear-uploads', requireAuth, (_req, res) => {
    const assessments = clearUploadedAssessments();
    res.json({ assessments });
  });

  // Assessments CRUD
  router.get('/assessments', requireAuth, (_req, res) => {
    res.json({ assessments: listAssessments() });
  });

  router.get('/assessments/:id', requireAuth, (req, res) => {
    const item = getAssessmentById(String(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    res.json({ assessment: item });
  });

  router.delete('/assessments/:id', requireAuth, (req, res) => {
    const ok = deleteAssessmentById(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Analyze uploaded imagery (or sample image) with Gemini Vision + Georeferencing + 6-Agent Workflow
  router.post(
    '/assessments/analyze',
    requireAuth,
    upload.fields([
      { name: 'image', maxCount: 1 },
      { name: 'comparisonImage', maxCount: 1 },
    ]),
    async (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const primaryFile = files?.image?.[0];
      const comparisonFile = files?.comparisonImage?.[0];

      try {
        const body = req.body || {};
        const sampleImageUrl = typeof body.sampleImageUrl === 'string' ? body.sampleImageUrl : '';

        let imageUrl = '';
        let imageDiskPath: string | null = null;
        let mimeType = 'image/jpeg';

        if (primaryFile) {
          imageUrl = `/uploads/${primaryFile.filename}`;
          imageDiskPath = primaryFile.path;
          mimeType = primaryFile.mimetype || 'image/jpeg';
        } else if (sampleImageUrl) {
          const resolvedSample = resolveSafeAssetPath(sampleImageUrl);
          if (!resolvedSample) {
            res.status(400).json({ error: 'Invalid sample image reference.' });
            return;
          }
          imageUrl = sampleImageUrl;
          imageDiskPath = resolvedSample;
          mimeType = resolvedSample.endsWith('.png') ? 'image/png' : 'image/jpeg';
        } else {
          res.status(400).json({ error: 'Please upload an aerial/satellite image or select a sample scenario.' });
          return;
        }

        const disasterParsed = DisasterSchema.safeParse(body.disasterType || 'Flood');
        const disasterType: DisasterType = disasterParsed.success ? disasterParsed.data : 'Flood';

        const sourceParsed = SourceSchema.safeParse(body.imageSource || 'UAV / Drone Survey');
        const imageSource: ImageSourceType = sourceParsed.success
          ? sourceParsed.data
          : 'UAV / Drone Survey';

        const locationName = String(body.locationName || '').trim() || 'Survey Sector Alpha';
        const title =
          String(body.title || '').trim() || `${disasterType} Assessment — ${locationName}`;
        const capturedAt = String(body.capturedAt || new Date().toISOString());
        const mediaType = body.mediaType === 'video-frame' ? 'video-frame' : 'image';

        const cameraMetadata: CameraMetadata = {
          latitude: parseOptionalNumber(body.latitude),
          longitude: parseOptionalNumber(body.longitude),
          altitudeMeters: parseOptionalNumber(body.altitudeMeters) ?? 140,
          headingDegrees: parseOptionalNumber(body.headingDegrees) ?? 0,
          pitchDegrees: parseOptionalNumber(body.pitchDegrees) ?? 80,
          horizontalFovDegrees: parseOptionalNumber(body.horizontalFovDegrees) ?? 78,
          imageWidth: parseOptionalNumber(body.imageWidth) ?? 1280,
          imageHeight: parseOptionalNumber(body.imageHeight) ?? 720,
          gcpReferenceLat: parseOptionalNumber(body.gcpReferenceLat),
          gcpReferenceLng: parseOptionalNumber(body.gcpReferenceLng),
          gcpPixelX: parseOptionalNumber(body.gcpPixelX),
          gcpPixelY: parseOptionalNumber(body.gcpPixelY),
        };

        const imageBase64 = fs.readFileSync(imageDiskPath).toString('base64');
        let comparisonImageBase64: string | null = null;
        let comparisonMimeType: string | null = null;
        let comparisonImageUrl: string | null = null;

        if (comparisonFile) {
          comparisonImageBase64 = fs.readFileSync(comparisonFile.path).toString('base64');
          comparisonMimeType = comparisonFile.mimetype || 'image/jpeg';
          comparisonImageUrl = `/uploads/${comparisonFile.filename}`;
        }

        // 1. Computer Vision & Damage Classification
        const vision = await analyzeDisasterImagery({
          imageBase64,
          mimeType,
          comparisonImageBase64,
          comparisonMimeType,
          disasterType,
          locationName,
        });

        // 2. Georeferencing using GNSS + camera metadata (never assumes pixels = geographic coords)
        const geo = applyGeoreferencingToDetections(vision.detections, cameraMetadata);

        // 3. 6-Agent Modular Orchestration
        const workflow = await runMultiAgentWorkflow({
          disasterType,
          locationName,
          visualSummary: vision.visualSummary,
          detections: geo.detections,
          cameraMetadata,
          georeferencingSummary: geo.summary,
          baseLimitations: vision.limitations,
        });

        const record: AssessmentRecord = {
          id: `asmt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
          title,
          disasterType,
          locationName,
          capturedAt,
          createdAt: new Date().toISOString(),
          createdBy: req.user?.email || 'analyst',
          imageSource,
          imageUrl,
          comparisonImageUrl,
          mediaType,
          isDemoData: false,
          analysisMode: vision.analysisMode,
          overallSeverity: workflow.overallSeverity,
          executiveSummary: workflow.executiveSummary,
          limitations: workflow.limitations,
          cameraMetadata,
          georeferencingSummary: geo.summary,
          detections: geo.detections,
          agents: workflow.agents,
          routes: workflow.routes,
          responseActions: workflow.responseActions,
        };

        saveAssessment(record);
        res.status(201).json({ assessment: record });
      } catch (err) {
        // Clean up orphan files on error
        if (primaryFile && fs.existsSync(primaryFile.path)) {
          fs.unlinkSync(primaryFile.path);
        }
        if (comparisonFile && fs.existsSync(comparisonFile.path)) {
          fs.unlinkSync(comparisonFile.path);
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to process disaster assessment.',
        });
      }
    }
  );

  // Re-run live Gemini Vision + 6-Agent workflow on any existing assessment
  router.post('/assessments/:id/rerun-agents', requireAuth, async (req, res) => {
    const existing = getAssessmentById(String(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    try {
      const diskPath = resolveSafeAssetPath(existing.imageUrl);
      let detections = existing.detections;
      let visualSummary = existing.executiveSummary;
      let analysisMode = existing.analysisMode;
      let baseLimitations = existing.limitations;

      if (diskPath && SERVER_CONFIG.geminiApiKey) {
        const base64 = fs.readFileSync(diskPath).toString('base64');
        const mime = diskPath.endsWith('.png') ? 'image/png' : 'image/jpeg';
        const vision = await analyzeDisasterImagery({
          imageBase64: base64,
          mimeType: mime,
          disasterType: existing.disasterType,
          locationName: existing.locationName,
        });
        detections = vision.detections;
        visualSummary = vision.visualSummary;
        analysisMode = vision.analysisMode;
        baseLimitations = vision.limitations;
      }

      const geo = applyGeoreferencingToDetections(detections, existing.cameraMetadata);
      const workflow = await runMultiAgentWorkflow({
        disasterType: existing.disasterType,
        locationName: existing.locationName,
        visualSummary,
        detections: geo.detections,
        cameraMetadata: existing.cameraMetadata,
        georeferencingSummary: geo.summary,
        baseLimitations,
      });

      const updated: AssessmentRecord = {
        ...existing,
        analysisMode,
        overallSeverity: workflow.overallSeverity,
        executiveSummary: workflow.executiveSummary,
        limitations: workflow.limitations,
        georeferencingSummary: geo.summary,
        detections: geo.detections,
        agents: workflow.agents,
        routes: workflow.routes,
        responseActions: workflow.responseActions,
      };

      saveAssessment(updated);
      res.json({ assessment: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to re-run agent workflow.',
      });
    }
  });

  // Server-generated CSV export
  router.get('/assessments/:id/export/csv', requireAuth, (req, res) => {
    const item = getAssessmentById(String(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const csv = generateDetectionsCsv(item);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${item.id}_detections.csv"`);
    res.send(csv);
  });

  // Server-generated GeoJSON export
  router.get('/assessments/:id/export/geojson', requireAuth, (req, res) => {
    const item = getAssessmentById(String(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const geojson = generateAssessmentGeoJson(item);
    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${item.id}.geojson"`);
    res.send(JSON.stringify(geojson, null, 2));
  });

  // Multer error handler
  router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: err.message || 'Invalid request.' });
  });

  return router;
}
