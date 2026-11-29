import { lazy, Suspense, useLayoutEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { PageLoading } from './components/ui/States';

const HomePage = lazy(() => import('./pages/public/HomePage').then((module) => ({ default: module.HomePage })));
const MoviesPage = lazy(() => import('./pages/public/MoviesPage').then((module) => ({ default: module.MoviesPage })));
const MovieDetailPage = lazy(() => import('./pages/public/MovieDetailPage').then((module) => ({ default: module.MovieDetailPage })));
const SeriesPage = lazy(() => import('./pages/public/SeriesPage').then((module) => ({ default: module.SeriesPage })));
const SeriesDetailPage = lazy(() => import('./pages/public/SeriesDetailPage').then((module) => ({ default: module.SeriesDetailPage })));
const SeasonDetailPage = lazy(() => import('./pages/public/SeasonDetailPage').then((module) => ({ default: module.SeasonDetailPage })));
const CollectionsPage = lazy(() => import('./pages/public/CollectionsPage').then((module) => ({ default: module.CollectionsPage })));
const CollectionDetailPage = lazy(() => import('./pages/public/CollectionDetailPage').then((module) => ({ default: module.CollectionDetailPage })));
const CastDirectoryPage = lazy(() => import('./pages/public/CastDirectoryPage').then((module) => ({ default: module.CastDirectoryPage })));
const CastDetailPage = lazy(() => import('./pages/public/CastDetailPage').then((module) => ({ default: module.CastDetailPage })));
const CharactersPage = lazy(() => import('./pages/public/CharactersPage').then((module) => ({ default: module.CharactersPage })));
const CharacterDetailPage = lazy(() => import('./pages/public/CharacterDetailPage').then((module) => ({ default: module.CharacterDetailPage })));
const TimelinePage = lazy(() => import('./pages/public/TimelinePage').then((module) => ({ default: module.TimelinePage })));
const PhasesPage = lazy(() => import('./pages/public/PhasesPage').then((module) => ({ default: module.PhasesPage })));
const PhaseDetailPage = lazy(() => import('./pages/public/PhaseDetailPage').then((module) => ({ default: module.PhaseDetailPage })));
const SearchPage = lazy(() => import('./pages/public/SearchPage').then((module) => ({ default: module.SearchPage })));
const AboutPage = lazy(() => import('./pages/public/AboutPage').then((module) => ({ default: module.AboutPage })));

const AdminLayout = lazy(() => import('./components/layout/AdminLayout').then((module) => ({ default: module.AdminLayout })));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage').then((module) => ({ default: module.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })));
const AdminMoviesPage = lazy(() => import('./pages/admin/AdminMoviesPage').then((module) => ({ default: module.AdminMoviesPage })));
const AdminMovieFormPage = lazy(() => import('./pages/admin/AdminMovieFormPage').then((module) => ({ default: module.AdminMovieFormPage })));
const AdminEpisodesPage = lazy(() => import('./pages/admin/AdminSeriesPages').then((module) => ({ default: module.AdminEpisodesPage })));
const AdminSeasonsPage = lazy(() => import('./pages/admin/AdminSeriesPages').then((module) => ({ default: module.AdminSeasonsPage })));
const AdminSeriesFormPage = lazy(() => import('./pages/admin/AdminSeriesPages').then((module) => ({ default: module.AdminSeriesFormPage })));
const AdminSeriesListPage = lazy(() => import('./pages/admin/AdminSeriesPages').then((module) => ({ default: module.AdminSeriesListPage })));
const AdminCastPage = lazy(() => import('./pages/admin/AdminCastPage').then((module) => ({ default: module.AdminCastPage })));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCharactersPages').then((module) => ({ default: module.AdminCategoriesPage })));
const AdminCharacterFormPage = lazy(() => import('./pages/admin/AdminCharactersPages').then((module) => ({ default: module.AdminCharacterFormPage })));
const AdminCharactersListPage = lazy(() => import('./pages/admin/AdminCharactersPages').then((module) => ({ default: module.AdminCharactersListPage })));
const AdminCollectionDetailPage = lazy(() => import('./pages/admin/AdminCollectionsPage').then((module) => ({ default: module.AdminCollectionDetailPage })));
const AdminCollectionsListPage = lazy(() => import('./pages/admin/AdminCollectionsPage').then((module) => ({ default: module.AdminCollectionsListPage })));
const AdminTimelineDetailPage = lazy(() => import('./pages/admin/AdminTimelinesPage').then((module) => ({ default: module.AdminTimelineDetailPage })));
const AdminTimelinesListPage = lazy(() => import('./pages/admin/AdminTimelinesPage').then((module) => ({ default: module.AdminTimelinesListPage })));
const AdminPhasesPage = lazy(() => import('./pages/admin/AdminPhasesSagasPage').then((module) => ({ default: module.AdminPhasesPage })));
const AdminSagasPage = lazy(() => import('./pages/admin/AdminPhasesSagasPage').then((module) => ({ default: module.AdminSagasPage })));
const AdminHomepageBuilderPage = lazy(() => import('./pages/admin/AdminHomepageBuilderPage').then((module) => ({ default: module.AdminHomepageBuilderPage })));
const AdminTmdbImporterPage = lazy(() => import('./pages/admin/AdminTmdbImporterPage').then((module) => ({ default: module.AdminTmdbImporterPage })));
const AdminSyncPage = lazy(() => import('./pages/admin/AdminSyncPage').then((module) => ({ default: module.AdminSyncPage })));
const AdminMediaPage = lazy(() => import('./pages/admin/AdminMediaPage').then((module) => ({ default: module.AdminMediaPage })));
const AdminActivityPage = lazy(() => import('./pages/admin/AdminSettingsActivityPage').then((module) => ({ default: module.AdminActivityPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsActivityPage').then((module) => ({ default: module.AdminSettingsPage })));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage').then((module) => ({ default: module.AdminProfilePage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60_000,
      gcTime: 15 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 pt-36 pb-28 text-center space-y-4">
      <p className="text-xs font-mono-tabular text-[#A1A1AA]">404 · Sector Not Indexed</p>
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
        Page Not Found
      </h1>
      <p className="text-sm text-[#A1A1AA]">
        The requested BeyondMarvel record or timeline coordinates could not be located.
      </p>
      <div className="pt-2">
        <Link
          to="/"
          className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-accent hover:bg-[#CF1D22] text-sm font-semibold text-white transition-colors"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public Discovery Encyclopedia */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/movies" element={<MoviesPage />} />
                <Route path="/movies/:slug" element={<MovieDetailPage />} />
                <Route path="/series" element={<SeriesPage />} />
                <Route path="/series/:slug" element={<SeriesDetailPage />} />
                <Route path="/series/:slug/season/:number" element={<SeasonDetailPage />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/collections/:slug" element={<CollectionDetailPage />} />
                <Route path="/cast" element={<CastDirectoryPage />} />
                <Route path="/cast/:slug" element={<CastDetailPage />} />
                <Route path="/characters" element={<CharactersPage />} />
                <Route path="/characters/:slug" element={<CharacterDetailPage />} />
                <Route path="/timeline" element={<TimelinePage />} />
                <Route path="/phases" element={<PhasesPage />} />
                <Route path="/phases/:slug" element={<PhaseDetailPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Admin Auth */}
              <Route
                path="/admin/login"
                element={
                  <Suspense fallback={<PageLoading />}>
                    <AdminLoginPage />
                  </Suspense>
                }
              />

              {/* Private Admin CMS */}
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<PageLoading />}>
                    <AdminLayout />
                  </Suspense>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="movies" element={<AdminMoviesPage />} />
                <Route path="movies/new" element={<AdminMovieFormPage />} />
                <Route path="movies/:id" element={<AdminMovieFormPage />} />
                <Route path="series" element={<AdminSeriesListPage />} />
                <Route path="series/new" element={<AdminSeriesFormPage />} />
                <Route path="series/:id" element={<AdminSeriesFormPage />} />
                <Route path="seasons" element={<AdminSeasonsPage />} />
                <Route path="episodes" element={<AdminEpisodesPage />} />
                <Route path="cast" element={<AdminCastPage />} />
                <Route path="cast/:id" element={<AdminCastPage />} />
                <Route path="characters" element={<AdminCharactersListPage />} />
                <Route path="characters/new" element={<AdminCharacterFormPage />} />
                <Route path="characters/:id" element={<AdminCharacterFormPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="collections" element={<AdminCollectionsListPage />} />
                <Route path="collections/:id" element={<AdminCollectionDetailPage />} />
                <Route path="timelines" element={<AdminTimelinesListPage />} />
                <Route path="timelines/:id" element={<AdminTimelineDetailPage />} />
                <Route path="phases" element={<AdminPhasesPage />} />
                <Route path="sagas" element={<AdminSagasPage />} />
                <Route path="homepage" element={<AdminHomepageBuilderPage />} />
                <Route path="tmdb" element={<AdminTmdbImporterPage />} />
                <Route path="sync" element={<AdminSyncPage />} />
                <Route path="media" element={<AdminMediaPage />} />
                <Route path="activity" element={<AdminActivityPage />} />
                <Route path="profile" element={<AdminProfilePage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
