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
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8">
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
        poster={profileImg}
        posterVariant="portrait"
        kicker={person.known_for_department || 'MCU Contributor'}
        title={person.name}
        meta={[
          person.birthday ? `Born ${formatDate(person.birthday)}` : null,
          person.place_of_birth,
        ]}
        overview={person.biography || person.editorial_notes}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-14">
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
              <p className="text-sm text-[#71717A]">No MCU movie credits linked.</p>
            ) : (
              <div className="divide-y divide-white/8 rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 overflow-hidden">
                {data.movies.map((m: any, i: number) => (
                  <Link
                    key={`${m.id}-${i}`}
                    to={`/movies/${m.slug}`}
                    className="flex items-center gap-4 p-3.5 hover:bg-[#181A20] transition-colors"
                  >
                    <div className="w-14 aspect-[2/3] rounded-lg overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 shrink-0">
                      <Artwork src={m.poster_url} alt={m.title} title={m.title} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{m.title}</p>
                      <p className="text-xs text-[#A1A1AA] mt-0.5 truncate">
                        {m.character_name ? `as ${m.character_name}` : m.job || m.department}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#71717A] shrink-0">
                      {formatYear(m.release_date)}
                    </span>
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
              <p className="text-sm text-[#71717A]">No MCU series credits linked.</p>
            ) : (
              <div className="divide-y divide-white/8 rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 overflow-hidden">
                {data.series.map((s: any, i: number) => (
                  <Link
                    key={`${s.id}-${i}`}
                    to={`/series/${s.slug}`}
                    className="flex items-center gap-4 p-3.5 hover:bg-[#181A20] transition-colors"
                  >
                    <div className="w-14 aspect-[2/3] rounded-lg overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 shrink-0">
                      <Artwork src={s.poster_url} alt={s.title} title={s.title} subtitle="Series" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{s.title}</p>
                      <p className="text-xs text-[#A1A1AA] mt-0.5 truncate">
                        {s.character_name ? `as ${s.character_name}` : s.job || s.department}
                        {s.episode_count ? ` · ${s.episode_count} episodes` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#71717A] shrink-0">
                      {formatYear(s.first_air_date)}
                    </span>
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
