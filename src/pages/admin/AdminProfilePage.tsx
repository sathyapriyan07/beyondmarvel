import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS, CMS_TEXTAREA_CLASS } from '../../components/ui/Primitives';
import { LoadingSkeleton } from '../../components/ui/States';

export function AdminProfilePage() {
  usePageMeta('Admin — Profile & Access');
  const { token, updateUser } = useAdminAuth();
  const qc = useQueryClient();

  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'super_admin' | 'admin' | 'editor'>('editor');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-profile'],
    queryFn: () => adminApi.getProfile(token!),
    enabled: Boolean(token),
  });

  useEffect(() => {
    if (data?.profile) {
      setDisplayName(data.profile.display_name || '');
      setAvatarUrl(data.profile.avatar_url || '');
      setBio(data.profile.bio || '');
    }
  }, [data]);

  const updateOwnMut = useMutation({
    mutationFn: () =>
      adminApi.updateProfile(token!, {
        display_name: displayName.trim(),
        avatar_url: avatarUrl.trim() || null,
        bio: bio.trim() || null,
      }),
    onSuccess: (res) => {
      setSavedMsg('Admin profile updated via Supabase RLS.');
      setErrorMsg(null);
      if (res.user) updateUser(res.user);
      qc.invalidateQueries({ queryKey: ['admin-profile'] });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setSavedMsg(null);
    },
  });

  const createTeamMut = useMutation({
    mutationFn: () =>
      adminApi.createAdminProfile(token!, {
        email: newEmail.trim(),
        password: newPassword,
        display_name: newName.trim(),
        role: newRole,
      }),
    onSuccess: () => {
      setNewEmail('');
      setNewPassword('');
      setNewName('');
      setSavedMsg('Added new team admin profile.');
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ['admin-profile'] });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setSavedMsg(null);
    },
  });

  const toggleTeamMut = useMutation({
    mutationFn: ({ id, role, is_active }: { id: string; role?: string; is_active?: boolean }) =>
      adminApi.updateAdminProfile(token!, id, { role, is_active }),
    onSuccess: () => {
      setSavedMsg('Updated team member access policy.');
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ['admin-profile'] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  if (isLoading) return <LoadingSkeleton count={4} variant="row" />;

  const profile = data?.profile;
  const profiles = data?.profiles || [];
  const canManageTeam = Boolean(data?.canManageTeam);

  return (
    <div className="max-w-4xl space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Admin Profile & RLS Access</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Manage your Supabase <span className="font-mono-tabular text-white">admin_profiles</span> record and team role permissions governed by Row-Level Security.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-2xl bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl bg-[#E62429]/12 ring-1 ring-inset ring-[#E62429]/40 px-4 py-3 text-sm text-white">
          {errorMsg}
        </div>
      )}

      {/* Own Profile Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateOwnMut.mutate();
        }}
        className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#181A20] ring-1 ring-inset ring-white/10 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">{profile?.display_name || 'Administrator'}</h2>
              <p className="text-xs text-[#A1A1AA]">{profile?.email}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge tone="accent" className="uppercase">{profile?.role || 'admin'}</Badge>
            <p className="text-[11px] font-mono-tabular text-[#71717A]">
              {profile?.last_login_at ? `Last sign-in ${new Date(profile.last_login_at).toLocaleDateString()}` : 'Active session'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Avatar URL</label>
            <input
              type="text"
              placeholder="https://..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Editorial Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Role notes or editorial focus..."
            className={CMS_TEXTAREA_CLASS}
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" disabled={updateOwnMut.isPending}>
            <Save className="w-4 h-4" /> {updateOwnMut.isPending ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>
      </form>

      {/* Team Profiles & RLS Access */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Authorized Admin Profiles</h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Rows visible here are filtered directly by Supabase RLS policies (<span className="font-mono-tabular text-white">auth.uid() = id OR is_super_admin()</span>).
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#71717A] shrink-0" />
        </div>

        <div className="overflow-x-auto rounded-2xl ring-1 ring-inset ring-white/10 bg-[#101116]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#71717A]">
                <th className="py-3 px-4 font-medium">Administrator</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {profiles.map((p: any) => (
                <tr key={p.id} className="hover:bg-[#181A20]/70 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-white">{p.display_name}</td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{p.email}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-xs">
                    {canManageTeam && p.id !== profile?.id ? (
                      <select
                        value={p.role}
                        onChange={(e) => toggleTeamMut.mutate({ id: p.id, role: e.target.value })}
                        className="h-8 px-2.5 rounded-lg bg-[#181A20] ring-1 ring-inset ring-white/10 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#E62429]/70"
                      >
                        <option value="super_admin">super_admin</option>
                        <option value="admin">admin</option>
                        <option value="editor">editor</option>
                      </select>
                    ) : (
                      <Badge tone={p.role === 'super_admin' ? 'accent' : 'neutral'}>{p.role}</Badge>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-xs">
                    {canManageTeam && p.id !== profile?.id ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => toggleTeamMut.mutate({ id: p.id, is_active: !p.is_active })}
                        className="h-8 px-2.5"
                      >
                        {p.is_active ? 'Active (Disable)' : 'Disabled (Enable)'}
                      </Button>
                    ) : (
                      <Badge tone={p.is_active ? 'success' : 'warning'}>{p.is_active ? 'Active' : 'Disabled'}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canManageTeam && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTeamMut.mutate();
          }}
          className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-4`}
        >
          <h3 className="font-display text-lg font-bold text-white">Provision Team Admin Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <input
              type="text"
              required
              placeholder="Display Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
            <input
              type="email"
              required
              placeholder="admin@domain.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Temporary Password (8+ chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as any)}
              className={CMS_INPUT_CLASS}
            >
              <option value="editor">editor</option>
              <option value="admin">admin</option>
              <option value="super_admin">super_admin</option>
            </select>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="accent" disabled={createTeamMut.isPending}>
              <Plus className="w-4 h-4" /> {createTeamMut.isPending ? 'Creating...' : 'Add Admin Profile'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
