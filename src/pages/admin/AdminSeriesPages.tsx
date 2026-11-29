import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { formatYear, usePageMeta } from '../../lib/utils';
import {
  Badge,
  Button,
  CMS_INPUT_CLASS,
  CMS_PANEL_CLASS,
  CMS_TEXTAREA_CLASS,
} from '../../components/ui/Primitives';
import { ConfirmationDialog, EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { Artwork } from '../../components/ui/Artwork';

export function AdminSeriesListPage() {
  usePageMeta('Admin — Series');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-series'],
    queryFn: () => adminApi.getSeries(token!),
    enabled: Boolean(token),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteSeries(token!, id),
    onSuccess: () => {
      setDeleteId(null);
      qc.invalidateQueries({ queryKey: ['admin-series'] });
    },
  });

  const items = data?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Series Manager
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Manage MCU television series, seasons, and episodes.
          </p>
        </div>
        <Link
          to="/admin/series/new"
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-accent hover:bg-[#CF1D22] text-xs font-semibold text-white transition-colors"
        >
          <Plus className="w-4 h-4" /> New Series
        </Link>
      </div>

      {isLoading ? (
        <LoadingSkeleton count={4} variant="row" />
      ) : items.length === 0 ? (
        <EmptyState title="No Series Found" description="Create or import an MCU series via TMDB." />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-secondary">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-text-muted">
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium">First Aired</th>
                <th className="py-3 px-4 font-medium">Seasons / Ep</th>
                <th className="py-3 px-4 font-medium">Phase</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {items.map((s: any) => (
                <tr key={s.id} className="hover:bg-elevated/70 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-white">
                    <Link to={`/admin/series/${s.id}`} className="hover:text-text-secondary">
                      {s.title}
                    </Link>
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-text-secondary">
                    {formatYear(s.first_air_date)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-text-secondary">
                    {s.number_of_seasons}S · {s.number_of_episodes}E
                  </td>
                  <td className="py-2.5 px-4 text-text-secondary">{s.phase_name || 'Unassigned'}</td>
                  <td className="py-2.5 px-4">
                    <Badge variant={s.status === 'published' ? 'success' : 'warning'}>
                      {s.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-3">
                    <Link
                      to={`/admin/series/${s.id}`}
                      className="text-xs font-medium text-text-secondary hover:text-white"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteId(s.id)}
                      className="text-text-muted hover:text-accent cursor-pointer"
                      aria-label={`Archive ${s.title}`}
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteId)}
        title="Archive Series"
        description="Removes the series from public pages."
        confirmLabel="Archive"
        destructive
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />
    </div>
  );
}

export function AdminSeriesFormPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  usePageMeta(isNew ? 'New Series' : 'Edit Series');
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
  const seriesQuery = useQuery({
    queryKey: ['admin-series-one', id],
    queryFn: () => adminApi.getSeriesOne(token!, id!),
    enabled: Boolean(token) && !isNew,
  });

  const [form, setForm] = useState({
    title: '',
    overview: '',
    first_air_date: '',
    series_status: 'Ended',
    tmdb_id: '',
    phase_id: '',
    saga_id: '',
    poster_url: '',
    backdrop_url: '',
    custom_poster_url: '',
    custom_backdrop_url: '',
    custom_trailer_url: '',
    custom_logo_url: '',
    timeline_year: '',
    status: 'draft',
    is_featured: 0,
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const s = seriesQuery.data?.series;
    if (s) {
      setForm({
        title: s.title || '',
        overview: s.overview || '',
        first_air_date: s.first_air_date || '',
        series_status: s.series_status || 'Ended',
        tmdb_id: s.tmdb_id ? String(s.tmdb_id) : '',
        phase_id: s.phase_id || '',
        saga_id: s.saga_id || '',
        poster_url: s.poster_url || '',
        backdrop_url: s.backdrop_url || '',
        custom_poster_url: s.custom_poster_url || '',
        custom_backdrop_url: s.custom_backdrop_url || '',
        custom_trailer_url: s.custom_trailer_url || '',
        custom_logo_url: s.custom_logo_url || '',
        timeline_year: s.timeline_year || '',
        status: s.status || 'draft',
        is_featured: s.is_featured || 0,
      });
    }
  }, [seriesQuery.data]);

  const tmdbArtworkQuery = useQuery({
    queryKey: ['admin-series-tmdb-artwork', form.tmdb_id],
    queryFn: () => adminApi.tmdbPreview(token!, 'tv', Number(form.tmdb_id)),
    enabled: Boolean(token && form.tmdb_id),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      isNew
        ? adminApi.createSeries(token!, {
            ...form,
            phase_id: form.phase_id || null,
            saga_id: form.saga_id || null,
            custom_trailer_url: form.custom_trailer_url || null,
          })
        : adminApi.updateSeries(token!, id!, {
            ...form,
            phase_id: form.phase_id || null,
            saga_id: form.saga_id || null,
            custom_trailer_url: form.custom_trailer_url || null,
          }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['admin-series'] });
      if (isNew && res?.id) navigate(`/admin/series/${res.id}`, { replace: true });
      else setMsg('Series updated.');
    },
    onError: (err: Error) => setError(err.message || 'Failed to save series'),
  });

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to="/admin/series"
          className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-white mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Series
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {isNew ? 'Create Series' : `Edit: ${form.title}`}
        </h1>
      </div>

      {msg && (
        <div className="rounded-xl ring-1 ring-inset ring-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl ring-1 ring-inset ring-accent/45 bg-accent/10 px-4 py-2.5 text-sm text-white">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          setMsg('');
          saveMut.mutate();
        }}
        className={CMS_PANEL_CLASS + ' space-y-5'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">First Air Date</label>
            <input
              type="text"
              value={form.first_air_date}
              onChange={(e) => setForm({ ...form, first_air_date: e.target.value })}
              className={CMS_INPUT_CLASS + ' font-mono-tabular'}
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Phase</label>
            <select
              value={form.phase_id}
              onChange={(e) => setForm({ ...form, phase_id: e.target.value })}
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
              onChange={(e) => setForm({ ...form, saga_id: e.target.value })}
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
            <label className="block text-xs text-text-secondary mb-1.5">Custom Poster Override</label>
            <input
              type="text"
              value={form.custom_poster_url}
              onChange={(e) => setForm({ ...form, custom_poster_url: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            {tmdbArtworkQuery.data?.posters?.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-2">
                {tmdbArtworkQuery.data.posters.slice(0, 8).map((image: any) => (
                  <button type="button" key={image.file_path} onClick={() => setForm({ ...form, custom_poster_url: image.url })} className={`aspect-2/3 rounded-lg overflow-hidden ring-2 ring-inset ${form.custom_poster_url === image.url ? 'ring-accent' : 'ring-white/10'}`}>
                    <Artwork src={image.url} alt="Poster option" title={form.title} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Custom Backdrop Override</label>
            <input type="text" value={form.custom_backdrop_url} onChange={(e) => setForm({ ...form, custom_backdrop_url: e.target.value })} className={CMS_INPUT_CLASS} />
            {tmdbArtworkQuery.data?.backdrops?.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-2">
                {tmdbArtworkQuery.data.backdrops.slice(0, 6).map((image: any) => (
                  <button type="button" key={image.file_path} onClick={() => setForm({ ...form, custom_backdrop_url: image.url })} className={`aspect-video rounded-lg overflow-hidden ring-2 ring-inset ${form.custom_backdrop_url === image.url ? 'ring-accent' : 'ring-white/10'}`}>
                    <Artwork src={image.url} alt="Backdrop option" title={form.title} variant="backdrop" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1.5">Custom Logo Override</label>
            <input type="text" value={form.custom_logo_url} onChange={(e) => setForm({ ...form, custom_logo_url: e.target.value })} className={CMS_INPUT_CLASS} />
            {tmdbArtworkQuery.data?.logos?.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-2">
                {tmdbArtworkQuery.data.logos.slice(0, 8).map((image: any) => (
                  <button type="button" key={image.file_path} onClick={() => setForm({ ...form, custom_logo_url: image.url })} className={`aspect-video rounded-lg overflow-hidden ring-2 ring-inset ${form.custom_logo_url === image.url ? 'ring-accent' : 'ring-white/10'}`}>
                    <Artwork src={image.url} alt="Logo option" title={form.title} variant="banner" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-text-secondary mb-1.5">Custom Trailer URL (YouTube)</label>
            <input
              type="url"
              value={form.custom_trailer_url}
              onChange={(e) => setForm({ ...form, custom_trailer_url: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..."
              className={CMS_INPUT_CLASS}
            />
            <p className="text-xs text-text-muted mt-1.5">
              Autoplays muted in the series hero instead of the backdrop image.
            </p>
          </div>
        </div>
        <div>
          <label className="block text-xs text-text-secondary mb-1.5">Overview</label>
          <textarea
            rows={4}
            value={form.overview}
            onChange={(e) => setForm({ ...form, overview: e.target.value })}
            className={CMS_TEXTAREA_CLASS}
          />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.is_featured)}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked ? 1 : 0 })}
            />
            Featured Series
          </label>
          <Button type="submit" variant="danger" disabled={saveMut.isPending}>
            <Save className="w-4 h-4" /> Save Series
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AdminSeasonsPage() {
  usePageMeta('Admin — Seasons');
  const { token } = useAdminAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-seasons'],
    queryFn: () => adminApi.getSeasons(token!),
    enabled: Boolean(token),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white border-b border-white/10 pb-5 tracking-tight">
        Seasons Manager
      </h1>
      {isLoading ? (
        <LoadingSkeleton count={4} variant="row" />
      ) : (data?.items || []).length === 0 ? (
        <EmptyState title="No Seasons Found" description="Import MCU series via TMDB to populate seasons." />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-secondary">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-text-muted">
                <th className="py-3 px-4 font-medium">Series</th>
                <th className="py-3 px-4 font-medium">Season</th>
                <th className="py-3 px-4 font-medium">Air Date</th>
                <th className="py-3 px-4 font-medium">Episodes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(data?.items || []).map((sn: any) => (
                <tr key={sn.id} className="hover:bg-elevated/70 transition-colors">
                  <td className="py-2.5 px-4 text-white font-medium">{sn.series_title}</td>
                  <td className="py-2.5 px-4 text-[#D4D4D8]">{sn.name}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-text-secondary">
                    {sn.air_date || '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-white">{sn.episode_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminEpisodesPage() {
  usePageMeta('Admin — Episodes');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-episodes'],
    queryFn: () => adminApi.getEpisodes(token!),
    enabled: Boolean(token),
  });

  const saveMut = useMutation({
    mutationFn: () => adminApi.updateEpisode(token!, editing.id, editing),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['admin-episodes'] });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white border-b border-white/10 pb-5 tracking-tight">
        Episodes Manager
      </h1>
      {editing && (
        <div className="rounded-2xl ring-1 ring-inset ring-white/15 bg-secondary p-5 space-y-4">
          <p className="text-sm font-semibold text-white">
            Edit Episode: {editing.series_title} S{editing.season_number}E{editing.episode_number}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={editing.name || ''}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="Episode Title"
              className={CMS_INPUT_CLASS}
            />
            <input
              type="text"
              value={editing.timeline_year || ''}
              onChange={(e) => setEditing({ ...editing, timeline_year: e.target.value })}
              placeholder="Timeline Year"
              className={CMS_INPUT_CLASS}
            />
            <input
              type="text"
              value={editing.timeline_period || ''}
              onChange={(e) => setEditing({ ...editing, timeline_period: e.target.value })}
              placeholder="Timeline Period"
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={() => saveMut.mutate()}>
              Save Episode
            </Button>
          </div>
        </div>
      )}
      {isLoading ? (
        <LoadingSkeleton count={5} variant="row" />
      ) : (data?.items || []).length === 0 ? (
        <EmptyState title="No Episodes Found" description="Import MCU series via TMDB to populate episodes." />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-secondary">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-text-muted">
                <th className="py-3 px-4 font-medium">Series</th>
                <th className="py-3 px-4 font-medium">Code</th>
                <th className="py-3 px-4 font-medium">Episode Title</th>
                <th className="py-3 px-4 font-medium">Timeline Year / Period</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(data?.items || []).map((ep: any) => (
                <tr key={ep.id} className="hover:bg-elevated/70 transition-colors">
                  <td className="py-2.5 px-4 text-white font-medium">{ep.series_title}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-text-secondary">
                    S{ep.season_number}E{ep.episode_number}
                  </td>
                  <td className="py-2.5 px-4 text-white">{ep.name}</td>
                  <td className="py-2.5 px-4 text-text-secondary">
                    {ep.timeline_year || '—'} {ep.timeline_period ? `· ${ep.timeline_period}` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(ep)}
                      className="text-xs font-medium text-text-secondary hover:text-white cursor-pointer"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
