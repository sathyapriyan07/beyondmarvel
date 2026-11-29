import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { PageTransition } from '../../components/ui/Primitives';

export function AboutPage() {
  usePageMeta(
    'About BeyondMarvel',
    'Learn how BeyondMarvel organizes the Marvel Cinematic Universe with curated timelines and TMDB metadata.'
  );
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: publicApi.getSettings,
  });

  return (
    <PageTransition className="max-w-3xl mx-auto px-4 sm:px-8 pt-28 pb-20 space-y-10">
      <div className="border-b border-white/10 pb-6">
        <p className="text-xs font-mono-tabular text-[#A1A1AA]">Encyclopedia Architecture</p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight mt-2">
          About BeyondMarvel
        </h1>
        <p className="text-base text-[#A1A1AA] mt-2">
          {settings?.site_tagline || 'Explore the Marvel Cinematic Universe.'}
        </p>
      </div>

      <div className="space-y-6 text-base text-[#D4D4D8] leading-relaxed">
        <p>
          BeyondMarvel is an interconnected discovery encyclopedia dedicated exclusively to the Marvel Cinematic Universe. Unlike generic movie databases, BeyondMarvel links theatrical films, streaming series, individual episodes, actors, characters, powers, affiliations, curated collections, and canonical timelines into one unified catalog.
        </p>
        <p>
          Core release metadata, cast credits, trailers, and official artwork can be imported and synchronized directly from The Movie Database (TMDB) API inside the private Admin CMS, while MCU-specific editorial details—including chronological placement, phase and saga assignments, character relationships, and curated collections—are governed independently with field-level override protection.
        </p>

        {settings?.continuity_policy && (
          <div className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-6">
            <p className="text-xs font-mono-tabular text-[#A1A1AA] mb-1.5">
              Active Continuity Policy
            </p>
            <p className="text-sm text-white leading-relaxed">{settings.continuity_policy}</p>
          </div>
        )}

        <div className="pt-4 flex flex-wrap gap-3">
          <Link
            to="/timeline"
            className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-white text-[#08090D] hover:bg-white/90 text-sm font-semibold transition-colors"
          >
            Explore MCU Timeline
          </Link>
          <Link
            to="/characters"
            className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:ring-white/25 hover:bg-[#181A20] text-sm font-medium text-white transition-all"
          >
            Browse Characters
          </Link>
        </div>
      </div>
    </PageTransition>
  );
}
