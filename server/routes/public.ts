import { Router } from 'express';
import { getSupabaseAnonClient, isSupabaseConfigured, sanitizePostgrestSearch } from '../supabase.ts';

export const publicRouter = Router();

async function getSettingsMap(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured()) return {};
  const supabase = getSupabaseAnonClient();
  const { data } = await supabase.from('site_settings').select('key, value');
  const map: Record<string, string> = {};
  for (const r of data || []) map[r.key] = r.value;
  return map;
}

function parseAliases(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

publicRouter.get('/settings', async (_req, res) => {
  try {
    res.json(await getSettingsMap());
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load site settings' });
  }
});

publicRouter.get('/home', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ hero: null, sections: [], settings: {} });
    return;
  }

  try {
    const supabase = getSupabaseAnonClient();
    const settings = await getSettingsMap();
    let hero: any = null;

    if (settings.hero_target_type === 'series' && settings.hero_target_id) {
      const { data } = await supabase
        .from('series')
        .select('*, phases(name, slug)')
        .eq('id', settings.hero_target_id)
        .eq('status', 'published')
        .is('deleted_at', null)
        .maybeSingle();
      if (data) {
        hero = { ...data, content_type: 'series', phase_name: data.phases?.name || null, phase_slug: data.phases?.slug || null };
      }
    } else if (settings.hero_target_type === 'movie' && settings.hero_target_id) {
      const { data } = await supabase
        .from('movies')
        .select('*, phases(name, slug)')
        .eq('id', settings.hero_target_id)
        .eq('status', 'published')
        .is('deleted_at', null)
        .maybeSingle();
      if (data) {
        hero = { ...data, content_type: 'movie', phase_name: data.phases?.name || null, phase_slug: data.phases?.slug || null };
      }
    }

    if (!hero) {
      const { data } = await supabase
        .from('movies')
        .select('*, phases(name, slug)')
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('is_featured', { ascending: false })
        .order('popularity', { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        hero = { ...data, content_type: 'movie', phase_name: data.phases?.name || null, phase_slug: data.phases?.slug || null };
      }
    }

    const { data: rawSections } = await supabase
      .from('homepage_sections')
      .select('*')
      .eq('is_enabled', 1)
      .order('sort_order', { ascending: true });

    const sections = await Promise.all(
      (rawSections || []).map(async (sec: any) => {
        const { data: manualItems } = await supabase
          .from('homepage_items')
          .select('*')
          .eq('section_id', sec.id)
          .order('sort_order', { ascending: true });

        let items: any[] = [];
        const limit = sec.item_limit || 6;

        if (sec.section_key === 'trending_movies') {
          const { data } = await supabase
            .from('movies')
            .select('*, phases(name)')
            .eq('status', 'published')
            .is('deleted_at', null)
            .order('is_featured', { ascending: false })
            .order('popularity', { ascending: false, nullsFirst: false })
            .limit(limit);
          items = (data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null }));
        } else if (sec.section_key === 'timeline_preview') {
          const { data: defTl } = await supabase
            .from('timelines')
            .select('id')
            .eq('status', 'published')
            .order('is_default', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (defTl) {
            const { data } = await supabase
              .from('timeline_items')
              .select('*, movies(title, slug, poster_url, custom_poster_url, backdrop_url, custom_backdrop_url), series(title, slug, poster_url, custom_poster_url, backdrop_url, custom_backdrop_url), episodes(name, season_number, still_url, series(slug)), phases(name)')
              .eq('timeline_id', defTl.id)
              .order('sequence_number', { ascending: true })
              .limit(limit);

            items = (data || []).map((ti: any) => ({
              ...ti,
              title: ti.movies?.title || ti.series?.title || ti.episodes?.name || 'Untitled',
              slug: ti.movies?.slug || ti.series?.slug || ti.episodes?.series?.slug || '',
              series_slug: ti.episodes?.series?.slug || null,
              season_number: ti.episodes?.season_number || null,
              phase_name: ti.phases?.name || null,
              poster_url:
                ti.movies?.custom_backdrop_url ||
                ti.movies?.backdrop_url ||
                ti.movies?.custom_poster_url ||
                ti.movies?.poster_url ||
                ti.series?.custom_backdrop_url ||
                ti.series?.backdrop_url ||
                ti.series?.custom_poster_url ||
                ti.series?.poster_url ||
                ti.episodes?.still_url ||
                null,
            }));
          }
        } else if (sec.section_key === 'featured_series') {
          const { data } = await supabase
            .from('series')
            .select('*, phases(name)')
            .eq('status', 'published')
            .is('deleted_at', null)
            .order('is_featured', { ascending: false })
            .order('popularity', { ascending: false, nullsFirst: false })
            .limit(limit);
          items = (data || []).map((s: any) => ({ ...s, phase_name: s.phases?.name || null, item_type: 'series' }));
        } else if (sec.section_key === 'mcu_phases') {
          const [{ data: phases }, { data: pubMovies }, { data: pubSeries }] = await Promise.all([
            supabase.from('phases').select('*, sagas(name)').eq('status', 'published').order('sort_order', { ascending: true }).limit(limit),
            supabase.from('movies').select('phase_id').eq('status', 'published').is('deleted_at', null),
            supabase.from('series').select('phase_id').eq('status', 'published').is('deleted_at', null),
          ]);
          items = (phases || []).map((p: any) => ({
            ...p,
            saga_name: p.sagas?.name || null,
            movie_count: (pubMovies || []).filter((m: any) => m.phase_id === p.id).length,
            series_count: (pubSeries || []).filter((s: any) => s.phase_id === p.id).length,
          }));
        } else if (sec.section_key === 'featured_collections') {
          const { data } = await supabase
            .from('collections')
            .select('*, collection_items(count)')
            .eq('status', 'published')
            .order('is_featured', { ascending: false })
            .order('sort_order', { ascending: true })
            .limit(sec.item_limit || 4);
          items = (data || []).map((c: any) => ({
            ...c,
            item_count: c.collection_items?.[0]?.count ?? 0,
          }));
        } else if (sec.section_key === 'character_spotlight') {
          const { data } = await supabase
            .from('characters')
            .select('*')
            .eq('status', 'published')
            .order('is_featured', { ascending: false })
            .order('name', { ascending: true })
            .limit(limit);
          items = (data || []).map((c: any) => ({ ...c, aliases: parseAliases(c.aliases_json) }));
        } else if (sec.section_key === 'cast_spotlight') {
          const { data } = await supabase
            .from('people')
            .select('*, movie_cast(count), series_cast(count)')
            .eq('status', 'published')
            .order('popularity', { ascending: false, nullsFirst: false })
            .limit(limit);
          items = (data || []).map((pe: any) => ({
            ...pe,
            appearance_count: (pe.movie_cast?.[0]?.count ?? 0) + (pe.series_cast?.[0]?.count ?? 0),
          }));
        } else if ((manualItems || []).length > 0) {
          items = (manualItems || []).map((mi: any) => ({ ...mi, title: mi.custom_title || 'Featured', slug: '' }));
        } else {
          const { data } = await supabase
            .from('movies')
            .select('*, phases(name)')
            .eq('status', 'published')
            .is('deleted_at', null)
            .order('release_date', { ascending: false, nullsFirst: false })
            .limit(limit);
          items = (data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null }));
        }

        return { ...sec, items };
      })
    );

    res.json({ hero, sections, settings });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load homepage' });
  }
});

publicRouter.get('/movies', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [], total: 0, page: 1, pageSize: 24, totalPages: 1, facets: { years: [], genres: [] } });
    return;
  }

  try {
    const supabase = getSupabaseAnonClient();
    const q = sanitizePostgrestSearch(String(req.query.q || ''));
    const phase = String(req.query.phase || '').trim();
    const saga = String(req.query.saga || '').trim();
    const year = String(req.query.year || '').trim();
    const genre = String(req.query.genre || '').trim();
    const sort = String(req.query.sort || 'release_desc');
    const requestedPage = Number(req.query.page || 1);
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
    const requestedPageSize = Number(req.query.pageSize || 24);
    const pageSize = Number.isFinite(requestedPageSize)
      ? Math.min(60, Math.max(1, Math.floor(requestedPageSize)))
      : 24;
    const phaseRelation = phase ? 'phases!inner(name, slug)' : 'phases(name, slug)';
    const sagaRelation = saga ? 'sagas!inner(name, slug)' : 'sagas(name, slug)';
    const genreRelation = genre
      ? 'movie_genres!inner(genres!inner(id, name, slug))'
      : 'movie_genres(genres(id, name, slug))';

    let query = supabase
      .from('movies')
      .select(`*, ${phaseRelation}, ${sagaRelation}, ${genreRelation}`, { count: 'exact' })
      .eq('status', 'published')
      .is('deleted_at', null);

    if (q) query = query.or(`title.ilike.%${q}%,overview.ilike.%${q}%`);
    if (year) query = query.like('release_date', `${year}%`);
    if (phase) query = query.eq('phases.slug', phase);
    if (saga) query = query.eq('sagas.slug', saga);
    if (genre) query = query.eq('movie_genres.genres.slug', genre);

    if (sort === 'release_asc') {
      query = query.order('release_date', { ascending: true, nullsFirst: true });
    } else if (sort === 'chronological') {
      query = query.order('chronological_order', { ascending: true, nullsFirst: false });
    } else if (sort === 'popularity') {
      query = query.order('popularity', { ascending: false, nullsFirst: false });
    } else if (sort === 'rating') {
      query = query.order('vote_average', { ascending: false, nullsFirst: false });
    } else {
      query = query.order('release_date', { ascending: false, nullsFirst: false });
    }

    query = query.range((page - 1) * pageSize, page * pageSize - 1);

    const [moviesResult, facetResult, genresResult] = await Promise.all([
      query,
      supabase
        .from('movies')
        .select('release_date')
        .eq('status', 'published')
        .is('deleted_at', null)
        .not('release_date', 'is', null),
      supabase.from('genres').select('id, tmdb_id, name, slug').order('name', { ascending: true }),
    ]);

    if (moviesResult.error) throw moviesResult.error;
    if (facetResult.error) throw facetResult.error;
    if (genresResult.error) throw genresResult.error;

    const years = Array.from(
      new Set((facetResult.data || []).map((r: any) => String(r.release_date).slice(0, 4)).filter((y) => y.length === 4))
    ).sort((a, b) => b.localeCompare(a));
    const items = (moviesResult.data || []).map((movie: any) => ({
      ...movie,
      phase_name: movie.phases?.name || null,
      phase_slug: movie.phases?.slug || null,
      saga_name: movie.sagas?.name || null,
      saga_slug: movie.sagas?.slug || null,
      _genres: (movie.movie_genres || []).map((movieGenre: any) => movieGenre.genres).filter(Boolean),
    }));

    res.json({
      items,
      total: moviesResult.count || 0,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil((moviesResult.count || 0) / pageSize)),
      facets: { years, genres: genresResult.data || [] },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load movies' });
  }
});

publicRouter.get('/movies/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Movie not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: movieRow } = await supabase
      .from('movies')
      .select('*, phases(name, slug), sagas(name, slug)')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .is('deleted_at', null)
      .maybeSingle();

    if (!movieRow) {
      res.status(404).json({ error: 'Movie not found' });
      return;
    }

    const movie = {
      ...movieRow,
      phase_name: movieRow.phases?.name || null,
      phase_slug: movieRow.phases?.slug || null,
      saga_name: movieRow.sagas?.name || null,
      saga_slug: movieRow.sagas?.slug || null,
    };

    const [genresRes, castRes, charsRes, tlRes, vidRes, collRes, relMovRes, relSerRes] = await Promise.all([
      supabase.from('movie_genres').select('genres(*)').eq('movie_id', movie.id),
      supabase
        .from('movie_cast')
        .select('*, people(name, slug, profile_url, custom_profile_url, status)')
        .eq('movie_id', movie.id)
        .order('billing_order', { ascending: true }),
      supabase
        .from('character_appearances')
        .select('*, characters(name, slug, portrait_url, species, status), people(name)')
        .eq('movie_id', movie.id),
      supabase
        .from('timeline_items')
        .select('*, timelines(title, slug, is_default, status)')
        .eq('movie_id', movie.id)
        .order('sequence_number', { ascending: true }),
      supabase.from('movie_videos').select('*').eq('movie_id', movie.id),
      supabase
        .from('collection_items')
        .select('collections(*, collection_items(count))')
        .eq('movie_id', movie.id),
      supabase
        .from('movies')
        .select('*, phases(name)')
        .neq('id', movie.id)
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('popularity', { ascending: false, nullsFirst: false })
        .limit(6),
      supabase
        .from('series')
        .select('*, phases(name)')
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('popularity', { ascending: false, nullsFirst: false })
        .limit(4),
    ]);

    const genres = (genresRes.data || []).map((r: any) => r.genres).filter(Boolean);
    const cast = (castRes.data || [])
      .filter((r: any) => r.people?.status === 'published')
      .map((r: any) => ({
        ...r,
        name: r.people.name,
        slug: r.people.slug,
        profile_url: r.people.profile_url,
        custom_profile_url: r.people.custom_profile_url,
      }));
    const characters = (charsRes.data || [])
      .filter((r: any) => r.characters?.status === 'published')
      .map((r: any) => ({
        ...r,
        name: r.characters.name,
        slug: r.characters.slug,
        portrait_url: r.characters.portrait_url,
        species: r.characters.species,
        actor_name: r.people?.name || null,
      }));
    const timelineEntries = (tlRes.data || [])
      .filter((r: any) => r.timelines?.status === 'published')
      .map((r: any) => ({
        ...r,
        timeline_title: r.timelines.title,
        timeline_slug: r.timelines.slug,
      }));
    const collectionsMap = new Map<string, any>();
    for (const r of (collRes.data || []) as any[]) {
      const c = r.collections;
      if (c && c.status === 'published' && !collectionsMap.has(c.id)) {
        collectionsMap.set(c.id, { ...c, item_count: c.collection_items?.[0]?.count ?? 0 });
      }
    }

    res.json({
      movie,
      genres,
      cast,
      characters,
      timelineEntries,
      videos: vidRes.data || [],
      collections: Array.from(collectionsMap.values()),
      relatedMovies: (relMovRes.data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null })),
      relatedSeries: (relSerRes.data || []).map((s: any) => ({ ...s, phase_name: s.phases?.name || null })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load movie detail' });
  }
});

publicRouter.get('/series', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [], total: 0, page: 1, totalPages: 1 });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const q = sanitizePostgrestSearch(String(req.query.q || ''));
    const phase = String(req.query.phase || '').trim();
    const saga = String(req.query.saga || '').trim();
    const year = String(req.query.year || '').trim();
    const seriesStatus = String(req.query.seriesStatus || '').trim();
    const sort = String(req.query.sort || 'release_desc');
    const requestedPage = Number(req.query.page || 1);
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
    const pageSize = 24;
    const phaseRelation = phase ? 'phases!inner(name, slug)' : 'phases(name, slug)';
    const sagaRelation = saga ? 'sagas!inner(name, slug)' : 'sagas(name, slug)';

    let query = supabase
      .from('series')
      .select(`*, ${phaseRelation}, ${sagaRelation}`, { count: 'exact' })
      .eq('status', 'published')
      .is('deleted_at', null);

    if (q) query = query.or(`title.ilike.%${q}%,overview.ilike.%${q}%`);
    if (year) query = query.like('first_air_date', `${year}%`);
    if (seriesStatus) query = query.eq('series_status', seriesStatus);
    if (phase) query = query.eq('phases.slug', phase);
    if (saga) query = query.eq('sagas.slug', saga);

    if (sort === 'release_asc') {
      query = query.order('first_air_date', { ascending: true, nullsFirst: true });
    } else if (sort === 'chronological') {
      query = query.order('chronological_order', { ascending: true, nullsFirst: false });
    } else {
      query = query.order('first_air_date', { ascending: false, nullsFirst: false });
    }
    query = query.range((page - 1) * pageSize, page * pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw error;
    res.json({
      items: (data || []).map((item: any) => ({
        ...item,
        phase_name: item.phases?.name || null,
        phase_slug: item.phases?.slug || null,
        saga_name: item.sagas?.name || null,
        saga_slug: item.sagas?.slug || null,
      })),
      total: count || 0,
      page,
      totalPages: Math.max(1, Math.ceil((count || 0) / pageSize)),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load series' });
  }
});

publicRouter.get('/series/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Series not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: seriesRow } = await supabase
      .from('series')
      .select('*, phases(name, slug), sagas(name)')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .is('deleted_at', null)
      .maybeSingle();

    if (!seriesRow) {
      res.status(404).json({ error: 'Series not found' });
      return;
    }

    const series = {
      ...seriesRow,
      phase_name: seriesRow.phases?.name || null,
      phase_slug: seriesRow.phases?.slug || null,
      saga_name: seriesRow.sagas?.name || null,
    };

    const [seasonsRes, castRes, charsRes, vidRes, relatedRes] = await Promise.all([
      supabase.from('seasons').select('*').eq('series_id', series.id).order('season_number', { ascending: true }),
      supabase
        .from('series_cast')
        .select('*, people(name, slug, profile_url, custom_profile_url, status)')
        .eq('series_id', series.id)
        .order('billing_order', { ascending: true }),
      supabase
        .from('character_appearances')
        .select('*, characters(name, slug, portrait_url, species, status), people(name)')
        .eq('series_id', series.id),
      supabase.from('series_videos').select('*').eq('series_id', series.id),
      supabase
        .from('movies')
        .select('*, phases(name)')
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('popularity', { ascending: false, nullsFirst: false })
        .limit(6),
    ]);

    res.json({
      series,
      seasons: seasonsRes.data || [],
      cast: (castRes.data || [])
        .filter((r: any) => r.people?.status === 'published')
        .map((r: any) => ({
          ...r,
          name: r.people.name,
          slug: r.people.slug,
          profile_url: r.people.profile_url,
          custom_profile_url: r.people.custom_profile_url,
        })),
      characters: (charsRes.data || [])
        .filter((r: any) => r.characters?.status === 'published')
        .map((r: any) => ({
          ...r,
          name: r.characters.name,
          slug: r.characters.slug,
          portrait_url: r.characters.portrait_url,
          species: r.characters.species,
          actor_name: r.people?.name || null,
        })),
      videos: vidRes.data || [],
      related: (relatedRes.data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load series detail' });
  }
});

publicRouter.get('/series/:slug/seasons/:number', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Series not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: series } = await supabase
      .from('series')
      .select('*')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .is('deleted_at', null)
      .maybeSingle();

    if (!series) {
      res.status(404).json({ error: 'Series not found' });
      return;
    }

    const seasonNum = Number(req.params.number);
    const { data: season } = await supabase
      .from('seasons')
      .select('*')
      .eq('series_id', series.id)
      .eq('season_number', seasonNum)
      .maybeSingle();

    if (!season) {
      res.status(404).json({ error: 'Season not found' });
      return;
    }

    const [{ data: episodes }, { data: allSeasons }] = await Promise.all([
      supabase.from('episodes').select('*').eq('season_id', season.id).order('episode_number', { ascending: true }),
      supabase.from('seasons').select('season_number, name').eq('series_id', series.id).order('season_number', { ascending: true }),
    ]);

    res.json({ series, season, episodes: episodes || [], allSeasons: allSeasons || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load season' });
  }
});

publicRouter.get('/collections', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data } = await supabase
      .from('collections')
      .select('*, collection_items(count)')
      .eq('status', 'published')
      .order('is_featured', { ascending: false })
      .order('sort_order', { ascending: true });

    res.json({
      items: (data || []).map((c: any) => ({ ...c, item_count: c.collection_items?.[0]?.count ?? 0 })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load collections' });
  }
});

publicRouter.get('/collections/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Collection not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: collection } = await supabase
      .from('collections')
      .select('*')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!collection) {
      res.status(404).json({ error: 'Collection not found' });
      return;
    }

    const [{ data: rawItems }, { data: rel }] = await Promise.all([
      supabase
        .from('collection_items')
        .select('*, movies(title, slug, poster_url, custom_poster_url, release_date, runtime, status, deleted_at), series(title, slug, poster_url, custom_poster_url, first_air_date, status, deleted_at)')
        .eq('collection_id', collection.id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('collections')
        .select('*, collection_items(count)')
        .neq('id', collection.id)
        .eq('status', 'published')
        .order('sort_order', { ascending: true })
        .limit(4),
    ]);

    const items = (rawItems || []).map((ci: any) => ({
      ...ci,
      movie_title: ci.movies?.status === 'published' && !ci.movies?.deleted_at ? ci.movies.title : null,
      movie_slug: ci.movies?.status === 'published' && !ci.movies?.deleted_at ? ci.movies.slug : null,
      movie_poster: ci.movies?.custom_poster_url || ci.movies?.poster_url || null,
      movie_release_date: ci.movies?.release_date || null,
      movie_runtime: ci.movies?.runtime || null,
      series_title: ci.series?.status === 'published' && !ci.series?.deleted_at ? ci.series.title : null,
      series_slug: ci.series?.status === 'published' && !ci.series?.deleted_at ? ci.series.slug : null,
      series_poster: ci.series?.custom_poster_url || ci.series?.poster_url || null,
      series_air_date: ci.series?.first_air_date || null,
    }));

    const related = (rel || []).map((c: any) => ({ ...c, item_count: c.collection_items?.[0]?.count ?? 0 }));
    res.json({ collection, items, related });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load collection detail' });
  }
});

publicRouter.get('/cast', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const q = sanitizePostgrestSearch(String(req.query.q || ''));
    const department = String(req.query.department || '').trim();

    let query = supabase
      .from('people')
      .select('*, movie_cast(count), series_cast(count)')
      .eq('status', 'published')
      .order('popularity', { ascending: false, nullsFirst: false })
      .order('name', { ascending: true });

    if (q) query = query.ilike('name', `%${q}%`);
    if (department) query = query.eq('known_for_department', department);

    const { data } = await query;
    res.json({
      items: (data || []).map((pe: any) => ({
        ...pe,
        appearance_count: (pe.movie_cast?.[0]?.count ?? 0) + (pe.series_cast?.[0]?.count ?? 0),
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load cast directory' });
  }
});

publicRouter.get('/cast/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Person not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: person } = await supabase
      .from('people')
      .select('*')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!person) {
      res.status(404).json({ error: 'Person not found' });
      return;
    }

    const [{ data: mc }, { data: sc }, { data: apps }] = await Promise.all([
      supabase.from('movie_cast').select('character_name, job, department, movies(id, title, slug, poster_url, custom_poster_url, release_date, status, deleted_at)').eq('person_id', person.id),
      supabase.from('series_cast').select('character_name, job, department, episode_count, series(id, title, slug, poster_url, custom_poster_url, first_air_date, status, deleted_at)').eq('person_id', person.id),
      supabase.from('character_appearances').select('characters(*)').eq('person_id', person.id),
    ]);

    const movies = (mc || [])
      .filter((r: any) => r.movies?.status === 'published' && !r.movies?.deleted_at)
      .map((r: any) => ({
        id: r.movies.id,
        title: r.movies.title,
        slug: r.movies.slug,
        poster_url: r.movies.custom_poster_url || r.movies.poster_url,
        release_date: r.movies.release_date,
        character_name: r.character_name,
        job: r.job,
        department: r.department,
      }))
      .sort((a: any, b: any) => String(b.release_date || '').localeCompare(String(a.release_date || '')));

    const series = (sc || [])
      .filter((r: any) => r.series?.status === 'published' && !r.series?.deleted_at)
      .map((r: any) => ({
        id: r.series.id,
        title: r.series.title,
        slug: r.series.slug,
        poster_url: r.series.custom_poster_url || r.series.poster_url,
        first_air_date: r.series.first_air_date,
        character_name: r.character_name,
        job: r.job,
        department: r.department,
        episode_count: r.episode_count,
      }))
      .sort((a: any, b: any) => String(b.first_air_date || '').localeCompare(String(a.first_air_date || '')));

    const charMap = new Map<string, any>();
    for (const r of (apps || []) as any[]) {
      const c = r.characters;
      if (c && c.status === 'published' && !charMap.has(c.id)) {
        charMap.set(c.id, { ...c, aliases: parseAliases(c.aliases_json) });
      }
    }

    res.json({ person, movies, series, characters: Array.from(charMap.values()) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load cast profile' });
  }
});

publicRouter.get('/categories', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data } = await supabase
      .from('character_categories')
      .select('*, character_category_items(count)')
      .order('sort_order', { ascending: true });
    res.json({
      items: (data || []).map((cc: any) => ({ ...cc, character_count: cc.character_category_items?.[0]?.count ?? 0 })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load categories' });
  }
});

publicRouter.get('/characters', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const q = sanitizePostgrestSearch(String(req.query.q || ''));
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'featured');

    let query = supabase
      .from('characters')
      .select('*, character_category_items(character_categories(slug))')
      .eq('status', 'published');

    if (q) query = query.or(`name.ilike.%${q}%,aliases_json.ilike.%${q}%`);
    if (sort === 'alpha') {
      query = query.order('name', { ascending: true });
    } else {
      query = query.order('is_featured', { ascending: false }).order('name', { ascending: true });
    }

    const { data } = await query;
    let items = (data || []).map((c: any) => ({
      ...c,
      aliases: parseAliases(c.aliases_json),
      _catSlugs: (c.character_category_items || []).map((x: any) => x.character_categories?.slug).filter(Boolean),
    }));

    if (category) items = items.filter((c) => c._catSlugs.includes(category));
    res.json({ items });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load characters' });
  }
});

publicRouter.get('/characters/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Character not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: ch } = await supabase
      .from('characters')
      .select('*')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!ch) {
      res.status(404).json({ error: 'Character not found' });
      return;
    }

    const character = { ...ch, aliases: parseAliases(ch.aliases_json) };
    const [powRes, affRes, catRes, appRes, relRes] = await Promise.all([
      supabase.from('character_powers').select('*').eq('character_id', ch.id).order('sort_order', { ascending: true }),
      supabase.from('character_affiliations').select('*').eq('character_id', ch.id).order('sort_order', { ascending: true }),
      supabase.from('character_category_items').select('character_categories(*)').eq('character_id', ch.id),
      supabase
        .from('character_appearances')
        .select('*, people(id, name, slug, status), movies(id, title, slug, release_date, status, deleted_at), series(id, title, slug, first_air_date, status, deleted_at), episodes(id, name, season_number, episode_number, series(title, slug, status, deleted_at))')
        .eq('character_id', ch.id),
      supabase.from('characters').select('*').neq('id', ch.id).eq('status', 'published').order('is_featured', { ascending: false }).limit(6),
    ]);

    const portrayedByMap = new Map<string, any>();
    const moviesMap = new Map<string, any>();
    const seriesMap = new Map<string, any>();
    const episodesMap = new Map<string, any>();

    for (const a of appRes.data || []) {
      if (a.people && a.people.status === 'published') {
        const key = `${a.people.id}-${a.portrayal_type}`;
        if (!portrayedByMap.has(key)) {
          portrayedByMap.set(key, { id: a.people.id, name: a.people.name, slug: a.people.slug, portrayal_type: a.portrayal_type });
        }
      }
      if (a.movies && a.movies.status === 'published' && !a.movies.deleted_at) {
        moviesMap.set(a.movies.id, { id: a.movies.id, title: a.movies.title, slug: a.movies.slug, release_date: a.movies.release_date });
      }
      if (a.series && a.series.status === 'published' && !a.series.deleted_at) {
        seriesMap.set(a.series.id, { id: a.series.id, title: a.series.title, slug: a.series.slug, first_air_date: a.series.first_air_date });
      }
      if (a.episodes && a.episodes.series?.status === 'published' && !a.episodes.series?.deleted_at) {
        episodesMap.set(a.episodes.id, {
          id: a.episodes.id,
          name: a.episodes.name,
          season_number: a.episodes.season_number,
          episode_number: a.episodes.episode_number,
          series_title: a.episodes.series.title,
          series_slug: a.episodes.series.slug,
        });
      }
    }

    res.json({
      character,
      powers: powRes.data || [],
      affiliations: affRes.data || [],
      categories: (catRes.data || []).map((r: any) => r.character_categories).filter(Boolean),
      portrayedBy: Array.from(portrayedByMap.values()),
      movies: Array.from(moviesMap.values()),
      series: Array.from(seriesMap.values()),
      episodes: Array.from(episodesMap.values()),
      relatedCharacters: (relRes.data || []).map((c: any) => ({ ...c, aliases: parseAliases(c.aliases_json) })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load character' });
  }
});

publicRouter.get('/timelines', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data } = await supabase
      .from('timelines')
      .select('*')
      .eq('status', 'published')
      .order('is_default', { ascending: false })
      .order('title', { ascending: true });
    res.json({ items: data || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load timelines' });
  }
});

publicRouter.get('/timelines/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Timeline not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: timeline } = await supabase
      .from('timelines')
      .select('*')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!timeline) {
      res.status(404).json({ error: 'Timeline not found' });
      return;
    }

    const phase = String(req.query.phase || '').trim();
    const type = String(req.query.type || '').trim();

    let query = supabase
      .from('timeline_items')
      .select('*, movies(*, phases(name, slug), sagas(name)), series(*, phases(name, slug), sagas(name)), episodes(*, series(title, slug, status, deleted_at)), phases(name, slug), sagas(name)')
      .eq('timeline_id', timeline.id)
      .order('sequence_number', { ascending: true });

    if (type) query = query.eq('item_type', type);

    const { data } = await query;

    let items = (data || [])
      .filter((ti: any) => {
        if (ti.item_type === 'movie') return ti.movies?.status === 'published' && !ti.movies?.deleted_at;
        if (ti.item_type === 'series') return ti.series?.status === 'published' && !ti.series?.deleted_at;
        if (ti.item_type === 'episode') return ti.episodes?.series?.status === 'published' && !ti.episodes?.series?.deleted_at;
        return true;
      })
      .map((ti: any) => {
        const phaseSlug = ti.phases?.slug || ti.movies?.phases?.slug || ti.series?.phases?.slug || null;
        return {
          ...ti,
          title: ti.movies?.title || ti.series?.title || ti.episodes?.name || 'Untitled',
          slug: ti.movies?.slug || ti.series?.slug || null,
          poster_url:
            ti.movies?.custom_poster_url ||
            ti.movies?.poster_url ||
            ti.series?.custom_poster_url ||
            ti.series?.poster_url ||
            ti.episodes?.still_url ||
            null,
          release_date: ti.movies?.release_date || ti.series?.first_air_date || ti.episodes?.air_date || null,
          runtime: ti.movies?.runtime || ti.episodes?.runtime || null,
          series_title: ti.episodes?.series?.title || null,
          series_slug: ti.episodes?.series?.slug || null,
          season_number: ti.episodes?.season_number || null,
          episode_number: ti.episodes?.episode_number || null,
          phase_name: ti.phases?.name || ti.movies?.phases?.name || ti.series?.phases?.name || null,
          phase_slug: phaseSlug,
          saga_name: ti.sagas?.name || ti.movies?.sagas?.name || ti.series?.sagas?.name || null,
        };
      });

    if (phase) items = items.filter((it: any) => it.phase_slug === phase);

    res.json({ timeline, items });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load timeline' });
  }
});

publicRouter.get('/sagas', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data } = await supabase.from('sagas').select('*').eq('status', 'published').order('sort_order', { ascending: true });
    res.json({ items: data || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load sagas' });
  }
});

publicRouter.get('/phases', async (_req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ items: [] });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const [{ data: phases }, { data: pubMovies }, { data: pubSeries }] = await Promise.all([
      supabase.from('phases').select('*, sagas(name)').eq('status', 'published').order('sort_order', { ascending: true }),
      supabase.from('movies').select('phase_id').eq('status', 'published').is('deleted_at', null),
      supabase.from('series').select('phase_id').eq('status', 'published').is('deleted_at', null),
    ]);
    res.json({
      items: (phases || []).map((p: any) => ({
        ...p,
        saga_name: p.sagas?.name || null,
        movie_count: (pubMovies || []).filter((m: any) => m.phase_id === p.id).length,
        series_count: (pubSeries || []).filter((s: any) => s.phase_id === p.id).length,
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load phases' });
  }
});

publicRouter.get('/phases/:slug', async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(404).json({ error: 'Phase not found' });
    return;
  }
  try {
    const supabase = getSupabaseAnonClient();
    const { data: phaseRow } = await supabase
      .from('phases')
      .select('*, sagas(name)')
      .eq('slug', req.params.slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!phaseRow) {
      res.status(404).json({ error: 'Phase not found' });
      return;
    }

    const [{ data: movies }, { data: series }] = await Promise.all([
      supabase
        .from('movies')
        .select('*, phases(name)')
        .eq('phase_id', phaseRow.id)
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('release_date', { ascending: true }),
      supabase
        .from('series')
        .select('*, phases(name)')
        .eq('phase_id', phaseRow.id)
        .eq('status', 'published')
        .is('deleted_at', null)
        .order('first_air_date', { ascending: true }),
    ]);

    res.json({
      phase: { ...phaseRow, saga_name: phaseRow.sagas?.name || null },
      movies: (movies || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null })),
      series: (series || []).map((s: any) => ({ ...s, phase_name: s.phases?.name || null })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load phase' });
  }
});

publicRouter.get('/search', async (req, res) => {
  const q = sanitizePostgrestSearch(String(req.query.q || ''));
  const settings = await getSettingsMap().catch(() => ({} as Record<string, string>));
  let popularSearches: string[] = [];
  try {
    popularSearches = JSON.parse(settings.popular_searches || '[]');
  } catch {
    popularSearches = [];
  }

  if (!q || !isSupabaseConfigured()) {
    res.json({ movies: [], series: [], characters: [], cast: [], collections: [], phases: [], popularSearches });
    return;
  }

  try {
    const supabase = getSupabaseAnonClient();
    const [movRes, serRes, charRes, castRes, collRes, phaseRes] = await Promise.all([
      supabase.from('movies').select('*, phases(name)').eq('status', 'published').is('deleted_at', null).or(`title.ilike.%${q}%,overview.ilike.%${q}%`).limit(12),
      supabase.from('series').select('*, phases(name)').eq('status', 'published').is('deleted_at', null).or(`title.ilike.%${q}%,overview.ilike.%${q}%`).limit(12),
      supabase.from('characters').select('*').eq('status', 'published').or(`name.ilike.%${q}%,aliases_json.ilike.%${q}%`).limit(12),
      supabase.from('people').select('*').eq('status', 'published').ilike('name', `%${q}%`).limit(12),
      supabase.from('collections').select('*, collection_items(count)').eq('status', 'published').or(`title.ilike.%${q}%,description.ilike.%${q}%`).limit(8),
      supabase.from('phases').select('*').eq('status', 'published').ilike('name', `%${q}%`).limit(6),
    ]);

    res.json({
      movies: (movRes.data || []).map((m: any) => ({ ...m, phase_name: m.phases?.name || null })),
      series: (serRes.data || []).map((s: any) => ({ ...s, phase_name: s.phases?.name || null })),
      characters: (charRes.data || []).map((c: any) => ({ ...c, aliases: parseAliases(c.aliases_json) })),
      cast: castRes.data || [],
      collections: (collRes.data || []).map((c: any) => ({ ...c, item_count: c.collection_items?.[0]?.count ?? 0 })),
      phases: phaseRes.data || [],
      popularSearches,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Search failed' });
  }
});
