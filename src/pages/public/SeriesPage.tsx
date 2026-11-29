import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { Button, FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { ContentGrid, SeriesCard } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton, Pagination } from '../../components/ui/States';

export function SeriesPage() {
  usePageMeta(
    'MCU Series',
    'Explore Marvel Cinematic Universe television and streaming series across phases and sagas.'
  );

  const [q, setQ] = useState('');
  const [phase, setPhase] = useState('');
  const [saga, setSaga] = useState('');
  const [seriesStatus, setSeriesStatus] = useState('');
  const [sort, setSort] = useState('release_desc');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const phasesQuery = useQuery({ queryKey: ['phases'], queryFn: publicApi.getPhases });
  const sagasQuery = useQuery({ queryKey: ['sagas'], queryFn: publicApi.getSagas });
  const seriesQuery = useQuery({
    queryKey: ['public-series', { q, phase, saga, seriesStatus, sort, page }],
    queryFn: () => publicApi.getSeriesList({ q, phase, saga, seriesStatus, sort, page }),
  });

  const data = seriesQuery.data;
  const phases = phasesQuery.data?.items || [];
  const sagas = sagasQuery.data?.items || [];
  const activeFilterCount = [phase, saga, seriesStatus].filter(Boolean).length;

  const resetFilters = () => {
    setQ('');
    setPhase('');
    setSaga('');
    setSeriesStatus('');
    setPage(1);
  };

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
            MCU Series
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1.5">
            Streaming and television chapters with full season and episode guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className="lg:hidden inline-flex items-center gap-2 h-10 px-3.5 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 text-sm text-white shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 mb-8">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search MCU series..."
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
            label="All Statuses"
            value={seriesStatus}
            onChange={(v) => {
              setSeriesStatus(v);
              setPage(1);
            }}
            options={[
              { value: 'Ended', label: 'Ended' },
              { value: 'Returning Series', label: 'Returning Series' },
              { value: 'In Production', label: 'In Production' },
            ]}
          />
          <FilterDropdown
            label="Sort"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'release_desc', label: 'Newest First' },
              { value: 'popularity', label: 'Popularity' },
              { value: 'chronological', label: 'Chronological' },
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

      {seriesQuery.isLoading ? (
        <LoadingSkeleton count={12} variant="poster" />
      ) : seriesQuery.error ? (
        <ErrorState
          message={(seriesQuery.error as Error).message}
          onRetry={() => seriesQuery.refetch()}
        />
      ) : !data?.items?.length ? (
        <EmptyState
          title="No MCU Series Found"
          description="Adjust your filters or import additional MCU television series via TMDB in the Admin CMS."
          action={<Button onClick={resetFilters}>Reset Filters</Button>}
        />
      ) : (
        <ContentGrid variant="poster">
          {data.items.map((sr: any) => (
            <SeriesCard key={sr.id} series={sr} />
          ))}
        </ContentGrid>
      )}

      <Pagination page={data?.page || 1} totalPages={data?.totalPages || 1} onChange={setPage} />
    </PageTransition>
  );
}
