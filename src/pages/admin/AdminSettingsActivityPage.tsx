import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS, CMS_TEXTAREA_CLASS } from '../../components/ui/Primitives';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';

export function AdminActivityPage() {
  usePageMeta('Admin — Activity Logs');
  const { token } = useAdminAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-activity'],
    queryFn: () => adminApi.getActivity(token!),
    enabled: Boolean(token),
  });

  const logs = data?.items || [];

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Admin Activity Logs</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">Audit trail of CMS edits, imports, sync runs, and homepage updates.</p>
      </div>

      {isLoading ? (
        <LoadingSkeleton count={6} variant="row" />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No Activity Recorded"
          description="Admin mutations, TMDB imports, and homepage updates will be logged here automatically."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#71717A]">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Admin</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Entity</th>
                <th className="py-3 px-4 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {logs.map((log: any) => (
                <tr key={log.id} className="hover:bg-[#181A20]/70 transition-colors">
                  <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#71717A] whitespace-nowrap">{log.created_at}</td>
                  <td className="py-2.5 px-4 text-white text-xs sm:text-sm">{log.admin_email}</td>
                  <td className="py-2.5 px-4">
                    <Badge tone={log.action === 'delete' ? 'accent' : 'neutral'}>{log.action}</Badge>
                  </td>
                  <td className="py-2.5 px-4"><Badge tone="neutral">{log.entity_type}</Badge></td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminSettingsPage() {
  usePageMeta('Admin — Settings & Hero Spotlight');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const settingsQuery = useQuery({ queryKey: ['admin-settings'], queryFn: () => adminApi.getSettings(token!), enabled: Boolean(token) });
  const moviesQuery = useQuery({ queryKey: ['admin-movies-min'], queryFn: () => adminApi.getMovies(token!), enabled: Boolean(token) });
  const seriesQuery = useQuery({ queryKey: ['admin-series-min'], queryFn: () => adminApi.getSeries(token!), enabled: Boolean(token) });

  useEffect(() => {
    if (settingsQuery.data?.settings) {
      setForm(settingsQuery.data.settings);
    }
  }, [settingsQuery.data]);

  const saveMut = useMutation({
    mutationFn: () => adminApi.updateSettings(token!, form),
    onSuccess: () => {
      setSavedMsg('Site settings & Hero Spotlight saved.');
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
      qc.invalidateQueries({ queryKey: ['public-home'] });
      qc.invalidateQueries({ queryKey: ['public-settings'] });
    },
  });

  if (settingsQuery.isLoading) return <LoadingSkeleton count={4} variant="row" />;

  return (
    <div className="max-w-3xl space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Site Settings & Hero Spotlight</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Configure BeyondMarvel brand tagline, Hero Spotlight source, continuity policy, and curated search prompts.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-2xl bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-6`}
      >
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Homepage Hero Spotlight</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Hero Source Mode</label>
              <select
                value={form.hero_target_type || 'movie'}
                onChange={(e) => setForm({ ...form, hero_target_type: e.target.value })}
                className={CMS_INPUT_CLASS}
              >
                <option value="movie">Featured MCU Movie</option>
                <option value="series">Featured MCU Series</option>
                <option value="custom">Custom Spotlight Override</option>
              </select>
            </div>

            {form.hero_target_type === 'series' ? (
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Select Featured Series</label>
                <select
                  value={form.hero_target_id || ''}
                  onChange={(e) => setForm({ ...form, hero_target_id: e.target.value })}
                  className={CMS_INPUT_CLASS}
                >
                  <option value="">Auto (Most Popular)</option>
                  {(seriesQuery.data?.items || []).map((s: any) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </select>
              </div>
            ) : form.hero_target_type !== 'custom' ? (
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Select Featured Movie</label>
                <select
                  value={form.hero_target_id || ''}
                  onChange={(e) => setForm({ ...form, hero_target_id: e.target.value })}
                  className={CMS_INPUT_CLASS}
                >
                  <option value="">Auto (Most Popular)</option>
                  {(moviesQuery.data?.items || []).map((m: any) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Custom / Fallback Hero Title</label>
              <input
                type="text"
                value={form.hero_custom_title || ''}
                onChange={(e) => setForm({ ...form, hero_custom_title: e.target.value })}
                className={CMS_INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Custom / Fallback Hero Image URL</label>
              <input
                type="text"
                value={form.hero_custom_image || ''}
                onChange={(e) => setForm({ ...form, hero_custom_image: e.target.value })}
                className={CMS_INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Custom / Fallback Hero Subtitle</label>
            <textarea
              rows={2}
              value={form.hero_custom_subtitle || ''}
              onChange={(e) => setForm({ ...form, hero_custom_subtitle: e.target.value })}
              className={CMS_TEXTAREA_CLASS}
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-white/10 pt-6">
          <h2 className="font-display text-lg font-bold text-white">General Encyclopedia Settings</h2>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Site Tagline</label>
            <input
              type="text"
              value={form.site_tagline || ''}
              onChange={(e) => setForm({ ...form, site_tagline: e.target.value })}
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Continuity Policy Note</label>
            <textarea
              rows={2}
              value={form.continuity_policy || ''}
              onChange={(e) => setForm({ ...form, continuity_policy: e.target.value })}
              className={CMS_TEXTAREA_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Popular Searches (JSON array)</label>
            <input
              type="text"
              value={form.popular_searches || ''}
              onChange={(e) => setForm({ ...form, popular_searches: e.target.value })}
              className={`${CMS_INPUT_CLASS} font-mono-tabular`}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" variant="accent" disabled={saveMut.isPending}>
            <Save className="w-4 h-4" /> {saveMut.isPending ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}
