import type { SupabaseClient } from '@supabase/supabase-js';
import { slugify, uid } from './db.ts';
import { selectImportantCrew, selectPrincipalCast } from '../shared/tmdb-credits.ts';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p';

export function isTmdbConfigured(): boolean {
  return Boolean(process.env.TMDB_API_KEY && process.env.TMDB_API_KEY.trim().length > 0);
}

function imgUrl(path: string | null | undefined, size = 'w500'): string | null {
  if (!path) return null;
  return `${TMDB_IMG}/${size}${path}`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex++;
        results[index] = await mapper(items[index]);
      }
    })
  );

  return results;
}

export async function tmdbFetch(endpoint: string, params: Record<string, string | number> = {}, attempt = 0): Promise<any> {
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('TMDB_API_KEY is not configured in server environment secrets.');
  }

  const url = new URL(`${TMDB_BASE}${endpoint}`);
  const isV4Token = apiKey.length > 60 && apiKey.includes('.');
  if (!isV4Token) {
    url.searchParams.set('api_key', apiKey);
  }
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const res = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      ...(isV4Token ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  });

  if (res.status === 429 && attempt < 2) {
    const retryAfter = Number(res.headers.get('retry-after') || '1');
    await new Promise((r) => setTimeout(r, Math.min(3000, retryAfter * 1000)));
    return tmdbFetch(endpoint, params, attempt + 1);
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`TMDB API error (${res.status}): ${errBody.slice(0, 160)}`);
  }

  return res.json();
}

export async function searchTmdb(
  supabase: SupabaseClient,
  type: 'movie' | 'tv' | 'person',
  query: string,
  page = 1
) {
  const data = await tmdbFetch(`/search/${type}`, { query, page, include_adult: 'false' });
  const rawResults = data.results || [];
  const tmdbIds = rawResults.map((r: any) => r.id).filter((id: any) => Number.isFinite(id));

  const existingTable = type === 'movie' ? 'movies' : type === 'tv' ? 'series' : 'people';
  const existingMap = new Map<number, { id: string; slug: string }>();

  if (tmdbIds.length > 0) {
    const { data: rows } = await supabase
      .from(existingTable)
      .select('id, slug, tmdb_id')
      .in('tmdb_id', tmdbIds);
    for (const row of rows || []) {
      if (row.tmdb_id) existingMap.set(row.tmdb_id, { id: row.id, slug: row.slug });
    }
  }

  const results = rawResults.map((item: any) => {
    const existing = existingMap.get(item.id);
    return {
      tmdb_id: item.id,
      title: item.title || item.name,
      release_date: item.release_date || item.first_air_date || null,
      known_for_department: item.known_for_department || null,
      overview: item.overview || null,
      poster_url: imgUrl(item.poster_path || item.profile_path, 'w342'),
      already_imported: Boolean(existing),
      local_id: existing?.id || null,
      local_slug: existing?.slug || null,
    };
  });

  return {
    results,
    page: data.page || 1,
    total_pages: data.total_pages || 1,
    total_results: data.total_results || results.length,
  };
}

export async function previewTmdbResource(
  supabase: SupabaseClient,
  type: 'movie' | 'tv' | 'person',
  tmdbId: number
) {
  const append = type === 'person' ? 'combined_credits,images' : 'credits,videos,images';
  const raw = await tmdbFetch(`/${type}/${tmdbId}`, { append_to_response: append });
  const existingTable = type === 'movie' ? 'movies' : type === 'tv' ? 'series' : 'people';
  const { data: existing } = await supabase
    .from(existingTable)
    .select('id, slug, status')
    .eq('tmdb_id', tmdbId)
    .maybeSingle();

  return {
    type,
    tmdb_id: raw.id,
    already_imported: Boolean(existing),
    existingRecord: existing || null,
    title: raw.title || raw.name,
    original_title: raw.original_title || raw.original_name || null,
    tagline: raw.tagline || null,
    overview: raw.overview || raw.biography || null,
    release_date: raw.release_date || raw.first_air_date || raw.birthday || null,
    runtime: raw.runtime || null,
    poster_url: imgUrl(raw.poster_path || raw.profile_path, 'w500'),
    backdrop_url: imgUrl(raw.backdrop_path, 'w1280'),
    posters: (raw.images?.posters || (type === 'person' ? raw.images?.profiles : []) || [])
      .filter((image: any) => image.file_path)
      .map((image: any) => ({
        url: imgUrl(image.file_path, type === 'person' ? 'w500' : 'w500'),
        file_path: image.file_path,
        width: image.width,
        height: image.height,
        language: image.iso_639_1 || null,
      })),
    backdrops: (raw.images?.backdrops || [])
      .filter((image: any) => image.file_path)
      .map((image: any) => ({
        url: imgUrl(image.file_path, 'w1280'),
        file_path: image.file_path,
        width: image.width,
        height: image.height,
        language: image.iso_639_1 || null,
      })),
    logos: (raw.images?.logos || [])
      .filter((image: any) => image.file_path)
      .map((image: any) => ({
        url: imgUrl(image.file_path, 'w500'),
        file_path: image.file_path,
        width: image.width,
        height: image.height,
        language: image.iso_639_1 || null,
      })),
    profiles: (raw.images?.profiles || [])
      .filter((image: any) => image.file_path)
      .map((image: any) => ({
        url: imgUrl(image.file_path, 'w500'),
        file_path: image.file_path,
        width: image.width,
        height: image.height,
      })),
    vote_average: raw.vote_average || null,
    popularity: raw.popularity || null,
    genres: raw.genres || [],
    castCount: raw.credits?.cast?.length || 0,
    crewCount: raw.credits?.crew?.length || 0,
    principalCastCount: selectPrincipalCast(raw.credits?.cast).length,
    importantCrewCount: selectImportantCrew(raw.credits?.crew).length,
    videosCount: raw.videos?.results?.length || 0,
    seasons: raw.seasons || [],
  };
}

async function upsertPersonFromCredit(
  supabase: SupabaseClient,
  c: any,
  defaultDept: string
): Promise<string> {
  const { data: existing } = await supabase
    .from('people')
    .select('id')
    .eq('tmdb_id', c.id)
    .maybeSingle();

  if (existing) return existing.id;

  const id = uid();
  const baseSlug = slugify(c.name || `person-${c.id}`);
  const { data: slugTaken } = await supabase.from('people').select('id').eq('slug', baseSlug).maybeSingle();
  const slug = slugTaken ? `${baseSlug}-${c.id}` : baseSlug;

  const { error } = await supabase.from('people').insert({
    id,
    tmdb_id: c.id,
    name: c.name,
    slug,
    known_for_department: c.known_for_department || defaultDept,
    profile_url: imgUrl(c.profile_path, 'w342'),
    popularity: c.popularity || 0,
    status: 'published',
  });

  if (error) {
    throw new Error(`Failed to upsert person credit: ${error.message}`);
  }
  return id;
}

export async function importTmdbMovie(
  supabase: SupabaseClient,
  opts: {
    tmdbId: number;
    mode: 'new' | 'update' | 'selective';
    fields?: string[];
    importCredits?: boolean;
    importVideos?: boolean;
    phaseId?: string | null;
    sagaId?: string | null;
    status?: 'draft' | 'published';
    posterUrl?: string | null;
    backdropUrl?: string | null;
    logoUrl?: string | null;
  }
) {
  const raw = await tmdbFetch(`/movie/${opts.tmdbId}`, { append_to_response: 'credits,videos' });
  const { data: existing } = await supabase
    .from('movies')
    .select('*')
    .eq('tmdb_id', opts.tmdbId)
    .maybeSingle();

  if (opts.mode === 'new' && existing) {
    throw new Error(`Movie "${existing.title}" (TMDB #${opts.tmdbId}) is already imported. Choose Update or Selective mode.`);
  }

  const poster = opts.posterUrl || imgUrl(raw.poster_path, 'w500');
  const backdrop = opts.backdropUrl || imgUrl(raw.backdrop_path, 'w1280');
  const logo = opts.logoUrl || null;

  let movieId = existing?.id;
  if (!existing) {
    movieId = uid();
    const baseSlug = slugify(raw.title || `movie-${opts.tmdbId}`);
    const { data: slugTaken } = await supabase.from('movies').select('id').eq('slug', baseSlug).maybeSingle();
    const slug = slugTaken ? `${baseSlug}-${opts.tmdbId}` : baseSlug;

    const { error } = await supabase.from('movies').insert({
      id: movieId,
      tmdb_id: opts.tmdbId,
      title: raw.title,
      original_title: raw.original_title || null,
      slug,
      tagline: raw.tagline || null,
      overview: raw.overview || null,
      release_date: raw.release_date || null,
      runtime: raw.runtime || null,
      poster_url: poster,
      backdrop_url: backdrop,
      custom_poster_url: opts.posterUrl || null,
      custom_backdrop_url: opts.backdropUrl || null,
      custom_logo_url: opts.logoUrl || null,
      vote_average: raw.vote_average || null,
      popularity: raw.popularity || null,
      phase_id: opts.phaseId || null,
      saga_id: opts.sagaId || null,
      status: opts.status || 'draft',
    });
    if (error) throw new Error(error.message);
  } else {
    const allowed = opts.mode === 'selective' && opts.fields?.length ? new Set(opts.fields) : null;
    const pick = (field: string, tmdbVal: any, curVal: any) => (!allowed || allowed.has(field) ? tmdbVal : curVal);

    const { error } = await supabase
      .from('movies')
      .update({
        title: pick('title', raw.title, existing.title),
        original_title: pick('original_title', raw.original_title || null, existing.original_title),
        tagline: pick('tagline', raw.tagline || null, existing.tagline),
        overview: pick('overview', raw.overview || null, existing.overview),
        release_date: pick('release_date', raw.release_date || null, existing.release_date),
        runtime: pick('runtime', raw.runtime || null, existing.runtime),
        poster_url: pick('poster_url', poster, existing.poster_url),
        backdrop_url: pick('backdrop_url', backdrop, existing.backdrop_url),
        custom_poster_url: opts.posterUrl !== undefined ? opts.posterUrl : existing.custom_poster_url,
        custom_backdrop_url: opts.backdropUrl !== undefined ? opts.backdropUrl : existing.custom_backdrop_url,
        custom_logo_url: opts.logoUrl !== undefined ? opts.logoUrl : existing.custom_logo_url,
        vote_average: raw.vote_average || existing.vote_average,
        popularity: raw.popularity || existing.popularity,
        deleted_at: null,
      })
      .eq('id', movieId);
    if (error) throw new Error(error.message);
  }

  await mapWithConcurrency(raw.genres || [], 6, async (g: any) => {
    const gSlug = slugify(g.name);
    let { data: gRow } = await supabase
      .from('genres')
      .select('id')
      .or(`tmdb_id.eq.${g.id},slug.eq.${gSlug}`)
      .limit(1)
      .maybeSingle();

    if (!gRow) {
      const gid = uid();
      await supabase.from('genres').insert({ id: gid, tmdb_id: g.id, name: g.name, slug: gSlug });
      gRow = { id: gid };
    }
    await supabase
      .from('movie_genres')
      .upsert({ movie_id: movieId, genre_id: gRow.id }, { onConflict: 'movie_id,genre_id', ignoreDuplicates: true });
  });

  if (opts.importCredits !== false && raw.credits) {
    await supabase.from('movie_cast').delete().eq('movie_id', movieId);
    const principalCast = selectPrincipalCast(raw.credits.cast);
    const importantCrew = selectImportantCrew(raw.credits.crew);
    const credits = [
      ...principalCast.map((credit: any) => ({
        credit,
        role_type: 'cast',
        character_name: credit.character || null,
        department: 'Acting',
        job: null,
        billing_order: credit.order ?? 0,
        defaultDepartment: 'Acting',
      })),
      ...importantCrew.map((credit: any) => ({
        credit,
        role_type: 'crew',
        character_name: null,
        department: credit.department || 'Crew',
        job: credit.job,
        billing_order: 0,
        defaultDepartment: credit.department || 'Crew',
      })),
    ];
    const personLookups = new Map<number, Promise<string>>();
    const castRows = await mapWithConcurrency(credits, 6, async (entry) => {
      let personLookup = personLookups.get(entry.credit.id);
      if (!personLookup) {
        personLookup = upsertPersonFromCredit(supabase, entry.credit, entry.defaultDepartment);
        personLookups.set(entry.credit.id, personLookup);
      }
      const pid = await personLookup;
      return {
        id: uid(),
        movie_id: movieId,
        person_id: pid,
        role_type: entry.role_type,
        character_name: entry.character_name,
        department: entry.department,
        job: entry.job,
        billing_order: entry.billing_order,
      };
    });
    if (castRows.length) await supabase.from('movie_cast').insert(castRows);
  }

  if (opts.importVideos !== false && raw.videos?.results) {
    await supabase.from('movie_videos').delete().eq('movie_id', movieId);
    const videos = raw.videos.results
      .filter((x: any) => x.site === 'YouTube')
      .slice(0, 6)
      .map((v: any) => ({
        id: uid(),
        movie_id: movieId,
        name: v.name,
        video_key: v.key,
        site: v.site,
        video_type: v.type || 'Trailer',
        official: v.official ? 1 : 0,
      }));
    if (videos.length) await supabase.from('movie_videos').insert(videos);
  }

  await supabase.from('tmdb_import_logs').insert({
    id: uid(),
    resource_type: 'movie',
    tmdb_id: opts.tmdbId,
    title: raw.title,
    import_mode: opts.mode,
    status: 'success',
    message: `Imported movie "${raw.title}"`,
  });

  return { movieId, title: raw.title };
}

export async function importTmdbSeries(
  supabase: SupabaseClient,
  opts: {
    tmdbId: number;
    mode: 'new' | 'update' | 'selective';
    fields?: string[];
    importCredits?: boolean;
    importSeasons?: boolean;
    phaseId?: string | null;
    sagaId?: string | null;
    status?: 'draft' | 'published';
    posterUrl?: string | null;
    backdropUrl?: string | null;
    logoUrl?: string | null;
  }
) {
  const raw = await tmdbFetch(`/tv/${opts.tmdbId}`, { append_to_response: 'credits,videos' });
  const { data: existing } = await supabase
    .from('series')
    .select('*')
    .eq('tmdb_id', opts.tmdbId)
    .maybeSingle();

  if (opts.mode === 'new' && existing) {
    throw new Error(`Series "${existing.title}" (TMDB #${opts.tmdbId}) is already imported.`);
  }

  const poster = opts.posterUrl || imgUrl(raw.poster_path, 'w500');
  const backdrop = opts.backdropUrl || imgUrl(raw.backdrop_path, 'w1280');

  let seriesId = existing?.id;
  if (!existing) {
    seriesId = uid();
    const baseSlug = slugify(raw.name || `series-${opts.tmdbId}`);
    const { data: slugTaken } = await supabase.from('series').select('id').eq('slug', baseSlug).maybeSingle();
    const slug = slugTaken ? `${baseSlug}-${opts.tmdbId}` : baseSlug;

    const { error } = await supabase.from('series').insert({
      id: seriesId,
      tmdb_id: opts.tmdbId,
      title: raw.name,
      slug,
      overview: raw.overview || null,
      first_air_date: raw.first_air_date || null,
      last_air_date: raw.last_air_date || null,
      series_status: raw.status || 'Returning Series',
      number_of_seasons: raw.number_of_seasons || 1,
      number_of_episodes: raw.number_of_episodes || 0,
      poster_url: poster,
      backdrop_url: backdrop,
      custom_poster_url: opts.posterUrl || null,
      custom_backdrop_url: opts.backdropUrl || null,
      custom_logo_url: opts.logoUrl || null,
      vote_average: raw.vote_average || null,
      popularity: raw.popularity || null,
      phase_id: opts.phaseId || null,
      saga_id: opts.sagaId || null,
      status: opts.status || 'draft',
    });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('series')
      .update({
        title: raw.name,
        overview: raw.overview || existing.overview,
        first_air_date: raw.first_air_date || existing.first_air_date,
        last_air_date: raw.last_air_date || existing.last_air_date,
        series_status: raw.status || existing.series_status,
        number_of_seasons: raw.number_of_seasons || existing.number_of_seasons,
        number_of_episodes: raw.number_of_episodes || existing.number_of_episodes,
        poster_url: poster || existing.poster_url,
        backdrop_url: backdrop || existing.backdrop_url,
        custom_poster_url: opts.posterUrl !== undefined ? opts.posterUrl : existing.custom_poster_url,
        custom_backdrop_url: opts.backdropUrl !== undefined ? opts.backdropUrl : existing.custom_backdrop_url,
        custom_logo_url: opts.logoUrl !== undefined ? opts.logoUrl : existing.custom_logo_url,
        vote_average: raw.vote_average || existing.vote_average,
        popularity: raw.popularity || existing.popularity,
        deleted_at: null,
      })
      .eq('id', seriesId);
    if (error) throw new Error(error.message);
  }

  if (opts.importSeasons !== false && Array.isArray(raw.seasons)) {
    const seasons = raw.seasons.filter((x: any) => x.season_number >= 0).slice(0, 10);
    await mapWithConcurrency(seasons, 4, async (s: any) => {
      const { data: seasonRow } = await supabase
        .from('seasons')
        .select('id')
        .eq('series_id', seriesId)
        .eq('season_number', s.season_number)
        .maybeSingle();

      const seasonId = seasonRow?.id || uid();
      if (!seasonRow) {
        await supabase.from('seasons').insert({
          id: seasonId,
          series_id: seriesId,
          tmdb_id: s.id || null,
          season_number: s.season_number,
          name: s.name || `Season ${s.season_number}`,
          overview: s.overview || null,
          air_date: s.air_date || null,
          episode_count: s.episode_count || 0,
          poster_url: imgUrl(s.poster_path, 'w342'),
        });
      }

      if (s.season_number > 0) {
        try {
          const snDetail = await tmdbFetch(`/tv/${opts.tmdbId}/season/${s.season_number}`);
          const epRows = (snDetail.episodes || []).map((ep: any) => ({
            id: uid(),
            series_id: seriesId,
            season_id: seasonId,
            tmdb_id: ep.id || null,
            season_number: s.season_number,
            episode_number: ep.episode_number,
            name: ep.name,
            overview: ep.overview || null,
            air_date: ep.air_date || null,
            runtime: ep.runtime || null,
            still_url: imgUrl(ep.still_path, 'w500'),
          }));
          if (epRows.length) {
            await supabase
              .from('episodes')
              .upsert(epRows, { onConflict: 'series_id,season_number,episode_number' });
          }
        } catch {
          // Continue if individual season fetch fails
        }
      }
    });
  }

  if (opts.importCredits !== false && raw.credits) {
    await supabase.from('series_cast').delete().eq('series_id', seriesId);
    const principalCast = selectPrincipalCast(raw.credits.cast);
    const importantCrew = selectImportantCrew(raw.credits.crew);
    const credits = [
      ...principalCast.map((credit: any) => ({
        credit,
        role_type: 'cast',
        character_name: credit.character || null,
        department: 'Acting',
        job: null,
        billing_order: credit.order ?? 0,
        defaultDepartment: 'Acting',
      })),
      ...importantCrew.map((credit: any) => ({
        credit,
        role_type: 'crew',
        character_name: null,
        department: credit.department || 'Crew',
        job: credit.job,
        billing_order: 0,
        defaultDepartment: credit.department || 'Crew',
      })),
    ];
    const personLookups = new Map<number, Promise<string>>();
    const castRows = await mapWithConcurrency(credits, 6, async (entry: any) => {
      let personLookup = personLookups.get(entry.credit.id);
      if (!personLookup) {
        personLookup = upsertPersonFromCredit(supabase, entry.credit, entry.defaultDepartment);
        personLookups.set(entry.credit.id, personLookup);
      }
      const pid = await personLookup;
      return {
        id: uid(),
        series_id: seriesId,
        person_id: pid,
        role_type: entry.role_type,
        character_name: entry.character_name,
        department: entry.department,
        job: entry.job,
        billing_order: entry.billing_order,
      };
    });
    if (castRows.length) await supabase.from('series_cast').insert(castRows);
  }

  if (raw.videos?.results) {
    await supabase.from('series_videos').delete().eq('series_id', seriesId);
    const videos = raw.videos.results
      .filter((x: any) => x.site === 'YouTube')
      .slice(0, 6)
      .map((v: any) => ({
        id: uid(),
        series_id: seriesId,
        name: v.name,
        video_key: v.key,
        site: v.site,
        video_type: v.type || 'Trailer',
        official: v.official ? 1 : 0,
      }));
    if (videos.length) await supabase.from('series_videos').insert(videos);
  }

  await supabase.from('tmdb_import_logs').insert({
    id: uid(),
    resource_type: 'tv',
    tmdb_id: opts.tmdbId,
    title: raw.name,
    import_mode: opts.mode,
    status: 'success',
    message: `Imported series "${raw.name}"`,
  });

  return { seriesId, title: raw.name };
}

export async function importTmdbPerson(
  supabase: SupabaseClient,
  opts: { tmdbId: number; mode: 'new' | 'update'; profileUrl?: string | null }
) {
  const raw = await tmdbFetch(`/person/${opts.tmdbId}`);
  const { data: existing } = await supabase
    .from('people')
    .select('*')
    .eq('tmdb_id', opts.tmdbId)
    .maybeSingle();

  if (opts.mode === 'new' && existing) {
    throw new Error(`Person "${existing.name}" (TMDB #${opts.tmdbId}) is already imported.`);
  }

  const profileUrl = opts.profileUrl || imgUrl(raw.profile_path, 'w500');
  if (!existing) {
    const id = uid();
    const baseSlug = slugify(raw.name || `person-${opts.tmdbId}`);
    const { data: slugTaken } = await supabase.from('people').select('id').eq('slug', baseSlug).maybeSingle();
    const slug = slugTaken ? `${baseSlug}-${opts.tmdbId}` : baseSlug;

    const { error } = await supabase.from('people').insert({
      id,
      tmdb_id: opts.tmdbId,
      name: raw.name,
      slug,
      known_for_department: raw.known_for_department || 'Acting',
      biography: raw.biography || null,
      birthday: raw.birthday || null,
      place_of_birth: raw.place_of_birth || null,
      profile_url: profileUrl,
      custom_profile_url: opts.profileUrl || null,
      popularity: raw.popularity || null,
      status: 'published',
    });
    if (error) throw new Error(error.message);

    await supabase.from('tmdb_import_logs').insert({
      id: uid(),
      resource_type: 'person',
      tmdb_id: opts.tmdbId,
      title: raw.name,
      import_mode: opts.mode,
      status: 'success',
      message: `Imported person "${raw.name}"`,
    });
    return { personId: id, title: raw.name };
  }

  const { error } = await supabase
    .from('people')
    .update({
      name: raw.name,
      known_for_department: raw.known_for_department || existing.known_for_department,
      biography: raw.biography || existing.biography,
      birthday: raw.birthday || existing.birthday,
      place_of_birth: raw.place_of_birth || existing.place_of_birth,
      profile_url: profileUrl || existing.profile_url,
      custom_profile_url: opts.profileUrl !== undefined ? opts.profileUrl : existing.custom_profile_url,
      popularity: raw.popularity || existing.popularity,
    })
    .eq('id', existing.id);
  if (error) throw new Error(error.message);

  return { personId: existing.id, title: raw.name };
}

export async function runMovieSyncWithOverrides(
  supabase: SupabaseClient,
  jobId: string,
  movie: any
): Promise<'updated' | 'skipped' | 'failed'> {
  if (!movie.tmdb_id) return 'skipped';
  try {
    const raw = await tmdbFetch(`/movie/${movie.tmdb_id}`);
    const { data: overrides } = await supabase
      .from('content_overrides')
      .select('*')
      .eq('entity_type', 'movie')
      .eq('entity_id', movie.id)
      .eq('is_overridden', 1);

    const overrideMap = new Map((overrides || []).map((o: any) => [o.field_name, o]));

    const incoming: Record<string, any> = {
      title: raw.title || movie.title,
      overview: raw.overview || movie.overview,
      tagline: raw.tagline || movie.tagline,
      release_date: raw.release_date || movie.release_date,
      runtime: raw.runtime ?? movie.runtime,
      poster_url: imgUrl(raw.poster_path, 'w500') || movie.poster_url,
      backdrop_url: imgUrl(raw.backdrop_path, 'w1280') || movie.backdrop_url,
    };

    const changedFields: string[] = [];
    const nextValues: Record<string, any> = {};

    for (const [field, tmdbVal] of Object.entries(incoming)) {
      const ov = overrideMap.get(field);
      if (ov) {
        await supabase
          .from('content_overrides')
          .update({ last_synced_value: String(tmdbVal ?? ''), updated_at: new Date().toISOString() })
          .eq('id', ov.id);
        nextValues[field] = movie[field];
      } else {
        if (String(tmdbVal ?? '') !== String(movie[field] ?? '')) {
          changedFields.push(field);
        }
        nextValues[field] = tmdbVal;
      }
    }

    await supabase
      .from('movies')
      .update({
        title: nextValues.title,
        overview: nextValues.overview,
        tagline: nextValues.tagline,
        release_date: nextValues.release_date,
        runtime: nextValues.runtime,
        poster_url: nextValues.poster_url,
        backdrop_url: nextValues.backdrop_url,
        vote_average: raw.vote_average ?? movie.vote_average,
        popularity: raw.popularity ?? movie.popularity,
      })
      .eq('id', movie.id);

    await supabase.from('tmdb_sync_logs').insert({
      id: uid(),
      job_id: jobId,
      entity_type: 'movie',
      entity_id: movie.id,
      tmdb_id: movie.tmdb_id,
      title: movie.title,
      action: changedFields.length > 0 ? 'updated' : 'checked',
      changed_fields_json: JSON.stringify(changedFields),
      message:
        changedFields.length > 0
          ? `Updated fields: ${changedFields.join(', ')}`
          : 'Synchronized with override protection active',
    });

    return changedFields.length > 0 ? 'updated' : 'skipped';
  } catch (err: any) {
    await supabase.from('tmdb_sync_logs').insert({
      id: uid(),
      job_id: jobId,
      entity_type: 'movie',
      entity_id: movie.id,
      tmdb_id: movie.tmdb_id,
      title: movie.title,
      action: 'failed',
      changed_fields_json: '[]',
      message: err.message || 'Sync error',
    });
    return 'failed';
  }
}
