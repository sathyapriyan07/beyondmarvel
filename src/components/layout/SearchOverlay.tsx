import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { publicApi } from '../../lib/api';
import { Artwork } from '../ui/Artwork';
import { formatYear } from '../../lib/utils';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setDebounced('');
    }
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    publicApi
      .search(debounced)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debounced, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    goTo(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const hasResults =
    data &&
    (data.movies?.length ||
      data.series?.length ||
      data.characters?.length ||
      data.cast?.length ||
      data.collections?.length ||
      data.phases?.length);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-[#101010]/95 flex items-start justify-center pt-14 sm:pt-22 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global MCU Search"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-3xl rounded-none border-2 border-[#F2EEE2] bg-[#171717] overflow-hidden shadow-[6px_6px_0_#050505]"
          >
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b-2 border-[#77736A]"
            >
              <Search className="w-5 h-5 text-text-secondary shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search movies, series, characters, cast, collections, phases..."
                className="w-full bg-transparent text-white placeholder-text-muted text-base sm:text-lg focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs text-text-secondary hover:text-white px-2 py-1 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="w-9 h-9 inline-flex items-center justify-center rounded-none border-2 border-[#77736A] text-[#C5C1B7] hover:text-white hover:bg-[#202020] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </form>

            <div className="max-h-[68vh] overflow-y-auto bm-scrollbar p-4 sm:p-6 space-y-6">
              {!debounced && data?.popularSearches?.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-text-muted mb-3">Popular MCU Searches</p>
                  <div className="flex flex-wrap gap-2">
                    {data.popularSearches.map((term: string) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="px-3.5 py-1.5 text-sm rounded-none bg-[#202020] border-2 border-[#77736A] text-[#D4D4D8] hover:text-white hover:border-white transition-colors cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {loading && <p className="text-sm text-text-secondary">Searching BeyondMarvel...</p>}

              {debounced && !loading && !hasResults && (
                <div className="py-10 text-center">
                  <p className="text-base font-medium text-white">No matches for "{debounced}"</p>
                  <p className="text-sm text-text-secondary mt-1">
                    Try searching for an Avenger, series, phase, or actor name.
                  </p>
                </div>
              )}

              {debounced && hasResults && (
                <div className="space-y-6">
                  {data.movies?.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary mb-2.5">Movies</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {data.movies.map((m: any) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => goTo(`/movies/${m.slug}`)}
                            className="flex items-center gap-3 p-2.5 rounded-none bg-[#202020] border-2 border-[#77736A] hover:border-accent hover:bg-[#252525] text-left transition-colors cursor-pointer"
                          >
                            <div className="w-10 aspect-2/3 rounded-lg overflow-hidden shrink-0 bg-secondary">
                              <Artwork src={m.poster_url} alt={m.title} title={m.title} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-semibold text-white truncate">{m.title}</p>
                              <p className="text-xs text-text-secondary font-mono-tabular">
                                {formatYear(m.release_date)}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.series?.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary mb-2.5">Series</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {data.series.map((s: any) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => goTo(`/series/${s.slug}`)}
                            className="flex items-center gap-3 p-2.5 rounded-none bg-[#202020] border-2 border-[#77736A] hover:border-accent hover:bg-[#252525] text-left transition-colors cursor-pointer"
                          >
                            <div className="w-10 aspect-2/3 rounded-lg overflow-hidden shrink-0 bg-secondary">
                              <Artwork src={s.poster_url} alt={s.title} title={s.title} subtitle="Series" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-semibold text-white truncate">{s.title}</p>
                              <p className="text-xs text-text-secondary font-mono-tabular">
                                {formatYear(s.first_air_date)}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.characters?.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary mb-2.5">Characters</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {data.characters.map((ch: any) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => goTo(`/characters/${ch.slug}`)}
                            className="flex items-center gap-3 p-2.5 rounded-none bg-[#202020] border-2 border-[#77736A] hover:border-accent hover:bg-[#252525] text-left transition-colors cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-secondary">
                              <Artwork src={ch.portrait_url} alt={ch.name} title={ch.name} variant="portrait" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-bold text-white truncate">{ch.name}</p>
                              <p className="text-xs text-text-secondary truncate">{ch.species || 'MCU Character'}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.cast?.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-text-secondary mb-2.5">Cast & Crew</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {data.cast.map((p: any) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => goTo(`/cast/${p.slug}`)}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-elevated ring-1 ring-inset ring-white/8 hover:ring-white/25 hover:bg-card text-left transition-all cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-secondary">
                              <Artwork src={p.profile_url} alt={p.name} title={p.name} variant="portrait" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">{p.name}</p>
                              <p className="text-xs text-text-secondary">{p.known_for_department || 'Cast'}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(data.collections?.length > 0 || data.phases?.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {data.collections?.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-text-secondary mb-2">Collections</p>
                          <div className="space-y-1.5">
                            {data.collections.map((c: any) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => goTo(`/collections/${c.slug}`)}
                                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-elevated ring-1 ring-inset ring-white/8 hover:ring-white/25 text-sm text-white transition-all cursor-pointer"
                              >
                                {c.title}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {data.phases?.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-text-secondary mb-2">MCU Phases</p>
                          <div className="space-y-1.5">
                            {data.phases.map((ph: any) => (
                              <button
                                key={ph.id}
                                type="button"
                                onClick={() => goTo(`/phases/${ph.slug}`)}
                                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-elevated ring-1 ring-inset ring-white/8 hover:ring-white/25 text-sm text-white transition-all cursor-pointer"
                              >
                                {ph.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-white/10 flex justify-end">
                    <button
                      type="button"
                      onClick={() => goTo(`/search?q=${encodeURIComponent(debounced)}`)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-white hover:text-accent transition-colors cursor-pointer"
                    >
                      View all results <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
