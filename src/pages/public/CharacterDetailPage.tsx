import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { formatYear, usePageMeta } from '../../lib/utils';
import { PageTransition } from '../../components/ui/Primitives';
import {
  CharacterCard,
  ContentRail,
  DetailHero,
  getRailItemClass,
  SectionHeader,
} from '../../components/cards/ContentCards';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CharacterDetailPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-character', slug],
    queryFn: () => publicApi.getCharacter(slug),
    enabled: Boolean(slug),
  });

  const character = data?.character;
  usePageMeta(
    character?.name || 'Character Profile',
    character?.biography || 'MCU character profile on BeyondMarvel.'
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

  if (error || !character) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Character not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <PageTransition className="pb-20 space-y-14">
      <DetailHero
        backdrop={character.portrait_url}
        poster={character.portrait_url}
        posterVariant="portrait"
        kicker={[
          data.categories?.map((c: any) => c.name).join(' · ') || 'MCU Character',
          character.species,
        ]
          .filter(Boolean)
          .join(' · ')}
        title={character.name}
        meta={[
          character.aliases?.length > 0 ? `Aliases: ${character.aliases.join(' / ')}` : null,
          character.first_appearance_text ? `First Appearance: ${character.first_appearance_text}` : null,
        ]}
        overview={character.biography}
        actions={
          data.portrayedBy?.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {data.portrayedBy.map((actor: any) => (
                <Link
                  key={`${actor.id}-${actor.portrayal_type}`}
                  to={`/cast/${actor.slug}`}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 hover:bg-white/18 ring-1 ring-inset ring-white/12 text-sm text-white transition-colors"
                >
                  <span>Portrayed by {actor.name}</span>
                  {actor.portrayal_type && actor.portrayal_type !== 'live_action' && (
                    <span className="text-xs text-[#A1A1AA]">
                      · {actor.portrayal_type.replace('_', ' ')}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ) : undefined
        }
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-14">
        {/* Powers & Affiliations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-6">
            <h2 className="font-display text-xl font-semibold text-white mb-4">
              Powers & Abilities
            </h2>
            {data.powers?.length === 0 ? (
              <p className="text-sm text-[#71717A]">No powers recorded yet.</p>
            ) : (
              <ul className="divide-y divide-white/8">
                {data.powers.map((pw: any) => (
                  <li key={pw.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-white">{pw.power_name}</p>
                    {pw.description && (
                      <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">{pw.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-6">
            <h2 className="font-display text-xl font-semibold text-white mb-4">Affiliations</h2>
            {data.affiliations?.length === 0 ? (
              <p className="text-sm text-[#71717A]">No affiliations recorded yet.</p>
            ) : (
              <ul className="divide-y divide-white/8">
                {data.affiliations.map((af: any) => (
                  <li
                    key={af.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <span className="text-sm font-semibold text-white">{af.affiliation_name}</span>
                    {af.role_or_status && (
                      <span className="text-xs text-[#A1A1AA] font-mono-tabular">
                        {af.role_or_status}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Appearances across Movies, Series, Episodes */}
        <section className="space-y-5">
          <SectionHeader title="MCU Appearances" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-5">
              <h3 className="text-xs font-medium text-[#A1A1AA] mb-3.5">
                Movies ({data.movies?.length || 0})
              </h3>
              {data.movies?.length === 0 ? (
                <p className="text-xs text-[#71717A]">None linked.</p>
              ) : (
                <div className="divide-y divide-white/6">
                  {data.movies.map((m: any) => (
                    <Link
                      key={m.id}
                      to={`/movies/${m.slug}`}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm text-white hover:text-[#A1A1AA] transition-colors"
                    >
                      <span className="truncate">{m.title}</span>
                      <span className="text-xs font-mono-tabular text-[#71717A] shrink-0">
                        {formatYear(m.release_date)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-5">
              <h3 className="text-xs font-medium text-[#A1A1AA] mb-3.5">
                Series ({data.series?.length || 0})
              </h3>
              {data.series?.length === 0 ? (
                <p className="text-xs text-[#71717A]">None linked.</p>
              ) : (
                <div className="divide-y divide-white/6">
                  {data.series.map((s: any) => (
                    <Link
                      key={s.id}
                      to={`/series/${s.slug}`}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm text-white hover:text-[#A1A1AA] transition-colors"
                    >
                      <span className="truncate">{s.title}</span>
                      <span className="text-xs font-mono-tabular text-[#71717A] shrink-0">
                        {formatYear(s.first_air_date)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-5">
              <h3 className="text-xs font-medium text-[#A1A1AA] mb-3.5">
                Notable Episodes ({data.episodes?.length || 0})
              </h3>
              {data.episodes?.length === 0 ? (
                <p className="text-xs text-[#71717A]">None linked.</p>
              ) : (
                <div className="divide-y divide-white/6">
                  {data.episodes.map((ep: any) => (
                    <Link
                      key={ep.id}
                      to={`/series/${ep.series_slug}/season/${ep.season_number}`}
                      className="py-2.5 first:pt-0 last:pb-0 block text-sm text-white hover:text-[#A1A1AA] transition-colors"
                    >
                      <span className="truncate block">{ep.name}</span>
                      <span className="text-xs font-mono-tabular text-[#71717A]">
                        {ep.series_title} · S{ep.season_number}E{ep.episode_number}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {data.relatedCharacters?.length > 0 && (
          <section>
            <SectionHeader title="Related Characters" actionLabel="All Characters" actionTo="/characters" />
            <ContentRail variant="character">
              {data.relatedCharacters.map((ch: any) => (
                <div key={ch.id} className={getRailItemClass('character')}>
                  <CharacterCard character={ch} />
                </div>
              ))}
            </ContentRail>
          </section>
        )}
      </div>
    </PageTransition>
  );
}
