import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { formatDate, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { PageTransition } from '../../components/ui/Primitives';
import {
  CharacterCard,
  ContentRail,
  DetailHero,
  getRailItemClass,
  SectionHeader,
} from '../../components/cards/ContentCards';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CastDetailPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-cast-detail', slug],
    queryFn: () => publicApi.getCastDetail(slug),
    enabled: Boolean(slug),
  });

  const person = data?.person;
  usePageMeta(
    person?.name || 'Cast Profile',
    person?.biography || 'MCU filmography and character credits.'
  );

  if (isLoading) {
    return (
      <div className="space-y-8 pb-16">
        <LoadingSkeleton variant="hero" />
        <div className="max-w-360 mx-auto px-4 sm:px-8">
          <LoadingSkeleton count={4} variant="row" />
        </div>
      </div>
    );
  }

  if (error || !person) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Profile not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const profileImg = person.custom_profile_url || person.profile_url;

  return (
    <PageTransition className="pb-20 space-y-14">
      <DetailHero
        backdrop={profileImg}
        kicker={person.known_for_department || 'MCU Contributor'}
        title={person.name}
        meta={[
          person.birthday ? `Born ${formatDate(person.birthday)}` : null,
          person.place_of_birth,
        ]}
        overview={person.biography || person.editorial_notes}
      />

      <div className="max-w-360 mx-auto px-4 sm:px-8 space-y-14">
        {data.characters?.length > 0 && (
          <section>
            <SectionHeader title="Characters Portrayed in the MCU" />
            <ContentRail variant="character">
              {data.characters.map((ch: any) => (
                <div key={ch.id} className={getRailItemClass('character')}>
                  <CharacterCard character={ch} />
                </div>
              ))}
            </ContentRail>
          </section>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white mb-4">
              MCU Movies ({data.movies?.length || 0})
            </h2>
            {data.movies?.length === 0 ? (
              <p className="text-sm text-text-muted">No MCU movie credits linked.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {data.movies.map((m: any, i: number) => (
                  <Link
                    key={`${m.id}-${i}`}
                    to={`/movies/${m.slug}`}
                    className="bm-brutal-frame group flex h-full flex-col overflow-hidden bg-secondary transition-colors hover:border-accent"
                  >
                    <div className="bm-brutal-frame relative aspect-2/3 overflow-hidden bg-[#1C1E25]">
                      <Artwork
                        src={m.poster_url}
                        alt={m.title}
                        title={m.title}
                        subtitle="MCU Film"
                        className="transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1 border-t-2 border-[#77736A] p-3">
                      <p className="font-display line-clamp-2 text-sm font-semibold text-white group-hover:text-[#A1A1AA]">
                        {m.title}
                      </p>
                      <p className="line-clamp-2 text-xs text-text-secondary">
                        {m.character_name ? `as ${m.character_name}` : m.job || m.department}
                      </p>
                      <span className="mt-auto pt-1 text-xs font-mono-tabular text-text-muted">
                        {formatYear(m.release_date)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="font-display text-2xl font-semibold text-white mb-4">
              MCU Series ({data.series?.length || 0})
            </h2>
            {data.series?.length === 0 ? (
              <p className="text-sm text-text-muted">No MCU series credits linked.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {data.series.map((s: any, i: number) => (
                  <Link
                    key={`${s.id}-${i}`}
                    to={`/series/${s.slug}`}
                    className="bm-brutal-frame group flex h-full flex-col overflow-hidden bg-secondary transition-colors hover:border-accent"
                  >
                    <div className="bm-brutal-frame relative aspect-2/3 overflow-hidden bg-[#1C1E25]">
                      <Artwork
                        src={s.poster_url}
                        alt={s.title}
                        title={s.title}
                        subtitle="MCU Series"
                        className="transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1 border-t-2 border-[#77736A] p-3">
                      <p className="font-display line-clamp-2 text-sm font-semibold text-white group-hover:text-[#A1A1AA]">
                        {s.title}
                      </p>
                      <p className="line-clamp-2 text-xs text-text-secondary">
                        {s.character_name ? `as ${s.character_name}` : s.job || s.department}
                        {s.episode_count ? ` · ${s.episode_count} episodes` : ''}
                      </p>
                      <span className="mt-auto pt-1 text-xs font-mono-tabular text-text-muted">
                        {formatYear(s.first_air_date)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
