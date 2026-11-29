export const PRINCIPAL_CAST_LIMIT = 15;
export const IMPORTANT_CREW_LIMIT = 20;

const CREW_JOB_PRIORITY: Record<string, number> = {
  director: 0,
  creator: 0,
  showrunner: 0,
  writer: 1,
  screenplay: 1,
  story: 1,
  'executive producer': 2,
  producer: 3,
  'director of photography': 4,
  cinematography: 4,
  editor: 5,
  'original music composer': 6,
  composer: 6,
  'production design': 7,
  characters: 8,
};

type CastCredit = { order?: number | null };
type CrewCredit = { id?: number | string | null; job?: string | null };

export function selectPrincipalCast<T extends CastCredit>(credits: readonly T[] | null | undefined): T[] {
  return (credits || [])
    .map((credit, index) => ({ credit, index }))
    .sort((a, b) => {
      const aOrder = Number.isFinite(a.credit.order) ? a.credit.order! : Number.MAX_SAFE_INTEGER;
      const bOrder = Number.isFinite(b.credit.order) ? b.credit.order! : Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder || a.index - b.index;
    })
    .slice(0, PRINCIPAL_CAST_LIMIT)
    .map(({ credit }) => credit);
}

export function selectImportantCrew<T extends CrewCredit>(credits: readonly T[] | null | undefined): T[] {
  const seen = new Set<string>();

  return (credits || [])
    .map((credit, index) => ({
      credit,
      index,
      job: credit.job?.trim().toLowerCase() || '',
    }))
    .map((entry) => ({ ...entry, priority: CREW_JOB_PRIORITY[entry.job] }))
    .filter((entry): entry is typeof entry & { priority: number } => entry.priority !== undefined)
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .filter(({ credit, job }) => {
      if (credit.id === null || credit.id === undefined) return true;
      const key = `${credit.id}:${job}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, IMPORTANT_CREW_LIMIT)
    .map(({ credit }) => credit);
}
