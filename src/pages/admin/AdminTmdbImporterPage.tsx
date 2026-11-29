import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DownloadCloud, Search } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS } from '../../components/ui/Primitives';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/ui/States';
import { IMPORTANT_CREW_LIMIT, PRINCIPAL_CAST_LIMIT } from '../../../shared/tmdb-credits';

const SELECTIVE_MOVIE_FIELDS = [
  { key: 'title', label: 'Title' },
  { key: 'original_title', label: 'Original Title' },
  { key: 'tagline', label: 'Tagline' },
  { key: 'overview', label: 'Overview' },
  { key: 'release_date', label: 'Release Date' },
  { key: 'runtime', label: 'Runtime' },
  { key: 'poster_url', label: 'Poster Artwork' },
  { key: 'backdrop_url', label: 'Backdrop Artwork' },
];

export function AdminTmdbImporterPage() {
  usePageMeta('Admin — TMDB Importer');
  const { token } = useAdminAuth();
  const qc = useQueryClient();

  const [type, setType] = useState<'movie' | 'tv' | 'person'>('movie');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedTmdbId, setSelectedTmdbId] = useState<number | null>(null);
  const [mode, setMode] = useState<'new' | 'update' | 'selective'>('new');
  const [fields, setFields] = useState<string[]>(SELECTIVE_MOVIE_FIELDS.map((f) => f.key));
  const [importCredits, setImportCredits] = useState(true);
  const [importVideos, setImportVideos] = useState(true);
  const [importSeasons, setImportSeasons] = useState(true);
  const [phaseId, setPhaseId] = useState('');
  const [sagaId, setSagaId] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [posterUrl, setPosterUrl] = useState('');
  const [backdropUrl, setBackdropUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const statusQuery = useQuery({ queryKey: ['admin-tmdb-status'], queryFn: () => adminApi.tmdbStatus(token!), enabled: Boolean(token) });
  const phasesQuery = useQuery({ queryKey: ['admin-phases'], queryFn: () => adminApi.getPhases(token!), enabled: Boolean(token) });
  const sagasQuery = useQuery({ queryKey: ['admin-sagas'], queryFn: () => adminApi.getSagas(token!), enabled: Boolean(token) });

  const searchQuery = useQuery({
    queryKey: ['admin-tmdb-search', type, submittedQuery],
    queryFn: () => adminApi.tmdbSearch(token!, type, submittedQuery),
    enabled: Boolean(token && submittedQuery && statusQuery.data?.configured),
  });

  const previewQuery = useQuery({
    queryKey: ['admin-tmdb-preview', type, selectedTmdbId],
    queryFn: () => adminApi.tmdbPreview(token!, type, selectedTmdbId!),
    enabled: Boolean(token && selectedTmdbId),
  });

  const importMut = useMutation({
    mutationFn: () =>
      adminApi.tmdbImport(token!, {
        type,
        tmdbId: selectedTmdbId,
        mode,
        fields: mode === 'selective' ? fields : undefined,
        importCredits,
        importVideos,
        importSeasons,
        phaseId: phaseId || null,
        sagaId: sagaId || null,
        status,
        posterUrl: posterUrl || null,
        backdropUrl: backdropUrl || null,
        logoUrl: logoUrl || null,
        profileUrl: profileUrl || null,
      }),
    onSuccess: (res) => {
      setFeedback({ text: `Successfully imported "${res.title}" (${mode} mode).` });
      qc.invalidateQueries({ queryKey: ['admin-tmdb-status'] });
      qc.invalidateQueries({ queryKey: ['admin-tmdb-search'] });
      qc.invalidateQueries({ queryKey: ['admin-tmdb-preview'] });
    },
    onError: (err: Error) => {
      setFeedback({ text: `Import failed: ${err.message}`, isError: true });
    },
  });

  const configured = statusQuery.data?.configured;
  const preview = previewQuery.data;

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">TMDB Importer</h1>
        <p className="text-sm text-text-secondary mt-1">
          Search TMDB movies, TV series, and people, inspect full metadata before importing, prevent duplicate TMDB IDs, and assign MCU phases.
        </p>
      </div>

      {statusQuery.data && !configured && (
        <div className="rounded-2xl bg-secondary ring-1 ring-inset ring-amber-500/35 p-5 space-y-1.5">
          <h2 className="text-sm font-semibold text-amber-300">TMDB API Key Required</h2>
          <p className="text-sm text-text-secondary">
            Add <code className="font-mono-tabular text-white">TMDB_API_KEY</code> (v3 API key or v4 read access token) to your server environment secrets to activate live TMDB search and import.
          </p>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm ring-1 ring-inset ${
            feedback.isError
              ? 'bg-accent/12 ring-accent/40 text-white'
              : 'bg-emerald-500/10 ring-emerald-500/30 text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSelectedTmdbId(null);
          setFeedback(null);
          setSubmittedQuery(query.trim());
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as 'movie' | 'tv' | 'person');
            setSelectedTmdbId(null);
            setSubmittedQuery('');
          }}
          className={`${CMS_INPUT_CLASS} sm:w-52`}
        >
          <option value="movie">Movies</option>
          <option value="tv">TV Series</option>
          <option value="person">People (Cast & Crew)</option>
        </select>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search TMDB (e.g. Thunderbolts, Daredevil, Florence Pugh)..."
            className={`${CMS_INPUT_CLASS} pl-10`}
          />
        </div>

        <Button type="submit" variant="accent" disabled={!configured || !query.trim()}>
          Search TMDB
        </Button>
      </form>

      {/* Search Results + Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Search Results</h2>
          {searchQuery.isLoading ? (
            <LoadingSkeleton count={4} variant="row" />
          ) : searchQuery.error ? (
            <ErrorState message={(searchQuery.error as Error).message} />
          ) : !(searchQuery.data?.results || []).length ? (
            <div className={`${CMS_PANEL_CLASS} p-6 text-sm text-text-secondary`}>
              {submittedQuery ? 'No results returned from TMDB.' : 'Enter a title or person name above to search TMDB.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {searchQuery.data.results.map((item: any) => {
                const isSelected = selectedTmdbId === item.tmdb_id;
                return (
                  <button
                    key={item.tmdb_id}
                    type="button"
                    onClick={() => {
                      setSelectedTmdbId(item.tmdb_id);
                      setMode(item.already_imported ? 'update' : 'new');
                      setPosterUrl('');
                      setBackdropUrl('');
                      setLogoUrl('');
                      setProfileUrl('');
                      setFeedback(null);
                    }}
                    className={`w-full text-left rounded-2xl p-3.5 flex items-start gap-3.5 transition-all cursor-pointer ring-1 ring-inset ${
                      isSelected
                        ? 'bg-elevated ring-accent'
                        : 'bg-secondary ring-white/10 hover:bg-elevated/70 hover:ring-white/20'
                    }`}
                  >
                    <div className="w-12 aspect-2/3 rounded-lg overflow-hidden bg-elevated ring-1 ring-inset ring-white/10 shrink-0">
                      <Artwork src={item.poster_url} alt={item.title} title={item.title} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                        <span className="text-[11px] font-mono-tabular text-text-muted shrink-0">
                          #{item.tmdb_id}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-xs text-text-secondary font-mono-tabular">
                          {item.release_date || item.known_for_department || '—'}
                        </span>
                        <Badge tone={item.already_imported ? 'success' : 'neutral'}>
                          {item.already_imported ? 'Already Imported' : 'New'}
                        </Badge>
                      </div>
                      {item.overview && <p className="text-xs text-text-muted mt-1.5 line-clamp-2">{item.overview}</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Preview & Selective Import Panel */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Import Preview & Controls</h2>
          {!selectedTmdbId ? (
            <EmptyState
              title="Select a Result"
              description="Choose a TMDB search result on the left to inspect metadata, principal credits, and import options."
            />
          ) : previewQuery.isLoading ? (
            <LoadingSkeleton count={3} variant="row" />
          ) : previewQuery.error ? (
            <ErrorState message={(previewQuery.error as Error).message} />
          ) : preview ? (
            <div className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-5`}>
              <div className="flex gap-4 items-start">
                <div className="w-20 aspect-2/3 rounded-xl overflow-hidden bg-elevated ring-1 ring-inset ring-white/10 shrink-0">
                  <Artwork src={preview.poster_url} alt={preview.title} title={preview.title} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono-tabular text-text-muted">TMDB #{preview.tmdb_id}</span>
                    <Badge tone={preview.already_imported ? 'success' : 'accent'}>
                      {preview.already_imported ? 'Existing Local Record' : 'New Record'}
                    </Badge>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white mt-1.5">{preview.title}</h3>
                  <p className="text-xs text-text-secondary font-mono-tabular mt-1">
                    {preview.release_date || 'Date TBA'}
                    {preview.runtime ? ` · ${preview.runtime}m` : ''}
                    {preview.type !== 'person' && typeof preview.principalCastCount === 'number'
                      ? ` · ${preview.principalCastCount} Principal Cast`
                      : ''}
                    {preview.type !== 'person' && typeof preview.importantCrewCount === 'number'
                      ? ` · ${preview.importantCrewCount} Key Crew`
                      : ''}
                    {preview.videosCount ? ` · ${preview.videosCount} Videos` : ''}
                  </p>
                </div>
              </div>

              {preview.overview && <p className="text-sm text-text-secondary leading-relaxed">{preview.overview}</p>}

              {type !== 'person' && (
                <div className="space-y-4 border-t border-white/10 pt-4">
                  <p className="text-xs font-semibold text-white">Select Display Artwork</p>
                  {[
                    { label: 'Poster', images: preview.posters || [], value: posterUrl, setValue: setPosterUrl },
                    { label: 'Backdrop', images: preview.backdrops || [], value: backdropUrl, setValue: setBackdropUrl },
                    { label: 'Logo', images: preview.logos || [], value: logoUrl, setValue: setLogoUrl },
                  ].map((gallery) => (
                    <div key={gallery.label} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-text-secondary">{gallery.label}</label>
                        {gallery.value && (
                          <button type="button" onClick={() => gallery.setValue('')} className="text-[11px] text-text-muted hover:text-white">
                            Use TMDB default
                          </button>
                        )}
                      </div>
                      {gallery.images.length ? (
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {gallery.images.slice(0, 18).map((image: any) => (
                            <button
                              key={`${gallery.label}-${image.file_path}`}
                              type="button"
                              onClick={() => gallery.setValue(image.url)}
                              className={`rounded-lg overflow-hidden bg-elevated ring-2 ring-inset transition-all ${
                                gallery.value === image.url ? 'ring-accent' : 'ring-white/10 hover:ring-white/30'
                              } ${gallery.label === 'Backdrop' ? 'aspect-video' : gallery.label === 'Logo' ? 'aspect-video' : 'aspect-2/3'}`}
                            >
                              <Artwork src={image.url} alt={`${gallery.label} option`} title={gallery.label} variant={gallery.label === 'Backdrop' ? 'backdrop' : 'poster'} />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-text-muted">No alternate TMDB {gallery.label.toLowerCase()} images found.</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {type === 'person' && (
                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">Select Display Profile Image</p>
                    {profileUrl && (
                      <button type="button" onClick={() => setProfileUrl('')} className="text-[11px] text-text-muted hover:text-white">
                        Use TMDB default
                      </button>
                    )}
                  </div>
                  {(preview.profiles || []).length ? (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {(preview.profiles || []).slice(0, 18).map((image: any) => (
                        <button
                          key={image.file_path}
                          type="button"
                          onClick={() => setProfileUrl(image.url)}
                          className={`aspect-2/3 rounded-lg overflow-hidden bg-elevated ring-2 ring-inset ${
                            profileUrl === image.url ? 'ring-accent' : 'ring-white/10 hover:ring-white/30'
                          }`}
                        >
                          <Artwork src={image.url} alt="Profile option" title={preview.title} variant="portrait" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted">No alternate TMDB profile images found.</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1.5">Import Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as any)}
                    className={CMS_INPUT_CLASS}
                  >
                    <option value="new" disabled={preview.already_imported}>New Import</option>
                    <option value="update">Update Existing</option>
                    {type === 'movie' && <option value="selective">Selective Field Sync</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1.5">Publish Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className={CMS_INPUT_CLASS}
                  >
                    <option value="published">Published Immediately</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>

                {type !== 'person' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1.5">Assign MCU Phase</label>
                      <select
                        value={phaseId}
                        onChange={(e) => setPhaseId(e.target.value)}
                        className={CMS_INPUT_CLASS}
                      >
                        <option value="">Unassigned</option>
                        {(phasesQuery.data?.items || []).map((p: any) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1.5">Assign Saga</label>
                      <select
                        value={sagaId}
                        onChange={(e) => setSagaId(e.target.value)}
                        className={CMS_INPUT_CLASS}
                      >
                        <option value="">Unassigned</option>
                        {(sagasQuery.data?.items || []).map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {mode === 'selective' && type === 'movie' && (
                <div className="space-y-2.5 border-t border-white/10 pt-4">
                  <p className="text-xs font-medium text-white">Select Fields to Overwrite</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {SELECTIVE_MOVIE_FIELDS.map((f) => (
                      <label key={f.key} className="flex items-center gap-2 text-xs text-text-secondary hover:text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fields.includes(f.key)}
                          onChange={(e) =>
                            setFields((prev) =>
                              e.target.checked ? [...prev, f.key] : prev.filter((k) => k !== f.key)
                            )
                          }
                          className="accent-accent"
                        />
                        {f.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {type !== 'person' && (
                <div className="flex flex-wrap gap-5 text-xs text-text-secondary pt-1">
                  <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                    <input type="checkbox" checked={importCredits} onChange={(e) => setImportCredits(e.target.checked)} className="accent-accent" />
                    Import Principal Cast & Key Crew
                  </label>
                  {type === 'movie' ? (
                    <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                      <input type="checkbox" checked={importVideos} onChange={(e) => setImportVideos(e.target.checked)} className="accent-accent" />
                      Import Trailers
                    </label>
                  ) : (
                    <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                      <input type="checkbox" checked={importSeasons} onChange={(e) => setImportSeasons(e.target.checked)} className="accent-accent" />
                      Import Seasons & Episodes
                    </label>
                  )}
                  <p className="basis-full text-xs text-text-muted">
                    Imports up to {PRINCIPAL_CAST_LIMIT} top-billed cast members and {IMPORTANT_CREW_LIMIT} key crew credits, prioritizing directors, writers, showrunners, and producers.
                  </p>
                </div>
              )}

              <Button
                variant="accent"
                disabled={importMut.isPending}
                onClick={() => importMut.mutate()}
                className="w-full"
              >
                <DownloadCloud className="w-4 h-4" />
                {importMut.isPending ? 'Importing from TMDB...' : 'Execute TMDB Import'}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

    </div>
  );
}
