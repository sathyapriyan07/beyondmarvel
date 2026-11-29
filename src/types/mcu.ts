export type ContentStatus = 'draft' | 'published' | 'archived';

export interface MovieSummary {
  id: string;
  tmdb_id?: number | null;
  title: string;
  slug: string;
  tagline?: string | null;
  overview?: string | null;
  release_date?: string | null;
  runtime?: number | null;
  poster_url?: string | null;
  backdrop_url?: string | null;
  custom_poster_url?: string | null;
  custom_backdrop_url?: string | null;
  vote_average?: number | null;
  popularity?: number | null;
  phase_id?: string | null;
  phase_name?: string | null;
  phase_slug?: string | null;
  saga_id?: string | null;
  saga_name?: string | null;
  chronological_order?: number | null;
  timeline_year?: string | null;
  timeline_period?: string | null;
  editorial_notes?: string | null;
  is_featured?: number;
  status: ContentStatus;
}

export interface SeriesSummary {
  id: string;
  tmdb_id?: number | null;
  title: string;
  slug: string;
  overview?: string | null;
  first_air_date?: string | null;
  last_air_date?: string | null;
  series_status?: string | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  poster_url?: string | null;
  backdrop_url?: string | null;
  custom_poster_url?: string | null;
  custom_backdrop_url?: string | null;
  vote_average?: number | null;
  phase_id?: string | null;
  phase_name?: string | null;
  saga_id?: string | null;
  saga_name?: string | null;
  chronological_order?: number | null;
  timeline_year?: string | null;
  timeline_period?: string | null;
  status: ContentStatus;
}

export interface CharacterSummary {
  id: string;
  name: string;
  slug: string;
  aliases?: string[];
  biography?: string | null;
  species?: string | null;
  portrait_url?: string | null;
  first_appearance_text?: string | null;
  is_featured?: number;
  status: ContentStatus;
}

export interface PersonSummary {
  id: string;
  tmdb_id?: number | null;
  name: string;
  slug: string;
  known_for_department?: string | null;
  biography?: string | null;
  birthday?: string | null;
  place_of_birth?: string | null;
  profile_url?: string | null;
  custom_profile_url?: string | null;
  status: ContentStatus;
}
