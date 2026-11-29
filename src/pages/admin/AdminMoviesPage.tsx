import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { formatYear, usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_INPUT_CLASS, FilterDropdown } from '../../components/ui/Primitives';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../components/ui/States';

export function AdminMoviesPage() {
  usePageMeta('Admin — Movies');
  const { token } = useAdminAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-movies', q, status],
    queryFn: () => adminApi.getMovies(token!, q, status),
    enabled: Boolean(token),
  });

  const bulkMut = useMutation({
    mutationFn: (action: 'publish' | 'draft' | 'archive') =>
      adminApi.bulkMovies(token!, selectedIds, action),
    onSuccess: () => {
      setSelectedIds([]);
      qc.invalidateQueries({ queryKey: ['admin-movies'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteMovie(token!, id),
    onSuccess: () => {
      setDeleteId(null);
      qc.invalidateQueries({ queryKey: ['admin-movies'] });
    },
  });

  const movies = data?.items || [];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Movies Manager
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Manage MCU theatrical titles, phase assignments, and publishing status.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/tmdb"
            className="inline-flex items-center h-9 px-4 rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 hover:ring-white/25 text-xs font-medium text-white transition-all"
          >
            Import via TMDB
          </Link>
          <Link
            to="/admin/movies/new"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E62429] hover:bg-[#CF1D22] text-xs font-semibold text-white transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Movie
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter movies..."
            className={CMS_INPUT_CLASS + ' pl-9'}
          />
        </div>
        <FilterDropdown
          label="All Statuses"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Draft' },
            { value: 'archived', label: 'Archived' },
          ]}
        />

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs font-mono-tabular text-[#A1A1AA]">
              {selectedIds.length} selected
            </span>
            <Button size="sm" onClick={() => bulkMut.mutate('publish')}>
              Publish Selected
            </Button>
            <Button size="sm" variant="secondary" onClick={() => bulkMut.mutate('draft')}>
              Set Draft
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <LoadingSkeleton count={5} variant="row" />
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : movies.length === 0 ? (
        <EmptyState
          title="No Movies Found"
          description="Try clearing the search or import MCU films via TMDB."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#71717A]">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={movies.length > 0 && selectedIds.length === movies.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? movies.map((m: any) => m.id) : [])
                    }
                  />
                </th>
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium">Release</th>
                <th className="py-3 px-4 font-medium">Phase / Saga</th>
                <th className="py-3 px-4 font-medium">TMDB ID</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {movies.map((m: any) => (
                <tr key={m.id} className="hover:bg-[#181A20]/70 transition-colors">
                  <td className="py-2.5 px-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(m.id)}
                      onChange={() => toggleSelect(m.id)}
                    />
                  </td>
                  <td className="py-2.5 px-4 font-medium text-white">
                    <Link to={`/admin/movies/${m.id}`} className="hover:text-[#A1A1AA]">
                      {m.title}
                    </Link>
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#A1A1AA]">
                    {formatYear(m.release_date)}
                  </td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">
                    {m.phase_name || 'Unassigned'}
                    {m.saga_name ? ` · ${m.saga_name}` : ''}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#71717A]">
                    {m.tmdb_id || '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    <Badge
                      variant={
                        m.status === 'published'
                          ? 'success'
                          : m.status === 'draft'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {m.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                    <Link
                      to={`/admin/movies/${m.id}`}
                      className="text-xs font-medium text-[#A1A1AA] hover:text-white"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteId(m.id)}
                      className="text-xs text-[#71717A] hover:text-[#E62429] cursor-pointer"
                      aria-label={`Archive ${m.title}`}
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
        title="Archive Movie"
        description="This will remove the movie from public discovery pages while preserving database history."
        confirmLabel="Archive"
        destructive
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />
    </div>
  );
}
