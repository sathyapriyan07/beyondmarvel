import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const { slugify, uid } = await import('../server/db.ts');
const { isSupabaseConfigured, hasSupabaseServiceRole, sanitizePostgrestSearch } = await import('../server/supabase.ts');
const { getAuthStatus } = await import('../server/auth.ts');
const { getYouTubeVideoId } = await import('../shared/youtube.ts');
const { selectImportantCrew, selectPrincipalCast } = await import('../shared/tmdb-credits.ts');

test('mock/seed data has been removed from server/db.ts', () => {
  const dbSource = fs.readFileSync(path.resolve(process.cwd(), 'server', 'db.ts'), 'utf8');
  assert.equal(dbSource.includes('seedDatabase'), false);
  assert.equal(dbSource.includes('beyondmarvel.db'), false);
  assert.equal(slugify('Avengers: Endgame'), 'avengers-endgame');
  assert.ok(uid().length >= 32);
});

test('supabase schema defines admin_profiles, helper functions, and RLS policies for all tables', () => {
  const sql = fs.readFileSync(path.resolve(process.cwd(), 'supabase', 'schema.sql'), 'utf8');

  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.admin_profiles'));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.is_active_admin()'));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.is_super_admin()'));
  assert.ok(sql.includes('ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('CREATE POLICY "admin_profiles_select_self_or_super"'));
  assert.ok(sql.includes('CREATE POLICY "admin_profiles_update_self_or_super"'));
  assert.ok(sql.includes('CREATE POLICY "movies_select_published_or_admin"'));
  assert.ok(sql.includes('CREATE POLICY "beyondmarvel_media_admin_insert"'));
});

test('supabase config helpers and PostgREST search sanitizer work safely', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevAnon = process.env.SUPABASE_ANON_KEY;
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;

  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  assert.equal(isSupabaseConfigured(), false);
  assert.equal(hasSupabaseServiceRole(), false);

  const status = await getAuthStatus();
  assert.equal(status.supabaseConfigured, false);
  assert.equal(status.needsBootstrap, false);

  assert.equal(sanitizePostgrestSearch('Tony, Stark(2023)%'), 'Tony  Stark 2023');

  if (prevUrl) process.env.SUPABASE_URL = prevUrl;
  if (prevAnon) process.env.SUPABASE_ANON_KEY = prevAnon;
  if (prevService) process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
});

test('YouTube trailer links accept supported formats and reject invalid sources', () => {
  const videoId = 'M7lc1UVf-VE';

  assert.equal(getYouTubeVideoId(`https://www.youtube.com/watch?v=${videoId}`), videoId);
  assert.equal(getYouTubeVideoId(`https://youtu.be/${videoId}?feature=shared`), videoId);
  assert.equal(getYouTubeVideoId(`https://youtube.com/shorts/${videoId}`), videoId);
  assert.equal(getYouTubeVideoId(`https://youtube-nocookie.com/embed/${videoId}`), videoId);
  assert.equal(getYouTubeVideoId(`http://youtube.com/watch?v=${videoId}`), null);
  assert.equal(getYouTubeVideoId(`https://youtube.com.evil.example/watch?v=${videoId}`), null);
  assert.equal(getYouTubeVideoId('not a url'), null);
});

test('TMDB credit selection keeps top-billed cast and key crew only', () => {
  const cast = Array.from({ length: 18 }, (_, index) => ({ id: index + 1, order: 18 - index }));
  assert.deepEqual(
    selectPrincipalCast(cast).map((credit: { id: number }) => credit.id),
    Array.from({ length: 15 }, (_, index) => 18 - index)
  );

  const crew = [
    { id: 1, job: 'Production Assistant' },
    { id: 2, job: 'Producer' },
    { id: 3, job: 'Director' },
    { id: 3, job: 'Director' },
    { id: 4, job: 'Writer' },
  ];
  assert.deepEqual(
    selectImportantCrew(crew).map((credit: { id: number }) => credit.id),
    [3, 4, 2]
  );

  const manyCrew = Array.from({ length: 25 }, (_, index) => ({ id: index + 10, job: 'Producer' }));
  assert.equal(selectImportantCrew(manyCrew).length, 20);
});
