import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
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
import { Artwork } from '../../components/ui/Artwork';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';

export function AdminCharactersListPage() {
  usePageMeta('Admin — Characters');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-characters'],
    queryFn: () => adminApi.getCharacters(token!),
    enabled: Boolean(token),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteCharacter(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-characters'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Characters Encyclopedia CMS
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Manage character biographies, powers, affiliations, and cross-title portrayals.
          </p>
        </div>
        <Link
          to="/admin/characters/new"
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-accent hover:bg-[#CF1D22] text-xs font-semibold text-white transition-colors"
        >
          <Plus className="w-4 h-4" /> New Character
        </Link>
      </div>

      {isLoading ? (
        <LoadingSkeleton count={5} variant="row" />
      ) : (data?.items || []).length === 0 ? (
        <EmptyState
          title="No Characters Found"
          description="Create character profiles to link heroes, villains, and factions across MCU titles."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#71717A]">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Aliases</th>
                <th className="py-3 px-4 font-medium">Species</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(data?.items || []).map((c: any) => (
                <tr key={c.id} className="hover:bg-[#181A20]/70 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-white">
                    <Link to={`/admin/characters/${c.id}`} className="hover:text-[#A1A1AA]">
                      {c.name}
                    </Link>
                  </td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">
                    {(c.aliases || []).join(', ') || '—'}
                  </td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{c.species || '—'}</td>
                  <td className="py-2.5 px-4">
                    <Badge variant={c.status === 'published' ? 'success' : 'neutral'}>
                      {c.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-3">
                    <Link
                      to={`/admin/characters/${c.id}`}
                      className="text-xs font-medium text-[#A1A1AA] hover:text-white"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteMut.mutate(c.id)}
                      className="text-[#71717A] hover:text-accent cursor-pointer"
                      aria-label={`Delete ${c.name}`}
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

export function AdminCharacterFormPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  usePageMeta(isNew ? 'New Character' : 'Edit Character');
  const { token } = useAdminAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const catsQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => adminApi.getCategories(token!),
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
  const castQuery = useQuery({
    queryKey: ['admin-cast-min'],
    queryFn: () => adminApi.getCast(token!),
    enabled: Boolean(token),
  });
  const charQuery = useQuery({
    queryKey: ['admin-character', id],
    queryFn: () => adminApi.getCharacter(token!, id!),
    enabled: Boolean(token) && !isNew,
  });

  const [form, setForm] = useState({
    name: '',
    aliasesText: '',
    biography: '',
    species: '',
    portrait_url: '',
    first_appearance_text: '',
    is_featured: 0,
    status: 'published',
    categoryIds: [] as string[],
    powers: [] as Array<{ power_name: string; description: string }>,
    affiliations: [] as Array<{ affiliation_name: string; role_or_status: string }>,
  });
  const [appLink, setAppLink] = useState({
    target_type: 'movie' as 'movie' | 'series',
    target_id: '',
    person_id: '',
    portrayal_type: 'live_action',
  });
  const [msg, setMsg] = useState('');
  const [portraitUploading, setPortraitUploading] = useState(false);
  const [portraitUploadError, setPortraitUploadError] = useState('');

  const handlePortraitUpload = async (file: File | null) => {
    if (!file) return;
    setPortraitUploadError('');
    setPortraitUploading(true);
    try {
      const portraitUrl = await uploadAdminImage(token!, file, form.name || file.name, 'portrait');
      setForm((current) => ({ ...current, portrait_url: portraitUrl }));
    } catch (err) {
      setPortraitUploadError(err instanceof Error ? err.message : 'Portrait upload failed.');
    } finally {
      setPortraitUploading(false);
    }
  };

  useEffect(() => {
    const d = charQuery.data;
    if (d?.character) {
      setForm({
        name: d.character.name || '',
        aliasesText: (d.character.aliases || []).join(', '),
        biography: d.character.biography || '',
        species: d.character.species || '',
        portrait_url: d.character.portrait_url || '',
        first_appearance_text: d.character.first_appearance_text || '',
        is_featured: d.character.is_featured || 0,
        status: d.character.status || 'published',
        categoryIds: d.categoryIds || [],
        powers: (d.powers || []).map((p: any) => ({
          power_name: p.power_name,
          description: p.description || '',
        })),
        affiliations: (d.affiliations || []).map((a: any) => ({
          affiliation_name: a.affiliation_name,
          role_or_status: a.role_or_status || '',
        })),
      });
    }
  }, [charQuery.data]);

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name,
        aliases: form.aliasesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        biography: form.biography,
        species: form.species,
        portrait_url: form.portrait_url || null,
        first_appearance_text: form.first_appearance_text,
        is_featured: form.is_featured,
        status: form.status,
        categoryIds: form.categoryIds,
        powers: form.powers.filter((p) => p.power_name.trim()),
        affiliations: form.affiliations.filter((a) => a.affiliation_name.trim()),
      };
      return isNew
        ? adminApi.createCharacter(token!, payload)
        : adminApi.updateCharacter(token!, id!, payload);
    },
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['admin-characters'] });
      if (isNew && res?.id) navigate(`/admin/characters/${res.id}`, { replace: true });
      else setMsg('Character saved.');
    },
    onError: (err: Error) => setMsg(err.message),
  });

  const addAppMut = useMutation({
    mutationFn: () =>
      adminApi.addCharacterAppearance(token!, id!, {
        ...appLink,
        person_id: appLink.person_id || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-character', id] });
      setAppLink({
        target_type: 'movie',
        target_id: '',
        person_id: '',
        portrayal_type: 'live_action',
      });
    },
  });

  const delAppMut = useMutation({
    mutationFn: (appId: string) => adminApi.deleteCharacterAppearance(token!, id!, appId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-character', id] }),
  });

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <Link
          to="/admin/characters"
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-white mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Characters
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {isNew ? 'Create Character' : `Edit: ${form.name}`}
        </h1>
      </div>

      {msg && (
        <div className={`rounded-xl ring-1 ring-inset px-4 py-2.5 text-sm ${saveMut.isError ? 'ring-accent/45 bg-accent/12 text-white' : 'ring-emerald-500/35 bg-emerald-500/10 text-emerald-300'}`}>
          {msg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className={CMS_PANEL_CLASS + ' space-y-5'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Character Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">
              Aliases (comma-separated)
            </label>
            <input
              type="text"
              value={form.aliasesText}
              onChange={(e) => setForm({ ...form, aliasesText: e.target.value })}
              placeholder="Iron Man, Shellhead"
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Species</label>
            <input
              type="text"
              value={form.species}
              onChange={(e) => setForm({ ...form, species: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">First Appearance</label>
            <input
              type="text"
              value={form.first_appearance_text}
              onChange={(e) => setForm({ ...form, first_appearance_text: e.target.value })}
              placeholder="Iron Man (2008)"
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[#A1A1AA]">Upload Portrait</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={portraitUploading}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.target.value = '';
                void handlePortraitUpload(file);
              }}
              className="text-xs text-[#A1A1AA] file:mr-3 file:h-9 file:px-3.5 file:border-2 file:border-[#77736A] file:bg-[#111111] file:text-[#F2EEE2] file:font-medium file:cursor-pointer disabled:opacity-50"
            />
            <p className="text-[11px] text-[#71717A]">
              {portraitUploading ? 'Uploading portrait...' : 'PNG, JPEG, or WebP · up to 5 MB'}
            </p>
            {portraitUploadError && (
              <p className="text-xs text-[#FF8585]" role="alert">{portraitUploadError}</p>
            )}
            <label className="block text-xs text-[#A1A1AA]">Or enter Portrait URL</label>
            <input
              type="text"
              value={form.portrait_url}
              onChange={(e) => setForm({ ...form, portrait_url: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            {form.portrait_url && (
              <div className="w-20 aspect-4/5 rounded-xl overflow-hidden bg-[#181A20] ring-1 ring-inset ring-white/10">
                <Artwork
                  src={form.portrait_url}
                  alt="Portrait preview"
                  title={form.name}
                  variant="portrait"
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1.5">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#A1A1AA] mb-1.5">Biography</label>
          <textarea
            rows={3}
            value={form.biography}
            onChange={(e) => setForm({ ...form, biography: e.target.value })}
            className={CMS_TEXTAREA_CLASS}
          />
        </div>

        <div>
          <p className="text-xs text-[#A1A1AA] mb-2">Categories</p>
          <div className="flex flex-wrap gap-2">
            {(catsQuery.data?.items || []).map((cat: any) => {
              const active = form.categoryIds.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      categoryIds: active
                        ? form.categoryIds.filter((c) => c !== cat.id)
                        : [...form.categoryIds, cat.id],
                    })
                  }
                  className={`h-8 px-3.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#08090D]'
                      : 'bg-[#181A20] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Powers */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#A1A1AA]">Powers & Abilities</p>
            <button
              type="button"
              onClick={() =>
                setForm({ ...form, powers: [...form.powers, { power_name: '', description: '' }] })
              }
              className="text-xs font-medium text-white hover:text-accent cursor-pointer"
            >
              + Add Power
            </button>
          </div>
          {form.powers.map((pw, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Power Name"
                value={pw.power_name}
                onChange={(e) => {
                  const next = [...form.powers];
                  next[idx].power_name = e.target.value;
                  setForm({ ...form, powers: next });
                }}
                className={CMS_INPUT_CLASS}
              />
              <input
                type="text"
                placeholder="Description"
                value={pw.description}
                onChange={(e) => {
                  const next = [...form.powers];
                  next[idx].description = e.target.value;
                  setForm({ ...form, powers: next });
                }}
                className={CMS_INPUT_CLASS}
              />
            </div>
          ))}
        </div>

        {/* Affiliations */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#A1A1AA]">Affiliations</p>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  affiliations: [
                    ...form.affiliations,
                    { affiliation_name: '', role_or_status: '' },
                  ],
                })
              }
              className="text-xs font-medium text-white hover:text-accent cursor-pointer"
            >
              + Add Affiliation
            </button>
          </div>
          {form.affiliations.map((af, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Organization / Team"
                value={af.affiliation_name}
                onChange={(e) => {
                  const next = [...form.affiliations];
                  next[idx].affiliation_name = e.target.value;
                  setForm({ ...form, affiliations: next });
                }}
                className={CMS_INPUT_CLASS}
              />
              <input
                type="text"
                placeholder="Role / Status"
                value={af.role_or_status}
                onChange={(e) => {
                  const next = [...form.affiliations];
                  next[idx].role_or_status = e.target.value;
                  setForm({ ...form, affiliations: next });
                }}
                className={CMS_INPUT_CLASS}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.is_featured)}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked ? 1 : 0 })}
            />
            Featured Character
          </label>
          <Button type="submit" variant="danger" disabled={saveMut.isPending || portraitUploading}>
            <Save className="w-4 h-4" /> {saveMut.isPending ? 'Saving...' : 'Save Character'}
          </Button>
        </div>
      </form>

      {/* Appearances Linker */}
      {!isNew && (
        <div className={CMS_PANEL_CLASS + ' space-y-4'}>
          <h2 className="font-display text-xl font-semibold text-white">
            Linked Appearances & Portrayals
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={appLink.target_type}
              onChange={(e) =>
                setAppLink({ ...appLink, target_type: e.target.value as any, target_id: '' })
              }
              className={CMS_INPUT_CLASS}
            >
              <option value="movie">Movie</option>
              <option value="series">Series</option>
            </select>
            <select
              value={appLink.target_id}
              onChange={(e) => setAppLink({ ...appLink, target_id: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="">Select Title...</option>
              {(appLink.target_type === 'movie'
                ? moviesQuery.data?.items
                : seriesQuery.data?.items
              )?.map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <select
              value={appLink.person_id}
              onChange={(e) => setAppLink({ ...appLink, person_id: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="">Portrayed by (Actor)...</option>
              {(castQuery.data?.items || []).map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              variant="primary"
              disabled={!appLink.target_id}
              onClick={() => addAppMut.mutate()}
            >
              Link Appearance
            </Button>
          </div>

          <div className="divide-y divide-white/8">
            {(charQuery.data?.appearances || []).map((ap: any) => (
              <div key={ap.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="text-white font-medium">
                    {ap.movie_title || ap.series_title || ap.episode_name}
                  </span>
                  {ap.person_name && (
                    <span className="text-[#A1A1AA] ml-2">· Portrayed by {ap.person_name}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => delAppMut.mutate(ap.id)}
                  className="text-xs text-[#71717A] hover:text-accent cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminCategoriesPage() {
  usePageMeta('Admin — Character Categories');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => adminApi.getCategories(token!),
    enabled: Boolean(token),
  });

  const createMut = useMutation({
    mutationFn: () =>
      adminApi.createCategory(token!, {
        name,
        description,
        sort_order: (data?.items?.length || 0) + 1,
      }),
    onSuccess: () => {
      setName('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteCategory(token!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-categories'] }),
  });

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white border-b border-white/10 pb-5 tracking-tight">
        Character Categories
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
          placeholder="Category Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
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
          Add Category
        </Button>
      </form>

      <div className="divide-y divide-white/8 rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
        {(data?.items || []).map((cat: any) => (
          <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-white">{cat.name}</p>
              <p className="text-xs text-[#A1A1AA]">
                {cat.description || '—'} · {cat.character_count} characters
              </p>
            </div>
            <button
              type="button"
              onClick={() => deleteMut.mutate(cat.id)}
              className="text-[#71717A] hover:text-accent cursor-pointer"
              aria-label={`Delete ${cat.name}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
