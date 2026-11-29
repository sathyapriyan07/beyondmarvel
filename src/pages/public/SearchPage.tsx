import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { Button, PageTransition } from '../../components/ui/Primitives';
import {
  CastCard,
  CharacterCard,
  CollectionCard,
  ContentGrid,
  MovieCard,
  SectionHeader,
  SeriesCard,
} from '../../components/cards/ContentCards';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';

export function SearchPage() {
  usePageMeta(
    'Search the MCU',
    'Search across Marvel Cinematic Universe movies, series, characters, cast, collections, and phases.'
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = searchParams.get('q') || '';
  const [input, setInput] = useState(initial);

  const activeQuery = searchParams.get('q') || '';
  const { data, isLoading } = useQuery({
    queryKey: ['public-search-page', activeQuery],
    queryFn: () => publicApi.search(activeQuery),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(input.trim() ? { q: input.trim() } : {});
  };

  const totalMatches =
    (data?.movies?.length || 0) +
    (data?.series?.length || 0) +
    (data?.characters?.length || 0) +
    (data?.cast?.length || 0) +
    (data?.collections?.length || 0) +
    (data?.phases?.length || 0);

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20 space-y-12">
      <div className="border-b border-white/10 pb-8">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          Search Archive
        </h1>
        <form onSubmit={handleSubmit} className="mt-5 flex gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search movies, series, characters, actors, collections, phases..."
              className="w-full h-11 pl-10 pr-9 rounded-xl border border-white/10 bg-[#101116] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-white/30"
            />
            {input && (
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setSearchParams({});
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <Button type="submit" size="md">
            Search
          </Button>
        </form>
      </div>

      {!activeQuery ? (
        <div className="space-y-4">
          <p className="text-xs font-medium text-[#71717A]">Popular MCU Searches</p>
          <div className="flex flex-wrap gap-2">
            {(
              data?.popularSearches || [
                'Avengers: Endgame',
                'WandaVision',
                'Loki',
                'Stephen Strange',
              ]
            ).map((term: string) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setInput(term);
                  setSearchParams({ q: term });
                }}
                className="px-4 py-2 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:ring-white/25 hover:bg-[#181A20] text-sm text-white transition-all cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      ) : isLoading ? (
        <LoadingSkeleton count={6} variant="poster" />
      ) : totalMatches === 0 ? (
        <EmptyState
          title="No Results Found"
          description={`No published records matched "${activeQuery}".`}
        />
      ) : (
        <div className="space-y-14">
          {data.movies?.length > 0 && (
            <section>
              <SectionHeader title={`Movies (${data.movies.length})`} />
              <ContentGrid variant="poster">
                {data.movies.map((m: any) => (
                  <MovieCard key={m.id} movie={m} />
                ))}
              </ContentGrid>
            </section>
          )}
          {data.series?.length > 0 && (
            <section>
              <SectionHeader title={`Series (${data.series.length})`} />
              <ContentGrid variant="poster">
                {data.series.map((s: any) => (
                  <SeriesCard key={s.id} series={s} />
                ))}
              </ContentGrid>
            </section>
          )}
          {data.characters?.length > 0 && (
            <section>
              <SectionHeader title={`Characters (${data.characters.length})`} />
              <ContentGrid variant="character">
                {data.characters.map((c: any) => (
                  <CharacterCard key={c.id} character={c} />
                ))}
              </ContentGrid>
            </section>
          )}
          {data.cast?.length > 0 && (
            <section>
              <SectionHeader title={`Cast & Crew (${data.cast.length})`} />
              <ContentGrid variant="cast">
                {data.cast.map((p: any) => (
                  <CastCard key={p.id} person={p} />
                ))}
              </ContentGrid>
            </section>
          )}
          {data.collections?.length > 0 && (
            <section>
              <SectionHeader title={`Collections (${data.collections.length})`} />
              <ContentGrid variant="landscape">
                {data.collections.map((c: any) => (
                  <CollectionCard key={c.id} collection={c} />
                ))}
              </ContentGrid>
            </section>
          )}
          {data.phases?.length > 0 && (
            <section>
              <SectionHeader title={`Phases (${data.phases.length})`} />
              <div className="flex flex-wrap gap-3">
                {data.phases.map((p: any) => (
                  <Link
                    key={p.id}
                    to={`/phases/${p.slug}`}
                    className="px-4 py-2.5 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:ring-white/25 hover:bg-[#181A20] text-sm font-medium text-white transition-all"
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageTransition>
  );
}
