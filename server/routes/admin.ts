import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { slugify, uid } from '../db.ts';
import { getYouTubeVideoId } from '../../shared/youtube.ts';
import {
  AuthenticatedRequest,
  authenticateAdmin,
  bootstrapAdminUser,
  getAuthStatus,
  InvalidAdminSessionError,
  logAdminActivity,
  requireAdmin,
  refreshAdminSession,
} from '../auth.ts';
import {
  fetchAdminProfile,
  getSupabaseAdminClient,
  getSupabaseUserClient,
  hasSupabaseServiceRole,
  listAdminProfiles,
  sanitizePostgrestSearch,
  SUPABASE_MEDIA_BUCKET,
  updateAdminProfileAsSuperAdmin,
  updateOwnAdminProfile,
} from '../supabase.ts';
import {
  importTmdbMovie,
  importTmdbPerson,
  importTmdbSeries,
  isTmdbConfigured,
  previewTmdbResource,
  runMovieSyncWithOverrides,
  searchTmdb,
} from '../tmdb.ts';

export const adminRouter = Router();
const ADMIN_REFRESH_COOKIE = 'beyondmarvel_admin_refresh';
const ADMIN_REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function refreshCookieOptions(req: Request) {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim();
  return {
    httpOnly: true,
    secure: req.secure || forwardedProto === 'https',
    sameSite: 'lax' as const,
    path: '/api/admin/auth',
    maxAge: ADMIN_REFRESH_COOKIE_MAX_AGE,
  };
}

function setRefreshCookie(req: Request, res: Response, refreshToken: string) {
  res.cookie(ADMIN_REFRESH_COOKIE, refreshToken, refreshCookieOptions(req));
}

function clearRefreshCookie(req: Request, res: Response) {
  const { maxAge: _maxAge, ...options } = refreshCookieOptions(req);
  res.clearCookie(ADMIN_REFRESH_COOKIE, options);
}

function readCookie(req: Request, name: string): string | null {
  const pair = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!pair) return null;

  try {
    return decodeURIComponent(pair.slice(name.length + 1));
  } catch {
    return null;
  }
}

function isSafeUrlOrNull(val: string | null | undefined): boolean {
  if (!val) return true;
  if (val.startsWith('/')) return !val.startsWith('//');
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeYouTubeUrlOrNull(val: string | null | undefined): boolean {
  return !val || getYouTubeVideoId(val) !== null;
}

function parseAliases(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// --- Auth Endpoints ---
adminRouter.get('/auth/status', async (_req, res) => {
  res.json(await getAuthStatus());
});

adminRouter.post('/auth/bootstrap', async (req, res) => {
  const schema = z.object({
    email: z.string().email().max(160),
    password: z.string().min(8).max(128),
    displayName: z.string().min(1).max(80).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    return;
  }
  try {
    const result = await bootstrapAdminUser(
      parsed.data.email,
      parsed.data.password,
      parsed.data.displayName || 'BeyondMarvel Super Admin'
    );
    const userClient = getSupabaseUserClient(result.token);
    await logAdminActivity(
      userClient,
      result.user.email,
      'bootstrap',
      'admin_profile',
      result.user.id,
      'Claimed initial BeyondMarvel super_admin profile'
    );
    const { refreshToken, ...clientResult } = result;
    setRefreshCookie(req, res, refreshToken);
    res.json(clientResult);
  } catch (err: any) {
    res.status(409).json({ error: err.message || 'Admin account already exists or setup incomplete' });
  }
});

adminRouter.post('/auth/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email().max(160),
    password: z.string().min(1).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password required' });
    return;
  }
  try {
    const result = await authenticateAdmin(parsed.data.email, parsed.data.password);
    const userClient = getSupabaseUserClient(result.token);
    await logAdminActivity(userClient, result.user.email, 'login', 'admin_profile', result.user.id, 'Signed in to Admin CMS');
    const { refreshToken, ...clientResult } = result;
    setRefreshCookie(req, res, refreshToken);
    res.json(clientResult);
  } catch (err: any) {
    res.status(401).json({ error: err.message || 'Authentication failed' });
  }
});

adminRouter.post('/auth/refresh', async (req, res) => {
  const refreshToken = readCookie(req, ADMIN_REFRESH_COOKIE);
  if (!refreshToken) {
    res.status(401).json({ error: 'No administrator session to restore.' });
    return;
  }

  try {
    const result = await refreshAdminSession(refreshToken);
    setRefreshCookie(req, res, result.refreshToken);
    res.json({ token: result.token, user: result.user });
  } catch (err: any) {
    if (err instanceof InvalidAdminSessionError) {
      clearRefreshCookie(req, res);
      res.status(401).json({ error: err.message });
      return;
    }
    res.status(503).json({ error: err.message || 'Unable to restore the administrator session.' });
  }
});

adminRouter.post('/auth/logout', (_req, res) => {
  clearRefreshCookie(_req, res);
  res.json({ ok: true });
});

adminRouter.get('/auth/me', requireAdmin, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.admin });
});

// Require active Supabase Auth + RLS admin_profiles check for all subsequent routes
adminRouter.use(requireAdmin);

// --- Admin Profile Queries (RLS-Enforced) ---
adminRouter.get('/profile', async (req: AuthenticatedRequest, res) => {
  try {
    const profile = await fetchAdminProfile(req.supabase!, req.admin!.id);
    const profiles = await listAdminProfiles(req.supabase!);
    res.json({ profile, profiles, canManageTeam: req.admin?.role === 'super_admin' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to query admin_profiles' });
  }
});

adminRouter.put('/profile', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    display_name: z.string().min(1).max(80).optional(),
    bio: z.string().max(600).nullable().optional(),
    avatar_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid avatar URL'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    return;
  }
  try {
    const updated = await updateOwnAdminProfile(req.supabase!, req.admin!.id, parsed.data);
    await logAdminActivity(req.supabase!, req.admin!.email, 'update_profile', 'admin_profile', updated.id, `Updated own admin profile (${updated.display_name})`);
    res.json({
      profile: updated,
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.display_name,
        role: updated.role,
        avatar_url: updated.avatar_url,
        bio: updated.bio,
        is_active: updated.is_active,
        last_login_at: updated.last_login_at,
      },
    });
  } catch (err: any) {
    res.status(403).json({ error: err.message || 'Profile update blocked by RLS' });
  }
});

adminRouter.post('/profiles', async (req: AuthenticatedRequest, res) => {
  if (req.admin?.role !== 'super_admin') {
    res.status(403).json({ error: 'Only super_admin can provision team admin profiles.' });
    return;
  }
  if (!hasSupabaseServiceRole()) {
    res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY is required to invite new auth users.' });
    return;
  }
  const schema = z.object({
    email: z.string().email().max(160),
    password: z.string().min(8).max(128),
    display_name: z.string().min(1).max(80),
    role: z.enum(['super_admin', 'admin', 'editor']).default('editor'),
    bio: z.string().max(600).nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin profile payload' });
    return;
  }

  try {
    const serviceClient = getSupabaseAdminClient();
    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const { data: created, error: authErr } = await serviceClient.auth.admin.createUser({
      email: normalizedEmail,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { display_name: parsed.data.display_name },
    });
    if (authErr || !created.user) {
      res.status(409).json({ error: authErr?.message || 'Could not create Supabase user' });
      return;
    }

    // Insert profile using the super_admin's RLS-scoped Supabase client
    const { data: profile, error: profErr } = await req.supabase!
      .from('admin_profiles')
      .insert({
        id: created.user.id,
        email: normalizedEmail,
        display_name: parsed.data.display_name,
        role: parsed.data.role,
        bio: parsed.data.bio || null,
        is_active: true,
      })
      .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
      .single();

    if (profErr || !profile) {
      await serviceClient.auth.admin.deleteUser(created.user.id).catch(() => {});
      res.status(403).json({ error: profErr?.message || 'Failed to insert admin_profiles under RLS' });
      return;
    }

    await logAdminActivity(req.supabase!, req.admin!.email, 'create_admin_profile', 'admin_profile', profile.id, `Added ${profile.role} profile for ${profile.email}`);
    res.status(201).json({ profile });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create team admin profile' });
  }
});

adminRouter.put('/profiles/:id', async (req: AuthenticatedRequest, res) => {
  if (req.admin?.role !== 'super_admin') {
    res.status(403).json({ error: 'Only super_admin can update team admin roles or status.' });
    return;
  }
  const schema = z.object({
    display_name: z.string().min(1).max(80).optional(),
    role: z.enum(['super_admin', 'admin', 'editor']).optional(),
    is_active: z.boolean().optional(),
    bio: z.string().max(600).nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    return;
  }
  try {
    const updated = await updateAdminProfileAsSuperAdmin(req.supabase!, req.params.id, parsed.data);
    await logAdminActivity(req.supabase!, req.admin!.email, 'update_admin_profile', 'admin_profile', updated.id, `Updated team admin ${updated.email} (${updated.role})`);
    res.json({ profile: updated });
  } catch (err: any) {
    res.status(403).json({ error: err.message || 'Update blocked by RLS' });
  }
});

// --- Dashboard ---
adminRouter.get('/dashboard', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  try {
    const [
      movAll, serAll, snAll, epAll, peAll, chAll, colAll,
      movPub, serPub, chPub, movDraft, serDraft, chDraft,
      failedImp, pendingSync, actRes, recMovRes, recSerRes,
    ] = await Promise.all([
      sb.from('movies').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      sb.from('series').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      sb.from('seasons').select('id', { count: 'exact', head: true }),
      sb.from('episodes').select('id', { count: 'exact', head: true }),
      sb.from('people').select('id', { count: 'exact', head: true }),
      sb.from('characters').select('id', { count: 'exact', head: true }),
      sb.from('collections').select('id', { count: 'exact', head: true }),
      sb.from('movies').select('id', { count: 'exact', head: true }).eq('status', 'published').is('deleted_at', null),
      sb.from('series').select('id', { count: 'exact', head: true }).eq('status', 'published').is('deleted_at', null),
      sb.from('characters').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      sb.from('movies').select('id', { count: 'exact', head: true }).eq('status', 'draft').is('deleted_at', null),
      sb.from('series').select('id', { count: 'exact', head: true }).eq('status', 'draft').is('deleted_at', null),
      sb.from('characters').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      sb.from('tmdb_import_logs').select('id', { count: 'exact', head: true }).eq('status', 'failed'),
      sb.from('tmdb_sync_jobs').select('id', { count: 'exact', head: true }).in('status', ['pending', 'running']),
      sb.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(12),
      sb.from('movies').select('id, title, slug, status, updated_at').is('deleted_at', null).order('updated_at', { ascending: false }).limit(5),
      sb.from('series').select('id, title, slug, status, updated_at').is('deleted_at', null).order('updated_at', { ascending: false }).limit(5),
    ]);

    const counts = {
      movies: movAll.count ?? 0,
      series: serAll.count ?? 0,
      seasons: snAll.count ?? 0,
      episodes: epAll.count ?? 0,
      people: peAll.count ?? 0,
      characters: chAll.count ?? 0,
      collections: colAll.count ?? 0,
      published: (movPub.count ?? 0) + (serPub.count ?? 0) + (chPub.count ?? 0),
      drafts: (movDraft.count ?? 0) + (serDraft.count ?? 0) + (chDraft.count ?? 0),
      failedImports: failedImp.count ?? 0,
      pendingSyncJobs: pendingSync.count ?? 0,
    };

    res.json({
      counts,
      recentActivity: actRes.data || [],
      recentMovies: recMovRes.data || [],
      recentSeries: recSerRes.data || [],
      tmdbConfigured: isTmdbConfigured(),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Dashboard query failed' });
  }
});

// --- Movies CRUD ---
adminRouter.get('/movies', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const q = sanitizePostgrestSearch(String(req.query.q || ''));
  const status = String(req.query.status || '').trim();
  let query = sb
    .from('movies')
    .select('*, phases(name), sagas(name)')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (q) query = query.or(`title.ilike.%${q}%,slug.ilike.%${q}%`);
  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({
    items: (data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null, saga_name: m.sagas?.name || null })),
  });
});

adminRouter.get('/movies/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: movie } = await sb.from('movies').select('*').eq('id', req.params.id).is('deleted_at', null).maybeSingle();
  if (!movie) {
    res.status(404).json({ error: 'Movie not found' });
    return;
  }
  const [{ data: overrides }, { data: cast }] = await Promise.all([
    sb.from('content_overrides').select('*').eq('entity_type', 'movie').eq('entity_id', req.params.id),
    sb.from('movie_cast').select('*, people(name)').eq('movie_id', req.params.id).order('billing_order', { ascending: true }),
  ]);
  res.json({
    movie,
    overrides: overrides || [],
    cast: (cast || []).map((c: any) => ({ ...c, name: c.people?.name || null })),
  });
});

const movieSchema = z.object({
  title: z.string().min(1).max(200),
  original_title: z.string().max(200).nullable().optional(),
  slug: z.string().max(200).optional(),
  tagline: z.string().max(400).nullable().optional(),
  overview: z.string().max(5000).nullable().optional(),
  release_date: z.string().max(30).nullable().optional(),
  runtime: z.coerce.number().int().min(0).max(1000).nullable().optional(),
  poster_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  backdrop_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_poster_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_backdrop_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_trailer_url: z.string().max(500).nullable().optional().refine(isSafeYouTubeUrlOrNull, 'Invalid YouTube trailer URL'),
  logo_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_logo_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  tmdb_id: z.coerce.number().int().positive().nullable().optional(),
  phase_id: z.string().nullable().optional(),
  saga_id: z.string().nullable().optional(),
  chronological_order: z.coerce.number().int().nullable().optional(),
  timeline_year: z.string().max(60).nullable().optional(),
  timeline_period: z.string().max(120).nullable().optional(),
  editorial_notes: z.string().max(4000).nullable().optional(),
  is_featured: z.coerce.number().int().min(0).max(1).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

adminRouter.post('/movies', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const parsed = movieSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid movie data' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const baseSlug = slugify(d.slug || d.title) || `movie-${Date.now()}`;
  const { data: slugTaken } = await sb.from('movies').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const { error } = await sb.from('movies').insert({
    id,
    tmdb_id: d.tmdb_id || null,
    title: d.title,
    original_title: d.original_title || null,
    slug,
    tagline: d.tagline || null,
    overview: d.overview || null,
    release_date: d.release_date || null,
    runtime: d.runtime ?? null,
    poster_url: d.poster_url || null,
    backdrop_url: d.backdrop_url || null,
    custom_poster_url: d.custom_poster_url || null,
    custom_backdrop_url: d.custom_backdrop_url || null,
    custom_trailer_url: d.custom_trailer_url || null,
    logo_url: d.logo_url || null,
    custom_logo_url: d.custom_logo_url || null,
    phase_id: d.phase_id || null,
    saga_id: d.saga_id || null,
    chronological_order: d.chronological_order ?? null,
    timeline_year: d.timeline_year || null,
    timeline_period: d.timeline_period || null,
    editorial_notes: d.editorial_notes || null,
    is_featured: d.is_featured ?? 0,
    status: d.status || 'draft',
  });

  if (error) {
    res.status(409).json({ error: error.message || 'Could not create movie' });
    return;
  }
  await logAdminActivity(sb, req.admin!.email, 'create', 'movie', id, `Created movie "${d.title}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/movies/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('movies').select('*').eq('id', req.params.id).is('deleted_at', null).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Movie not found' });
    return;
  }
  const parsed = movieSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid movie data' });
    return;
  }
  const d = parsed.data;
  const trackFields = ['title', 'overview', 'tagline', 'release_date', 'runtime', 'poster_url', 'backdrop_url'];
  for (const f of trackFields) {
    if (existing.tmdb_id && d[f as keyof typeof d] !== undefined && String((d as any)[f] ?? '') !== String(existing[f] ?? '')) {
      await sb.from('content_overrides').upsert(
        {
          id: uid(),
          entity_type: 'movie',
          entity_id: existing.id,
          field_name: f,
          tmdb_value: String(existing[f] ?? ''),
          override_value: String((d as any)[f] ?? ''),
          is_overridden: 1,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'entity_type,entity_id,field_name' }
      );
    }
  }

  const { error } = await sb
    .from('movies')
    .update({
      title: d.title ?? existing.title,
      tmdb_id: d.tmdb_id !== undefined ? d.tmdb_id : existing.tmdb_id,
      original_title: d.original_title !== undefined ? d.original_title : existing.original_title,
      slug: d.slug ? slugify(d.slug) : existing.slug,
      tagline: d.tagline !== undefined ? d.tagline : existing.tagline,
      overview: d.overview !== undefined ? d.overview : existing.overview,
      release_date: d.release_date !== undefined ? d.release_date : existing.release_date,
      runtime: d.runtime !== undefined ? d.runtime : existing.runtime,
      poster_url: d.poster_url !== undefined ? d.poster_url : existing.poster_url,
      backdrop_url: d.backdrop_url !== undefined ? d.backdrop_url : existing.backdrop_url,
      custom_poster_url: d.custom_poster_url !== undefined ? d.custom_poster_url : existing.custom_poster_url,
      custom_backdrop_url: d.custom_backdrop_url !== undefined ? d.custom_backdrop_url : existing.custom_backdrop_url,
      custom_trailer_url: d.custom_trailer_url !== undefined ? d.custom_trailer_url : existing.custom_trailer_url,
      logo_url: d.logo_url !== undefined ? d.logo_url : existing.logo_url,
      custom_logo_url: d.custom_logo_url !== undefined ? d.custom_logo_url : existing.custom_logo_url,
      phase_id: d.phase_id !== undefined ? d.phase_id || null : existing.phase_id,
      saga_id: d.saga_id !== undefined ? d.saga_id || null : existing.saga_id,
      chronological_order: d.chronological_order !== undefined ? d.chronological_order : existing.chronological_order,
      timeline_year: d.timeline_year !== undefined ? d.timeline_year : existing.timeline_year,
      timeline_period: d.timeline_period !== undefined ? d.timeline_period : existing.timeline_period,
      editorial_notes: d.editorial_notes !== undefined ? d.editorial_notes : existing.editorial_notes,
      is_featured: d.is_featured ?? existing.is_featured,
      status: d.status ?? existing.status,
    })
    .eq('id', existing.id);

  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'movie', existing.id, `Updated movie "${d.title || existing.title}"`);
  res.json({ ok: true });
});

adminRouter.delete('/movies/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  await sb.from('movies').update({ deleted_at: new Date().toISOString(), status: 'archived' }).eq('id', req.params.id);
  await logAdminActivity(sb, req.admin!.email, 'delete', 'movie', req.params.id, 'Archived movie');
  res.json({ ok: true });
});

adminRouter.post('/movies/bulk', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({ ids: z.array(z.string()).min(1), action: z.enum(['publish', 'draft', 'archive']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bulk payload' });
    return;
  }
  const targetStatus = parsed.data.action === 'publish' ? 'published' : parsed.data.action === 'draft' ? 'draft' : 'archived';
  await sb.from('movies').update({ status: targetStatus }).in('id', parsed.data.ids);
  await logAdminActivity(sb, req.admin!.email, `bulk_${parsed.data.action}`, 'movie', null, `Bulk ${parsed.data.action} on ${parsed.data.ids.length} movies`);
  res.json({ ok: true });
});

// --- Series, Seasons, Episodes CRUD ---
adminRouter.get('/series', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data } = await sb
    .from('series')
    .select('*, phases(name), sagas(name)')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });
  res.json({
    items: (data || []).map((s: any) => ({ ...s, phase_name: s.phases?.name || null, saga_name: s.sagas?.name || null })),
  });
});

adminRouter.get('/series/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: series } = await sb.from('series').select('*').eq('id', req.params.id).is('deleted_at', null).maybeSingle();
  if (!series) {
    res.status(404).json({ error: 'Series not found' });
    return;
  }
  const [{ data: seasons }, { data: episodes }] = await Promise.all([
    sb.from('seasons').select('*').eq('series_id', req.params.id).order('season_number', { ascending: true }),
    sb.from('episodes').select('*').eq('series_id', req.params.id).order('season_number', { ascending: true }).order('episode_number', { ascending: true }),
  ]);
  res.json({ series, seasons: seasons || [], episodes: episodes || [] });
});

const seriesSchema = z.object({
  title: z.string().min(1).max(200),
  tmdb_id: z.coerce.number().int().positive().nullable().optional(),
  slug: z.string().max(200).optional(),
  overview: z.string().max(5000).nullable().optional(),
  first_air_date: z.string().max(30).nullable().optional(),
  last_air_date: z.string().max(30).nullable().optional(),
  series_status: z.string().max(50).nullable().optional(),
  poster_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  backdrop_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_poster_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_backdrop_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_trailer_url: z.string().max(500).nullable().optional().refine(isSafeYouTubeUrlOrNull, 'Invalid YouTube trailer URL'),
  logo_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  custom_logo_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
  phase_id: z.string().nullable().optional(),
  saga_id: z.string().nullable().optional(),
  timeline_year: z.string().max(60).nullable().optional(),
  timeline_period: z.string().max(120).nullable().optional(),
  editorial_notes: z.string().max(4000).nullable().optional(),
  is_featured: z.coerce.number().int().min(0).max(1).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

adminRouter.post('/series', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const parsed = seriesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid series data' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const baseSlug = slugify(d.slug || d.title) || `series-${Date.now()}`;
  const { data: slugTaken } = await sb.from('series').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const { error } = await sb.from('series').insert({
    id,
    tmdb_id: d.tmdb_id || null,
    title: d.title,
    slug,
    overview: d.overview || null,
    first_air_date: d.first_air_date || null,
    last_air_date: d.last_air_date || null,
    series_status: d.series_status || 'Returning Series',
    poster_url: d.poster_url || null,
    backdrop_url: d.backdrop_url || null,
    custom_poster_url: d.custom_poster_url || null,
    custom_backdrop_url: d.custom_backdrop_url || null,
    custom_trailer_url: d.custom_trailer_url || null,
    logo_url: d.logo_url || null,
    custom_logo_url: d.custom_logo_url || null,
    phase_id: d.phase_id || null,
    saga_id: d.saga_id || null,
    timeline_year: d.timeline_year || null,
    timeline_period: d.timeline_period || null,
    editorial_notes: d.editorial_notes || null,
    is_featured: d.is_featured ?? 0,
    status: d.status || 'draft',
  });
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  await logAdminActivity(sb, req.admin!.email, 'create', 'series', id, `Created series "${d.title}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/series/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('series').select('*').eq('id', req.params.id).is('deleted_at', null).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Series not found' });
    return;
  }
  const parsed = seriesSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid series data' });
    return;
  }
  const d = parsed.data;
  const { error } = await sb
    .from('series')
    .update({
      title: d.title ?? existing.title,
      overview: d.overview !== undefined ? d.overview : existing.overview,
      first_air_date: d.first_air_date !== undefined ? d.first_air_date : existing.first_air_date,
      last_air_date: d.last_air_date !== undefined ? d.last_air_date : existing.last_air_date,
      series_status: d.series_status !== undefined ? d.series_status : existing.series_status,
      poster_url: d.poster_url !== undefined ? d.poster_url : existing.poster_url,
      backdrop_url: d.backdrop_url !== undefined ? d.backdrop_url : existing.backdrop_url,
      custom_poster_url: d.custom_poster_url !== undefined ? d.custom_poster_url : existing.custom_poster_url,
      custom_backdrop_url: d.custom_backdrop_url !== undefined ? d.custom_backdrop_url : existing.custom_backdrop_url,
      custom_trailer_url: d.custom_trailer_url !== undefined ? d.custom_trailer_url : existing.custom_trailer_url,
      logo_url: d.logo_url !== undefined ? d.logo_url : existing.logo_url,
      custom_logo_url: d.custom_logo_url !== undefined ? d.custom_logo_url : existing.custom_logo_url,
      phase_id: d.phase_id !== undefined ? d.phase_id || null : existing.phase_id,
      saga_id: d.saga_id !== undefined ? d.saga_id || null : existing.saga_id,
      timeline_year: d.timeline_year !== undefined ? d.timeline_year : existing.timeline_year,
      timeline_period: d.timeline_period !== undefined ? d.timeline_period : existing.timeline_period,
      editorial_notes: d.editorial_notes !== undefined ? d.editorial_notes : existing.editorial_notes,
      is_featured: d.is_featured ?? existing.is_featured,
      status: d.status ?? existing.status,
    })
    .eq('id', existing.id);

  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'series', existing.id, `Updated series "${d.title || existing.title}"`);
  res.json({ ok: true });
});

adminRouter.delete('/series/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  await sb.from('series').update({ deleted_at: new Date().toISOString(), status: 'archived' }).eq('id', req.params.id);
  await logAdminActivity(sb, req.admin!.email, 'delete', 'series', req.params.id, 'Archived series');
  res.json({ ok: true });
});

adminRouter.get('/seasons', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data } = await sb
    .from('seasons')
    .select('*, series(title, slug, deleted_at)')
    .order('season_number', { ascending: true });
  const items = (data || [])
    .filter((sn: any) => !sn.series?.deleted_at)
    .map((sn: any) => ({ ...sn, series_title: sn.series?.title || '', series_slug: sn.series?.slug || '' }));
  res.json({ items });
});

adminRouter.get('/episodes', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data } = await sb
    .from('episodes')
    .select('*, series(title, slug, deleted_at)')
    .order('season_number', { ascending: true })
    .order('episode_number', { ascending: true });
  const items = (data || [])
    .filter((ep: any) => !ep.series?.deleted_at)
    .map((ep: any) => ({ ...ep, series_title: ep.series?.title || '', series_slug: ep.series?.slug || '' }));
  res.json({ items });
});

adminRouter.put('/episodes/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('episodes').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Episode not found' });
    return;
  }
  const { name, overview, timeline_year, timeline_period, runtime } = req.body;
  await sb
    .from('episodes')
    .update({
      name: name ?? existing.name,
      overview: overview ?? existing.overview,
      timeline_year: timeline_year ?? existing.timeline_year,
      timeline_period: timeline_period ?? existing.timeline_period,
      runtime: runtime ?? existing.runtime,
      updated_at: new Date().toISOString(),
    })
    .eq('id', existing.id);
  await logAdminActivity(sb, req.admin!.email, 'update', 'episode', existing.id, `Updated episode "${name || existing.name}"`);
  res.json({ ok: true });
});

// --- Cast & Crew ---
adminRouter.get('/cast', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('people').select('*').order('name', { ascending: true });
  res.json({ items: data || [] });
});

adminRouter.get('/cast/:id', async (req: AuthenticatedRequest, res) => {
  const { data: person } = await req.supabase!.from('people').select('*').eq('id', req.params.id).maybeSingle();
  if (!person) {
    res.status(404).json({ error: 'Person not found' });
    return;
  }
  res.json({ person });
});

adminRouter.post('/cast', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    name: z.string().min(1).max(150),
    known_for_department: z.string().max(80).optional(),
    biography: z.string().max(5000).nullable().optional(),
    birthday: z.string().max(30).nullable().optional(),
    place_of_birth: z.string().max(150).nullable().optional(),
    profile_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
    status: z.enum(['draft', 'published', 'archived']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid person data' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const baseSlug = slugify(d.name) || `person-${Date.now()}`;
  const { data: slugTaken } = await sb.from('people').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  await sb.from('people').insert({
    id,
    name: d.name,
    slug,
    known_for_department: d.known_for_department || 'Acting',
    biography: d.biography || null,
    birthday: d.birthday || null,
    place_of_birth: d.place_of_birth || null,
    profile_url: d.profile_url || null,
    status: d.status || 'published',
  });
  await logAdminActivity(sb, req.admin!.email, 'create', 'person', id, `Created cast/crew profile "${d.name}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/cast/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('people').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Person not found' });
    return;
  }
  const { name, known_for_department, biography, birthday, place_of_birth, custom_profile_url, editorial_notes, status } = req.body;
  if (!isSafeUrlOrNull(custom_profile_url)) {
    res.status(400).json({ error: 'Invalid profile URL' });
    return;
  }
  await sb
    .from('people')
    .update({
      name: name ?? existing.name,
      known_for_department: known_for_department ?? existing.known_for_department,
      biography: biography ?? existing.biography,
      birthday: birthday ?? existing.birthday,
      place_of_birth: place_of_birth ?? existing.place_of_birth,
      custom_profile_url: custom_profile_url !== undefined ? custom_profile_url : existing.custom_profile_url,
      editorial_notes: editorial_notes !== undefined ? editorial_notes : existing.editorial_notes,
      status: status ?? existing.status,
    })
    .eq('id', existing.id);
  await logAdminActivity(sb, req.admin!.email, 'update', 'person', existing.id, `Updated cast/crew "${name || existing.name}"`);
  res.json({ ok: true });
});

adminRouter.delete('/cast/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('people').delete().eq('id', req.params.id);
  await logAdminActivity(req.supabase!, req.admin!.email, 'delete', 'person', req.params.id, 'Deleted cast/crew record');
  res.json({ ok: true });
});

// --- Characters & Relationships ---
adminRouter.get('/characters', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('characters').select('*').order('name', { ascending: true });
  res.json({ items: (data || []).map((c: any) => ({ ...c, aliases: parseAliases(c.aliases_json) })) });
});

adminRouter.get('/characters/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: ch } = await sb.from('characters').select('*').eq('id', req.params.id).maybeSingle();
  if (!ch) {
    res.status(404).json({ error: 'Character not found' });
    return;
  }
  const [{ data: powers }, { data: affiliations }, { data: catItems }, { data: apps }] = await Promise.all([
    sb.from('character_powers').select('*').eq('character_id', ch.id).order('sort_order', { ascending: true }),
    sb.from('character_affiliations').select('*').eq('character_id', ch.id).order('sort_order', { ascending: true }),
    sb.from('character_category_items').select('category_id').eq('character_id', ch.id),
    sb.from('character_appearances').select('*, movies(title), series(title), episodes(name), people(name)').eq('character_id', ch.id),
  ]);
  res.json({
    character: { ...ch, aliases: parseAliases(ch.aliases_json) },
    powers: powers || [],
    affiliations: affiliations || [],
    categoryIds: (catItems || []).map((r: any) => r.category_id),
    appearances: (apps || []).map((a: any) => ({
      ...a,
      movie_title: a.movies?.title || null,
      series_title: a.series?.title || null,
      episode_name: a.episodes?.name || null,
      person_name: a.people?.name || null,
    })),
  });
});

adminRouter.post('/characters', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    name: z.string().min(1).max(160),
    aliases: z.array(z.string()).optional(),
    biography: z.string().max(5000).nullable().optional(),
    species: z.string().max(120).nullable().optional(),
    portrait_url: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid URL'),
    first_appearance_text: z.string().max(200).nullable().optional(),
    is_featured: z.coerce.number().int().min(0).max(1).optional(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    powers: z.array(z.object({ power_name: z.string(), description: z.string().nullable().optional() })).optional(),
    affiliations: z.array(z.object({ affiliation_name: z.string(), role_or_status: z.string().nullable().optional() })).optional(),
    categoryIds: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid character data' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const baseSlug = slugify(d.name) || `character-${Date.now()}`;
  const { data: slugTaken } = await sb.from('characters').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  await sb.from('characters').insert({
    id,
    name: d.name,
    slug,
    aliases_json: JSON.stringify(d.aliases || []),
    biography: d.biography || null,
    species: d.species || null,
    portrait_url: d.portrait_url || null,
    first_appearance_text: d.first_appearance_text || null,
    is_featured: d.is_featured ?? 0,
    status: d.status || 'published',
  });
  if (d.powers?.length) {
    await sb.from('character_powers').insert(
      d.powers.map((p, idx) => ({ id: uid(), character_id: id, power_name: p.power_name, description: p.description || null, sort_order: idx }))
    );
  }
  if (d.affiliations?.length) {
    await sb.from('character_affiliations').insert(
      d.affiliations.map((a, idx) => ({ id: uid(), character_id: id, affiliation_name: a.affiliation_name, role_or_status: a.role_or_status || null, sort_order: idx }))
    );
  }
  if (d.categoryIds?.length) {
    await sb.from('character_category_items').upsert(
      d.categoryIds.map((cid, idx) => ({ id: uid(), category_id: cid, character_id: id, sort_order: idx })),
      { onConflict: 'category_id,character_id', ignoreDuplicates: true }
    );
  }
  await logAdminActivity(sb, req.admin!.email, 'create', 'character', id, `Created character "${d.name}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/characters/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('characters').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Character not found' });
    return;
  }
  const { name, aliases, biography, species, portrait_url, first_appearance_text, is_featured, status, powers, affiliations, categoryIds } = req.body;
  if (!isSafeUrlOrNull(portrait_url)) {
    res.status(400).json({ error: 'Invalid portrait URL' });
    return;
  }
  await sb
    .from('characters')
    .update({
      name: name ?? existing.name,
      aliases_json: aliases ? JSON.stringify(aliases) : existing.aliases_json,
      biography: biography !== undefined ? biography : existing.biography,
      species: species !== undefined ? species : existing.species,
      portrait_url: portrait_url !== undefined ? portrait_url : existing.portrait_url,
      first_appearance_text: first_appearance_text !== undefined ? first_appearance_text : existing.first_appearance_text,
      is_featured: is_featured ?? existing.is_featured,
      status: status ?? existing.status,
    })
    .eq('id', existing.id);

  if (Array.isArray(powers)) {
    await sb.from('character_powers').delete().eq('character_id', existing.id);
    if (powers.length) {
      await sb.from('character_powers').insert(
        powers.map((p: any, idx: number) => ({ id: uid(), character_id: existing.id, power_name: p.power_name, description: p.description || null, sort_order: idx }))
      );
    }
  }
  if (Array.isArray(affiliations)) {
    await sb.from('character_affiliations').delete().eq('character_id', existing.id);
    if (affiliations.length) {
      await sb.from('character_affiliations').insert(
        affiliations.map((a: any, idx: number) => ({ id: uid(), character_id: existing.id, affiliation_name: a.affiliation_name, role_or_status: a.role_or_status || null, sort_order: idx }))
      );
    }
  }
  if (Array.isArray(categoryIds)) {
    await sb.from('character_category_items').delete().eq('character_id', existing.id);
    if (categoryIds.length) {
      await sb.from('character_category_items').upsert(
        categoryIds.map((cid: string, idx: number) => ({ id: uid(), category_id: cid, character_id: existing.id, sort_order: idx })),
        { onConflict: 'category_id,character_id', ignoreDuplicates: true }
      );
    }
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'character', existing.id, `Updated character "${name || existing.name}"`);
  res.json({ ok: true });
});

adminRouter.post('/characters/:id/appearances', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    target_type: z.enum(['movie', 'series', 'episode']),
    target_id: z.string().min(1),
    person_id: z.string().nullable().optional(),
    portrayal_type: z.enum(['live_action', 'voice', 'motion_capture', 'archival', 'recast']).optional(),
    billing_note: z.string().max(120).nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid appearance payload' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  await sb.from('character_appearances').insert({
    id,
    character_id: req.params.id,
    movie_id: d.target_type === 'movie' ? d.target_id : null,
    series_id: d.target_type === 'series' ? d.target_id : null,
    episode_id: d.target_type === 'episode' ? d.target_id : null,
    person_id: d.person_id || null,
    portrayal_type: d.portrayal_type || 'live_action',
    billing_note: d.billing_note || null,
  });
  await logAdminActivity(sb, req.admin!.email, 'link_appearance', 'character', req.params.id, 'Linked character appearance');
  res.status(201).json({ id });
});

adminRouter.delete('/characters/:id/appearances/:appId', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('character_appearances').delete().eq('id', req.params.appId).eq('character_id', req.params.id);
  res.json({ ok: true });
});

adminRouter.delete('/characters/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('characters').delete().eq('id', req.params.id);
  await logAdminActivity(req.supabase!, req.admin!.email, 'delete', 'character', req.params.id, 'Deleted character');
  res.json({ ok: true });
});

// --- Character Categories ---
adminRouter.get('/categories', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('character_categories').select('*, character_category_items(count)').order('sort_order', { ascending: true });
  res.json({ items: (data || []).map((cc: any) => ({ ...cc, character_count: cc.character_category_items?.[0]?.count ?? 0 })) });
});

adminRouter.post('/categories', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { name, description, sort_order } = req.body;
  if (!name) {
    res.status(400).json({ error: 'Name required' });
    return;
  }
  const id = uid();
  const slug = slugify(name);
  await sb.from('character_categories').insert({ id, name, slug, description: description || null, sort_order: Number(sort_order || 0) });
  await logAdminActivity(sb, req.admin!.email, 'create', 'character_category', id, `Created category "${name}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/categories/:id', async (req: AuthenticatedRequest, res) => {
  const { name, description, sort_order } = req.body;
  const patch: Record<string, any> = { updated_at: new Date().toISOString() };
  if (name !== undefined) patch.name = name;
  if (description !== undefined) patch.description = description;
  if (sort_order !== undefined) patch.sort_order = sort_order;
  await req.supabase!.from('character_categories').update(patch).eq('id', req.params.id);
  res.json({ ok: true });
});

adminRouter.delete('/categories/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('character_categories').delete().eq('id', req.params.id);
  res.json({ ok: true });
});

// --- Collections & Ordered Items ---
adminRouter.get('/collections', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('collections').select('*, collection_items(count)').order('sort_order', { ascending: true });
  res.json({ items: (data || []).map((c: any) => ({ ...c, item_count: c.collection_items?.[0]?.count ?? 0 })) });
});

adminRouter.get('/collections/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: collection } = await sb.from('collections').select('*').eq('id', req.params.id).maybeSingle();
  if (!collection) {
    res.status(404).json({ error: 'Collection not found' });
    return;
  }
  const { data: items } = await sb
    .from('collection_items')
    .select('*, movies(title, slug), series(title, slug)')
    .eq('collection_id', req.params.id)
    .order('sort_order', { ascending: true });
  res.json({
    collection,
    items: (items || []).map((ci: any) => ({
      ...ci,
      title: ci.movies?.title || ci.series?.title || '',
      slug: ci.movies?.slug || ci.series?.slug || '',
    })),
  });
});

adminRouter.post('/collections', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { title, description, banner_url, poster_url, is_featured, status } = req.body;
  if (!title) {
    res.status(400).json({ error: 'Title required' });
    return;
  }
  const id = uid();
  const baseSlug = slugify(title);
  const { data: slugTaken } = await sb.from('collections').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
  await sb.from('collections').insert({
    id,
    title,
    slug,
    description: description || null,
    banner_url: banner_url || null,
    poster_url: poster_url || null,
    is_featured: is_featured ? 1 : 0,
    status: status || 'published',
  });
  await logAdminActivity(sb, req.admin!.email, 'create', 'collection', id, `Created collection "${title}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/collections/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('collections').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Collection not found' });
    return;
  }
  const { title, description, banner_url, poster_url, is_featured, status, items } = req.body;
  await sb
    .from('collections')
    .update({
      title: title ?? existing.title,
      description: description !== undefined ? description : existing.description,
      banner_url: banner_url !== undefined ? banner_url : existing.banner_url,
      poster_url: poster_url !== undefined ? poster_url : existing.poster_url,
      is_featured: is_featured ?? existing.is_featured,
      status: status ?? existing.status,
    })
    .eq('id', existing.id);

  if (Array.isArray(items)) {
    await sb.from('collection_items').delete().eq('collection_id', existing.id);
    if (items.length) {
      await sb.from('collection_items').insert(
        items.map((it: any, idx: number) => ({
          id: uid(),
          collection_id: existing.id,
          item_type: it.item_type,
          movie_id: it.item_type === 'movie' ? it.item_id || it.movie_id : null,
          series_id: it.item_type === 'series' ? it.item_id || it.series_id : null,
          sort_order: idx + 1,
          note: it.note || null,
        }))
      );
    }
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'collection', existing.id, `Updated collection "${title || existing.title}"`);
  res.json({ ok: true });
});

adminRouter.delete('/collections/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('collections').delete().eq('id', req.params.id);
  await logAdminActivity(req.supabase!, req.admin!.email, 'delete', 'collection', req.params.id, 'Deleted collection');
  res.json({ ok: true });
});

// --- Timelines ---
adminRouter.get('/timelines', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!
    .from('timelines')
    .select('*, timeline_items(count)')
    .order('is_default', { ascending: false })
    .order('title', { ascending: true });
  res.json({ items: (data || []).map((t: any) => ({ ...t, item_count: t.timeline_items?.[0]?.count ?? 0 })) });
});

adminRouter.get('/timelines/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: timeline } = await sb.from('timelines').select('*').eq('id', req.params.id).maybeSingle();
  if (!timeline) {
    res.status(404).json({ error: 'Timeline not found' });
    return;
  }
  const { data: items } = await sb
    .from('timeline_items')
    .select('*, movies(title), series(title), episodes(name, season_number, episode_number, series(title)), phases(name), sagas(name)')
    .eq('timeline_id', req.params.id)
    .order('sequence_number', { ascending: true });

  res.json({
    timeline,
    items: (items || []).map((ti: any) => ({
      ...ti,
      title: ti.movies?.title || ti.series?.title || ti.episodes?.name || '',
      phase_name: ti.phases?.name || null,
      saga_name: ti.sagas?.name || null,
      series_title: ti.episodes?.series?.title || null,
      season_number: ti.episodes?.season_number || null,
      episode_number: ti.episodes?.episode_number || null,
    })),
  });
});

adminRouter.post('/timelines', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { title, timeline_type, description, is_default, status } = req.body;
  if (!title || !timeline_type) {
    res.status(400).json({ error: 'Title and timeline type are required' });
    return;
  }
  const id = uid();
  const baseSlug = slugify(title);
  const { data: slugTaken } = await sb.from('timelines').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
  await sb.from('timelines').insert({
    id,
    title,
    slug,
    timeline_type,
    description: description || null,
    is_default: is_default ? 1 : 0,
    status: status || 'published',
  });
  await logAdminActivity(sb, req.admin!.email, 'create', 'timeline', id, `Created timeline "${title}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/timelines/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: existing } = await sb.from('timelines').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: 'Timeline not found' });
    return;
  }
  const { title, timeline_type, description, is_default, status, items } = req.body;
  await sb
    .from('timelines')
    .update({
      title: title ?? existing.title,
      timeline_type: timeline_type ?? existing.timeline_type,
      description: description !== undefined ? description : existing.description,
      is_default: is_default ?? existing.is_default,
      status: status ?? existing.status,
    })
    .eq('id', existing.id);

  if (Array.isArray(items)) {
    await sb.from('timeline_items').delete().eq('timeline_id', existing.id);
    if (items.length) {
      await sb.from('timeline_items').insert(
        items.map((it: any, idx: number) => ({
          id: uid(),
          timeline_id: existing.id,
          item_type: it.item_type,
          movie_id: it.item_type === 'movie' ? it.movie_id || it.target_id : null,
          series_id: it.item_type === 'series' ? it.series_id || it.target_id : null,
          episode_id: it.item_type === 'episode' ? it.episode_id || it.target_id : null,
          sequence_number: idx + 1,
          timeline_year: it.timeline_year || null,
          timeline_period: it.timeline_period || null,
          phase_id: it.phase_id || null,
          saga_id: it.saga_id || null,
          admin_notes: it.admin_notes || null,
        }))
      );
    }
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'timeline', existing.id, `Updated timeline "${title || existing.title}"`);
  res.json({ ok: true });
});

adminRouter.delete('/timelines/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('timelines').delete().eq('id', req.params.id);
  res.json({ ok: true });
});

// --- Phases & Sagas ---
adminRouter.get('/phases', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('phases').select('*, sagas(name)').order('sort_order', { ascending: true });
  res.json({ items: (data || []).map((p: any) => ({ ...p, saga_name: p.sagas?.name || null })) });
});

adminRouter.post('/phases', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { name, saga_id, description, banner_url, phase_number, sort_order, status } = req.body;
  const id = uid();
  const slug = slugify(name || `phase-${phase_number || Date.now()}`);
  await sb.from('phases').insert({
    id,
    saga_id: saga_id || null,
    name,
    slug,
    description: description || null,
    banner_url: banner_url || null,
    phase_number: Number(phase_number || 1),
    sort_order: Number(sort_order || 0),
    status: status || 'published',
  });
  await logAdminActivity(sb, req.admin!.email, 'create', 'phase', id, `Created phase "${name}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/phases/:id', async (req: AuthenticatedRequest, res) => {
  const { name, saga_id, description, banner_url, phase_number, sort_order, status } = req.body;
  const patch: Record<string, any> = {};
  if (name !== undefined) patch.name = name;
  if (saga_id !== undefined) patch.saga_id = saga_id || null;
  if (description !== undefined) patch.description = description;
  if (banner_url !== undefined) patch.banner_url = banner_url;
  if (phase_number !== undefined) patch.phase_number = phase_number;
  if (sort_order !== undefined) patch.sort_order = sort_order;
  if (status !== undefined) patch.status = status;
  await req.supabase!.from('phases').update(patch).eq('id', req.params.id);
  res.json({ ok: true });
});

adminRouter.delete('/phases/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('phases').delete().eq('id', req.params.id);
  res.json({ ok: true });
});

adminRouter.get('/sagas', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('sagas').select('*').order('sort_order', { ascending: true });
  res.json({ items: data || [] });
});

adminRouter.post('/sagas', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { name, description, sort_order, status } = req.body;
  const id = uid();
  const slug = slugify(name);
  await sb.from('sagas').insert({ id, name, slug, description: description || null, sort_order: Number(sort_order || 0), status: status || 'published' });
  await logAdminActivity(sb, req.admin!.email, 'create', 'saga', id, `Created saga "${name}"`);
  res.status(201).json({ id, slug });
});

adminRouter.put('/sagas/:id', async (req: AuthenticatedRequest, res) => {
  const { name, description, sort_order, status } = req.body;
  const patch: Record<string, any> = {};
  if (name !== undefined) patch.name = name;
  if (description !== undefined) patch.description = description;
  if (sort_order !== undefined) patch.sort_order = sort_order;
  if (status !== undefined) patch.status = status;
  await req.supabase!.from('sagas').update(patch).eq('id', req.params.id);
  res.json({ ok: true });
});

adminRouter.delete('/sagas/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('sagas').delete().eq('id', req.params.id);
  res.json({ ok: true });
});

// --- Homepage Builder ---
adminRouter.get('/homepage', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: sections } = await sb
    .from('homepage_sections')
    .select('*, homepage_items(*)')
    .order('sort_order', { ascending: true });

  res.json({
    sections: (sections || []).map((s: any) => ({
      ...s,
      items: (s.homepage_items || []).sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    })),
  });
});

adminRouter.post('/homepage/sections', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { section_key, title, subtitle, layout_type, item_limit, is_enabled } = req.body;
  const id = uid();
  const { data: maxRow } = await sb.from('homepage_sections').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
  const maxOrder = maxRow?.sort_order ?? 0;
  const key = slugify(section_key || title || `section-${Date.now()}`).replace(/-/g, '_');

  await sb.from('homepage_sections').insert({
    id,
    section_key: key,
    title,
    subtitle: subtitle || null,
    layout_type: layout_type || 'rail',
    item_limit: Number(item_limit || 10),
    sort_order: maxOrder + 1,
    is_enabled: is_enabled !== false ? 1 : 0,
  });
  await logAdminActivity(sb, req.admin!.email, 'create', 'homepage_section', id, `Added homepage section "${title}"`);
  res.status(201).json({ id });
});

adminRouter.put('/homepage/sections/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { title, subtitle, layout_type, item_limit, is_enabled, sort_order, items } = req.body;
  const patch: Record<string, any> = { updated_at: new Date().toISOString() };
  if (title !== undefined) patch.title = title;
  if (subtitle !== undefined) patch.subtitle = subtitle;
  if (layout_type !== undefined) patch.layout_type = layout_type;
  if (item_limit !== undefined) patch.item_limit = item_limit;
  if (is_enabled !== undefined) patch.is_enabled = is_enabled;
  if (sort_order !== undefined) patch.sort_order = sort_order;
  await sb.from('homepage_sections').update(patch).eq('id', req.params.id);

  if (Array.isArray(items)) {
    await sb.from('homepage_items').delete().eq('section_id', req.params.id);
    if (items.length) {
      await sb.from('homepage_items').insert(
        items.map((it: any, idx: number) => ({
          id: uid(),
          section_id: req.params.id,
          item_type: it.item_type,
          item_id: it.item_id || null,
          custom_title: it.custom_title || null,
          custom_subtitle: it.custom_subtitle || null,
          custom_image_url: it.custom_image_url || null,
          custom_link: it.custom_link || null,
          sort_order: idx + 1,
        }))
      );
    }
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'homepage_section', req.params.id, `Updated homepage section "${title || req.params.id}"`);
  res.json({ ok: true });
});

adminRouter.post('/homepage/reorder', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array required' });
    return;
  }
  await Promise.all(
    orderedIds.map((id: string, idx: number) => sb.from('homepage_sections').update({ sort_order: idx + 1 }).eq('id', id))
  );
  await logAdminActivity(sb, req.admin!.email, 'reorder', 'homepage_section', null, 'Reordered homepage sections');
  res.json({ ok: true });
});

adminRouter.delete('/homepage/sections/:id', async (req: AuthenticatedRequest, res) => {
  await req.supabase!.from('homepage_sections').delete().eq('id', req.params.id);
  res.json({ ok: true });
});

// --- Media Library (Supabase Storage + RLS) ---
adminRouter.get('/media', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('media_assets').select('*').order('created_at', { ascending: false });
  res.json({ items: data || [] });
});

adminRouter.post('/media', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    title: z.string().min(1).max(160),
    category: z.enum(['poster', 'backdrop', 'portrait', 'banner', 'logo', 'still', 'other']).default('other'),
    alt_text: z.string().max(300).nullable().optional(),
    file_url: z.string().max(500).optional(),
    base64Data: z.string().max(10_000_000).optional(),
    filename: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid media upload' });
    return;
  }
  const d = parsed.data;
  let finalUrl = d.file_url || '';
  let mimeType = 'image/jpeg';
  let fileSize = 0;

  if (d.base64Data) {
    const match = d.base64Data.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
      return;
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    mimeType = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const buf = Buffer.from(match[2], 'base64');
    fileSize = buf.byteLength;
    if (fileSize > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
      return;
    }
    const objectPath = `${d.category}/${slugify(d.title) || 'asset'}-${Date.now()}.${ext}`;
    const { error: uploadErr } = await sb.storage.from(SUPABASE_MEDIA_BUCKET).upload(objectPath, buf, {
      contentType: mimeType,
      upsert: false,
    });
    if (uploadErr) {
      res.status(502).json({ error: `Supabase Storage upload failed: ${uploadErr.message}` });
      return;
    }
    const { data: pub } = sb.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(objectPath);
    finalUrl = pub.publicUrl;
  } else if (!isSafeUrlOrNull(finalUrl) || !finalUrl) {
    res.status(400).json({ error: 'Provide either a valid image URL or an uploaded file.' });
    return;
  }

  const id = uid();
  await sb.from('media_assets').insert({
    id,
    title: d.title,
    category: d.category,
    file_url: finalUrl,
    alt_text: d.alt_text || d.title,
    mime_type: mimeType,
    file_size: fileSize,
  });
  await logAdminActivity(sb, req.admin!.email, 'upload', 'media_asset', id, `Added media asset "${d.title}"`);
  res.status(201).json({ id, file_url: finalUrl });
});

adminRouter.delete('/media/:id', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { data: asset } = await sb.from('media_assets').select('*').eq('id', req.params.id).maybeSingle();
  if (asset && typeof asset.file_url === 'string' && asset.file_url.includes(`/${SUPABASE_MEDIA_BUCKET}/`)) {
    const pathPart = asset.file_url.split(`/${SUPABASE_MEDIA_BUCKET}/`)[1];
    if (pathPart) {
      await sb.storage.from(SUPABASE_MEDIA_BUCKET).remove([decodeURIComponent(pathPart)]);
    }
  }
  await sb.from('media_assets').delete().eq('id', req.params.id);
  await logAdminActivity(sb, req.admin!.email, 'delete', 'media_asset', req.params.id, 'Deleted media asset');
  res.json({ ok: true });
});

// --- Site Settings & Activity Logs ---
adminRouter.get('/settings', async (req: AuthenticatedRequest, res) => {
  const { data: rows } = await req.supabase!.from('site_settings').select('*');
  const map: Record<string, string> = {};
  for (const r of rows || []) map[r.key] = r.value;
  res.json({ settings: map, tmdbConfigured: isTmdbConfigured() });
});

adminRouter.put('/settings', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const entries = Object.entries(req.body || {})
    .filter(([k]) => typeof k === 'string' && k.length <= 100)
    .map(([k, v]) => ({
      key: k,
      value: typeof v === 'string' ? v : JSON.stringify(v),
      updated_at: new Date().toISOString(),
    }));
  if (entries.length) {
    await sb.from('site_settings').upsert(entries, { onConflict: 'key' });
  }
  await logAdminActivity(sb, req.admin!.email, 'update', 'site_settings', null, 'Updated site settings & Hero spotlight configuration');
  res.json({ ok: true });
});

adminRouter.get('/activity', async (req: AuthenticatedRequest, res) => {
  const { data } = await req.supabase!.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(100);
  res.json({ items: data || [] });
});

// --- TMDB Importer ---
adminRouter.get('/tmdb/status', async (req: AuthenticatedRequest, res) => {
  res.json({ configured: isTmdbConfigured() });
});

adminRouter.get('/tmdb/search', async (req: AuthenticatedRequest, res) => {
  const type = (req.query.type as 'movie' | 'tv' | 'person') || 'movie';
  const query = String(req.query.query || '').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  if (!query) {
    res.json({ results: [], total_results: 0, page: 1, total_pages: 1 });
    return;
  }
  try {
    const data = await searchTmdb(req.supabase!, type, query, page);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'TMDB search failed' });
  }
});

adminRouter.get('/tmdb/preview/:type/:tmdbId', async (req: AuthenticatedRequest, res) => {
  const type = req.params.type as 'movie' | 'tv' | 'person';
  const tmdbId = Number(req.params.tmdbId);
  if (!['movie', 'tv', 'person'].includes(type) || !Number.isFinite(tmdbId)) {
    res.status(400).json({ error: 'Invalid TMDB preview parameters' });
    return;
  }
  try {
    const preview = await previewTmdbResource(req.supabase!, type, tmdbId);
    res.json(preview);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'TMDB preview failed' });
  }
});

adminRouter.post('/tmdb/import', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    type: z.enum(['movie', 'tv', 'person']),
    tmdbId: z.coerce.number().int().positive(),
    mode: z.enum(['new', 'update', 'selective']).default('new'),
    fields: z.array(z.string()).optional(),
    importCredits: z.boolean().optional(),
    importVideos: z.boolean().optional(),
    importSeasons: z.boolean().optional(),
    phaseId: z.string().nullable().optional(),
    sagaId: z.string().nullable().optional(),
    status: z.enum(['draft', 'published']).optional(),
    posterUrl: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid poster URL'),
    backdropUrl: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid backdrop URL'),
    logoUrl: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid logo URL'),
    profileUrl: z.string().max(500).nullable().optional().refine(isSafeUrlOrNull, 'Invalid profile URL'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid import parameters' });
    return;
  }
  const d = parsed.data;
  try {
    let result: any;
    const payload = { ...d, tmdbId: d.tmdbId!, mode: d.mode ?? 'new' };
    if (d.type === 'movie') result = await importTmdbMovie(sb, payload);
    else if (d.type === 'tv') result = await importTmdbSeries(sb, payload);
    else result = await importTmdbPerson(sb, { tmdbId: d.tmdbId!, mode: payload.mode === 'selective' ? 'update' : payload.mode, profileUrl: d.profileUrl });

    await logAdminActivity(sb, req.admin!.email, 'tmdb_import', d.type, result.movieId || result.seriesId || result.personId || null, `TMDB ${d.mode} import for ${d.type} #${d.tmdbId}`);
    res.json(result);
  } catch (err: any) {
    await sb.from('tmdb_import_logs').insert({
      id: uid(),
      resource_type: d.type,
      tmdb_id: d.tmdbId,
      title: `${d.type} #${d.tmdbId}`,
      import_mode: d.mode,
      status: 'failed',
      message: err.message || 'Import error',
    });
    res.status(502).json({ error: err.message || 'TMDB import failed' });
  }
});

// --- TMDB Synchronization Engine ---
adminRouter.get('/sync/dashboard', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const [{ data: jobs }, { data: logs }, { data: allOverrides }] = await Promise.all([
    sb.from('tmdb_sync_jobs').select('*').order('started_at', { ascending: false }).limit(20),
    sb.from('tmdb_sync_logs').select('*').order('created_at', { ascending: false }).limit(50),
    sb.from('content_overrides').select('*').eq('is_overridden', 1).not('last_synced_value', 'is', null),
  ]);
  const conflicts = (allOverrides || []).filter((o: any) => o.last_synced_value !== o.override_value);
  res.json({ configured: isTmdbConfigured(), jobs: jobs || [], logs: logs || [], conflicts });
});

adminRouter.post('/sync/run', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const { scope, entityId } = req.body || {};
  if (!isTmdbConfigured()) {
    res.status(400).json({ error: 'TMDB_API_KEY is not configured in server environment secrets.' });
    return;
  }

  const jobId = uid();
  let moviesQuery = sb.from('movies').select('*').is('deleted_at', null);
  if (scope === 'single_movie' && entityId) {
    moviesQuery = moviesQuery.eq('id', entityId);
  } else {
    moviesQuery = moviesQuery.not('tmdb_id', 'is', null);
  }
  const { data: moviesToSync } = await moviesQuery;
  const list = moviesToSync || [];

  await sb.from('tmdb_sync_jobs').insert({
    id: jobId,
    job_type: scope || 'bulk_movies',
    status: 'running',
    total_items: list.length,
  });

  let updated = 0;
  let failed = 0;
  for (const m of list) {
    const outcome = await runMovieSyncWithOverrides(sb, jobId, m);
    if (outcome === 'updated') updated++;
    else if (outcome === 'failed') failed++;
  }

  await sb
    .from('tmdb_sync_jobs')
    .update({
      status: 'completed',
      processed_items: list.length,
      updated_items: updated,
      failed_items: failed,
      completed_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  await logAdminActivity(sb, req.admin!.email, 'tmdb_sync', 'tmdb_sync_job', jobId, `Ran TMDB sync (${list.length} records, ${updated} updated, ${failed} failed)`);
  res.json({ jobId, total: list.length, updated, failed });
});

adminRouter.post('/sync/resolve', async (req: AuthenticatedRequest, res) => {
  const sb = req.supabase!;
  const schema = z.object({
    overrideId: z.string().min(1),
    resolution: z.enum(['keep_override', 'accept_tmdb']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conflict resolution payload' });
    return;
  }
  const { data: ov } = await sb.from('content_overrides').select('*').eq('id', parsed.data.overrideId).maybeSingle();
  if (!ov) {
    res.status(404).json({ error: 'Override record not found' });
    return;
  }

  if (parsed.data.resolution === 'accept_tmdb' && ov.entity_type === 'movie') {
    const allowedFields = new Set(['title', 'overview', 'tagline', 'release_date', 'runtime', 'poster_url', 'backdrop_url']);
    if (allowedFields.has(ov.field_name)) {
      const value = ov.field_name === 'runtime' && ov.last_synced_value ? Number(ov.last_synced_value) : ov.last_synced_value;
      await sb.from('movies').update({ [ov.field_name]: value }).eq('id', ov.entity_id);
    }
    await sb
      .from('content_overrides')
      .update({ is_overridden: 0, override_value: ov.last_synced_value, updated_at: new Date().toISOString() })
      .eq('id', ov.id);
  } else {
    await sb
      .from('content_overrides')
      .update({ last_synced_value: ov.override_value, updated_at: new Date().toISOString() })
      .eq('id', ov.id);
  }

  await logAdminActivity(sb, req.admin!.email, 'resolve_conflict', ov.entity_type, ov.entity_id, `Resolved ${ov.field_name} conflict (${parsed.data.resolution})`);
  res.json({ ok: true });
});
