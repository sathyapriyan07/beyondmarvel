import { useQuery } from '@tanstack/react-query';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { PageTransition } from '../../components/ui/Primitives';
import { ContentGrid, PhaseCard } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function PhasesPage() {
  usePageMeta('MCU Phases & Sagas', 'Explore every Saga and Phase of the Marvel Cinematic Universe.');
  const sagasQuery = useQuery({ queryKey: ['sagas'], queryFn: publicApi.getSagas });
  const phasesQuery = useQuery({ queryKey: ['phases'], queryFn: publicApi.getPhases });

  const sagas = sagasQuery.data?.items || [];
  const phases = phasesQuery.data?.items || [];

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20 space-y-14">
      <div className="border-b border-white/10 pb-6">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          MCU Sagas & Phases
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5">
          Explore the Infinity Saga, Multiverse Saga, and every phase managed within BeyondMarvel.
        </p>
      </div>

      {phasesQuery.isLoading ? (
        <LoadingSkeleton count={6} variant="landscape" />
      ) : phasesQuery.error ? (
        <ErrorState
          message={(phasesQuery.error as Error).message}
          onRetry={() => phasesQuery.refetch()}
        />
      ) : sagas.length === 0 ? (
        <EmptyState
          title="No Sagas or Phases Found"
          description="Create and publish sagas and phases in the Admin CMS."
        />
      ) : (
        <div className="space-y-14">
          {sagas.map((saga: any) => {
            const sagaPhases = phases.filter((p: any) => p.saga_id === saga.id);
            return (
              <section key={saga.id} className="space-y-5">
                <div className="border-b border-white/10 pb-4">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                    {saga.name}
                  </h2>
                  {saga.description && (
                    <p className="text-sm text-[#A1A1AA] mt-1 max-w-3xl">{saga.description}</p>
                  )}
                </div>
                <ContentGrid variant="landscape">
                  {sagaPhases.map((phase: any) => (
                    <PhaseCard key={phase.id} phase={phase} />
                  ))}
                </ContentGrid>
              </section>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
}
