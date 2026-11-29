import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS } from '../../components/ui/Primitives';

export function AdminTimelinesListPage() {
  usePageMeta('Admin — Timelines');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [timelineType, setTimelineType] = useState('custom');
  const [description, setDescription] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-timelines'],
    queryFn: () => adminApi.getTimelines(token!),
    enabled: Boolean(token),
  });

  const createMut = useMutation({
    mutationFn: () =>
      adminApi.createTimeline(token!, {
        title,
        timeline_type: timelineType,
        description,
        status: 'published',
      }),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['admin-timelines'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteTimeline(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-timelines'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white border-b border-white/10 pb-5 tracking-tight">
        MCU Timeline Engine CMS
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className={CMS_PANEL_CLASS + ' grid grid-cols-1 sm:grid-cols-4 gap-3'}
      >
        <input
          type="text"
          required
          placeholder="Timeline Name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={CMS_INPUT_CLASS}
        />
        <select
          value={timelineType}
          onChange={(e) => setTimelineType(e.target.value)}
          className={CMS_INPUT_CLASS}
        >
          <option value="chronological">Chronological</option>
          <option value="release">Theatrical Release</option>
          <option value="disney_plus">Disney+ Order</option>
          <option value="custom">Custom Curated</option>
        </select>
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={CMS_INPUT_CLASS}
        />
        <Button type="submit" variant="danger">
          <Plus className="w-4 h-4" /> Create Timeline
        </Button>
      </form>

      <div className="divide-y divide-white/8 rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
        {(data?.items || []).map((tl: any) => (
          <div key={tl.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Link
                to={`/admin/timelines/${tl.id}`}
                className="text-base font-semibold text-white hover:text-[#A1A1AA]"
              >
                {tl.title}
              </Link>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-mono-tabular text-[#A1A1AA]">
                  {tl.timeline_type} · {tl.item_count} entries
                </span>
                <Badge variant={tl.status === 'published' ? 'success' : 'neutral'}>
                  {tl.status}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={`/admin/timelines/${tl.id}`}
                className="text-xs font-medium text-[#A1A1AA] hover:text-white"
              >
                Edit Sequence
              </Link>
              <button
                type="button"
                onClick={() => deleteMut.mutate(tl.id)}
                className="text-[#71717A] hover:text-[#E62429] cursor-pointer"
                aria-label={`Delete ${tl.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminTimelineDetailPage() {
  const { id = '' } = useParams();
  usePageMeta('Edit Timeline Sequence');
  const { token } = useAdminAuth();
  const qc = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin-timeline', id],
    queryFn: () => adminApi.getTimeline(token!, id),
    enabled: Boolean(token),
  });
  const moviesQuery = useQuery({
    queryKey: ['admin-movies-min'],
    queryFn: () => adminApi.getMovies(token!),
    enabled: Boolean(token),
  });
  const seriesQuery = useQuery({
    queryKey: ['admin-series-min'],
    queryFn: () => adminApi.getSeries(token!),
    enabled: Boolean(token),
  });
  const episodesQuery = useQuery({
    queryKey: ['admin-episodes-min'],
    queryFn: () => adminApi.getEpisodes(token!),
    enabled: Boolean(token),
  });
  const phasesQuery = useQuery({
    queryKey: ['admin-phases'],
    queryFn: () => adminApi.getPhases(token!),
    enabled: Boolean(token),
  });

  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'published',
    is_default: 0,
  });
  const [items, setItems] = useState<any[]>([]);
  const [addType, setAddType] = useState<'movie' | 'series' | 'episode'>('movie');
  const [addTargetId, setAddTargetId] = useState('');
  const [addYear, setAddYear] = useState('');
  const [addPeriod, setAddPeriod] = useState('');
  const [addPhaseId, setAddPhaseId] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    const tl = detailQuery.data?.timeline;
    if (tl) {
      setForm({
        title: tl.title || '',
        description: tl.description || '',
        status: tl.status || 'published',
        is_default: tl.is_default || 0,
      });
      setItems(detailQuery.data?.items || []);
    }
  }, [detailQuery.data]);

  const saveMut = useMutation({
    mutationFn: () => adminApi.updateTimeline(token!, id, { ...form, items }),
    onSuccess: () => {
      setSavedMsg('Timeline sequence saved.');
      qc.invalidateQueries({ queryKey: ['admin-timeline', id] });
    },
  });

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setItems(copy);
  };

  const addEntry = () => {
    if (!addTargetId) return;
    let title = '';
    if (addType === 'movie')
      title = moviesQuery.data?.items?.find((m: any) => m.id === addTargetId)?.title || 'Movie';
    else if (addType === 'series')
      title = seriesQuery.data?.items?.find((s: any) => s.id === addTargetId)?.title || 'Series';
    else {
      const ep = episodesQuery.data?.items?.find((e: any) => e.id === addTargetId);
      title = ep
        ? `${ep.series_title} S${ep.season_number}E${ep.episode_number}: ${ep.name}`
        : 'Episode';
    }
    setItems([
      ...items,
      {
        id: `new-${Date.now()}`,
        item_type: addType,
        target_id: addTargetId,
        title,
        timeline_year: addYear || null,
        timeline_period: addPeriod || null,
        phase_id: addPhaseId || null,
        admin_notes: addNotes || null,
      },
    ]);
    setAddTargetId('');
    setAddYear('');
    setAddPeriod('');
    setAddNotes('');
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link
          to="/admin/timelines"
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-white mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Timelines
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Timeline Builder: {form.title}
        </h1>
      </div>

      {savedMsg && (
        <div className="rounded-xl ring-1 ring-inset ring-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
          {savedMsg}
        </div>
      )}

      <div className={CMS_PANEL_CLASS + ' space-y-5'}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Timeline Title"
            className={CMS_INPUT_CLASS}
          />
          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Description"
            className={CMS_INPUT_CLASS}
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className={CMS_INPUT_CLASS}
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-3">
          <p className="text-sm font-semibold text-white">
            Add Movie, Series, or Individual Episode
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <select
              value={addType}
              onChange={(e) => {
                setAddType(e.target.value as any);
                setAddTargetId('');
              }}
              className={CMS_INPUT_CLASS}
            >
              <option value="movie">Movie</option>
              <option value="series">Series</option>
              <option value="episode">Episode</option>
            </select>
            <select
              value={addTargetId}
              onChange={(e) => setAddTargetId(e.target.value)}
              className={CMS_INPUT_CLASS + ' sm:col-span-2'}
            >
              <option value="">Select entry...</option>
              {addType === 'movie' &&
                (moviesQuery.data?.items || []).map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              {addType === 'series' &&
                (seriesQuery.data?.items || []).map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              {addType === 'episode' &&
                (episodesQuery.data?.items || []).map((ep: any) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.series_title} S{ep.season_number}E{ep.episode_number}: {ep.name}
                  </option>
                ))}
            </select>
            <input
              type="text"
              placeholder="Year (e.g. 2023)"
              value={addYear}
              onChange={(e) => setAddYear(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
            <input
              type="text"
              placeholder="Period"
              value={addPeriod}
              onChange={(e) => setAddPeriod(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
            <select
              value={addPhaseId}
              onChange={(e) => setAddPhaseId(e.target.value)}
              className={CMS_INPUT_CLASS}
            >
              <option value="">Phase...</option>
              {(phasesQuery.data?.items || []).map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Admin timeline note (optional)"
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
              className={CMS_INPUT_CLASS + ' flex-1'}
            />
            <Button variant="primary" onClick={addEntry}>
              Add to Sequence
            </Button>
          </div>
        </div>

        <div className="divide-y divide-white/8 rounded-xl ring-1 ring-inset ring-white/10 bg-[#181A20]">
          {items.map((it, idx) => (
            <div key={`${it.id}-${idx}`} className="p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  <span className="font-mono-tabular text-[#A1A1AA] mr-2">#{idx + 1}</span>
                  {it.title}
                </p>
                <p className="text-xs text-[#71717A] truncate">
                  {it.item_type} {it.timeline_year ? `· ${it.timeline_year}` : ''}{' '}
                  {it.timeline_period ? `· ${it.timeline_period}` : ''}{' '}
                  {it.admin_notes ? `· ${it.admin_notes}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  className="p-1 text-[#A1A1AA] hover:text-[#E62429] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Button variant="danger" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            <Save className="w-4 h-4" /> Save & Publish Timeline
          </Button>
        </div>
      </div>
    </div>
  );
}
