import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatRuntime, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { Button, FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { ContentGrid, MovieCard } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton, Pagination } from '../../components/ui/States';

export function MoviesPage() {
  usePageMeta(
    'MCU Movies',
    'Browse every Marvel Cinematic Universe film by phase, saga, release year, genre, or canonical chronology.'
  );

  const [q, setQ] = useState('');
  const [phase, setPhase] = useState('');
  const [saga, setSaga] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [sort, setSort] = useState('release_desc');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const phasesQuery = useQuery({ queryKey: ['phases'], queryFn: publicApi.getPhases });
  const sagasQuery = useQuery({ queryKey: ['sagas'], queryFn: publicApi.getSagas });
  const moviesQuery = useQuery({
    queryKey: ['public-movies', { q, phase, saga, year, genre, sort, page }],
    queryFn: () => publicApi.getMovies({ q, phase, saga, year, genre, sort, page, pageSize: 24 }),
  });

  const data = moviesQuery.data;
  const phases = phasesQuery.data?.items || [];
  const sagas = sagasQuery.data?.items || [];
  const activeFilterCount = [phase, saga, year, genre].filter(Boolean).length;

  const resetFilters = () => {
    setQ('');
    setPhase('');
    setSaga('');
    setYear('');
    setGenre('');
    setPage(1);
  };

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
            MCU Movies
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1.5">
            Explore Marvel Cinematic Universe theatrical releases across every phase and saga.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 h-10 px-3.5 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 text-sm text-white cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
          <div className="inline-flex items-center p-1 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10">
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label="Grid view"
              className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                view === 'grid' ? 'bg-white text-[#08090D]' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-label="List view"
              className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                view === 'list' ? 'bg-white text-[#08090D]' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="space-y-4 mb-8">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search movie titles..."
              className="w-full h-10 pl-10 pr-9 rounded-xl border border-white/10 bg-[#101116] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-white/30"
            />
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className={`${
              mobileFiltersOpen ? 'grid' : 'hidden'
            } lg:flex grid-cols-1 sm:grid-cols-2 md:grid-cols-4 items-center gap-2.5`}
          >
            <FilterDropdown
              label="All Phases"
              value={phase}
              onChange={(v) => {
                setPhase(v);
                setPage(1);
              }}
              options={phases.map((p: any) => ({ value: p.slug, label: p.name }))}
            />
            <FilterDropdown
              label="All Sagas"
              value={saga}
              onChange={(v) => {
                setSaga(v);
                setPage(1);
              }}
              options={sagas.map((s: any) => ({ value: s.slug, label: s.name }))}
            />
            <FilterDropdown
              label="All Years"
              value={year}
              onChange={(v) => {
                setYear(v);
                setPage(1);
              }}
              options={(data?.facets?.years || []).map((y: string) => ({ value: y, label: y }))}
            />
            <FilterDropdown
              label="Sort"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'release_desc', label: 'Newest First' },
                { value: 'release_asc', label: 'Oldest First' },
                { value: 'chronological', label: 'Chronological Order' },
                { value: 'popularity', label: 'TMDB Popularity' },
                { value: 'rating', label: 'TMDB Rating' },
              ]}
            />
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 px-3 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {data?.facets?.genres?.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setGenre('');
                setPage(1);
              }}
              className={`h-8 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                !genre
                  ? 'bg-white text-[#08090D]'
                  : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
              }`}
            >
              All Genres
            </button>
            {data.facets.genres.map((g: any) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGenre(g.slug);
                  setPage(1);
                }}
                className={`h-8 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  genre === g.slug
                    ? 'bg-white text-[#08090D]'
                    : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {moviesQuery.isLoading ? (
        <LoadingSkeleton count={12} variant="poster" />
      ) : moviesQuery.error ? (
        <ErrorState
          message={(moviesQuery.error as Error).message}
          onRetry={() => moviesQuery.refetch()}
        />
      ) : !data?.items?.length ? (
        <EmptyState
          title="No MCU Movies Found"
          description="Try clearing a filter or importing additional titles from TMDB inside the Admin CMS."
          action={<Button onClick={resetFilters}>Reset Filters</Button>}
        />
      ) : view === 'grid' ? (
        <ContentGrid variant="poster">
          {data.items.map((movie: any) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </ContentGrid>
      ) : (
        <div className="divide-y divide-white/8 rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 overflow-hidden">
          {data.items.map((movie: any) => (
            <Link
              key={movie.id}
              to={`/movies/${movie.slug}`}
              className="flex items-center gap-4 p-4 hover:bg-[#181A20] transition-colors"
            >
              <div className="w-28 aspect-[16/9] rounded-xl overflow-hidden shrink-0 bg-[#1C1E25] ring-1 ring-inset ring-white/10">
                <Artwork
                  src={
                    movie.custom_backdrop_url ||
                    movie.backdrop_url ||
                    movie.custom_poster_url ||
                    movie.poster_url
                  }
                  alt={movie.title}
                  title={movie.title}
                  variant="backdrop"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-white truncate">{movie.title}</h3>
                <p className="text-xs text-[#A1A1AA] font-mono-tabular mt-1">
                  {formatYear(movie.release_date)}
                  {movie.phase_name ? ` · ${movie.phase_name}` : ''}
                  {movie.saga_name ? ` · ${movie.saga_name}` : ''}
                  {movie.runtime ? ` · ${formatRuntime(movie.runtime)}` : ''}
                </p>
                {movie.overview && (
                  <p className="text-sm text-[#71717A] mt-1 line-clamp-1">{movie.overview}</p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <Pagination page={data?.page || 1} totalPages={data?.totalPages || 1} onChange={setPage} />
    </PageTransition>
  );
}
