import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { SERVER_CONFIG } from './server/config/env.ts';
import { createApiRouter } from './server/routes/api.ts';

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));

  // Securely serve uploaded imagery with path confinement
  app.use('/uploads', express.static(SERVER_CONFIG.uploadsDir, { fallthrough: false }));

  // Mount API routes
  app.use('/api', createApiRouter());

  if (SERVER_CONFIG.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'src', 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/src/assets', express.static(assetsDir));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(SERVER_CONFIG.port, '0.0.0.0', () => {
    console.log(
      `DisasterGuardAI server listening on http://0.0.0.0:${SERVER_CONFIG.port} (${SERVER_CONFIG.nodeEnv})`
    );
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
