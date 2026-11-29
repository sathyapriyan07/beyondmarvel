import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { Button, FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { CharacterCard, ContentGrid } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CharactersPage() {
  usePageMeta(
    'MCU Characters Encyclopedia',
    'Explore heroes, gods, sorcerers, villains, and factions of the Marvel Cinematic Universe.'
  );
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('featured');

  const catsQuery = useQuery({ queryKey: ['char-categories'], queryFn: publicApi.getCategories });
  const charsQuery = useQuery({
    queryKey: ['public-characters', { q, category, sort }],
    queryFn: () => publicApi.getCharacters({ q, category, sort }),
  });

  const categories = catsQuery.data?.items || [];
  const items = charsQuery.data?.items || [];

  const resetFilters = () => {
    setQ('');
    setCategory('');
  };

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-6">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          MCU Characters
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5">
          Explore aliases, species, powers, affiliations, portrayals, and appearances across films and series.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search character or alias..."
            className="w-full h-10 pl-10 pr-9 rounded-xl border border-white/10 bg-[#101116] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-white/30"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <FilterDropdown
          label="Sort"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'featured', label: 'Featured First' },
            { value: 'alpha', label: 'Alphabetical (A–Z)' },
          ]}
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-8">
        <button
          type="button"
          onClick={() => setCategory('')}
          className={`h-8 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            !category
              ? 'bg-white text-[#08090D]'
              : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat: any) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.slug)}
            className={`h-8 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === cat.slug
                ? 'bg-white text-[#08090D]'
                : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {charsQuery.isLoading ? (
        <LoadingSkeleton count={12} variant="poster" />
      ) : charsQuery.error ? (
        <ErrorState
          message={(charsQuery.error as Error).message}
          onRetry={() => charsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Characters Match"
          description="Try selecting another category or create new character entries in the Admin CMS."
          action={<Button onClick={resetFilters}>Clear Filters</Button>}
        />
      ) : (
        <ContentGrid variant="character">
          {items.map((ch: any) => (
            <CharacterCard key={ch.id} character={ch} />
          ))}
        </ContentGrid>
      )}
    </PageTransition>
  );
}
