import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db } from './src/backend/db.ts';
import adminRoutes from './src/backend/routes/admin.ts';
import authRoutes from './src/backend/routes/auth.ts';
import collectionRoutes from './src/backend/routes/collections.ts';
import contactRoutes from './src/backend/routes/contact.ts';
import wasteRoutes from './src/backend/routes/waste.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/public/summary', (_req, res) => {
    const row = db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM waste_classifications) AS totalScans,
          (SELECT COUNT(*) FROM collection_requests WHERE status = 'Completed') AS completedPickups,
          (SELECT COALESCE(SUM(weight_kg), 0) FROM collection_requests WHERE status = 'Completed') AS recycledKg`
      )
      .get() as { totalScans: number; completedPickups: number; recycledKg: number };
    res.json(row);
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/waste', wasteRoutes);
  app.use('/api/collections', collectionRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/contact', contactRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Waste Management System listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
