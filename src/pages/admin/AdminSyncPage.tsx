import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RefreshCw, ShieldAlert } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_PANEL_CLASS } from '../../components/ui/Primitives';
import { LoadingSkeleton } from '../../components/ui/States';

export function AdminSyncPage() {
  usePageMeta('Admin — TMDB Synchronization');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sync-dashboard'],
    queryFn: () => adminApi.syncDashboard(token!),
    enabled: Boolean(token),
  });

  const runMut = useMutation({
    mutationFn: () => adminApi.syncRun(token!, { scope: 'bulk_movies' }),
    onSuccess: (res) => {
      setMessage(`Sync completed: ${res.total} checked, ${res.updated} updated, ${res.failed} failed.`);
      qc.invalidateQueries({ queryKey: ['admin-sync-dashboard'] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  const resolveMut = useMutation({
    mutationFn: ({ overrideId, resolution }: { overrideId: string; resolution: 'keep_override' | 'accept_tmdb' }) =>
      adminApi.syncResolve(token!, { overrideId, resolution }),
    onSuccess: () => {
      setMessage('Conflict resolution saved.');
      qc.invalidateQueries({ queryKey: ['admin-sync-dashboard'] });
    },
  });

  const configured = data?.configured;
  const conflicts = data?.conflicts || [];
  const jobs = data?.jobs || [];
  const logs = data?.logs || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">TMDB Synchronization & Overrides</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Sync TMDB catalog updates while automatically protecting admin-edited field overrides.
          </p>
        </div>
        <Button
          variant="accent"
          disabled={!configured || runMut.isPending}
          onClick={() => runMut.mutate()}
        >
          <RefreshCw className={`w-4 h-4 ${runMut.isPending ? 'animate-spin' : ''}`} />
          {runMut.isPending ? 'Running Sync...' : 'Sync All TMDB Movies'}
        </Button>
      </div>

      {!isLoading && !configured && (
        <div className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-amber-500/35 p-5">
          <p className="text-sm font-semibold text-amber-300">TMDB_API_KEY Not Configured</p>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Configure <code className="font-mono-tabular text-white">TMDB_API_KEY</code> in server environment secrets to run automated TMDB synchronization.
          </p>
        </div>
      )}

      {message && (
        <div className={`${CMS_PANEL_CLASS} px-4 py-3 text-sm text-emerald-200 ring-emerald-500/30 bg-emerald-500/10`}>
          {message}
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton count={4} variant="row" />
      ) : (
        <>
          {/* Override Conflicts */}
          <section className="space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" /> Protected Override Conflicts ({conflicts.length})
            </h2>
            {conflicts.length === 0 ? (
              <div className={`${CMS_PANEL_CLASS} p-5 text-sm text-[#A1A1AA]`}>
                No unresolved field conflicts. Any field modified locally in the Admin CMS is automatically shielded from TMDB overwrites.
              </div>
            ) : (
              <div className="space-y-3">
                {conflicts.map((c: any) => (
                  <div key={c.id} className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-amber-500/35 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="warning">{c.entity_type}</Badge>
                        <span className="text-xs font-mono-tabular text-[#A1A1AA]">{c.entity_id}</span>
                        <Badge tone="neutral">Field: {c.field_name}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => resolveMut.mutate({ overrideId: c.id, resolution: 'keep_override' })}
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Keep Local Override
                        </Button>
                        <Button
                          variant="accent"
                          size="sm"
                          onClick={() => resolveMut.mutate({ overrideId: c.id, resolution: 'accept_tmdb' })}
                        >
                          Accept TMDB Value
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 p-3.5">
                        <p className="text-emerald-300 font-medium mb-1">Current Local Override</p>
                        <p className="text-white break-words leading-relaxed">{c.override_value || '—'}</p>
                      </div>
                      <div className="rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 p-3.5">
                        <p className="text-[#71717A] font-medium mb-1">Incoming TMDB Value</p>
                        <p className="text-[#A1A1AA] break-words leading-relaxed">{c.last_synced_value || '—'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sync Jobs */}
          <section className="space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Sync Jobs History</h2>
            <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#71717A]">
                    <th className="py-3 px-4 font-medium">Job Type</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Processed</th>
                    <th className="py-3 px-4 font-medium">Updated</th>
                    <th className="py-3 px-4 font-medium">Failed</th>
                    <th className="py-3 px-4 font-medium">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {jobs.length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-sm text-[#71717A]">No sync jobs executed yet.</td></tr>
                  ) : (
                    jobs.map((j: any) => (
                      <tr key={j.id} className="hover:bg-[#181A20]/70 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-white">{j.job_type}</td>
                        <td className="py-2.5 px-4">
                          <Badge tone={j.status === 'failed' ? 'accent' : 'success'}>{j.status}</Badge>
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-white">{j.processed_items}/{j.total_items}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-white">{j.updated_items}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#FF6B6F]">{j.failed_items}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#71717A]">{j.started_at}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Sync Field Logs */}
          <section className="space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Detailed Sync Logs</h2>
            <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#71717A]">
                    <th className="py-3 px-4 font-medium">Title</th>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Message</th>
                    <th className="py-3 px-4 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {logs.length === 0 ? (
                    <tr><td colSpan={4} className="p-6 text-sm text-[#71717A]">No sync logs recorded yet.</td></tr>
                  ) : (
                    logs.map((l: any) => (
                      <tr key={l.id} className="hover:bg-[#181A20]/70 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-white">{l.title}</td>
                        <td className="py-2.5 px-4"><Badge tone="neutral">{l.action}</Badge></td>
                        <td className="py-2.5 px-4 text-xs text-[#A1A1AA]">{l.message}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#71717A]">{l.created_at}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
