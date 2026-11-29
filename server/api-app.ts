import express from 'express';
import { adminRouter } from './routes/admin.ts';
import { publicRouter } from './routes/public.ts';

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use('/api/public', publicRouter);
  app.use('/api/admin', adminRouter);
  return app;
}
