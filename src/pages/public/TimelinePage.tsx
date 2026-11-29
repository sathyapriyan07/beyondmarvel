import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { FilterDropdown, PageTransition } from '../../components/ui/Primitives';
import { TimelineEntry } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function TimelinePage() {
  usePageMeta(
    'MCU Timeline Engine',
    'Explore the Marvel Cinematic Universe in Chronological, Theatrical Release, Disney+, and Admin-Curated timeline orders.'
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get('mode') || '');
  const [phaseFilter, setPhaseFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const timelinesQuery = useQuery({ queryKey: ['timelines-list'], queryFn: publicApi.getTimelines });
  const phasesQuery = useQuery({ queryKey: ['phases'], queryFn: publicApi.getPhases });

  const timelines = timelinesQuery.data?.items || [];

  useEffect(() => {
    if (!selectedSlug && timelines.length > 0) {
      setSelectedSlug(timelines[0].slug);
    }
  }, [timelines, selectedSlug]);

  const activeSlug = selectedSlug || timelines[0]?.slug || '';

  const detailQuery = useQuery({
    queryKey: ['timeline-detail', activeSlug, phaseFilter, typeFilter],
    queryFn: () => publicApi.getTimeline(activeSlug, { phase: phaseFilter, type: typeFilter }),
    enabled: Boolean(activeSlug),
  });

  const timeline = detailQuery.data?.timeline;
  const items = detailQuery.data?.items || [];
  const phases = phasesQuery.data?.items || [];

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-8">
        <p className="text-xs font-mono-tabular text-[#A1A1AA]">
          Canonical & Release Viewing Sequences
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white mt-1.5">
          MCU Timeline
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5 max-w-2xl">
          Switch between canonical chronological placement, theatrical release order, Disney+ watch order, and curated sequences.
        </p>
      </div>

      {/* Mode Selector */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-6">
        {timelines.map((tl: any) => (
          <button
            key={tl.id}
            type="button"
            onClick={() => {
              setSelectedSlug(tl.slug);
              setSearchParams({ mode: tl.slug });
            }}
            className={`h-9 px-4 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSlug === tl.slug
                ? 'bg-white text-[#08090D]'
                : 'bg-[#101116] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
            }`}
          >
            {tl.title}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-10">
        <FilterDropdown
          label="All Phases"
          value={phaseFilter}
          onChange={setPhaseFilter}
          options={phases.map((p: any) => ({ value: p.slug, label: p.name }))}
        />

        <FilterDropdown
          label="All Formats"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'movie', label: 'Movies Only' },
            { value: 'series', label: 'Series Only' },
            { value: 'episode', label: 'Individual Episodes Only' },
          ]}
        />

        {timeline?.description && (
          <p className="text-sm text-[#71717A] lg:ml-auto">{timeline.description}</p>
        )}
      </div>

      {detailQuery.isLoading ? (
        <LoadingSkeleton count={6} variant="row" />
      ) : detailQuery.error ? (
        <ErrorState
          message={(detailQuery.error as Error).message}
          onRetry={() => detailQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Timeline Entries Match"
          description="Clear the phase or format filter, or add entries to this timeline in the Admin CMS."
        />
      ) : (
        <div className="relative space-y-5">
          <div
            className="hidden md:block absolute left-[23px] top-6 bottom-6 w-px bg-white/10"
            aria-hidden="true"
          />
          {items.map((item: any) => (
            <TimelineEntry key={item.id} item={item} />
          ))}
        </div>
      )}
    </PageTransition>
  );
}
