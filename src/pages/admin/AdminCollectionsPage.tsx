import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import {
  Badge,
  Button,
  CMS_INPUT_CLASS,
  CMS_PANEL_CLASS,
  CMS_TEXTAREA_CLASS,
} from '../../components/ui/Primitives';

export function AdminCollectionsListPage() {
  usePageMeta('Admin — Collections');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-collections'],
    queryFn: () => adminApi.getCollections(token!),
    enabled: Boolean(token),
  });

  const createMut = useMutation({
    mutationFn: () =>
      adminApi.createCollection(token!, { title, description, status: 'published' }),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['admin-collections'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteCollection(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-collections'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white border-b border-white/10 pb-5 tracking-tight">
        Collections Manager
      </h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className={CMS_PANEL_CLASS + ' grid grid-cols-1 sm:grid-cols-3 gap-3'}
      >
        <input
          type="text"
          required
          placeholder="New Collection Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={CMS_INPUT_CLASS}
        />
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={CMS_INPUT_CLASS}
        />
        <Button type="submit" variant="danger">
          <Plus className="w-4 h-4" /> Create Collection
        </Button>
      </form>

      <div className="divide-y divide-white/8 rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
        {(data?.items || []).map((c: any) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Link
                to={`/admin/collections/${c.id}`}
                className="text-base font-semibold text-white hover:text-[#A1A1AA]"
              >
                {c.title}
              </Link>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-mono-tabular text-[#A1A1AA]">
                  {c.item_count} titles
                </span>
                <Badge variant={c.status === 'published' ? 'success' : 'neutral'}>
                  {c.status}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={`/admin/collections/${c.id}`}
                className="text-xs font-medium text-[#A1A1AA] hover:text-white"
              >
                Manage Titles
              </Link>
              <button
                type="button"
                onClick={() => deleteMut.mutate(c.id)}
                className="text-[#71717A] hover:text-[#E62429] cursor-pointer"
                aria-label={`Delete ${c.title}`}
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

export function AdminCollectionDetailPage() {
  const { id = '' } = useParams();
  usePageMeta('Edit Collection');
  const { token } = useAdminAuth();
  const qc = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin-collection', id],
    queryFn: () => adminApi.getCollection(token!, id),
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

  const [form, setForm] = useState({
    title: '',
    description: '',
    banner_url: '',
    poster_url: '',
    is_featured: 0,
    status: 'published',
  });
  const [items, setItems] = useState<any[]>([]);
  const [addType, setAddType] = useState<'movie' | 'series'>('movie');
  const [addId, setAddId] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    const c = detailQuery.data?.collection;
    if (c) {
      setForm({
        title: c.title || '',
        description: c.description || '',
        banner_url: c.banner_url || '',
        poster_url: c.poster_url || '',
        is_featured: c.is_featured || 0,
        status: c.status || 'published',
      });
      setItems(detailQuery.data?.items || []);
    }
  }, [detailQuery.data]);

  const saveMut = useMutation({
    mutationFn: () => adminApi.updateCollection(token!, id, { ...form, items }),
    onSuccess: () => {
      setSavedMsg('Collection order and metadata saved.');
      qc.invalidateQueries({ queryKey: ['admin-collection', id] });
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

  const addItem = () => {
    if (!addId) return;
    const source = addType === 'movie' ? moviesQuery.data?.items : seriesQuery.data?.items;
    const found = source?.find((x: any) => x.id === addId);
    if (!found) return;
    setItems([
      ...items,
      { id: `new-${Date.now()}`, item_type: addType, item_id: addId, title: found.title },
    ]);
    setAddId('');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to="/admin/collections"
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-white mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Collections
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Edit Collection: {form.title}
        </h1>
      </div>

      {savedMsg && (
        <div className="rounded-xl ring-1 ring-inset ring-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
          {savedMsg}
        </div>
      )}

      <div className={CMS_PANEL_CLASS + ' space-y-5'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Title"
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
          <input
            type="text"
            value={form.banner_url}
            onChange={(e) => setForm({ ...form, banner_url: e.target.value })}
            placeholder="Banner URL"
            className={CMS_INPUT_CLASS}
          />
          <input
            type="text"
            value={form.poster_url}
            onChange={(e) => setForm({ ...form, poster_url: e.target.value })}
            placeholder="Poster URL"
            className={CMS_INPUT_CLASS}
          />
        </div>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Description"
          className={CMS_TEXTAREA_CLASS}
        />

        <div className="pt-4 border-t border-white/10 space-y-3">
          <p className="text-sm font-semibold text-white">Collection Items & Custom Order</p>
          <div className="flex flex-wrap gap-2">
            <select
              value={addType}
              onChange={(e) => {
                setAddType(e.target.value as any);
                setAddId('');
              }}
              className={CMS_INPUT_CLASS + ' sm:w-32'}
            >
              <option value="movie">Movie</option>
              <option value="series">Series</option>
            </select>
            <select
              value={addId}
              onChange={(e) => setAddId(e.target.value)}
              className={CMS_INPUT_CLASS + ' flex-1'}
            >
              <option value="">Select title to add...</option>
              {(addType === 'movie' ? moviesQuery.data?.items : seriesQuery.data?.items)?.map(
                (t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                )
              )}
            </select>
            <Button variant="primary" onClick={addItem}>
              Add
            </Button>
          </div>

          <div className="divide-y divide-white/8 rounded-xl ring-1 ring-inset ring-white/10 bg-[#181A20]">
            {items.map((it, idx) => (
              <div
                key={`${it.id}-${idx}`}
                className="p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono-tabular text-[#A1A1AA]">#{idx + 1}</span>
                  <span className="text-sm text-white truncate">{it.title}</span>
                  <span className="text-xs text-[#71717A]">{it.item_type}</span>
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
        </div>

        <div className="flex justify-end pt-3">
          <Button variant="danger" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            <Save className="w-4 h-4" /> Save Collection
          </Button>
        </div>
      </div>
    </div>
  );
}
