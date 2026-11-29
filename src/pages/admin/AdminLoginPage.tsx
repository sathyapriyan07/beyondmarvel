import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Button, CMS_INPUT_CLASS } from '../../components/ui/Primitives';

export function AdminLoginPage() {
  usePageMeta('Admin Sign In', 'Private administrator access for BeyondMarvel CMS.');
  const { login, bootstrap, isAuthenticated, isRestoring, authError } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as any)?.from || '/admin';

  const statusQuery = useQuery({
    queryKey: ['admin-auth-status'],
    queryFn: adminApi.authStatus,
    staleTime: 0,
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const supabaseConfigured = statusQuery.data?.supabaseConfigured ?? true;
  const schemaReady = statusQuery.data?.schemaReady ?? true;
  const needsBootstrap = statusQuery.data?.needsBootstrap ?? false;

  useEffect(() => {
    if (!isRestoring && isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, isRestoring, navigate, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (needsBootstrap) {
        await bootstrap(email, password, displayName || undefined);
      } else {
        await login(email, password);
      }
      navigate(redirectTo, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-site min-h-screen bg-[#101010] text-white flex items-center justify-center px-4">
      <div className="bm-brutal-panel w-full max-w-md rounded-none bg-[#171717] border-2 border-[#F2EEE2] p-6 sm:p-8 shadow-[6px_6px_0_#050505]">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="inline-flex items-center">
            <img src="/assets/beyondmarvel-logo.png" alt="BeyondMarvel" className="w-14 h-14 object-contain" />
          </Link>
          <ShieldCheck className="w-5 h-5 text-[#A1A1AA]" />
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {needsBootstrap ? 'Claim Super Admin Profile' : 'Administrator Sign In'}
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1.5 leading-relaxed">
          {!supabaseConfigured
            ? 'Configure SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in server secrets and apply supabase/schema.sql.'
            : !schemaReady
            ? statusQuery.data?.schemaError ||
              'Apply supabase/schema.sql in your Supabase SQL Editor to initialize admin_profiles and RLS policies.'
            : needsBootstrap
            ? 'Create the initial super_admin Supabase Auth account and admin_profiles record.'
            : 'Public registration is disabled. Sign in with your Supabase administrator account.'}
        </p>

        {(error || authError) && (
          <div className="mt-4 rounded-xl ring-1 ring-inset ring-accent/45 bg-accent/12 px-3.5 py-2.5 text-sm text-white">
            {error || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {needsBootstrap && (
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                placeholder="Editor Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={CMS_INPUT_CLASS}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">Admin Email</label>
            <input
              type="email"
              required
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              {needsBootstrap ? 'Choose Password (min 8 characters)' : 'Password'}
            </label>
            <input
              type="password"
              required
              minLength={needsBootstrap ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={CMS_INPUT_CLASS}
            />
          </div>

          <Button
            type="submit"
            variant="danger"
            disabled={submitting || !supabaseConfigured}
            className="w-full h-11"
          >
            {submitting
              ? 'Verifying...'
              : needsBootstrap
              ? 'Create Super Admin'
              : 'Sign In to CMS'}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-center">
          <Link to="/" className="text-xs text-[#71717A] hover:text-white transition-colors">
            Return to BeyondMarvel Public Site
          </Link>
        </div>
      </div>
    </div>
  );
}
