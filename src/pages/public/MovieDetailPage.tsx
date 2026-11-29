import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Layers, Play } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatDate, formatRuntime, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { PageTransition } from '../../components/ui/Primitives';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';
import {
  CharacterCard,
  ContentGrid,
  DetailHero,
} from '../../components/cards/ContentCards';

export function MovieDetailPage() {
  const { slug = '' } = useParams();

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
  const castList = (data.cast || []).filter((c: any) => c.role_type === 'cast');
  const crewList = (data.cast || []).filter((c: any) => c.role_type === 'crew');
  const principalPeople = [...castList, ...crewList];
  const primaryVideo = (data.videos || []).find((v: any) => v.video_key);
  const trailerUrl =
    movie.custom_trailer_url ||
    (primaryVideo ? `https://www.youtube.com/watch?v=${encodeURIComponent(primaryVideo.video_key)}` : null);

  return (
    <PageTransition className="pb-20">
      <DetailHero
        backdrop={backdrop}
        trailerUrl={movie.custom_trailer_url}
        compactBottom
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
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-white text-[#08090D] hover:bg-white/90 text-xs font-semibold transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Watch Trailer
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
          </>
        }
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-6 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10">
          <div className="lg:col-span-2 space-y-10 min-w-0">
            {principalPeople.length > 0 && (
              <div>
                <h2 className="font-display text-base font-semibold text-white mb-5">Principal Cast</h2>
                <ul
                  aria-label="Cast and crew"
                  className="flex flex-nowrap gap-6 overflow-x-auto no-scrollbar pb-2"
                >
                  {principalPeople.map((c: any) => {
                    const crewRole = c.role_type === 'crew' ? c.job || c.department || 'Crew' : null;
                    const personContent = (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="aspect-square w-7 shrink-0 overflow-hidden rounded-full bg-[#1C1E25]">
                          <Artwork
                            src={c.custom_profile_url || c.profile_url}
                            alt={c.name}
                            title=""
                            variant="portrait"
                          />
                        </span>
                        <span className="text-[11px] font-medium text-white whitespace-nowrap group-hover:text-[#A1A1AA]">
                          {c.name}
                          {crewRole && (
                            <span className="ml-1 font-normal text-[#A1A1AA]">
                              · {crewRole}
                            </span>
                          )}
                        </span>
                      </span>
                    );

                    return (
                      <li key={c.id} className="shrink-0">
                        {c.slug ? (
                          <Link
                            to={`/cast/${c.slug}`}
                            className="group inline-flex"
                            aria-label={`View ${c.name}'s cast page`}
                          >
                            {personContent}
                          </Link>
                        ) : (
                          <span className="group inline-flex">{personContent}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {data.timelineEntries?.length > 0 && (
              <div className="space-y-4">
                <h2 className="font-display text-base font-semibold text-white">Timeline Placements</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              </div>
            )}

            {data.characters?.length > 0 && (
              <div>
                <h2 className="font-display text-base font-semibold text-white mb-4">Characters</h2>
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
      </div>
    </PageTransition>
  );
}
