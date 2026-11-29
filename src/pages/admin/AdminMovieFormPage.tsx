import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Save } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import {
  Button,
  CMS_INPUT_CLASS,
  CMS_PANEL_CLASS,
  CMS_TEXTAREA_CLASS,
} from '../../components/ui/Primitives';
import { Artwork } from '../../components/ui/Artwork';

export function AdminMovieFormPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  usePageMeta(isNew ? 'New Movie' : 'Edit Movie');
  const { token } = useAdminAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const phasesQuery = useQuery({
    queryKey: ['admin-phases'],
    queryFn: () => adminApi.getPhases(token!),
    enabled: Boolean(token),
  });
  const sagasQuery = useQuery({
    queryKey: ['admin-sagas'],
    queryFn: () => adminApi.getSagas(token!),
    enabled: Boolean(token),
  });
  const movieQuery = useQuery({
    queryKey: ['admin-movie', id],
    queryFn: () => adminApi.getMovie(token!, id!),
    enabled: Boolean(token) && !isNew,
  });
  const [form, setForm] = useState({
    title: '',
    original_title: '',
    slug: '',
    tagline: '',
    overview: '',
    release_date: '',
    runtime: '',
    tmdb_id: '',
    poster_url: '',
    backdrop_url: '',
    custom_poster_url: '',
    custom_backdrop_url: '',
    custom_trailer_url: '',
    custom_logo_url: '',
    phase_id: '',
    saga_id: '',
    chronological_order: '',
    timeline_year: '',
    timeline_period: '',
    editorial_notes: '',
    is_featured: 0,
    status: 'draft',
  });
  const tmdbArtworkQuery = useQuery({
    queryKey: ['admin-movie-tmdb-artwork', form.tmdb_id],
    queryFn: () => adminApi.tmdbPreview(token!, 'movie', Number(form.tmdb_id)),
    enabled: Boolean(token && form.tmdb_id),
  });
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const m = movieQuery.data?.movie;
    if (m) {
      setForm({
        title: m.title || '',
        original_title: m.original_title || '',
        slug: m.slug || '',
        tagline: m.tagline || '',
        overview: m.overview || '',
        release_date: m.release_date || '',
        runtime: m.runtime ? String(m.runtime) : '',
        tmdb_id: m.tmdb_id ? String(m.tmdb_id) : '',
        poster_url: m.poster_url || '',
        backdrop_url: m.backdrop_url || '',
        custom_poster_url: m.custom_poster_url || '',
        custom_backdrop_url: m.custom_backdrop_url || '',
        custom_trailer_url: m.custom_trailer_url || '',
        custom_logo_url: m.custom_logo_url || '',
        phase_id: m.phase_id || '',
        saga_id: m.saga_id || '',
        chronological_order: m.chronological_order ? String(m.chronological_order) : '',
        timeline_year: m.timeline_year || '',
        timeline_period: m.timeline_period || '',
        editorial_notes: m.editorial_notes || '',
        is_featured: m.is_featured || 0,
        status: m.status || 'draft',
      });
      setDirty(false);
    }
  }, [movieQuery.data]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        runtime: form.runtime ? Number(form.runtime) : null,
        tmdb_id: form.tmdb_id ? Number(form.tmdb_id) : null,
        chronological_order: form.chronological_order ? Number(form.chronological_order) : null,
        phase_id: form.phase_id || null,
        saga_id: form.saga_id || null,
        poster_url: form.poster_url || null,
        backdrop_url: form.backdrop_url || null,
        custom_poster_url: form.custom_poster_url || null,
        custom_backdrop_url: form.custom_backdrop_url || null,
        custom_trailer_url: form.custom_trailer_url || null,
      };
      if (isNew) return adminApi.createMovie(token!, payload);
      return adminApi.updateMovie(token!, id!, payload);
    },
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['admin-movies'] });
      setDirty(false);
      if (isNew && res?.id) {
        navigate(`/admin/movies/${res.id}`, { replace: true });
      } else {
        setMessage('Movie saved successfully. Modified TMDB fields are protected as admin overrides.');
      }
    },
    onError: (err: any) => setError(err.message || 'Failed to save movie'),
  });

  const overrides = movieQuery.data?.overrides || [];
  const previewPoster = form.custom_poster_url || form.poster_url;
  const previewBackdrop = form.custom_backdrop_url || form.backdrop_url;

  return (
    <div className="max-w-4xl space-y-6 pb-20">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <Link
            to="/admin/movies"
            className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Movies
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {isNew ? 'Create New Movie' : `Edit: ${form.title}`}
          </h1>
        </div>
        {!isNew && form.slug && (
          <Link
            to={`/movies/${form.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-white"
          >
            View Public Page <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {message && (
        <div className="rounded-xl ring-1 ring-inset ring-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl ring-1 ring-inset ring-accent/45 bg-accent/10 px-4 py-3 text-sm text-white">
          {error}
        </div>
      )}

      {overrides.length > 0 && (
        <div className="rounded-2xl ring-1 ring-inset ring-amber-400/25 bg-secondary p-4">
          <p className="text-xs font-semibold text-amber-300">
            Active Field Overrides Protected From TMDB Sync
          </p>
          <p className="text-xs text-text-secondary mt-1">
            Overridden fields: {overrides.map((o: any) => o.field_name).join(', ')}
          </p>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          setMessage('');
          saveMut.mutate();
        }}
        className="space-y-6"
      >
        <div className={CMS_PANEL_CLASS + ' space-y-4'}>
          <h2 className="text-sm font-semibold text-white">Core Film Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                className={CMS_INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Public Slug</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => updateField('slug', e.target.value)}
                placeholder="auto-generated-from-title"
                className={CMS_INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">
                Release Date (YYYY-MM-DD)
              </label>
              <input
                type="text"
                value={form.release_date}
                onChange={(e) => updateField('release_date', e.target.value)}
                className={CMS_INPUT_CLASS + ' font-mono-tabular'}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Runtime (minutes)</label>
              <input
                type="number"
                value={form.runtime}
                onChange={(e) => updateField('runtime', e.target.value)}
                className={CMS_INPUT_CLASS + ' font-mono-tabular'}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => updateField('tagline', e.target.value)}
              className={CMS_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Overview</label>
            <textarea
              rows={4}
              value={form.overview}
              onChange={(e) => updateField('overview', e.target.value)}
              className={CMS_TEXTAREA_CLASS}
            />
          </div>
        </div>

        <div className={CMS_PANEL_CLASS + ' space-y-4'}>
          <h2 className="text-sm font-semibold text-white">Artwork Overrides & Preview</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs text-text-secondary">Custom Poster URL Override</label>
              <input
                type="text"
                value={form.custom_poster_url}
                onChange={(e) => updateField('custom_poster_url', e.target.value)}
                placeholder="/uploads/... or https://..."
                className={CMS_INPUT_CLASS}
              />
              {tmdbArtworkQuery.data?.posters?.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {tmdbArtworkQuery.data.posters.slice(0, 8).map((image: any) => (
                    <button type="button" key={image.file_path} onClick={() => updateField('custom_poster_url', image.url)} className={`aspect-2/3 rounded-lg overflow-hidden ring-2 ring-inset ${form.custom_poster_url === image.url ? 'ring-accent' : 'ring-white/10'}`}>
                      <Artwork src={image.url} alt="Poster option" title={form.title} />
                    </button>
                  ))}
                </div>
              )}
              {previewPoster && (
                <div className="w-24 aspect-2/3 rounded-xl overflow-hidden bg-elevated ring-1 ring-inset ring-white/10">
                  <Artwork src={previewPoster} alt="Poster preview" title={form.title} />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className="block text-xs text-text-secondary">Custom Backdrop URL Override</label>
              <input
                type="text"
                value={form.custom_backdrop_url}
                onChange={(e) => updateField('custom_backdrop_url', e.target.value)}
                placeholder="/uploads/... or https://..."
                className={CMS_INPUT_CLASS}
              />
              {tmdbArtworkQuery.data?.backdrops?.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {tmdbArtworkQuery.data.backdrops.slice(0, 6).map((image: any) => (
                    <button type="button" key={image.file_path} onClick={() => updateField('custom_backdrop_url', image.url)} className={`aspect-video rounded-lg overflow-hidden ring-2 ring-inset ${form.custom_backdrop_url === image.url ? 'ring-accent' : 'ring-white/10'}`}>
                      <Artwork src={image.url} alt="Backdrop option" title={form.title} variant="backdrop" />
                    </button>
                  ))}
                </div>
              )}
              {previewBackdrop && (
                <div className="w-44 aspect-video rounded-xl overflow-hidden bg-elevated ring-1 ring-inset ring-white/10">
                  <Artwork
                    src={previewBackdrop}
                    alt="Backdrop preview"
                    title={form.title}
                    variant="backdrop"
                  />
                </div>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="block text-xs text-text-secondary">Custom Logo URL Override</label>
              <input
                type="text"
                value={form.custom_logo_url}
                onChange={(e) => updateField('custom_logo_url', e.target.value)}
                placeholder="/uploads/... or https://..."
                className={CMS_INPUT_CLASS}
              />
              {tmdbArtworkQuery.data?.logos?.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-1">
                  {tmdbArtworkQuery.data.logos.slice(0, 16).map((image: any) => (
                    <button
                      type="button"
                      key={image.file_path}
                      onClick={() => updateField('custom_logo_url', image.url)}
                      className={`aspect-video rounded-lg overflow-hidden bg-elevated ring-2 ring-inset ${
                        form.custom_logo_url === image.url ? 'ring-accent' : 'ring-white/10'
                      }`}
                    >
                      <Artwork src={image.url} alt="Logo option" title={form.title} variant="banner" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="block text-xs text-text-secondary">Custom Trailer URL (YouTube)</label>
              <input
                type="url"
                value={form.custom_trailer_url}
                onChange={(e) => updateField('custom_trailer_url', e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className={CMS_INPUT_CLASS}
              />
              <p className="text-xs text-[#71717A]">
                Autoplays muted in the movie hero instead of the backdrop image.
              </p>
            </div>
          </div>
        </div>

        <div className={CMS_PANEL_CLASS + ' space-y-4'}>
          <h2 className="text-sm font-semibold text-white">Chronology, Phase & Publishing</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">MCU Phase</label>
              <select
                value={form.phase_id}
                onChange={(e) => updateField('phase_id', e.target.value)}
                className={CMS_INPUT_CLASS}
              >
                <option value="">Unassigned</option>
                {(phasesQuery.data?.items || []).map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Saga</label>
              <select
                value={form.saga_id}
                onChange={(e) => updateField('saga_id', e.target.value)}
                className={CMS_INPUT_CLASS}
              >
                <option value="">Unassigned</option>
                {(sagasQuery.data?.items || []).map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Chronological Sequence</label>
              <input
                type="number"
                value={form.chronological_order}
                onChange={(e) => updateField('chronological_order', e.target.value)}
                className={CMS_INPUT_CLASS + ' font-mono-tabular'}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">
                In-Universe Timeline Year
              </label>
              <input
                type="text"
                value={form.timeline_year}
                onChange={(e) => updateField('timeline_year', e.target.value)}
                placeholder="e.g. 2023"
                className={CMS_INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Editorial Notes</label>
            <textarea
              rows={2}
              value={form.editorial_notes}
              onChange={(e) => updateField('editorial_notes', e.target.value)}
              className={CMS_TEXTAREA_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-2">
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">Publication Status</label>
              <select
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
                className={CMS_INPUT_CLASS}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1.5">TMDB ID</label>
              <input
                type="number"
                value={form.tmdb_id}
                onChange={(e) => updateField('tmdb_id', e.target.value)}
                className={CMS_INPUT_CLASS + ' font-mono-tabular'}
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-white pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.is_featured)}
                onChange={(e) => updateField('is_featured', e.target.checked ? 1 : 0)}
              />
              Featured on Homepage
            </label>
          </div>
        </div>

        <div className="sticky bottom-4 z-20 rounded-2xl ring-1 ring-inset ring-white/12 bg-secondary/95 backdrop-blur-xl px-5 py-3.5 flex items-center justify-between gap-4 shadow-2xl">
          <span className="text-xs text-text-secondary">
            {dirty ? 'Unsaved changes pending' : 'All changes saved'}
          </span>
          <Button type="submit" variant="danger" disabled={saveMut.isPending}>
            <Save className="w-4 h-4" /> {saveMut.isPending ? 'Saving...' : 'Save Movie'}
          </Button>
        </div>
      </form>
    </div>
  );
}
