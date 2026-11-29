import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type AdminProfile,
  type AdminRole,
  fetchAdminProfile,
  getAdminProfilesCount,
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  getSupabaseUserClient,
  hasSupabaseServiceRole,
  isSupabaseConfigured,
  touchAdminLastLogin,
} from './supabase.ts';

export type AdminPrincipal = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  avatar_url: string | null;
  bio: string | null;
  is_active: boolean;
  last_login_at: string | null;
};

export class InvalidAdminSessionError extends Error {}

type AdminSessionResult = {
  token: string;
  refreshToken: string;
  user: AdminPrincipal;
};

export interface AuthenticatedRequest extends Request {
  admin?: AdminPrincipal;
  accessToken?: string;
  supabase?: SupabaseClient;
}

function toPrincipal(profile: AdminProfile): AdminPrincipal {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.display_name,
    role: profile.role,
    avatar_url: profile.avatar_url,
    bio: profile.bio,
    is_active: profile.is_active,
    last_login_at: profile.last_login_at,
  };
}

export async function getAuthStatus(): Promise<{
  supabaseConfigured: boolean;
  hasServiceRole: boolean;
  needsBootstrap: boolean;
  schemaReady: boolean;
  schemaError?: string;
}> {
  const configured = isSupabaseConfigured();
  const hasServiceRole = hasSupabaseServiceRole();
  if (!configured) {
    return {
      supabaseConfigured: false,
      hasServiceRole,
      needsBootstrap: false,
      schemaReady: false,
    };
  }

  // Verify public schema availability with anon key (doesn't require service_role key)
  const anonClient = getSupabaseAnonClient();
  const { error: schemaCheckErr } = await anonClient.from('site_settings').select('key').limit(1);
  if (schemaCheckErr && (schemaCheckErr.code === '42P01' || schemaCheckErr.code === 'PGRST205')) {
    return {
      supabaseConfigured: true,
      hasServiceRole,
      needsBootstrap: false,
      schemaReady: false,
      schemaError: 'Apply supabase/schema.sql in your Supabase SQL Editor to create the database tables.',
    };
  }

  if (!hasServiceRole) {
    return {
      supabaseConfigured: true,
      hasServiceRole: false,
      needsBootstrap: false,
      schemaReady: true,
    };
  }

  try {
    const count = await getAdminProfilesCount();
    return {
      supabaseConfigured: true,
      hasServiceRole: true,
      needsBootstrap: count === 0,
      schemaReady: true,
    };
  } catch (err: any) {
    // Do not disable standard sign-in if only the service_role bootstrap check failed
    return {
      supabaseConfigured: true,
      hasServiceRole: true,
      needsBootstrap: false,
      schemaReady: true,
      schemaError: err.message || undefined,
    };
  }
}

export async function bootstrapAdminUser(
  email: string,
  password: string,
  displayName: string
): Promise<AdminSessionResult> {
  if (!isSupabaseConfigured() || !hasSupabaseServiceRole()) {
    throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY must be configured before claiming the initial admin.');
  }

  const existingCount = await getAdminProfilesCount();
  if (existingCount > 0) {
    throw new Error('An administrator account has already been configured.');
  }

  const adminClient = getSupabaseAdminClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });

  if (createErr || !created.user) {
    throw new Error(createErr?.message || 'Failed to create Supabase Auth administrator account.');
  }

  const { data: profile, error: profErr } = await adminClient
    .from('admin_profiles')
    .insert({
      id: created.user.id,
      email: normalizedEmail,
      display_name: displayName,
      role: 'super_admin',
      is_active: true,
      last_login_at: new Date().toISOString(),
    })
    .select('id, email, display_name, role, avatar_url, bio, is_active, last_login_at, created_at, updated_at')
    .single();

  if (profErr || !profile) {
    await adminClient.auth.admin.deleteUser(created.user.id).catch(() => {});
    throw new Error(profErr?.message || 'Failed to create initial admin_profiles record.');
  }

  const anonClient = getSupabaseAnonClient();
  const { data: signInData, error: signInErr } = await anonClient.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (signInErr || !signInData.session) {
    throw new Error(signInErr?.message || 'Administrator created, but initial sign-in failed.');
  }

  return {
    token: signInData.session.access_token,
    refreshToken: signInData.session.refresh_token,
    user: toPrincipal(profile as AdminProfile),
  };
}

export async function authenticateAdmin(
  email: string,
  password: string
): Promise<AdminSessionResult> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in server secrets.');
  }

  const anonClient = getSupabaseAnonClient();
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await anonClient.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error || !data.session || !data.user) {
    throw new Error(error?.message || 'Invalid email or password.');
  }

  const accessToken = data.session.access_token;
  const userClient = getSupabaseUserClient(accessToken);
  const profile = await fetchAdminProfile(userClient, data.user.id);

  if (!profile) {
    throw new Error('Signed in to Supabase Auth, but no matching row exists in public.admin_profiles for this user.');
  }
  if (!profile.is_active) {
    throw new Error('This administrator profile is disabled (is_active = false).');
  }

  await touchAdminLastLogin(userClient, profile.id);
  return {
    token: accessToken,
    refreshToken: data.session.refresh_token,
    user: toPrincipal(profile),
  };
}

export async function refreshAdminSession(refreshToken: string): Promise<AdminSessionResult> {
  const anonClient = getSupabaseAnonClient();
  const { data, error } = await anonClient.auth.refreshSession({ refresh_token: refreshToken });

  if (error || !data.session || !data.user) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 429 || (status !== undefined && status >= 500)) {
      throw new Error(error?.message || 'Supabase authentication is temporarily unavailable.');
    }
    throw new InvalidAdminSessionError(error?.message || 'Admin session expired.');
  }

  const userClient = getSupabaseUserClient(data.session.access_token);
  const profile = await fetchAdminProfile(userClient, data.user.id);
  if (!profile || !profile.is_active) {
    throw new InvalidAdminSessionError('This administrator profile is disabled or no longer exists.');
  }

  return {
    token: data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: toPrincipal(profile),
  };
}

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured in server environment secrets.' });
    return;
  }

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const userClient = getSupabaseUserClient(token);
    const { data, error } = await userClient.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired Supabase session token' });
      return;
    }

    const profile = await fetchAdminProfile(userClient, data.user.id);
    if (!profile || !profile.is_active) {
      res.status(403).json({ error: 'Access denied: active admin_profiles record required by RLS' });
      return;
    }

    req.admin = toPrincipal(profile);
    req.accessToken = token;
    req.supabase = userClient;
    next();
  } catch (err: any) {
    res.status(401).json({ error: err.message || 'Authentication verification failed' });
  }
}

export async function logAdminActivity(
  supabase: SupabaseClient,
  adminEmail: string,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string
): Promise<void> {
  await supabase.from('admin_activity_logs').insert({
    admin_email: adminEmail,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
  });
}
