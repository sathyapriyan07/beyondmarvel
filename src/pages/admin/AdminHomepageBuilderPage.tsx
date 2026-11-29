import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS, IconButton } from '../../components/ui/Primitives';
import { ConfirmationDialog, LoadingSkeleton } from '../../components/ui/States';

export function AdminHomepageBuilderPage() {
  usePageMeta('Admin — Homepage Builder');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [newSection, setNewSection] = useState({ title: '', subtitle: '', section_key: '', layout_type: 'rail', item_limit: 8 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-homepage'],
    queryFn: () => adminApi.getHomepage(token!),
    enabled: Boolean(token),
  });

  const sections: any[] = data?.sections || [];

  const createMut = useMutation({
    mutationFn: () => adminApi.createHomepageSection(token!, newSection),
    onSuccess: () => {
      setCreating(false);
      setNewSection({ title: '', subtitle: '', section_key: '', layout_type: 'rail', item_limit: 8 });
      qc.invalidateQueries({ queryKey: ['admin-homepage'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => adminApi.updateHomepageSection(token!, id, payload),
    onSuccess: () => {
      setEditingId(null);
      setEditDraft(null);
      qc.invalidateQueries({ queryKey: ['admin-homepage'] });
    },
  });

  const reorderMut = useMutation({
    mutationFn: (orderedIds: string[]) => adminApi.reorderHomepage(token!, orderedIds),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-homepage'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteHomepageSection(token!, id),
    onSuccess: () => {
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['admin-homepage'] });
    },
  });

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    reorderMut.mutate(copy.map((s) => s.id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Homepage Builder</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Enable, disable, reorder, and customize every section rendered on the public BeyondMarvel homepage.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button asLinkTo="/" variant="secondary" size="sm">
            <ExternalLink className="w-3.5 h-3.5" /> Preview Live
          </Button>
          <Button variant="accent" size="sm" onClick={() => setCreating((v) => !v)}>
            <Plus className="w-4 h-4" /> Add Section
          </Button>
        </div>
      </div>

      {creating && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-4`}
        >
          <h2 className="text-base font-semibold text-white">New Custom Homepage Section</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Section Title"
              value={newSection.title}
              onChange={(e) => setNewSection({ ...newSection, title: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
            <input
              type="text"
              placeholder="Section Key (optional)"
              value={newSection.section_key}
              onChange={(e) => setNewSection({ ...newSection, section_key: e.target.value })}
              className={`${CMS_INPUT_CLASS} font-mono-tabular`}
            />
            <select
              value={newSection.layout_type}
              onChange={(e) => setNewSection({ ...newSection, layout_type: e.target.value })}
              className={CMS_INPUT_CLASS}
            >
              <option value="rail">Horizontal Rail</option>
              <option value="grid">Grid</option>
              <option value="timeline">Timeline Strip</option>
            </select>
            <input
              type="number"
              min={1}
              max={24}
              value={newSection.item_limit}
              onChange={(e) => setNewSection({ ...newSection, item_limit: Number(e.target.value) })}
              className={`${CMS_INPUT_CLASS} font-mono-tabular`}
            />
          </div>
          <input
            type="text"
            placeholder="Subtitle"
            value={newSection.subtitle}
            onChange={(e) => setNewSection({ ...newSection, subtitle: e.target.value })}
            className={CMS_INPUT_CLASS}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={createMut.isPending}>
              Create Section
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <LoadingSkeleton count={6} variant="row" />
      ) : (
        <div className="space-y-3">
          {sections.map((sec, idx) => {
            const isEditing = editingId === sec.id && editDraft;
            return (
              <div key={sec.id} className={`${CMS_PANEL_CLASS} p-4 sm:p-5 space-y-4`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-xs font-mono-tabular text-[#71717A]">#{idx + 1}</span>
                      <Badge tone="neutral">{sec.section_key}</Badge>
                      <Badge tone="neutral">{sec.layout_type}</Badge>
                      <Badge tone="neutral">Limit {sec.item_limit}</Badge>
                      <Badge tone={sec.is_enabled ? 'success' : 'warning'}>
                        {sec.is_enabled ? 'Visible' : 'Hidden'}
                      </Badge>
                    </div>
                    <h3 className="text-base sm:text-lg font-semibold text-white truncate">{sec.title}</h3>
                    {sec.subtitle && <p className="text-xs text-[#A1A1AA] mt-0.5 line-clamp-2">{sec.subtitle}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <IconButton
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0 || reorderMut.isPending}
                      aria-label="Move up"
                      className="w-9 h-9"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </IconButton>
                    <IconButton
                      onClick={() => move(idx, 1)}
                      disabled={idx === sections.length - 1 || reorderMut.isPending}
                      aria-label="Move down"
                      className="w-9 h-9"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </IconButton>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateMut.mutate({ id: sec.id, payload: { is_enabled: sec.is_enabled ? 0 : 1 } })}
                    >
                      {sec.is_enabled ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-[#71717A]" />}
                      {sec.is_enabled ? 'Enabled' : 'Disabled'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                          setEditDraft(null);
                        } else {
                          setEditingId(sec.id);
                          setEditDraft({
                            title: sec.title,
                            subtitle: sec.subtitle || '',
                            layout_type: sec.layout_type,
                            item_limit: sec.item_limit,
                          });
                        }
                      }}
                    >
                      {isEditing ? 'Close' : 'Configure'}
                    </Button>
                    {sec.section_key !== 'hero_spotlight' && (
                      <IconButton
                        onClick={() => setDeleteTarget(sec)}
                        aria-label={`Delete ${sec.title}`}
                        className="w-9 h-9 hover:text-[#FF6B6F]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </IconButton>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-[#71717A] mb-1">Section Title</label>
                      <input
                        type="text"
                        value={editDraft.title}
                        onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                        className={CMS_INPUT_CLASS}
                        placeholder="Title"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-[#71717A] mb-1">Subtitle</label>
                      <input
                        type="text"
                        value={editDraft.subtitle}
                        onChange={(e) => setEditDraft({ ...editDraft, subtitle: e.target.value })}
                        className={CMS_INPUT_CLASS}
                        placeholder="Subtitle"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[#71717A] mb-1">Item Limit</label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={editDraft.item_limit}
                        onChange={(e) => setEditDraft({ ...editDraft, item_limit: Number(e.target.value) })}
                        className={`${CMS_INPUT_CLASS} font-mono-tabular`}
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={updateMut.isPending}
                        onClick={() => updateMut.mutate({ id: sec.id, payload: editDraft })}
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Remove Homepage Section"
        description={`Remove "${deleteTarget?.title || ''}" from the homepage layout? Existing catalog records will not be deleted.`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
