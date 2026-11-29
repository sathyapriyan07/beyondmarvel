import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Clock, Layers, Play } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatDate, formatRuntime, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { PageTransition, TabNavigation } from '../../components/ui/Primitives';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';
import {
  CastCard,
  CharacterCard,
  CollectionCard,
  ContentGrid,
  ContentRail,
  DetailHero,
  getRailItemClass,
  MovieCard,
  SectionHeader,
  SeriesCard,
  VideoCard,
} from '../../components/cards/ContentCards';

type MovieTab = 'overview' | 'cast' | 'characters' | 'timeline' | 'media' | 'related';

export function MovieDetailPage() {
  const { slug = '' } = useParams();
  const [tab, setTab] = useState<MovieTab>('overview');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-movie', slug],
    queryFn: () => publicApi.getMovie(slug),
    enabled: Boolean(slug),
  });

  const movie = data?.movie;
  usePageMeta(
    movie?.title || 'Movie Details',
    movie?.overview || 'Marvel Cinematic Universe film profile on BeyondMarvel.'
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

  if (error || !movie) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Movie not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const backdrop = movie.custom_backdrop_url || movie.backdrop_url;
  const poster = movie.custom_poster_url || movie.poster_url;
  const castList = (data.cast || []).filter((c: any) => c.role_type === 'cast');
  const crewList = (data.cast || []).filter((c: any) => c.role_type === 'crew');
  const primaryVideo = (data.videos || []).find((v: any) => v.video_key);
  const trailerUrl =
    movie.custom_trailer_url ||
    (primaryVideo ? `https://www.youtube.com/watch?v=${encodeURIComponent(primaryVideo.video_key)}` : null);

  const tabs: Array<{ id: MovieTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'cast', label: 'Cast & Crew' },
    { id: 'characters', label: 'Characters' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'media', label: 'Media' },
    { id: 'related', label: 'More Like This' },
  ];

  return (
    <PageTransition className="pb-20">
      <DetailHero
        backdrop={backdrop}
        trailerUrl={movie.custom_trailer_url}
        logo={movie.custom_logo_url || movie.logo_url}
        kicker={[
          movie.saga_name,
          movie.phase_name,
          movie.timeline_year ? `Timeline ${movie.timeline_year}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        title={movie.title}
        tagline={movie.tagline}
        meta={[
          formatDate(movie.release_date),
          formatRuntime(movie.runtime),
          movie.vote_average ? `${movie.vote_average.toFixed(1)} TMDB` : null,
          data.genres?.length > 0 ? data.genres.map((g: any) => g.name).join(' / ') : null,
        ]}
        overview={movie.overview}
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
            {movie.phase_slug && (
              <Link
                to={`/phases/${movie.phase_slug}`}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 hover:bg-white/16 ring-1 ring-inset ring-white/12 text-sm text-white transition-colors"
              >
                <Layers className="w-4 h-4 text-[#A1A1AA]" /> {movie.phase_name}
              </Link>
            )}
            <Link
              to="/timeline"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 hover:bg-white/16 ring-1 ring-inset ring-white/12 text-sm text-white transition-colors"
            >
              <Clock className="w-4 h-4 text-[#E62429]" /> MCU Timeline
            </Link>
          </>
        }
      />

      <TabNavigation tabs={tabs} active={tab} onChange={(next) => setTab(next as MovieTab)} layoutId="movie-detail-tabs" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-10 space-y-12">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10">
            <div className="lg:col-span-2 space-y-10 min-w-0">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white mb-3">
                  Synopsis & Context
                </h2>
                <p className="text-base text-[#D4D4D8] leading-relaxed">
                  {movie.overview || 'Detailed synopsis has not yet been added.'}
                </p>
                {movie.editorial_notes && (
                  <div className="mt-6 rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-5">
                    <p className="text-xs font-mono-tabular text-[#A1A1AA] mb-1.5">
                      BeyondMarvel Editorial Note
                    </p>
                    <p className="text-sm text-[#D4D4D8] leading-relaxed">{movie.editorial_notes}</p>
                  </div>
                )}
              </div>

              {castList.length > 0 && (
                <div>
                  <div className="flex items-end justify-between mb-5">
                    <h2 className="font-display text-2xl font-semibold text-white">Principal Cast</h2>
                    <button
                      type="button"
                      onClick={() => setTab('cast')}
                      className="text-xs sm:text-sm font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                    >
                      Full Cast & Crew
                    </button>
                  </div>
                  <ul
                    aria-label="Principal cast"
                    className="flex flex-nowrap gap-4 overflow-x-auto no-scrollbar pb-2"
                  >
                    {castList.slice(0, 12).map((c: any) => {
                      const personContent = (
                        <>
                          <div className="mx-auto aspect-square w-16 overflow-hidden rounded-full bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all group-hover:ring-white/30 sm:w-20">
                            <Artwork
                              src={c.custom_profile_url || c.profile_url}
                              alt={c.name}
                              title={c.name}
                              variant="portrait"
                              className="transition-transform duration-300 group-hover:scale-[1.04]"
                            />
                          </div>
                          <p className="mt-2 w-20 truncate text-center text-xs font-medium text-white group-hover:text-[#A1A1AA] sm:w-24">
                            {c.name}
                          </p>
                        </>
                      );

                      return (
                        <li key={c.id} className="w-20 shrink-0 sm:w-24">
                          {c.slug ? (
                            <Link
                              to={`/cast/${c.slug}`}
                              className="group block"
                              aria-label={`View ${c.name}'s cast page`}
                            >
                              {personContent}
                            </Link>
                          ) : (
                            <div className="group">{personContent}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {data.videos?.length > 0 && (
                <div>
                  <SectionHeader title="Trailers & Featurettes" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {data.videos.slice(0, 4).map((v: any) => (
                      <VideoCard key={v.id} video={v} fallbackBackdrop={backdrop} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-6 space-y-4 h-fit">
              <h3 className="font-display text-lg font-semibold text-white">Film Details</h3>
              <dl className="divide-y divide-white/8 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">Release Date</dt>
                  <dd className="text-white font-mono-tabular">{formatDate(movie.release_date)}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">Runtime</dt>
                  <dd className="text-white font-mono-tabular">{formatRuntime(movie.runtime)}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">MCU Phase</dt>
                  <dd className="text-white">{movie.phase_name || 'Unassigned'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">Saga</dt>
                  <dd className="text-white">{movie.saga_name || 'Unassigned'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">Chronological Slot</dt>
                  <dd className="text-white font-mono-tabular">
                    {movie.chronological_order ? `#${movie.chronological_order}` : 'Unplaced'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">In-Universe Era</dt>
                  <dd className="text-white text-right">{movie.timeline_year || 'TBA'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#71717A]">TMDB ID</dt>
                  <dd className="text-white font-mono-tabular">{movie.tmdb_id || 'Local'}</dd>
                </div>
              </dl>
            </aside>
          </div>
        )}

        {tab === 'cast' && (
          <div className="space-y-12">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white mb-5">Cast</h2>
              {castList.length === 0 ? (
                <p className="text-sm text-[#A1A1AA]">No cast credits linked yet.</p>
              ) : (
                <ContentGrid variant="cast">
                  {castList.map((c: any) => (
                    <CastCard
                      key={c.id}
                      person={{
                        id: c.person_id,
                        slug: c.slug,
                        name: c.name,
                        profile_url: c.profile_url,
                        custom_profile_url: c.custom_profile_url,
                        known_character: c.character_name,
                      }}
                    />
                  ))}
                </ContentGrid>
              )}
            </div>
            {crewList.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-semibold text-white mb-5">Key Crew</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {crewList.map((c: any) => (
                    <Link
                      key={c.id}
                      to={`/cast/${c.slug}`}
                      className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:bg-[#181A20] hover:ring-white/25 p-5 transition-all"
                    >
                      <p className="text-base font-semibold text-white">{c.name}</p>
                      <p className="text-xs text-[#A1A1AA] mt-1">{c.job || c.department}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'characters' && (
          <div>
            <h2 className="font-display text-2xl font-semibold text-white mb-5">
              MCU Characters Appearing
            </h2>
            {data.characters?.length === 0 ? (
              <p className="text-sm text-[#A1A1AA]">
                No characters connected yet. Link characters in the Admin CMS.
              </p>
            ) : (
              <ContentGrid variant="character">
                {data.characters.map((ch: any) => (
                  <CharacterCard
                    key={ch.id}
                    character={{
                      id: ch.character_id,
                      name: ch.name,
                      slug: ch.slug,
                      portrait_url: ch.portrait_url,
                      species: ch.actor_name ? `Portrayed by ${ch.actor_name}` : ch.species,
                    }}
                  />
                ))}
              </ContentGrid>
            )}
          </div>
        )}

        {tab === 'timeline' && (
          <div className="space-y-5">
            <h2 className="font-display text-2xl font-semibold text-white">Timeline Placements</h2>
            {data.timelineEntries?.length === 0 ? (
              <p className="text-sm text-[#A1A1AA]">
                This film has not been placed on a published timeline yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {data.timelineEntries.map((tl: any) => (
                  <Link
                    key={tl.id}
                    to={`/timeline?mode=${tl.timeline_slug}`}
                    className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] hover:bg-[#181A20] hover:ring-white/25 p-5 transition-all"
                  >
                    <p className="text-xs font-mono-tabular text-[#A1A1AA]">
                      Sequence #{tl.sequence_number} ·{' '}
                      {tl.timeline_year || formatYear(movie.release_date)}
                    </p>
                    <h3 className="text-lg font-semibold text-white mt-1.5">{tl.timeline_title}</h3>
                    {tl.timeline_period && (
                      <p className="text-sm text-[#A1A1AA] mt-1">{tl.timeline_period}</p>
                    )}
                    {tl.admin_notes && (
                      <p className="text-sm text-[#D4D4D8] mt-2 leading-relaxed">{tl.admin_notes}</p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'media' && (
          <div className="space-y-12">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white mb-5">
                Trailers & Videos
              </h2>
              {data.videos?.length === 0 ? (
                <p className="text-sm text-[#A1A1AA]">
                  No trailers linked yet. Sync from TMDB in the Admin CMS to populate trailers.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.videos.map((v: any) => (
                    <VideoCard key={v.id} video={v} fallbackBackdrop={backdrop} />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="font-display text-2xl font-semibold text-white mb-5">
                Artwork Gallery
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                <div className="md:col-span-2 aspect-[16/9] rounded-2xl overflow-hidden bg-[#181A20] ring-1 ring-inset ring-white/10">
                  <Artwork
                    src={backdrop}
                    alt={`${movie.title} Backdrop`}
                    title={movie.title}
                    variant="backdrop"
                  />
                </div>
                <div className="aspect-[2/3] max-w-xs rounded-2xl overflow-hidden bg-[#181A20] ring-1 ring-inset ring-white/10">
                  <Artwork src={poster} alt={`${movie.title} Poster`} title={movie.title} />
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'related' && (
          <div className="space-y-12">
            {data.collections?.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-semibold text-white mb-5">
                  Featured In Collections
                </h2>
                <ContentGrid variant="landscape">
                  {data.collections.map((c: any) => (
                    <CollectionCard key={c.id} collection={c} />
                  ))}
                </ContentGrid>
              </div>
            )}
            {data.relatedMovies?.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-semibold text-white mb-5">
                  Related MCU Movies
                </h2>
                <ContentRail variant="poster">
                  {data.relatedMovies.map((m: any) => (
                    <div key={m.id} className={getRailItemClass('poster')}>
                      <MovieCard movie={m} />
                    </div>
                  ))}
                </ContentRail>
              </div>
            )}
            {data.relatedSeries?.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-semibold text-white mb-5">
                  Related MCU Series
                </h2>
                <ContentRail variant="poster">
                  {data.relatedSeries.map((s: any) => (
                    <div key={s.id} className={getRailItemClass('poster')}>
                      <SeriesCard series={s} />
                    </div>
                  ))}
                </ContentRail>
              </div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
