import type { Request, Response } from 'express';
import { createApiApp } from '../server/api-app.ts';

const app = createApiApp();

export default function apiHandler(req: Request, res: Response) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const routePath = url.searchParams.get('__route') || url.pathname.replace(/^\/api\/?/, '');

  if (!routePath.startsWith('public/') && !routePath.startsWith('admin/')) {
    res.status(404).json({ error: 'API route not found' });
    return;
  }

  url.searchParams.delete('__route');
  req.url = `/api/${routePath}${url.search}`;
  app(req, res);
}
