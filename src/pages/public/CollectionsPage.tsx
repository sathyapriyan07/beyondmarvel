import { useQuery } from '@tanstack/react-query';
import { publicApi } from '../../lib/api';
import { usePageMeta } from '../../lib/utils';
import { PageTransition } from '../../components/ui/Primitives';
import { CollectionCard, ContentGrid } from '../../components/cards/ContentCards';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function CollectionsPage() {
  usePageMeta('MCU Collections', 'Curated sagas, hero trilogies, and thematic MCU collections.');
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-collections'],
    queryFn: publicApi.getCollections,
  });

  return (
    <PageTransition className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-24 pb-20">
      <div className="border-b border-white/10 pb-6 mb-8">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          MCU Collections
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5">
          Curated sagas, character arcs, and thematic viewing sequences.
        </p>
      </div>

      {isLoading ? (
        <LoadingSkeleton count={8} variant="landscape" />
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : !data?.items?.length ? (
        <EmptyState
          title="No Collections Yet"
          description="Create and publish MCU collections in the Admin CMS."
        />
      ) : (
        <ContentGrid variant="landscape">
          {data.items.map((coll: any) => (
            <CollectionCard key={coll.id} collection={coll} />
          ))}
        </ContentGrid>
      )}
    </PageTransition>
  );
}
