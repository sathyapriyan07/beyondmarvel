import { Link } from 'react-router-dom';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t-4 border-[#F2EEE2] bg-[#101010] mt-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b-2 border-[#77736A]">
          <div className="md:col-span-5 max-w-md border-l-4 border-[#E62429] pl-5">
            <Link to="/" className="inline-flex items-center">
              <img src="/assets/beyondmarvel-logo.png" alt="BeyondMarvel" className="w-16 h-16 object-contain" />
            </Link>
            <p className="text-sm text-[#A1A1AA] mt-3 leading-relaxed">
              An editorial discovery encyclopedia for Marvel Cinematic Universe films, series, episodes, characters, cast filmographies, and canonical timelines.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-medium text-white mb-3">Browse</p>
            <ul className="space-y-2 text-sm text-[#A1A1AA]">
              <li><Link to="/movies" className="hover:text-white transition-colors">Movies</Link></li>
              <li><Link to="/series" className="hover:text-white transition-colors">Series</Link></li>
              <li><Link to="/collections" className="hover:text-white transition-colors">Collections</Link></li>
              <li><Link to="/characters" className="hover:text-white transition-colors">Characters</Link></li>
              <li><Link to="/cast" className="hover:text-white transition-colors">Cast & Crew</Link></li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-medium text-white mb-3">Chronology & Platform</p>
            <ul className="space-y-2 text-sm text-[#A1A1AA]">
              <li><Link to="/timeline" className="hover:text-white transition-colors">MCU Timeline</Link></li>
              <li><Link to="/phases" className="hover:text-white transition-colors">Phases & Sagas</Link></li>
              <li><Link to="/search" className="hover:text-white transition-colors">Search Archive</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About BeyondMarvel</Link></li>
              <li><Link to="/admin" className="hover:text-white transition-colors">Editorial CMS</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#71717A]">
          <p>© {year} BeyondMarvel. Unaffiliated fan discovery encyclopedia.</p>
          <p>Film, series, and person metadata powered by TMDB API when configured.</p>
        </div>
      </div>
    </footer>
  );
}
