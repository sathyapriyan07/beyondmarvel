import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Clock, Play } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatDate, formatRuntime, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';
import {
  CastCard,
  CharacterCard,
  ContentRail,
  DetailHero,
  getRailItemClass,
  MovieCard,
  SectionHeader,
  VideoCard,
} from '../../components/cards/ContentCards';

export function SeriesDetailPage() {
  const { slug = '' } = useParams();
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-series-detail', slug],
    queryFn: () => publicApi.getSeries(slug),
    enabled: Boolean(slug),
  });

  const series = data?.series;
  const seasons = data?.seasons || [];

  useEffect(() => {
    if (seasons.length > 0 && (selectedSeason === null || !seasons.some((s: any) => s.season_number === selectedSeason))) {
      setSelectedSeason(seasons[0].season_number);
    }
  }, [seasons, selectedSeason]);

  const seasonQuery = useQuery({
    queryKey: ['public-series-inline-season', slug, selectedSeason],
    queryFn: () => publicApi.getSeason(slug, String(selectedSeason)),
    enabled: Boolean(slug) && selectedSeason !== null,
  });

  usePageMeta(
    series?.title || 'Series Details',
    series?.overview || 'MCU series profile on BeyondMarvel.'
  );

  if (isLoading) {
    return (
      <div className="space-y-8 pb-16">
        <LoadingSkeleton variant="hero" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8">
          <LoadingSkeleton count={4} variant="landscape" />
        </div>
      </div>
    );
  }

  if (error || !series) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Series not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const backdrop = series.custom_backdrop_url || series.backdrop_url;
  const poster = series.custom_poster_url || series.poster_url;
  const primaryVideo = (data.videos || []).find((v: any) => v.video_key);
  const trailerUrl = primaryVideo
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(primaryVideo.video_key)}`
    : null;
  const activeSeasonMeta = seasons.find((s: any) => s.season_number === selectedSeason);
  const episodes = seasonQuery.data?.episodes || [];

  return (
    <PageTransition className="pb-20">
      <DetailHero
        backdrop={backdrop}
        poster={poster}
        logo={series.custom_logo_url || series.logo_url}
        kicker={[
          series.saga_name || 'Marvel Cinematic Universe',
          series.phase_name,
          series.series_status,
        ]
          .filter(Boolean)
          .join(' · ')}
        title={series.title}
        meta={[
          series.first_air_date ? `First Aired ${formatDate(series.first_air_date)}` : null,
          series.last_air_date ? `Last Aired ${formatDate(series.last_air_date)}` : null,
          `${series.number_of_seasons ?? seasons.length} Seasons`,
          series.number_of_episodes ? `${series.number_of_episodes} Episodes` : null,
        ]}
        overview={series.overview}
        actions={
          <>
            {trailerUrl && (
              <a
                href={trailerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-white text-[#08090D] hover:bg-white/90 text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4 fill-current" /> Watch Trailer
              </a>
            )}
            <Link
              to="/timeline"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 hover:bg-white/16 ring-1 ring-inset ring-white/12 text-sm text-white transition-colors"
            >
              <Clock className="w-4 h-4 text-[#E62429]" /> Timeline Placement
            </Link>
          </>
        }
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-12 space-y-16">
        {/* Apple TV Inline Season Selector & Episode Strip */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Episodes
              </h2>
              {activeSeasonMeta?.overview && (
                <p className="text-sm text-[#A1A1AA] mt-1 max-w-2xl line-clamp-2">
                  {activeSeasonMeta.overview}
                </p>
              )}
            </div>

            {seasons.length > 0 && selectedSeason !== null && (
              <div className="flex items-center gap-3 shrink-0">
                <FilterDropdown
                  label="Select Season"
                  value={String(selectedSeason)}
                  onChange={(val) => setSelectedSeason(Number(val))}
                  options={seasons.map((sn: any) => ({
                    value: String(sn.season_number),
                    label: sn.name || `Season ${sn.season_number}`,
                  }))}
                />
                <Link
                  to={`/series/${series.slug}/season/${selectedSeason}`}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#A1A1AA] hover:text-white transition-colors whitespace-nowrap"
                >
                  Full Guide <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>

          {seasons.length === 0 ? (
            <p className="text-sm text-[#A1A1AA]">No seasons cataloged yet.</p>
          ) : seasonQuery.isLoading ? (
            <LoadingSkeleton count={4} variant="landscape" />
          ) : episodes.length === 0 ? (
            <div className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 p-6 text-sm text-[#A1A1AA]">
              No episodes published for Season {selectedSeason} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {episodes.map((ep: any) => (
                <div key={ep.id} className="group space-y-2.5">
                  <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.02] group-hover:ring-white/25">
                    <Artwork
                      src={ep.still_url || backdrop}
                      alt={ep.name}
                      title={`E${String(ep.episode_number).padStart(2, '0')} · ${ep.name}`}
                      variant="backdrop"
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                    <span className="pointer-events-none absolute bottom-3 left-3 text-xs font-mono-tabular font-medium text-white/95">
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
                      <p className="text-xs sm:text-sm text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {ep.overview}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Cast */}
        {data.cast?.length > 0 && (
          <section>
            <SectionHeader title="Cast & Crew" />
            <ContentRail variant="cast">
              {data.cast.map((c: any) => (
                <div key={c.id} className={getRailItemClass('cast')}>
                  <CastCard
                    person={{
                      id: c.person_id,
                      slug: c.slug,
                      name: c.name,
                      profile_url: c.profile_url,
                      custom_profile_url: c.custom_profile_url,
                      known_character: c.character_name || c.job,
                    }}
                  />
                </div>
              ))}
            </ContentRail>
          </section>
        )}

        {/* Characters */}
        {data.characters?.length > 0 && (
          <section>
            <SectionHeader title="Characters" />
            <ContentRail variant="character">
              {data.characters.map((ch: any) => (
                <div key={ch.id} className={getRailItemClass('character')}>
                  <CharacterCard
                    character={{
                      id: ch.character_id,
                      name: ch.name,
                      slug: ch.slug,
                      portrait_url: ch.portrait_url,
                      species: ch.actor_name ? `Portrayed by ${ch.actor_name}` : ch.species,
                    }}
                  />
                </div>
              ))}
            </ContentRail>
          </section>
        )}

        {/* Trailers & Videos */}
        {data.videos?.length > 0 && (
          <section>
            <SectionHeader title="Trailers & Videos" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.videos.map((v: any) => (
                <VideoCard key={v.id} video={v} fallbackBackdrop={backdrop} />
              ))}
            </div>
          </section>
        )}

        {/* Related */}
        {data.related?.length > 0 && (
          <section>
            <SectionHeader title="Related MCU Titles" />
            <ContentRail variant="poster">
              {data.related.map((m: any) => (
                <div key={m.id} className={getRailItemClass('poster')}>
                  <MovieCard movie={m} />
                </div>
              ))}
            </ContentRail>
          </section>
        )}
      </div>
    </PageTransition>
  );
}
