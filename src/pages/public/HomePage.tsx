import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Clock, Film, Layers, Shield, Tv, Users } from 'lucide-react';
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

  if (isLoading) {
    return (
      <div className="space-y-14 pb-16">
        <LoadingSkeleton variant="hero" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-12">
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
    <PageTransition className="pb-16">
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

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-14 sm:space-y-16 pt-12">
        {!hasContent && (
          <div className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 p-10 text-center max-w-2xl mx-auto">
            <h2 className="font-display text-2xl font-semibold text-white">No Published Catalog Yet</h2>
            <p className="text-sm text-[#A1A1AA] mt-2">
              Your database starts clean. Import titles from TMDB or publish movies, series, phases, and timelines in the Admin CMS.
            </p>
          </div>
        )}

        {sections
          .filter((s: any) => s.section_key !== 'hero_spotlight')
          .map((section: any) => {
            if (section.section_key === 'explore_mcu') {
              const hubs = [
                { to: '/movies', label: 'Movies', desc: 'Theatrical film archive', icon: Film },
                { to: '/series', label: 'Series', desc: 'Seasons & episode guides', icon: Tv },
                { to: '/characters', label: 'Characters', desc: 'Powers & affiliations', icon: Shield },
                { to: '/timeline', label: 'Timeline', desc: 'Chronological & release', icon: Clock },
                { to: '/collections', label: 'Collections', desc: 'Curated sagas & arcs', icon: Layers },
                { to: '/cast', label: 'Cast & Crew', desc: 'Actors & filmographies', icon: Users },
              ];
              return (
                <section key={section.id}>
                  <SectionHeader title={section.title} subtitle={section.subtitle} />
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
                    {hubs.map((hub) => {
                      const Icon = hub.icon;
                      return (
                        <Link
                          key={hub.to}
                          to={hub.to}
                          className="group rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:bg-[#181A20] hover:ring-white/25 hover:scale-[1.02] p-4 transition-all duration-200"
                        >
                          <Icon className="w-5 h-5 text-[#A1A1AA] group-hover:text-white transition-colors" />
                          <h3 className="text-sm font-semibold text-white mt-3">{hub.label}</h3>
                          <p className="text-xs text-[#71717A] mt-0.5 line-clamp-1">{hub.desc}</p>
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
              return (
                <section key={section.id}>
                  <SectionHeader
                    title={section.title}
                    subtitle={section.subtitle}
                    actionLabel="Full Timeline"
                    actionTo="/timeline"
                  />
                  <ContentRail variant="landscape">
                    {items.map((item: any) => {
                      const link =
                        item.item_type === 'movie'
                          ? `/movies/${item.slug}`
                          : item.item_type === 'series'
                          ? `/series/${item.slug}`
                          : `/series/${item.series_slug}/season/${item.season_number}`;
                      return (
                        <Link key={item.id} to={link} className={getRailItemClass('landscape') + ' group block'}>
                          <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.025] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
                            <Artwork
                              src={item.poster_url}
                              alt={item.title}
                              title={item.title}
                              subtitle={`#${String(item.sequence_number).padStart(2, '0')} · ${item.timeline_year || 'MCU'}`}
                              variant="backdrop"
                              className="transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                          </div>
                          <div className="mt-2.5 px-0.5 space-y-0.5">
                            <h3 className="text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
                              {item.title}
                            </h3>
                            <p className="text-xs font-mono-tabular text-[#A1A1AA] truncate">
                              #{String(item.sequence_number).padStart(2, '0')} · {item.timeline_year || 'MCU'}
                              {item.phase_name ? ` · ${item.phase_name}` : ''}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </ContentRail>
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
                  />
                  <ContentRail variant="landscape">
                    {items.map((phase: any) => (
                      <div key={phase.id} className={getRailItemClass('landscape')}>
                        <PhaseCard phase={phase} />
                      </div>
                    ))}
                  </ContentRail>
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
                  />
                  <ContentGrid variant="landscape">
                    {items.map((coll: any) => (
                      <CollectionCard key={coll.id} collection={coll} />
                    ))}
                  </ContentGrid>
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
                  />
                  <ContentRail variant="character">
                    {items.slice(0, 10).map((ch: any) => (
                      <div key={ch.id} className={getRailItemClass('character')}>
                        <CharacterCard character={ch} />
                      </div>
                    ))}
                  </ContentRail>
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
                  />
                  <ContentRail variant="cast">
                    {items.slice(0, 10).map((person: any) => (
                      <div key={person.id} className={getRailItemClass('cast')}>
                        <CastCard person={person} />
                      </div>
                    ))}
                  </ContentRail>
                </section>
              );
            }

            const items = section.items || [];
            if (items.length === 0) return null;
            const isFeaturedEditorial =
              section.section_key === 'featured_movies' || section.section_key === 'editors_picks';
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
                />
                {section.layout_type === 'grid' ? (
                  <ContentGrid variant={isFeaturedEditorial ? 'featured' : 'poster'}>
                    {items.map((item: any) => (
                      <div key={item.id}>{renderItem(item)}</div>
                    ))}
                  </ContentGrid>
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
