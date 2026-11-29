import { Suspense, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Clapperboard,
  Clock,
  DownloadCloud,
  ExternalLink,
  Film,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Shield,
  Tags,
  Tv,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';
import { ErrorState, PageLoading } from '../ui/States';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/movies', label: 'Movies', icon: Film },
  { to: '/admin/series', label: 'Series', icon: Tv },
  { to: '/admin/seasons', label: 'Seasons', icon: Clapperboard },
  { to: '/admin/episodes', label: 'Episodes', icon: Clapperboard },
  { to: '/admin/cast', label: 'Cast & Crew', icon: Users },
  { to: '/admin/characters', label: 'Characters', icon: Shield },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/collections', label: 'Collections', icon: FolderKanban },
  { to: '/admin/timelines', label: 'Timelines', icon: Clock },
  { to: '/admin/phases', label: 'Phases', icon: Layers },
  { to: '/admin/sagas', label: 'Sagas', icon: Layers },
  { to: '/admin/homepage', label: 'Homepage Builder', icon: Home },
  { to: '/admin/tmdb', label: 'TMDB Importer', icon: DownloadCloud },
  { to: '/admin/sync', label: 'Synchronization', icon: RefreshCw },
  { to: '/admin/media', label: 'Media Library', icon: ImageIcon },
  { to: '/admin/activity', label: 'Activity Logs', icon: Activity },
  { to: '/admin/profile', label: 'Admin Profile', icon: UserCheck },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const { isAuthenticated, user, logout, isRestoring, authError } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const location = useLocation();

  const handleLogout = async () => {
    setLogoutError(null);
    try {
      await logout();
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  };

  if (isRestoring) {
    return <PageLoading />;
  }

  if (!isAuthenticated) {
    if (authError) {
      return (
        <div className="admin-site min-h-screen bg-[#101010] px-4 py-16 text-white">
          <ErrorState message={authError} onRetry={() => window.location.reload()} />
        </div>
      );
    }
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const activeNav =
    ADMIN_NAV.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    )?.label || 'Workspace';

  const renderLinks = (onNavigate?: () => void) =>
    ADMIN_NAV.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 px-3 py-2 rounded-none text-sm font-medium transition-colors whitespace-nowrap border-l-4',
              isActive
                ? 'bg-[#202020] text-white border-accent'
                : 'text-[#C5C1B7] border-transparent hover:text-white hover:bg-[#202020]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-accent' : 'text-[#71717A]')} />
              <span className="truncate flex-1">{item.label}</span>
              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />}
            </>
          )}
        </NavLink>
      );
    });

  return (
    <div className="admin-site min-h-screen bg-[#101010] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r-2 border-[#77736A] bg-[#141414] shrink-0">
        <div className="h-16 px-5 flex items-center justify-between border-b-2 border-[#77736A]">
          <Link to="/admin" className="inline-flex items-center">
            <img src="/assets/beyondmarvel-logo.png" alt="BeyondMarvel" className="w-12 h-12 object-contain" />
          </Link>
          <span className="text-[11px] font-mono-tabular text-[#A1A1AA] px-2 py-0.5 rounded-md bg-[#181A20] ring-1 ring-inset ring-white/10">
            CMS
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto bm-scrollbar p-3 space-y-0.5" aria-label="Admin Navigation">
          {renderLinks()}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <Link to="/admin/profile" className="block min-w-0 hover:opacity-85 transition-opacity">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-[#71717A] truncate">{user?.email}</p>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-[#181A20] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#181A20] ring-1 ring-inset ring-white/10 text-[#A1A1AA] hover:text-accent transition-colors cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-72 bg-[#141414] border-r-2 border-[#77736A] flex flex-col relative z-10"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b-2 border-[#77736A]">
                <span className="inline-flex items-center">
                  <img src="/assets/beyondmarvel-logo.png" alt="BeyondMarvel" className="w-12 h-12 object-contain" />
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-lg text-[#A1A1AA] hover:text-white cursor-pointer"
                  aria-label="Close admin menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto bm-scrollbar p-3 space-y-0.5">
                {renderLinks(() => setSidebarOpen(false))}
              </nav>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 bg-black/85"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="admin-topbar sticky top-0 z-30 h-16 border-b-2 border-[#77736A] bg-[#101010] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-xl bg-[#101116] ring-1 ring-inset ring-white/10 text-white cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#71717A] truncate">
              Editorial CMS <span className="mx-1.5 text-white/25">/</span>
              <span className="text-white font-medium">{activeNav}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#101116] ring-1 ring-inset ring-white/10 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> View Live Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="h-8 px-3 rounded-lg bg-[#101116] ring-1 ring-inset ring-white/10 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-360 w-full mx-auto">
          {logoutError && (
            <p className="mb-4 border-2 border-accent bg-secondary p-3 text-sm text-white" role="alert">
              Sign out failed: {logoutError}
            </p>
          )}
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
