import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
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
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { Artwork } from '../../components/ui/Artwork';

export function AdminCastPage() {
  usePageMeta('Admin — Cast & Crew');
  const { id } = useParams();
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    known_for_department: 'Acting',
    biography: '',
    birthday: '',
    place_of_birth: '',
    custom_profile_url: '',
    status: 'published',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cast'],
    queryFn: () => adminApi.getCast(token!),
    enabled: Boolean(token),
  });
  const tmdbProfileQuery = useQuery({
    queryKey: ['admin-cast-tmdb-profile', editing?.tmdb_id],
    queryFn: () => adminApi.tmdbPreview(token!, 'person', Number(editing.tmdb_id)),
    enabled: Boolean(token && editing?.tmdb_id),
  });

  useEffect(() => {
    if (id && data?.items) {
      const match = data.items.find((p: any) => p.id === id);
      if (match) setEditing(match);
    }
  }, [id, data]);

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? adminApi.updateCast(token!, editing.id, editing)
        : adminApi.createCast(token!, form),
    onSuccess: () => {
      setEditing(null);
      setCreating(false);
      setForm({
        name: '',
        known_for_department: 'Acting',
        biography: '',
        birthday: '',
        place_of_birth: '',
        custom_profile_url: '',
        status: 'published',
      });
      qc.invalidateQueries({ queryKey: ['admin-cast'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteCast(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-cast'] }),
  });

  const activeObj = editing || (creating ? form : null);
  const setActiveObj = (next: any) => (editing ? setEditing(next) : setForm(next));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Cast & Crew Manager
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Manage actors, directors, writers, and producers.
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
          <Plus className="w-4 h-4" /> New Contributor
        </Button>
      </div>

      {activeObj && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className={CMS_PANEL_CLASS + ' space-y-4'}
        >
          <h2 className="text-base font-semibold text-white">
            {editing ? `Edit ${editing.name}` : 'Create Cast/Crew Profile'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={activeObj.name || ''}
              onChange={(e) => setActiveObj({ ...activeObj, name: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            <select
              value={activeObj.known_for_department || 'Acting'}
              onChange={(e) => setActiveObj({ ...activeObj, known_for_department: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="Acting">Acting</option>
              <option value="Directing">Directing</option>
              <option value="Production">Production</option>
              <option value="Writing">Writing</option>
            </select>
            <input
              type="text"
              placeholder="Birthday (YYYY-MM-DD)"
              value={activeObj.birthday || ''}
              onChange={(e) => setActiveObj({ ...activeObj, birthday: e.target.value })}
              className={CMS_INPUT_CLASS + ' font-mono-tabular'}
            />
          </div>
          <textarea
            rows={3}
            placeholder="Biography"
            value={activeObj.biography || ''}
            onChange={(e) => setActiveObj({ ...activeObj, biography: e.target.value })}
            className={CMS_TEXTAREA_CLASS}
          />
          {editing && (
            <div className="space-y-2">
              <label className="block text-xs text-text-secondary">Custom Profile Image URL</label>
              <input
                type="text"
                value={activeObj.custom_profile_url || ''}
                onChange={(e) => setEditing({ ...editing, custom_profile_url: e.target.value })}
                className={CMS_INPUT_CLASS}
              />
              {tmdbProfileQuery.data?.profiles?.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {tmdbProfileQuery.data.profiles.slice(0, 16).map((image: any) => (
                    <button
                      type="button"
                      key={image.file_path}
                      onClick={() => setEditing({ ...editing, custom_profile_url: image.url })}
                      className={`aspect-2/3 rounded-lg overflow-hidden ring-2 ring-inset ${activeObj.custom_profile_url === image.url ? 'ring-accent' : 'ring-white/10'}`}
                    >
                      <Artwork src={image.url} alt="Profile option" title={activeObj.name} variant="portrait" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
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
            <Button type="submit" size="sm" variant="danger">
              Save
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <LoadingSkeleton count={5} variant="row" />
      ) : (data?.items || []).length === 0 ? (
        <EmptyState
          title="No Cast or Crew Found"
          description="Create contributors manually or import titles via TMDB."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-secondary">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-text-muted">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">TMDB ID</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(data?.items || []).map((p: any) => (
                <tr key={p.id} className="hover:bg-elevated/70 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-white">{p.name}</td>
                  <td className="py-2.5 px-4 text-text-secondary">
                    {p.known_for_department || 'Acting'}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-text-muted">
                    {p.tmdb_id || '—'}
                  </td>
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
                      }}
                      className="text-xs font-medium text-text-secondary hover:text-white cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMut.mutate(p.id)}
                      className="text-text-muted hover:text-accent cursor-pointer"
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
