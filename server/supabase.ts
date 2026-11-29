import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type AdminRole = 'super_admin' | 'admin' | 'editor';

export interface AdminProfile {
  id: string;
  email: string;
  display_name: string;
  role: AdminRole;
  avatar_url: string | null;
  bio: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export const SUPABASE_MEDIA_BUCKET = 'beyondmarvel-media';

function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || '').trim();
}

function getSupabaseAnonKey(): string {
  return (process.env.SUPABASE_ANON_KEY || '').trim();
}

function getSupabaseServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

export function hasSupabaseServiceRole(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

export function getSupabaseAnonClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in server secrets.');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Returns a per-request Supabase client scoped to the authenticated admin's JWT.
 * PostgreSQL Row-Level Security (RLS) policies evaluate `auth.uid()` and `public.is_active_admin()`
 * directly against this token on every query and mutation.
 */
export function getSupabaseUserClient(accessToken: string): SupabaseClient {
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in server secrets.');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Privileged service-role client used exclusively on the server for initial super_admin
 * bootstrap checks and super_admin team invitations. Never exposed to the browser.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in server secrets for privileged admin setup.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function sanitizePostgrestSearch(raw: string): string {
  return raw.replace(/[,%()]/g, ' ').trim();
}

// ============================================================================
// Admin Profile Queries (RLS-Enforced via User-Scoped Client)
// ============================================================================

export async function getAdminProfilesCount(): Promise<number> {
  if (!hasSupabaseServiceRole()) return 0;
  const adminClient = getSupabaseAdminClient();
  const { count, error, status } = await adminClient
    .from('admin_profiles')
    .select('id', { count: 'exact' })
    .limit(1);
  if (error) {
    const detail = [error.message, error.code, error.hint, status ? `HTTP ${status}` : '']
      .filter(Boolean)
      .join(' · ');
    throw new Error(`Unable to inspect admin_profiles table${detail ? `: ${detail}` : ''}`);
  }
  return count ?? 0;
}

export async function fetchAdminProfile(client: SupabaseClient, userId: string): Promise<AdminProfile | null> {
  const { data, error } = await client
    .from('admin_profiles')
    .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Admin profile query failed: ${error.message}`);
  }
  return (data as AdminProfile | null) ?? null;
}

export async function listAdminProfiles(client: SupabaseClient): Promise<AdminProfile[]> {
  const { data, error } = await client
    .from('admin_profiles')
    .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Admin profiles query failed: ${error.message}`);
  }
  return (data as AdminProfile[]) || [];
}

export async function updateOwnAdminProfile(
  client: SupabaseClient,
  userId: string,
  patch: { display_name?: string; avatar_url?: string | null; bio?: string | null }
): Promise<AdminProfile> {
  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.display_name !== undefined) updatePayload.display_name = patch.display_name;
  if (patch.avatar_url !== undefined) updatePayload.avatar_url = patch.avatar_url;
  if (patch.bio !== undefined) updatePayload.bio = patch.bio;

  const { data, error } = await client
    .from('admin_profiles')
    .update(updatePayload)
    .eq('id', userId)
    .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to update admin profile under RLS policy.');
  }
  return data as AdminProfile;
}

export async function updateAdminProfileAsSuperAdmin(
  client: SupabaseClient,
  targetId: string,
  patch: { display_name?: string; role?: AdminRole; is_active?: boolean; bio?: string | null }
): Promise<AdminProfile> {
  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.display_name !== undefined) updatePayload.display_name = patch.display_name;
  if (patch.role !== undefined) updatePayload.role = patch.role;
  if (patch.is_active !== undefined) updatePayload.is_active = patch.is_active;
  if (patch.bio !== undefined) updatePayload.bio = patch.bio;

  const { data, error } = await client
    .from('admin_profiles')
    .update(updatePayload)
    .eq('id', targetId)
    .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to update target admin profile.');
  }
  return data as AdminProfile;
}

export async function touchAdminLastLogin(client: SupabaseClient, userId: string): Promise<void> {
  await client
    .from('admin_profiles')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', userId);
}
