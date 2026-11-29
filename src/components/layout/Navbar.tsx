import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/movies', label: 'Movies' },
  { to: '/series', label: 'Series' },
  { to: '/collections', label: 'Collections' },
  { to: '/characters', label: 'Characters' },
  { to: '/cast', label: 'Cast' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/phases', label: 'Phases' },
];

export function Navbar({
  onOpenSearch,
  theme,
  onToggleTheme,
}: {
  onOpenSearch: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isDetailPage = /^\/(movies|series|collections|characters|cast|phases)\//.test(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const solidHeader = scrolled || (!isHome && !isDetailPage) || mobileOpen;

  return (
    <>
      <header
        className={cn(
          'public-nav-header fixed top-0 left-0 right-0 z-40 transition-colors duration-150',
          solidHeader
            ? 'bg-[#101010]'
            : 'bg-[#101010]/85'
        )}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <Link
            to="/"
            className="inline-flex items-center shrink-0"
          >
            <img src="/assets/beyondmarvel-logo.png" alt="BeyondMarvel" className="w-12 h-12 object-contain" />
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-medium uppercase tracking-wide" aria-label="Primary">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative whitespace-nowrap shrink-0 py-1.5 transition-colors duration-150',
                    isActive ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="bm-nav-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#E62429]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-pressed={theme === 'light'}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="theme-toggle inline-flex items-center justify-center w-11 h-11 rounded-none bg-[#171717] border-2 border-[#77736A] text-[#C5C1B7] hover:text-white hover:border-white transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search MCU"
              className="inline-flex items-center gap-2 h-11 px-3.5 rounded-none bg-[#171717] border-2 border-[#77736A] text-sm text-[#C5C1B7] hover:text-white hover:border-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-none bg-[#171717] border-2 border-[#E62429] border-b-4 text-white cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-30 lg:hidden bg-[#101010] pt-20 px-6 pb-8 overflow-y-auto border-t-4 border-[#E62429]"
          >
            <nav className="flex flex-col divide-y divide-white/8" aria-label="Mobile Navigation">
              {[...NAV_LINKS, { to: '/about', label: 'About' }].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'py-4 px-2 text-sm font-medium uppercase tracking-wide flex items-center justify-between transition-colors',
                      isActive ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#E62429]" />}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
