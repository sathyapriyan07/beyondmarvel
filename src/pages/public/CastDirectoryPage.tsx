import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { CastCard, ContentGrid } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CastDirectoryPage() {
  usePageMeta(
    'Cast & Crew Directory',
    'Search actors, directors, writers, and producers of the Marvel Cinematic Universe.'
  );
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-cast', { q, department }],
    queryFn: () => publicApi.getCastList({ q, department }),
  });

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-6">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          Cast & Crew
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5">
          Actors, directors, writers, and producers with verified MCU filmographies.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search cast or crew..."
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
          label="All Departments"
          value={department}
          onChange={setDepartment}
          options={[
            { value: 'Acting', label: 'Acting' },
            { value: 'Directing', label: 'Directing' },
            { value: 'Production', label: 'Production' },
            { value: 'Writing', label: 'Writing' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton count={12} variant="poster" />
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : !data?.items?.length ? (
        <EmptyState
          title="No Cast or Crew Found"
          description="Try another name or department filter."
        />
      ) : (
        <ContentGrid variant="cast">
          {data.items.map((person: any) => (
            <CastCard key={person.id} person={person} />
          ))}
        </ContentGrid>
      )}
    </PageTransition>
  );
}
