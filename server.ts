import express from 'express';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { getSupabaseAnonClient, isSupabaseConfigured } from './server/supabase.ts';
import { publicRouter } from './server/routes/public.ts';
import { adminRouter } from './server/routes/admin.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '12mb' }));

  // Public & Admin API routes (backed by Supabase with RLS policies)
  app.use('/api/public', publicRouter);
  app.use('/api/admin', adminRouter);

  // Dynamic SEO endpoints
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: /sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const urls: string[] = [
      '/',
      '/movies',
      '/series',
      '/characters',
      '/collections',
      '/cast',
      '/timeline',
      '/phases',
      '/search',
      '/about',
    ];

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAnonClient();
      const [movRes, serRes, charRes, collRes, castRes, phaseRes] = await Promise.all([
        supabase.from('movies').select('slug').eq('status', 'published').is('deleted_at', null),
        supabase.from('series').select('slug').eq('status', 'published').is('deleted_at', null),
        supabase.from('characters').select('slug').eq('status', 'published'),
        supabase.from('collections').select('slug').eq('status', 'published'),
        supabase.from('people').select('slug').eq('status', 'published'),
        supabase.from('phases').select('slug').eq('status', 'published'),
      ]);
      (movRes.data || []).forEach((r) => urls.push(`/movies/${r.slug}`));
      (serRes.data || []).forEach((r) => urls.push(`/series/${r.slug}`));
      (charRes.data || []).forEach((r) => urls.push(`/characters/${r.slug}`));
      (collRes.data || []).forEach((r) => urls.push(`/collections/${r.slug}`));
      (castRes.data || []).forEach((r) => urls.push(`/cast/${r.slug}`));
      (phaseRes.data || []).forEach((r) => urls.push(`/phases/${r.slug}`));
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${baseUrl}${u}</loc></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BeyondMarvel server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BeyondMarvel server:', err);
  process.exit(1);
});
