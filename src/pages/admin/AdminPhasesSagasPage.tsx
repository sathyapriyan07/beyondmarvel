import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { uploadAdminImage } from '../../lib/adminMedia';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import {
  Badge,
  Button,
  CMS_INPUT_CLASS,
  CMS_PANEL_CLASS,
  CMS_TEXTAREA_CLASS,
} from '../../components/ui/Primitives';
import { LoadingSkeleton } from '../../components/ui/States';

export function AdminPhasesPage() {
  usePageMeta('Admin — Phases');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any>(null);
  const [creating, setCreating] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerUploadError, setBannerUploadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [form, setForm] = useState({
    name: '',
    saga_id: '',
    phase_number: 1,
    sort_order: 1,
    description: '',
    banner_url: '',
    status: 'published',
  });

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

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? adminApi.updatePhase(token!, editing.id, editing)
        : adminApi.createPhase(token!, form),
    onSuccess: () => {
      setSaveError('');
      setEditing(null);
      setCreating(false);
      setForm({
        name: '',
        saga_id: '',
        phase_number: 1,
        sort_order: 1,
        description: '',
        banner_url: '',
        status: 'published',
      });
      qc.invalidateQueries({ queryKey: ['admin-phases'] });
    },
    onError: (err: Error) => setSaveError(err.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deletePhase(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-phases'] }),
  });

  const active = editing || (creating ? form : null);
  const setActive = (next: any) => (editing ? setEditing(next) : setForm(next));
  const sagas = sagasQuery.data?.items || [];
  const handleBannerUpload = async (file: File | null) => {
    if (!file) return;
    setBannerUploadError('');
    setBannerUploading(true);
    try {
      const bannerUrl = await uploadAdminImage(token!, file, active?.name || file.name, 'banner');
      if (editing) setEditing((current: any) => ({ ...current, banner_url: bannerUrl }));
      else setForm((current) => ({ ...current, banner_url: bannerUrl }));
    } catch (err) {
      setBannerUploadError(err instanceof Error ? err.message : 'Banner upload failed.');
    } finally {
      setBannerUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            MCU Phases
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Organize theatrical and series phases within each MCU Saga.
          </p>
        </div>
        <Button
          variant="danger"
          size="sm"
          disabled={bannerUploading}
          onClick={() => {
            setEditing(null);
            setCreating(true);
            setSaveError('');
            setBannerUploadError('');
          }}
        >
          <Plus className="w-4 h-4" /> New Phase
        </Button>
      </div>

      {active && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className={CMS_PANEL_CLASS + ' space-y-4'}
        >
          <h2 className="text-base font-semibold text-white">
            {editing ? `Edit ${editing.name}` : 'Create MCU Phase'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Phase Name (e.g. Phase 7)"
              value={active.name || ''}
              onChange={(e) => setActive({ ...active, name: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            <select
              value={active.saga_id || ''}
              onChange={(e) => setActive({ ...active, saga_id: e.target.value || null })}
              className={CMS_INPUT_CLASS}
            >
              <option value="">No Saga Assigned</option>
              {sagas.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Phase Number"
              value={active.phase_number ?? 1}
              onChange={(e) => setActive({ ...active, phase_number: Number(e.target.value) })}
              className={CMS_INPUT_CLASS + ' font-mono-tabular'}
            />
            <select
              value={active.status || 'published'}
              onChange={(e) => setActive({ ...active, status: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[#A1A1AA]">Upload Phase Banner</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={bannerUploading}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.target.value = '';
                void handleBannerUpload(file);
              }}
              className="text-xs text-[#A1A1AA] file:mr-3 file:h-9 file:px-3.5 file:border-2 file:border-[#77736A] file:bg-[#111111] file:text-[#F2EEE2] file:font-medium file:cursor-pointer"
            />
            <p className="text-[11px] text-[#71717A]">
              {bannerUploading ? 'Uploading banner...' : 'PNG, JPEG, or WebP · up to 5 MB'}
            </p>
            {bannerUploadError && (
              <p className="text-xs text-[#FF8585]" role="alert">{bannerUploadError}</p>
            )}
            <label className="block text-xs text-[#A1A1AA]">Or enter Banner Image URL</label>
            <input
              type="text"
              placeholder="Banner Image URL (optional)"
              value={active.banner_url || ''}
              onChange={(e) => setActive({ ...active, banner_url: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            {active.banner_url && (
              <img src={active.banner_url} alt={`${active.name} banner preview`} className="w-full max-w-xl aspect-16/7 object-cover border-2 border-[#77736A]" />
            )}
          </div>
          <textarea
            rows={2}
            placeholder="Phase description"
            value={active.description || ''}
            onChange={(e) => setActive({ ...active, description: e.target.value })}
            className={CMS_TEXTAREA_CLASS}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={bannerUploading}
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="danger" disabled={saveMut.isPending || bannerUploading}>
              {saveMut.isPending ? 'Saving...' : 'Save Phase'}
            </Button>
          </div>
        </form>
      )}
      {saveError && <p className="text-sm text-[#FF8585]" role="alert">{saveError}</p>}

      {phasesQuery.isLoading ? (
        <LoadingSkeleton count={4} variant="row" />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#71717A]">
                <th className="py-3 px-4 font-medium">#</th>
                <th className="py-3 px-4 font-medium">Phase</th>
                <th className="py-3 px-4 font-medium">Saga</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(phasesQuery.data?.items || []).map((p: any) => (
                <tr key={p.id} className="hover:bg-[#181A20]/70 transition-colors">
                  <td className="py-2.5 px-4 font-mono-tabular text-[#A1A1AA]">{p.phase_number}</td>
                  <td className="py-2.5 px-4 font-medium text-white">{p.name}</td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{p.saga_name || '—'}</td>
                  <td className="py-2.5 px-4">
                    <Badge variant={p.status === 'published' ? 'success' : 'neutral'}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setEditing(p);
                        setSaveError('');
                        setBannerUploadError('');
                      }}
                      disabled={bannerUploading}
                      className="text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMut.mutate(p.id)}
                      disabled={bannerUploading}
                      className="text-[#71717A] hover:text-accent cursor-pointer"
                      aria-label={`Delete ${p.name}`}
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
    </div>
  );
}

export function AdminSagasPage() {
  usePageMeta('Admin — Sagas');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', sort_order: 1, status: 'published' });

  const sagasQuery = useQuery({
    queryKey: ['admin-sagas'],
    queryFn: () => adminApi.getSagas(token!),
    enabled: Boolean(token),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      editing ? adminApi.updateSaga(token!, editing.id, editing) : adminApi.createSaga(token!, form),
    onSuccess: () => {
      setEditing(null);
      setCreating(false);
      setForm({ name: '', description: '', sort_order: 1, status: 'published' });
      qc.invalidateQueries({ queryKey: ['admin-sagas'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteSaga(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sagas'] }),
  });

  const active = editing || (creating ? form : null);
  const setActive = (next: any) => (editing ? setEditing(next) : setForm(next));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            MCU Sagas
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Manage overarching sagas grouping phases and films.
          </p>
        </div>
        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            setEditing(null);
            setCreating(true);
          }}
        >
          <Plus className="w-4 h-4" /> New Saga
        </Button>
      </div>

      {active && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className={CMS_PANEL_CLASS + ' space-y-4'}
        >
          <h2 className="text-base font-semibold text-white">
            {editing ? `Edit ${editing.name}` : 'Create MCU Saga'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Saga Name"
              value={active.name || ''}
              onChange={(e) => setActive({ ...active, name: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            <input
              type="number"
              placeholder="Sort Order"
              value={active.sort_order ?? 1}
              onChange={(e) => setActive({ ...active, sort_order: Number(e.target.value) })}
              className={CMS_INPUT_CLASS + ' font-mono-tabular'}
            />
            <select
              value={active.status || 'published'}
              onChange={(e) => setActive({ ...active, status: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Saga description"
            value={active.description || ''}
            onChange={(e) => setActive({ ...active, description: e.target.value })}
            className={CMS_TEXTAREA_CLASS}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="danger" disabled={saveMut.isPending}>
              {saveMut.isPending ? 'Saving...' : 'Save Saga'}
            </Button>
          </div>
        </form>
      )}

      {sagasQuery.isLoading ? (
        <LoadingSkeleton count={3} variant="row" />
      ) : (
        <div className="space-y-3">
          {(sagasQuery.data?.items || []).map((s: any) => (
            <div
              key={s.id}
              className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] p-5 flex items-start justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-tabular text-[#A1A1AA]">
                    Order #{s.sort_order}
                  </span>
                  <Badge variant={s.status === 'published' ? 'success' : 'neutral'}>
                    {s.status}
                  </Badge>
                </div>
                <h3 className="text-lg font-semibold text-white mt-1.5">{s.name}</h3>
                {s.description && <p className="text-sm text-[#A1A1AA] mt-1">{s.description}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditing(s);
                  }}
                  className="text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(s.id)}
                  className="text-[#71717A] hover:text-accent cursor-pointer"
                  aria-label={`Delete ${s.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
