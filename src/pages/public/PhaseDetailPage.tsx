import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { PageTransition } from '../../components/ui/Primitives';
import {
  ContentGrid,
  DetailHero,
  MovieCard,
  SectionHeader,
  SeriesCard,
} from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function PhaseDetailPage() {
  const { slug = '' } = useParams();
  const [order, setOrder] = useState<'release' | 'chronological'>('release');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-phase', slug],
    queryFn: () => publicApi.getPhase(slug),
    enabled: Boolean(slug),
  });

  const phase = data?.phase;
  usePageMeta(
    phase?.name || 'MCU Phase',
    phase?.description || 'Marvel Cinematic Universe phase guide.'
  );

  if (isLoading) {
    return (
      <div className="space-y-8 pb-16">
        <LoadingSkeleton variant="hero" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8">
          <LoadingSkeleton count={6} variant="poster" />
        </div>
      </div>
    );
  }

  if (error || !phase) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Phase not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const movies = [...(data.movies || [])].sort((a, b) =>
    order === 'chronological'
      ? (a.chronological_order || 999) - (b.chronological_order || 999)
      : (a.release_date || '').localeCompare(b.release_date || '')
  );

  const series = [...(data.series || [])].sort((a, b) =>
    order === 'chronological'
      ? (a.chronological_order || 999) - (b.chronological_order || 999)
      : (a.first_air_date || '').localeCompare(b.first_air_date || '')
  );

  return (
    <PageTransition className="pb-20">
      <DetailHero
        backdrop={phase.banner_url}
        kicker={`${phase.saga_name || 'Marvel Cinematic Universe'} · Phase ${phase.phase_number}`}
        title={phase.name}
        overview={phase.description}
        rightSlot={
          <div className="inline-flex items-center gap-1 p-1 rounded-xl ring-1 ring-inset ring-white/12 bg-[#101116]/90 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setOrder('release')}
              className={`h-8 px-3.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                order === 'release'
                  ? 'bg-white text-[#08090D]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Release Order
            </button>
            <button
              type="button"
              onClick={() => setOrder('chronological')}
              className={`h-8 px-3.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                order === 'chronological'
                  ? 'bg-white text-[#08090D]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Chronological
            </button>
          </div>
        }
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-12 space-y-14">
        {movies.length === 0 && series.length === 0 ? (
          <EmptyState
            title="No Titles Assigned Yet"
            description="Assign movies or series to this phase in the Admin CMS."
          />
        ) : (
          <>
            {movies.length > 0 && (
              <section>
                <SectionHeader title={`Movies (${movies.length})`} />
                <ContentGrid variant="poster">
                  {movies.map((m: any) => (
                    <MovieCard key={m.id} movie={m} />
                  ))}
                </ContentGrid>
              </section>
            )}

            {series.length > 0 && (
              <section>
                <SectionHeader title={`Series (${series.length})`} />
                <ContentGrid variant="poster">
                  {series.map((s: any) => (
                    <SeriesCard key={s.id} series={s} />
                  ))}
                </ContentGrid>
              </section>
            )}
          </>
        )}
      </div>
    </PageTransition>
  );
}
