-- BeyondMarvel Supabase Schema, Admin Profiles, Storage, and Row-Level Security (RLS) Policies
-- Run this script in your Supabase SQL Editor before using the Admin CMS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. ADMIN PROFILES & RLS ROLE HELPERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'editor')),
  avatar_url text,
  bio text,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role IN ('super_admin', 'admin', 'editor')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role = 'super_admin'
  );
$$;

-- ============================================================================
-- 2. CORE MCU CATALOG & EDITORIAL TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sagas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  saga_id uuid REFERENCES public.sagas(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  banner_url text,
  phase_number integer NOT NULL DEFAULT 1,
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.genres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.movies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer UNIQUE,
  title text NOT NULL,
  original_title text,
  slug text NOT NULL UNIQUE,
  tagline text,
  overview text,
  release_date text,
  runtime integer,
  poster_url text,
  backdrop_url text,
  custom_poster_url text,
  custom_backdrop_url text,
  logo_url text,
  custom_logo_url text,
  vote_average double precision,
  popularity double precision,
  phase_id uuid REFERENCES public.phases(id) ON DELETE SET NULL,
  saga_id uuid REFERENCES public.sagas(id) ON DELETE SET NULL,
  chronological_order integer,
  timeline_year text,
  timeline_period text,
  editorial_notes text,
  is_featured integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer UNIQUE,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  overview text,
  first_air_date text,
  last_air_date text,
  series_status text,
  number_of_seasons integer NOT NULL DEFAULT 1,
  number_of_episodes integer NOT NULL DEFAULT 0,
  poster_url text,
  backdrop_url text,
  custom_poster_url text,
  custom_backdrop_url text,
  logo_url text,
  custom_logo_url text,
  vote_average double precision,
  popularity double precision,
  phase_id uuid REFERENCES public.phases(id) ON DELETE SET NULL,
  saga_id uuid REFERENCES public.sagas(id) ON DELETE SET NULL,
  chronological_order integer,
  timeline_year text,
  timeline_period text,
  editorial_notes text,
  is_featured integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.movies
  ADD COLUMN IF NOT EXISTS custom_trailer_url text;

ALTER TABLE public.series
  ADD COLUMN IF NOT EXISTS custom_trailer_url text;

CREATE TABLE IF NOT EXISTS public.seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id uuid NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  tmdb_id integer,
  season_number integer NOT NULL,
  name text NOT NULL,
  overview text,
  air_date text,
  episode_count integer NOT NULL DEFAULT 0,
  poster_url text,
  UNIQUE (series_id, season_number)
);

CREATE TABLE IF NOT EXISTS public.episodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id uuid NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  tmdb_id integer,
  season_number integer NOT NULL,
  episode_number integer NOT NULL,
  name text NOT NULL,
  overview text,
  air_date text,
  runtime integer,
  still_url text,
  timeline_year text,
  timeline_period text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (series_id, season_number, episode_number)
);

CREATE TABLE IF NOT EXISTS public.people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  known_for_department text,
  biography text,
  birthday text,
  place_of_birth text,
  profile_url text,
  custom_profile_url text,
  editorial_notes text,
  popularity double precision,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  aliases_json text NOT NULL DEFAULT '[]',
  biography text,
  species text,
  portrait_url text,
  first_appearance_text text,
  is_featured integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.character_powers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  power_name text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.character_affiliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  affiliation_name text NOT NULL,
  role_or_status text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.character_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.character_category_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.character_categories(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (category_id, character_id)
);

CREATE TABLE IF NOT EXISTS public.movie_cast (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  role_type text NOT NULL CHECK (role_type IN ('cast', 'crew')),
  character_name text,
  department text,
  job text,
  billing_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.series_cast (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id uuid NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  role_type text NOT NULL CHECK (role_type IN ('cast', 'crew')),
  character_name text,
  department text,
  job text,
  episode_count integer,
  billing_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.episode_cast (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id uuid NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  role_type text NOT NULL CHECK (role_type IN ('cast', 'crew')),
  character_name text,
  department text,
  job text
);

CREATE TABLE IF NOT EXISTS public.character_appearances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  movie_id uuid REFERENCES public.movies(id) ON DELETE CASCADE,
  series_id uuid REFERENCES public.series(id) ON DELETE CASCADE,
  episode_id uuid REFERENCES public.episodes(id) ON DELETE CASCADE,
  person_id uuid REFERENCES public.people(id) ON DELETE SET NULL,
  portrayal_type text NOT NULL DEFAULT 'live_action' CHECK (portrayal_type IN ('live_action', 'voice', 'motion_capture', 'archival', 'recast')),
  billing_note text,
  CHECK (
    (CASE WHEN movie_id IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN series_id IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN episode_id IS NOT NULL THEN 1 ELSE 0 END) = 1
  )
);

CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  banner_url text,
  poster_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_featured integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.collection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('movie', 'series')),
  movie_id uuid REFERENCES public.movies(id) ON DELETE CASCADE,
  series_id uuid REFERENCES public.series(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  note text
);

CREATE TABLE IF NOT EXISTS public.timelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  timeline_type text NOT NULL,
  description text,
  is_default integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.timeline_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timeline_id uuid NOT NULL REFERENCES public.timelines(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('movie', 'series', 'episode')),
  movie_id uuid REFERENCES public.movies(id) ON DELETE CASCADE,
  series_id uuid REFERENCES public.series(id) ON DELETE CASCADE,
  episode_id uuid REFERENCES public.episodes(id) ON DELETE CASCADE,
  sequence_number integer NOT NULL DEFAULT 1,
  timeline_year text,
  timeline_period text,
  phase_id uuid REFERENCES public.phases(id) ON DELETE SET NULL,
  saga_id uuid REFERENCES public.sagas(id) ON DELETE SET NULL,
  admin_notes text
);

CREATE TABLE IF NOT EXISTS public.movie_genres (
  movie_id uuid NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  genre_id uuid NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (movie_id, genre_id)
);

CREATE TABLE IF NOT EXISTS public.series_genres (
  series_id uuid NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  genre_id uuid NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (series_id, genre_id)
);

CREATE TABLE IF NOT EXISTS public.movie_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  name text NOT NULL,
  video_key text NOT NULL,
  site text NOT NULL DEFAULT 'YouTube',
  video_type text NOT NULL DEFAULT 'Trailer',
  official integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.series_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id uuid NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  name text NOT NULL,
  video_key text NOT NULL,
  site text NOT NULL DEFAULT 'YouTube',
  video_type text NOT NULL DEFAULT 'Trailer',
  official integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text,
  layout_type text NOT NULL DEFAULT 'rail',
  item_limit integer NOT NULL DEFAULT 10,
  sort_order integer NOT NULL DEFAULT 0,
  is_enabled integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.homepage_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.homepage_sections(id) ON DELETE CASCADE,
  item_type text NOT NULL,
  item_id text,
  custom_title text,
  custom_subtitle text,
  custom_image_url text,
  custom_link text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  file_url text NOT NULL,
  alt_text text,
  mime_type text,
  file_size integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.content_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  field_name text NOT NULL,
  tmdb_value text,
  override_value text,
  last_synced_value text,
  is_overridden integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, field_name)
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tmdb_import_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type text NOT NULL,
  tmdb_id integer NOT NULL,
  title text NOT NULL,
  import_mode text NOT NULL,
  status text NOT NULL,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tmdb_sync_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  status text NOT NULL,
  total_items integer NOT NULL DEFAULT 0,
  processed_items integer NOT NULL DEFAULT 0,
  updated_items integer NOT NULL DEFAULT 0,
  failed_items integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.tmdb_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES public.tmdb_sync_jobs(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  tmdb_id integer,
  title text NOT NULL,
  action text NOT NULL,
  changed_fields_json text NOT NULL DEFAULT '[]',
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_movies_status ON public.movies(status, deleted_at);
CREATE INDEX IF NOT EXISTS idx_movies_phase ON public.movies(phase_id);
CREATE INDEX IF NOT EXISTS idx_series_status ON public.series(status, deleted_at);
CREATE INDEX IF NOT EXISTS idx_timeline_items_seq ON public.timeline_items(timeline_id, sequence_number);
CREATE INDEX IF NOT EXISTS idx_collection_items_order ON public.collection_items(collection_id, sort_order);

-- Updated-at triggers
DROP TRIGGER IF EXISTS trg_admin_profiles_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_updated_at BEFORE UPDATE ON public.admin_profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_sagas_updated_at ON public.sagas;
CREATE TRIGGER trg_sagas_updated_at BEFORE UPDATE ON public.sagas FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_phases_updated_at ON public.phases;
CREATE TRIGGER trg_phases_updated_at BEFORE UPDATE ON public.phases FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_movies_updated_at ON public.movies;
CREATE TRIGGER trg_movies_updated_at BEFORE UPDATE ON public.movies FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_series_updated_at ON public.series;
CREATE TRIGGER trg_series_updated_at BEFORE UPDATE ON public.series FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_people_updated_at ON public.people;
CREATE TRIGGER trg_people_updated_at BEFORE UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_characters_updated_at ON public.characters;
CREATE TRIGGER trg_characters_updated_at BEFORE UPDATE ON public.characters FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_collections_updated_at ON public.collections;
CREATE TRIGGER trg_collections_updated_at BEFORE UPDATE ON public.collections FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_timelines_updated_at ON public.timelines;
CREATE TRIGGER trg_timelines_updated_at BEFORE UPDATE ON public.timelines FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 3. ROW-LEVEL SECURITY (RLS) POLICIES FOR ALL TABLES
-- ============================================================================

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sagas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_powers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_affiliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_category_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movie_cast ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series_cast ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_cast ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_appearances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movie_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movie_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tmdb_import_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tmdb_sync_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tmdb_sync_logs ENABLE ROW LEVEL SECURITY;

-- Admin Profiles Policies
CREATE POLICY "admin_profiles_select_self_or_super"
  ON public.admin_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_super_admin());

CREATE POLICY "admin_profiles_update_self_or_super"
  ON public.admin_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (
      auth.uid() = id
      AND role = (SELECT ap.role FROM public.admin_profiles ap WHERE ap.id = auth.uid())
      AND is_active = (SELECT ap.is_active FROM public.admin_profiles ap WHERE ap.id = auth.uid())
    )
  );

CREATE POLICY "admin_profiles_insert_super_admin"
  ON public.admin_profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

CREATE POLICY "admin_profiles_delete_super_admin"
  ON public.admin_profiles FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- Published Public Read + Active Admin Write Policies
CREATE POLICY "sagas_select_published_or_admin" ON public.sagas FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "sagas_admin_all" ON public.sagas FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "phases_select_published_or_admin" ON public.phases FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "phases_admin_all" ON public.phases FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "genres_select_all" ON public.genres FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "genres_admin_all" ON public.genres FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "movies_select_published_or_admin" ON public.movies FOR SELECT TO anon, authenticated
  USING ((status = 'published' AND deleted_at IS NULL) OR public.is_active_admin());
CREATE POLICY "movies_admin_all" ON public.movies FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "series_select_published_or_admin" ON public.series FOR SELECT TO anon, authenticated
  USING ((status = 'published' AND deleted_at IS NULL) OR public.is_active_admin());
CREATE POLICY "series_admin_all" ON public.series FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "seasons_select_published_or_admin" ON public.seasons FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
  );
CREATE POLICY "seasons_admin_all" ON public.seasons FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "episodes_select_published_or_admin" ON public.episodes FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
  );
CREATE POLICY "episodes_admin_all" ON public.episodes FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "people_select_published_or_admin" ON public.people FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "people_admin_all" ON public.people FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "characters_select_published_or_admin" ON public.characters FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "characters_admin_all" ON public.characters FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "character_powers_select" ON public.character_powers FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.characters c WHERE c.id = character_id AND c.status = 'published'
    )
  );
CREATE POLICY "character_powers_admin_all" ON public.character_powers FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "character_affiliations_select" ON public.character_affiliations FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.characters c WHERE c.id = character_id AND c.status = 'published'
    )
  );
CREATE POLICY "character_affiliations_admin_all" ON public.character_affiliations FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "character_categories_select" ON public.character_categories FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "character_categories_admin_all" ON public.character_categories FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "character_category_items_select" ON public.character_category_items FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "character_category_items_admin_all" ON public.character_category_items FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "movie_cast_select" ON public.movie_cast FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.movies m WHERE m.id = movie_id AND m.status = 'published' AND m.deleted_at IS NULL
    )
  );
CREATE POLICY "movie_cast_admin_all" ON public.movie_cast FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "series_cast_select" ON public.series_cast FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
  );
CREATE POLICY "series_cast_admin_all" ON public.series_cast FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "episode_cast_select" ON public.episode_cast FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.episodes e
      JOIN public.series s ON s.id = e.series_id
      WHERE e.id = episode_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
  );
CREATE POLICY "episode_cast_admin_all" ON public.episode_cast FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "character_appearances_select" ON public.character_appearances FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.characters c WHERE c.id = character_id AND c.status = 'published'
    )
  );
CREATE POLICY "character_appearances_admin_all" ON public.character_appearances FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "collections_select_published_or_admin" ON public.collections FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "collections_admin_all" ON public.collections FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "collection_items_select" ON public.collection_items FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.collections c WHERE c.id = collection_id AND c.status = 'published'
    )
  );
CREATE POLICY "collection_items_admin_all" ON public.collection_items FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "timelines_select_published_or_admin" ON public.timelines FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_active_admin());
CREATE POLICY "timelines_admin_all" ON public.timelines FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "timeline_items_select" ON public.timeline_items FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.timelines t WHERE t.id = timeline_id AND t.status = 'published'
    )
  );
CREATE POLICY "timeline_items_admin_all" ON public.timeline_items FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "movie_genres_select" ON public.movie_genres FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "movie_genres_admin_all" ON public.movie_genres FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "series_genres_select" ON public.series_genres FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "series_genres_admin_all" ON public.series_genres FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "movie_videos_select" ON public.movie_videos FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.movies m WHERE m.id = movie_id AND m.status = 'published' AND m.deleted_at IS NULL
    )
  );
CREATE POLICY "movie_videos_admin_all" ON public.movie_videos FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "series_videos_select" ON public.series_videos FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
  );
CREATE POLICY "series_videos_admin_all" ON public.series_videos FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "homepage_sections_select" ON public.homepage_sections FOR SELECT TO anon, authenticated
  USING (is_enabled = 1 OR public.is_active_admin());
CREATE POLICY "homepage_sections_admin_all" ON public.homepage_sections FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "homepage_items_select" ON public.homepage_items FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin() OR EXISTS (
      SELECT 1 FROM public.homepage_sections hs WHERE hs.id = section_id AND hs.is_enabled = 1
    )
  );
CREATE POLICY "homepage_items_admin_all" ON public.homepage_items FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "media_assets_select" ON public.media_assets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "media_assets_admin_all" ON public.media_assets FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "site_settings_select" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "site_settings_admin_all" ON public.site_settings FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

-- Strict Admin-Only Tables (Zero public access)
CREATE POLICY "content_overrides_admin_only" ON public.content_overrides FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "admin_activity_logs_admin_only" ON public.admin_activity_logs FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "tmdb_import_logs_admin_only" ON public.tmdb_import_logs FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "tmdb_sync_jobs_admin_only" ON public.tmdb_sync_jobs FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

CREATE POLICY "tmdb_sync_logs_admin_only" ON public.tmdb_sync_logs FOR ALL TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

-- Explicit PostgreSQL role privileges (ensures RLS-guarded access works even if default schema grants were restricted)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON
  public.sagas,
  public.phases,
  public.genres,
  public.movies,
  public.series,
  public.seasons,
  public.episodes,
  public.people,
  public.characters,
  public.character_powers,
  public.character_affiliations,
  public.character_categories,
  public.character_category_items,
  public.movie_cast,
  public.series_cast,
  public.episode_cast,
  public.character_appearances,
  public.collections,
  public.collection_items,
  public.timelines,
  public.timeline_items,
  public.movie_genres,
  public.series_genres,
  public.movie_videos,
  public.series_videos,
  public.homepage_sections,
  public.homepage_items,
  public.media_assets,
  public.site_settings
TO anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_admin(), public.is_super_admin() TO anon, authenticated, service_role;

-- ============================================================================
-- 4. SUPABASE STORAGE BUCKET & RLS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('beyondmarvel-media', 'beyondmarvel-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "beyondmarvel_media_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'beyondmarvel-media');

CREATE POLICY "beyondmarvel_media_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'beyondmarvel-media' AND public.is_active_admin());

CREATE POLICY "beyondmarvel_media_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'beyondmarvel-media' AND public.is_active_admin())
  WITH CHECK (bucket_id = 'beyondmarvel-media' AND public.is_active_admin());

CREATE POLICY "beyondmarvel_media_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'beyondmarvel-media' AND public.is_active_admin());

ALTER TABLE public.movies ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.movies ADD COLUMN IF NOT EXISTS custom_logo_url text;
ALTER TABLE public.series ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.series ADD COLUMN IF NOT EXISTS custom_logo_url text;
