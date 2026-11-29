import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';

import { HomePage } from './pages/public/HomePage';
import { MoviesPage } from './pages/public/MoviesPage';
import { MovieDetailPage } from './pages/public/MovieDetailPage';
import { SeriesPage } from './pages/public/SeriesPage';
import { SeriesDetailPage } from './pages/public/SeriesDetailPage';
import { SeasonDetailPage } from './pages/public/SeasonDetailPage';
import { CollectionsPage } from './pages/public/CollectionsPage';
import { CollectionDetailPage } from './pages/public/CollectionDetailPage';
import { CastDirectoryPage } from './pages/public/CastDirectoryPage';
import { CastDetailPage } from './pages/public/CastDetailPage';
import { CharactersPage } from './pages/public/CharactersPage';
import { CharacterDetailPage } from './pages/public/CharacterDetailPage';
import { TimelinePage } from './pages/public/TimelinePage';
import { PhasesPage } from './pages/public/PhasesPage';
import { PhaseDetailPage } from './pages/public/PhaseDetailPage';
import { SearchPage } from './pages/public/SearchPage';
import { AboutPage } from './pages/public/AboutPage';

import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminMoviesPage } from './pages/admin/AdminMoviesPage';
import { AdminMovieFormPage } from './pages/admin/AdminMovieFormPage';
import {
  AdminEpisodesPage,
  AdminSeasonsPage,
  AdminSeriesFormPage,
  AdminSeriesListPage,
} from './pages/admin/AdminSeriesPages';
import { AdminCastPage } from './pages/admin/AdminCastPage';
import {
  AdminCategoriesPage,
  AdminCharacterFormPage,
  AdminCharactersListPage,
} from './pages/admin/AdminCharactersPages';
import {
  AdminCollectionDetailPage,
  AdminCollectionsListPage,
} from './pages/admin/AdminCollectionsPage';
import {
  AdminTimelineDetailPage,
  AdminTimelinesListPage,
} from './pages/admin/AdminTimelinesPage';
import {
  AdminPhasesPage,
  AdminSagasPage,
} from './pages/admin/AdminPhasesSagasPage';
import { AdminHomepageBuilderPage } from './pages/admin/AdminHomepageBuilderPage';
import { AdminTmdbImporterPage } from './pages/admin/AdminTmdbImporterPage';
import { AdminSyncPage } from './pages/admin/AdminSyncPage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import {
  AdminActivityPage,
  AdminSettingsPage,
} from './pages/admin/AdminSettingsActivityPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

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
          className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-[#E62429] hover:bg-[#CF1D22] text-sm font-semibold text-white transition-colors"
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
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Private Admin CMS */}
              <Route path="/admin" element={<AdminLayout />}>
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
