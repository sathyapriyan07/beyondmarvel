import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Clock, Film, Layers, Shield, Tv, Users } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { formatRuntime, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';
import { PageTransition } from '../../components/ui/Primitives';
import {
  CastCard,
  CharacterCard,
  CollectionCard,
  ContentGrid,
  ContentRail,
  FeaturedCard,
  getRailItemClass,
  HeroBanner,
  MovieCard,
  PhaseCard,
  SectionHeader,
  SeriesCard,
} from '../../components/cards/ContentCards';

export function HomePage() {
  usePageMeta(
    'BeyondMarvel — Explore the Marvel Cinematic Universe',
    'Explore MCU movies, television series, cast, characters, collections, phases, and curated timelines.'
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-home'],
    queryFn: publicApi.getHome,
  });
  const timelinesQuery = useQuery({
    queryKey: ['homepage-timelines'],
    queryFn: publicApi.getTimelines,
    enabled: Boolean(data?.sections?.some((section: any) => section.section_key === 'timeline_preview')),
  });

  if (isLoading) {
    return (
      <div className="space-y-14 pb-16">
        <LoadingSkeleton variant="hero" />
        <div className="max-w-360 mx-auto px-4 sm:px-8 space-y-12">
          <LoadingSkeleton count={6} variant="poster" />
          <LoadingSkeleton count={4} variant="landscape" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Failed to load BeyondMarvel.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  if (!Array.isArray(data.sections) || !data.settings || typeof data.settings !== 'object') {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message="The homepage API returned invalid data. Check the deployment configuration and try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { hero, sections, settings } = data;
  const hasContent = Boolean(hero) || (sections && sections.length > 0);
  const heroTitle =
    settings?.hero_target_type === 'custom'
      ? settings.hero_custom_title || 'BeyondMarvel'
      : hero?.title || settings?.hero_custom_title || 'BeyondMarvel';
  const heroOverview =
    settings?.hero_target_type === 'custom'
      ? settings.hero_custom_subtitle
      : hero?.overview ||
        settings?.hero_custom_subtitle ||
        'Explore the Marvel Cinematic Universe across films, series, characters, and canonical timelines.';
  const heroImage =
    settings?.hero_target_type === 'custom'
      ? settings.hero_custom_image
      : hero?.custom_backdrop_url || hero?.backdrop_url || settings?.hero_custom_image;
  const heroLink =
    hero?.content_type === 'series'
      ? `/series/${hero.slug}`
      : hero?.slug
      ? `/movies/${hero.slug}`
      : '/movies';

  const heroTrailerUrl = hero?.trailer_key
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(hero.trailer_key)}`
    : null;

  return (
    <PageTransition className="home-content pb-16">
      <HeroBanner
        image={heroImage}
        title={heroTitle}
        kicker={hero ? 'Featured MCU Spotlight' : 'MCU Encyclopedia'}
        meta={[
          hero?.content_type === 'series' ? 'Series' : hero ? 'Film' : null,
          hero?.phase_name,
          hero?.release_date || hero?.first_air_date
            ? formatYear(hero.release_date || hero.first_air_date)
            : null,
          hero?.runtime ? formatRuntime(hero.runtime) : null,
          hero?.vote_average ? `${hero.vote_average.toFixed(1)} TMDB` : null,
        ]}
        overview={heroOverview}
        primaryTo={hero ? heroLink : '/admin'}
        primaryLabel={hero ? 'View Details' : 'Open Admin CMS'}
        secondaryTo="/timeline"
        secondaryLabel="Explore Timeline"
        trailerUrl={heroTrailerUrl}
      />

      <div className="max-w-360 mx-auto px-4 sm:px-8 space-y-16 pt-10 sm:space-y-24 sm:pt-14">
        {!hasContent && (
          <div className="bm-brutal-panel mx-auto max-w-2xl bg-secondary p-8 text-left sm:p-10">
            <h2 className="font-display text-2xl font-semibold text-white">No Published Catalog Yet</h2>
            <p className="text-sm text-[#A1A1AA] mt-2">
              Your database starts clean. Import titles from TMDB or publish movies, series, phases, and timelines in the Admin CMS.
            </p>
          </div>
        )}

        {sections
          .filter((s: any) => s.section_key !== 'hero_spotlight')
          .map((section: any, sectionIndex: number) => {
            if (section.section_key === 'explore_mcu') {
              const hubs = [
                {
                  to: '/movies',
                  label: 'Movies',
                  desc: 'The theatrical archive',
                  icon: Film,
                  number: '01',
                  span: 'col-span-2 row-span-2 lg:col-span-5 lg:row-span-2',
                  tone: 'paper',
                },
                {
                  to: '/series',
                  label: 'Series',
                  desc: 'Seasons and episode guides',
                  icon: Tv,
                  number: '02',
                  span: 'lg:col-span-4',
                  tone: 'ink',
                },
                {
                  to: '/characters',
                  label: 'Characters',
                  desc: 'Aliases, powers, and affiliations',
                  icon: Shield,
                  number: '03',
                  span: 'lg:col-span-3',
                  tone: 'ink',
                },
                {
                  to: '/cast',
                  label: 'Cast & Crew',
                  desc: 'People and MCU credits',
                  icon: Users,
                  number: '04',
                  span: 'lg:col-span-4',
                  tone: 'red',
                },
                {
                  to: '/timeline',
                  label: 'Timeline',
                  desc: 'Chronological and release order',
                  icon: Clock,
                  number: '05',
                  span: 'lg:col-span-4',
                  tone: 'ink',
                },
                {
                  to: '/phases',
                  label: 'Phases & Sagas',
                  desc: 'Explore the MCU structure',
                  icon: Layers,
                  number: '06',
                  span: 'lg:col-span-4',
                  tone: 'signal',
                },
                {
                  to: '/collections',
                  label: 'Collections',
                  desc: 'Curated arcs and viewing lists',
                  icon: Bookmark,
                  number: '07',
                  span: 'lg:col-span-4',
                  tone: 'ink',
                },
              ];
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    number={sectionIndex + 1}
                  />
                  <div className="grid auto-rows-34 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:auto-rows-36 lg:grid-cols-12">
                    {hubs.map((hub) => {
                      const Icon = hub.icon;
                      const toneClass =
                        hub.tone === 'paper'
                          ? 'bg-[#F3F0E8] text-[#111111] border-[#F3F0E8]'
                          : hub.tone === 'red'
                          ? 'bg-[#E62429] text-white border-accent'
                          : hub.tone === 'signal'
                          ? 'bg-[#F5D547] text-[#111111] border-signal-yellow'
                          : 'bg-secondary text-text-primary border-[#77736A]';
                      const numberClass =
                        hub.tone === 'paper' || hub.tone === 'signal' ? 'text-[#111111]/65' : 'text-signal-yellow';
                      return (
                        <Link
                          key={hub.to}
                          to={hub.to}
                          className={`bm-brutal-frame group relative flex min-h-36 flex-col justify-between overflow-hidden border-2 p-4 transition-[background-color,border-color,box-shadow] duration-150 hover:border-accent hover:shadow-[6px_6px_0_#E62429] sm:p-5 ${hub.span} ${toneClass} ${
                            hub.number === '01' ? 'min-h-64 sm:min-h-72' : ''
                          }`}
                        >
                          <span className={`font-number text-xs ${numberClass}`}>{hub.number}</span>
                          <div>
                            <div className="mb-3 flex items-center justify-between gap-3">
                              <Icon className="h-5 w-5" aria-hidden="true" />
                              <ArrowUpRight className="h-4 w-4 opacity-70 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                            </div>
                            <h3 className="font-display text-xl font-semibold leading-tight sm:text-2xl">{hub.label}</h3>
                            <p className="mt-1 text-xs opacity-70">{hub.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (section.section_key === 'timeline_preview') {
              const items = section.items || [];
              if (items.length === 0) return null;
              const timelineOptions = timelinesQuery.data?.items || [];
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="Full Timeline"
                    actionTo="/timeline"
                    number={sectionIndex + 1}
                  />
                  {timelineOptions.length > 0 && (
                    <nav className="mb-5 flex flex-wrap gap-2" aria-label="Select an MCU timeline">
                      {timelineOptions.map((timeline: any) => (
                        <Link
                          key={timeline.id}
                          to={`/timeline?mode=${encodeURIComponent(timeline.slug)}`}
                          className="inline-flex min-h-10 items-center border-2 border-[#77736A] bg-secondary px-3 text-xs font-medium text-text-primary transition-colors hover:border-signal-yellow hover:text-signal-yellow"
                        >
                          {timeline.title}
                        </Link>
                      ))}
                    </nav>
                  )}
                  <div className="relative overflow-x-auto pb-2">
                    <div className="absolute left-4 right-4 top-4 h-0.5 bg-[#77736A]" aria-hidden="true" />
                    <div className="relative flex w-max snap-x snap-mandatory gap-5">
                      {items.map((item: any) => {
                        const link =
                          item.item_type === 'movie'
                            ? `/movies/${item.slug}`
                            : item.item_type === 'series'
                            ? `/series/${item.slug}`
                            : `/series/${item.series_slug}/season/${item.season_number}`;
                        return (
                          <Link key={item.id} to={link} className="group w-64 shrink-0 snap-start sm:w-72 lg:w-80">
                            <div className="mb-3 flex h-8 items-center gap-3">
                              <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-number text-xs text-signal-yellow">
                                {String(item.sequence_number).padStart(2, '0')}
                              </span>
                              <span className="font-mono-tabular text-xs text-text-secondary">
                                {item.timeline_year || 'MCU'}
                              </span>
                            </div>
                            <div className="bm-brutal-frame relative aspect-video overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-accent">
                              <Artwork
                                src={item.poster_url}
                                alt={item.title}
                                title={item.title}
                                subtitle={item.phase_name || 'MCU timeline'}
                                variant="backdrop"
                                className="transition-transform duration-300 group-hover:scale-[1.025]"
                              />
                            </div>
                            <div className="mt-3 border-l-2 border-accent pl-3">
                              <h3 className="font-display text-lg font-semibold leading-tight text-white group-hover:text-signal-yellow transition-colors">
                                {item.title}
                              </h3>
                              <p className="mt-1 text-xs text-text-secondary">
                                {item.phase_name || (item.item_type === 'series' ? 'Series' : 'Film')}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            }

            if (section.section_key === 'mcu_phases') {
              const items = section.items || [];
              if (items.length === 0) return null;
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="All Phases"
                    actionTo="/phases"
                    number={sectionIndex + 1}
                  />
                  {section.layout_type === 'grid' ? (
                    <ContentGrid variant="landscape">
                      {items.map((phase: any) => (
                        <PhaseCard key={phase.id} phase={phase} />
                      ))}
                    </ContentGrid>
                  ) : section.layout_type === 'timeline' ? (
                    <div className="relative space-y-4">
                      <div className="absolute bottom-4 left-4 top-4 w-0.5 bg-[#77736A]" aria-hidden="true" />
                      {items.map((phase: any, index: number) => (
                        <div key={phase.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4">
                          <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-number text-xs text-signal-yellow">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <PhaseCard phase={phase} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ContentRail variant="landscape">
                      {items.map((phase: any) => (
                        <div key={phase.id} className={getRailItemClass('landscape')}>
                          <PhaseCard phase={phase} />
                        </div>
                      ))}
                    </ContentRail>
                  )}
                </section>
              );
            }

            if (section.section_key === 'featured_collections') {
              const items = section.items || [];
              if (items.length === 0) return null;
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="All Collections"
                    actionTo="/collections"
                    number={sectionIndex + 1}
                  />
                  {section.layout_type === 'grid' ? (
                    <ContentGrid variant="landscape">
                      {items.map((coll: any, index: number) => (
                        <CollectionCard key={coll.id} collection={coll} sequence={index + 1} />
                      ))}
                    </ContentGrid>
                  ) : section.layout_type === 'timeline' ? (
                    <div className="relative space-y-4">
                      <div className="absolute bottom-4 left-4 top-4 w-0.5 bg-[#77736A]" aria-hidden="true" />
                      {items.map((coll: any, index: number) => (
                        <div key={coll.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4">
                          <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-number text-xs text-signal-yellow">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <CollectionCard collection={coll} sequence={index + 1} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ContentRail variant="landscape">
                      {items.map((coll: any, index: number) => (
                        <div key={coll.id} className={getRailItemClass('landscape')}>
                          <CollectionCard collection={coll} sequence={index + 1} />
                        </div>
                      ))}
                    </ContentRail>
                  )}
                </section>
              );
            }

            if (section.section_key === 'character_spotlight') {
              const items = section.items || [];
              if (items.length === 0) return null;
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="All Characters"
                    actionTo="/characters"
                    number={sectionIndex + 1}
                  />
                  {section.layout_type === 'grid' ? (
                    <ContentGrid variant="character">
                      {items.map((ch: any) => (
                        <CharacterCard key={ch.id} character={ch} />
                      ))}
                    </ContentGrid>
                  ) : section.layout_type === 'timeline' ? (
                    <div className="relative space-y-4">
                      <div className="absolute bottom-4 left-4 top-4 w-0.5 bg-[#77736A]" aria-hidden="true" />
                      {items.map((ch: any, index: number) => (
                        <div key={ch.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4">
                          <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-mono-tabular text-xs text-signal-yellow">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div>
                            {ch.first_appearance_text && (
                              <p className="mb-2 font-mono-tabular text-xs text-text-secondary">
                                {ch.first_appearance_text}
                              </p>
                            )}
                            <CharacterCard character={ch} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-8">
                      <Link
                        to={`/characters/${items[0].slug}`}
                        className="bm-brutal-frame group overflow-hidden bg-secondary transition-colors hover:border-accent"
                      >
                        <div className="relative aspect-4/3 overflow-hidden bg-[#1C1E25]">
                          <Artwork
                            src={items[0].portrait_url}
                            alt={items[0].name}
                            title={items[0].name}
                            subtitle="Character spotlight"
                            variant="portrait"
                            className="transition-transform duration-300 group-hover:scale-[1.025]"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-canvas/90 to-transparent" />
                        </div>
                        <div className="space-y-3 border-t-2 border-[#77736A] p-4 sm:p-5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {items[0].first_appearance_text && (
                              <p className="font-mono-tabular text-xs text-signal-yellow">
                                First appearance · {items[0].first_appearance_text}
                              </p>
                            )}
                            {items[0].species && (
                              <p className="text-xs text-text-secondary">{items[0].species}</p>
                            )}
                          </div>
                          <h3 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                            {items[0].name}
                          </h3>
                          {items[0].biography && (
                            <p className="line-clamp-4 text-sm leading-relaxed text-text-secondary">
                              {items[0].biography}
                            </p>
                          )}
                          <span className="inline-flex items-center gap-2 text-xs font-semibold text-text-primary">
                            Character profile <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </span>
                        </div>
                      </Link>
                      {items.length > 1 && (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                          {items.slice(1).map((ch: any) => (
                            <CharacterCard key={ch.id} character={ch} />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            }

            if (section.section_key === 'cast_spotlight') {
              const items = section.items || [];
              if (items.length === 0) return null;
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="Cast & Crew"
                    actionTo="/cast"
                    number={sectionIndex + 1}
                  />
                  {section.layout_type === 'grid' ? (
                    <ContentGrid variant="cast">
                      {items.map((person: any) => (
                        <CastCard key={person.id} person={person} />
                      ))}
                    </ContentGrid>
                  ) : section.layout_type === 'timeline' ? (
                    <div className="relative space-y-4">
                      <div className="absolute bottom-4 left-4 top-4 w-0.5 bg-[#77736A]" aria-hidden="true" />
                      {items.map((person: any, index: number) => (
                        <div key={person.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4">
                          <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-number text-xs text-signal-yellow">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <CastCard person={person} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ContentRail variant="cast">
                      {items.map((person: any) => (
                        <div key={person.id} className={getRailItemClass('cast')}>
                          <CastCard person={person} />
                        </div>
                      ))}
                    </ContentRail>
                  )}
                </section>
              );
            }

            const items = section.items || [];
            if (items.length === 0) return null;
            const isFeaturedEditorial =
              section.section_key === 'featured_movies' ||
              section.section_key === 'featured_series' ||
              section.section_key === 'editors_picks';
            const actionTo =
              section.section_key === 'featured_series' ? '/series' : '/movies';

            const renderItem = (item: any) => {
              if (isFeaturedEditorial) {
                return <FeaturedCard item={item} />;
              }
              return item.item_type === 'series' ? (
                <SeriesCard series={item} />
              ) : item.item_type === 'character' ? (
                <CharacterCard character={item} />
              ) : item.item_type === 'collection' ? (
                <CollectionCard collection={item} />
              ) : (
                <MovieCard movie={item} />
              );
            };

            const railVariant = isFeaturedEditorial ? 'featured' : 'poster';

            return (
              <section key={section.id}>
                <SectionHeader
                  title={section.title}
                  subtitle={section.subtitle}
                  actionLabel="View All"
                  actionTo={actionTo}
                  number={sectionIndex + 1}
                />
                {section.layout_type === 'grid' ? (
                  <ContentGrid variant={isFeaturedEditorial ? 'featured' : 'poster'}>
                    {items.map((item: any) => (
                      <div key={item.id}>{renderItem(item)}</div>
                    ))}
                  </ContentGrid>
                ) : section.layout_type === 'timeline' ? (
                  <div className="relative space-y-4">
                    <div className="absolute bottom-4 left-4 top-4 w-0.5 bg-[#77736A]" aria-hidden="true" />
                    {items.map((item: any, index: number) => {
                      const date = item.timeline_year || item.release_date || item.first_air_date;
                      return (
                        <div key={item.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4">
                          <span className="relative z-10 inline-flex h-8 w-8 items-center justify-center border-2 border-signal-yellow bg-canvas font-number text-xs text-signal-yellow">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            {date && (
                              <p className="mb-2 font-mono-tabular text-xs text-text-secondary">
                                {typeof date === 'string' && date.includes('-') ? formatYear(date) : date}
                              </p>
                            )}
                            {renderItem(item)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <ContentRail variant={railVariant}>
                    {items.map((item: any) => (
                      <div key={item.id} className={getRailItemClass(railVariant)}>
                        {renderItem(item)}
                      </div>
                    ))}
                  </ContentRail>
                )}
              </section>
            );
          })}
      </div>
    </PageTransition>
  );
}
