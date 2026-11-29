import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatDate, formatRuntime, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { PageTransition } from '../../components/ui/Primitives';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function SeasonDetailPage() {
  const { slug = '', number = '1' } = useParams();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-season', slug, number],
    queryFn: () => publicApi.getSeason(slug, number),
    enabled: Boolean(slug),
  });

  usePageMeta(
    data?.series ? `${data.series.title} — ${data.season?.name}` : 'Season Details',
    data?.season?.overview || 'Episode guide and MCU timeline placement.'
  );

  if (isLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-16">
        <LoadingSkeleton count={6} variant="landscape" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Season not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { series, season, episodes, allSeasons } = data;

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20 space-y-12">
      <div>
        <Link
          to={`/series/${series.slug}`}
          className="inline-flex items-center gap-1.5 text-sm text-[#A1A1AA] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to {series.title}
        </Link>

        <div className="mt-6 flex flex-col md:flex-row gap-7 items-start">
          <div className="w-36 sm:w-44 aspect-[2/3] rounded-2xl overflow-hidden bg-[#181A20] ring-1 ring-inset ring-white/10 shrink-0">
            <Artwork
              src={season.poster_url || series.custom_poster_url || series.poster_url}
              alt={`${series.title} ${season.name}`}
              title={`${series.title}: ${season.name}`}
              priority
            />
          </div>
          <div className="space-y-3 min-w-0">
            <p className="text-xs font-mono-tabular text-[#A1A1AA]">
              {series.title} · Season {season.season_number}
              {season.air_date ? ` · ${formatDate(season.air_date)}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight">
              {season.name}
            </h1>
            {season.overview && (
              <p className="text-sm sm:text-base text-[#D4D4D8] max-w-2xl leading-relaxed">
                {season.overview}
              </p>
            )}

            {allSeasons?.length > 1 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {allSeasons.map((sn: any) => (
                  <Link
                    key={sn.season_number}
                    to={`/series/${series.slug}/season/${sn.season_number}`}
                    className={`h-8 px-3.5 inline-flex items-center text-xs font-medium rounded-lg transition-colors ${
                      sn.season_number === season.season_number
                        ? 'bg-white text-[#08090D]'
                        : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    Season {sn.season_number}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Episodes */}
      <section className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-white">
          Episodes ({episodes.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {episodes.map((ep: any) => (
            <div key={ep.id} className="group space-y-2.5">
              <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.02] group-hover:ring-white/25">
                <Artwork
                  src={ep.still_url || series.backdrop_url}
                  alt={ep.name}
                  title={`E${String(ep.episode_number).padStart(2, '0')} · ${ep.name}`}
                  variant="backdrop"
                  className="transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                <span className="pointer-events-none absolute bottom-3 left-3 text-xs font-mono-tabular text-white/95">
                  Episode {ep.episode_number}
                  {ep.runtime ? ` · ${formatRuntime(ep.runtime)}` : ''}
                </span>
              </div>
              <div className="px-0.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white truncate">{ep.name}</h3>
                  {ep.air_date && (
                    <span className="text-xs font-mono-tabular text-[#71717A] shrink-0">
                      {formatDate(ep.air_date)}
                    </span>
                  )}
                </div>
                {ep.overview && (
                  <p className="text-sm text-[#A1A1AA] line-clamp-2 leading-relaxed">{ep.overview}</p>
                )}
                {ep.timeline_period && (
                  <p className="text-xs text-[#71717A] font-mono-tabular">
                    MCU Period: {ep.timeline_period}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </PageTransition>
  );
}
