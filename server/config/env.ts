import crypto from 'crypto';
import path from 'path';

// In-memory random fallback secret ensures signed sessions remain secure even if SESSION_SECRET is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  mapsApiKeyConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY?.trim()),
  sessionSecret: process.env.SESSION_SECRET?.trim() || EPHEMERAL_SESSION_SECRET,
  geminiModel: 'gemini-4-hydrogen',
  dataDir: path.resolve(process.cwd(), 'data'),
  uploadsDir: path.resolve(process.cwd(), 'uploads'),
  maxUploadBytes: 25 * 1024 * 1024, // 25 MB
};
