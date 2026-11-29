import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { formatRuntime, formatYear, usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { PageTransition } from '../../components/ui/Primitives';
import {
  CollectionCard,
  ContentGrid,
  DetailHero,
  SectionHeader,
} from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CollectionDetailPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-collection', slug],
    queryFn: () => publicApi.getCollection(slug),
    enabled: Boolean(slug),
  });

  const collection = data?.collection;
  usePageMeta(
    collection?.title || 'Collection',
    collection?.description || 'MCU Collection on BeyondMarvel.'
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

  if (error || !collection) {
    return (
      <div className="pt-28 px-4">
        <ErrorState
          message={(error as Error)?.message || 'Collection not found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const items = (data.items || []).filter((it: any) => it.movie_title || it.series_title);

  return (
    <PageTransition className="pb-20">
      <DetailHero
        backdrop={collection.banner_url || collection.poster_url}
        kicker={`MCU Collection · ${items.length} ${items.length === 1 ? 'Title' : 'Titles'}`}
        title={collection.title}
        overview={collection.description}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-12 space-y-14">
        <section>
          <SectionHeader title="Curated Viewing Order" />
          {items.length === 0 ? (
            <EmptyState
              title="No Titles Assigned Yet"
              description="Admins can assign movies and series to this collection in the Admin CMS."
            />
          ) : (
            <ContentGrid variant="poster">
              {items.map((it: any, index: number) => {
                const isMovie = it.item_type === 'movie';
                const title = isMovie ? it.movie_title : it.series_title;
                const itemSlug = isMovie ? it.movie_slug : it.series_slug;
                const poster = isMovie ? it.movie_poster : it.series_poster;
                const date = isMovie ? it.movie_release_date : it.series_air_date;
                const to = isMovie ? `/movies/${itemSlug}` : `/series/${itemSlug}`;

                return (
                  <Link key={it.id} to={to} className="group block">
                    <div className="relative aspect-[2/3] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.03] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
                      <Artwork
                        src={poster}
                        alt={title}
                        title={title}
                        subtitle={`#${index + 1} · ${isMovie ? 'Movie' : 'Series'}`}
                        className="transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                    </div>
                    <div className="mt-2.5 px-0.5 space-y-0.5">
                      <p className="text-[11px] font-mono-tabular text-[#A1A1AA]">
                        #{String(index + 1).padStart(2, '0')} · {isMovie ? 'Film' : 'Series'}
                      </p>
                      <h3 className="text-sm sm:text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
                        {title}
                      </h3>
                      <p className="text-xs text-[#71717A] font-mono-tabular truncate">
                        {formatYear(date)}
                        {it.movie_runtime ? ` · ${formatRuntime(it.movie_runtime)}` : ''}
                        {it.note ? ` · ${it.note}` : ''}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </ContentGrid>
          )}
        </section>

        {data.related?.length > 0 && (
          <section>
            <SectionHeader title="More MCU Collections" actionLabel="All Collections" actionTo="/collections" />
            <ContentGrid variant="landscape">
              {data.related.map((c: any) => (
                <CollectionCard key={c.id} collection={c} />
              ))}
            </ContentGrid>
          </section>
        )}
      </div>
    </PageTransition>
  );
}
