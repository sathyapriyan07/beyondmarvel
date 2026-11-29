import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DownloadCloud, Plus, RefreshCw } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, CMS_PANEL_CLASS } from '../../components/ui/Primitives';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';

export function AdminDashboardPage() {
  usePageMeta('Admin Dashboard');
  const { token } = useAdminAuth();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminApi.getDashboard(token!),
    enabled: Boolean(token),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="stats" />
        <LoadingSkeleton count={4} variant="row" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <ErrorState
        message={(error as Error)?.message || 'Failed to load dashboard'}
        onRetry={() => refetch()}
      />
    );
  }

  const { counts, recentActivity, recentMovies, recentSeries, tmdbConfigured } = data;
  const stats = [
    { label: 'Movies', value: counts.movies, to: '/admin/movies' },
    { label: 'Series', value: counts.series, to: '/admin/series' },
    { label: 'Seasons', value: counts.seasons, to: '/admin/seasons' },
    { label: 'Episodes', value: counts.episodes, to: '/admin/episodes' },
    { label: 'Cast & Crew', value: counts.people, to: '/admin/cast' },
    { label: 'Characters', value: counts.characters, to: '/admin/characters' },
    { label: 'Collections', value: counts.collections, to: '/admin/collections' },
    { label: 'Published Items', value: counts.published, to: '/admin/movies' },
    { label: 'Draft Items', value: counts.drafts, to: '/admin/movies' },
    { label: 'Failed Imports', value: counts.failedImports, to: '/admin/tmdb' },
    { label: 'Pending Sync Jobs', value: counts.pendingSyncJobs, to: '/admin/sync' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            CMS Dashboard
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Manage MCU catalog records, timelines, characters, homepage layout, and TMDB synchronization.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/tmdb"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#E62429] hover:bg-[#CF1D22] text-xs font-semibold text-white transition-colors"
          >
            <DownloadCloud className="w-4 h-4" /> Import from TMDB
          </Link>
          <Link
            to="/admin/movies/new"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 hover:ring-white/25 text-xs font-medium text-white transition-all"
          >
            <Plus className="w-4 h-4" /> New Movie
          </Link>
          <Link
            to="/admin/sync"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 hover:ring-white/25 text-xs font-medium text-white transition-all"
          >
            <RefreshCw className="w-4 h-4" /> Sync Manager
          </Link>
        </div>
      </div>

      {!tmdbConfigured && (
        <div className="rounded-2xl ring-1 ring-inset ring-amber-400/25 bg-[#101116] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-amber-300">TMDB API Key Not Configured</p>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Set <code className="font-mono-tabular text-white">TMDB_API_KEY</code> in server environment secrets to enable live TMDB search, import, and metadata sync.
            </p>
          </div>
          <Link
            to="/admin/tmdb"
            className="text-xs font-medium text-white hover:text-[#E62429] transition-colors shrink-0"
          >
            Open Importer
          </Link>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116] hover:bg-[#181A20] hover:ring-white/25 p-4 transition-all"
          >
            <p className="text-xs text-[#A1A1AA]">{s.label}</p>
            <p className="text-2xl font-bold font-mono-tabular text-white mt-1.5">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={CMS_PANEL_CLASS}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Recently Updated Titles
            </h2>
            <Link to="/admin/movies" className="text-xs text-[#A1A1AA] hover:text-white">
              Manage All
            </Link>
          </div>
          <div className="divide-y divide-white/8">
            {[
              ...recentMovies.map((m: any) => ({ ...m, kind: 'movies' })),
              ...recentSeries.map((s: any) => ({ ...s, kind: 'series' })),
            ]
              .slice(0, 7)
              .map((item: any) => (
                <Link
                  key={item.id}
                  to={`/admin/${item.kind}/${item.id}`}
                  className="py-2.5 flex items-center justify-between gap-3 group"
                >
                  <span className="text-sm font-medium text-white group-hover:text-[#A1A1AA] truncate">
                    {item.title}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono-tabular text-[#71717A]">
                      {item.kind === 'movies' ? 'Movie' : 'Series'}
                    </span>
                    <Badge variant={item.status === 'published' ? 'success' : 'neutral'}>
                      {item.status}
                    </Badge>
                  </div>
                </Link>
              ))}
          </div>
        </div>

        <div className={CMS_PANEL_CLASS}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-white">Recent Admin Activity</h2>
            <Link to="/admin/activity" className="text-xs text-[#A1A1AA] hover:text-white">
              View Logs
            </Link>
          </div>
          <div className="divide-y divide-white/8">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-[#71717A] py-4">No activity recorded yet.</p>
            ) : (
              recentActivity.slice(0, 7).map((log: any) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{log.summary}</p>
                    <p className="text-xs text-[#71717A] truncate">{log.admin_email}</p>
                  </div>
                  <Badge variant="neutral">{log.action}</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
