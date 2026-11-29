import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { Artwork } from '../ui/Artwork';
import { MetadataRow } from '../ui/Primitives';
import { cn, formatRuntime, formatYear, safeImageUrl } from '../../lib/utils';
import { getYouTubeVideoId } from '../../../shared/youtube';

export function SectionHeader({
  title,
  subtitle,
  actionLabel = 'View All',
  actionTo,
  className,
}: {
  title: string;
  subtitle?: string | null;
  actionLabel?: string;
  actionTo?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4 mb-5', className)}>
      <div className="min-w-0">
        {actionTo ? (
          <Link to={actionTo} className="group inline-flex items-center gap-1.5">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
              {title}
            </h2>
            <ChevronRight className="w-5 h-5 text-[#71717A] group-hover:text-white group-hover:translate-x-0.5 transition-all duration-200 shrink-0" />
          </Link>
        ) : (
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
            {title}
          </h2>
        )}
        {subtitle && <p className="text-sm text-[#A1A1AA] mt-1 line-clamp-1">{subtitle}</p>}
      </div>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#A1A1AA] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel} <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}

type RailVariant = 'poster' | 'landscape' | 'character' | 'cast' | 'castCompact' | 'featured';

const RAIL_ITEM_WIDTHS: Record<RailVariant, string> = {
  poster: 'w-[44vw] sm:w-[29vw] md:w-[21vw] lg:w-[15.4%] shrink-0 snap-start',
  landscape: 'w-[78vw] sm:w-[44vw] md:w-[31vw] lg:w-[23.6%] shrink-0 snap-start',
  featured: 'w-[84vw] sm:w-[58vw] md:w-[44vw] lg:w-[31.8%] shrink-0 snap-start',
  character: 'w-[43vw] sm:w-[29vw] md:w-[21vw] lg:w-[15.4%] shrink-0 snap-start',
  cast: 'w-[38vw] sm:w-[23vw] md:w-[17vw] lg:w-[12.8%] shrink-0 snap-start',
  castCompact: 'w-[28vw] sm:w-[17vw] md:w-[12vw] lg:w-[9.5%] shrink-0 snap-start',
};

export function ContentRail({
  children,
  className,
}: {
  children: ReactNode;
  variant?: RailVariant;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(320, el.clientWidth * 0.82);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <div className={cn('relative group/shelf', className)}>
      <button
        type="button"
        onClick={() => scrollByAmount(-1)}
        aria-label="Scroll left"
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-[#101116]/90 backdrop-blur-md ring-1 ring-white/15 text-white hover:bg-[#1C1E25] hover:ring-white/30 opacity-0 group-hover/shelf:opacity-100 transition-all duration-200 absolute left-2 top-[38%] -translate-y-1/2 z-20 shadow-xl cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <div
        ref={trackRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth py-1"
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollByAmount(1)}
        aria-label="Scroll right"
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-[#101116]/90 backdrop-blur-md ring-1 ring-white/15 text-white hover:bg-[#1C1E25] hover:ring-white/30 opacity-0 group-hover/shelf:opacity-100 transition-all duration-200 absolute right-2 top-[38%] -translate-y-1/2 z-20 shadow-xl cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}

export const AppleTvShelf = ContentRail;

export function getRailItemClass(variant: RailVariant = 'poster') {
  return RAIL_ITEM_WIDTHS[variant];
}

export function ContentGrid({
  children,
  variant = 'poster',
  className,
}: {
  children: ReactNode;
  variant?: 'poster' | 'landscape' | 'character' | 'cast' | 'featured';
  className?: string;
}) {
  const layouts = {
    poster: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6',
    landscape: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6',
    featured: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6',
    character: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-6',
    cast: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6',
  };
  return <div className={cn(layouts[variant], className)}>{children}</div>;
}

export function MovieCard({ movie }: { movie: any }) {
  const artwork = movie.custom_poster_url || movie.poster_url || movie.custom_backdrop_url || movie.backdrop_url;
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : null;
  const isBackdropFallback = !movie.custom_poster_url && !movie.poster_url;

  return (
    <Link to={`/movies/${movie.slug}`} className="group block">
      <div className="relative aspect-[2/3] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.03] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={artwork}
          alt={movie.title}
          title={movie.title}
          subtitle={movie.phase_name || 'MCU Film'}
          variant={isBackdropFallback ? 'backdrop' : 'poster'}
          className="transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
        {(rating || movie.phase_name) && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-white/95 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
            <span className="truncate text-[#A1A1AA]">{movie.phase_name || 'Film'}</span>
            {rating && <span className="text-white font-semibold shrink-0">{rating}</span>}
          </div>
        )}
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-sm sm:text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {movie.title}
        </h3>
        <p className="text-xs text-[#A1A1AA] font-mono-tabular truncate">
          {formatYear(movie.release_date)}
          {movie.runtime ? ` · ${formatRuntime(movie.runtime)}` : ''}
          {!movie.runtime && movie.phase_name ? ` · ${movie.phase_name}` : ''}
        </p>
      </div>
    </Link>
  );
}

export function SeriesCard({ series }: { series: any }) {
  const artwork = series.custom_poster_url || series.poster_url || series.custom_backdrop_url || series.backdrop_url;
  const rating = series.vote_average ? series.vote_average.toFixed(1) : null;
  const isBackdropFallback = !series.custom_poster_url && !series.poster_url;

  return (
    <Link to={`/series/${series.slug}`} className="group block">
      <div className="relative aspect-[2/3] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.03] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={artwork}
          alt={series.title}
          title={series.title}
          subtitle={series.phase_name ? `${series.phase_name} · Series` : 'MCU Series'}
          variant={isBackdropFallback ? 'backdrop' : 'poster'}
          className="transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
        {(rating || series.phase_name) && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-white/95 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
            <span className="truncate text-[#A1A1AA]">{series.phase_name || 'Series'}</span>
            {rating && <span className="text-white font-semibold shrink-0">{rating}</span>}
          </div>
        )}
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-sm sm:text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {series.title}
        </h3>
        <p className="text-xs text-[#A1A1AA] font-mono-tabular truncate">
          {formatYear(series.first_air_date)}
          {series.number_of_seasons
            ? ` · ${series.number_of_seasons} Season${series.number_of_seasons > 1 ? 's' : ''}`
            : ''}
        </p>
      </div>
    </Link>
  );
}

export function FeaturedCard({ item }: { item: any }) {
  const isSeries = item.item_type === 'series' || Boolean(item.first_air_date && !item.release_date);
  const to = isSeries ? `/series/${item.slug}` : `/movies/${item.slug}`;
  const artwork = item.custom_backdrop_url || item.backdrop_url || item.custom_poster_url || item.poster_url;
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null;
  const dateStr = isSeries ? item.first_air_date : item.release_date;

  return (
    <Link to={to} className="group block">
      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.025] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={artwork}
          alt={item.title}
          title={item.title}
          subtitle={item.phase_name || (isSeries ? 'Series' : 'Film')}
          variant="backdrop"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div className="pointer-events-none absolute inset-x-4 bottom-3.5">
          <p className="text-[11px] font-mono-tabular text-[#A1A1AA] truncate">
            {isSeries ? 'MCU Series' : 'MCU Film'}
            {item.phase_name ? ` · ${item.phase_name}` : ''}
            {rating ? ` · ${rating}` : ''}
          </p>
          <h3 className="text-base sm:text-lg font-semibold text-white truncate mt-0.5">{item.title}</h3>
        </div>
      </div>
      <div className="mt-2 px-0.5 flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
        <span className="truncate">{item.overview || 'Explore full MCU cast, timeline placement, and artwork.'}</span>
        <span className="font-mono-tabular text-[#71717A] shrink-0">{formatYear(dateStr)}</span>
      </div>
    </Link>
  );
}

export function CharacterCard({ character }: { character: any }) {
  const categoryLabel =
    character.categories?.[0]?.name || character.affiliation || character.aliases?.[0] || character.species || 'MCU Character';

  return (
    <Link to={`/characters/${character.slug}`} className="group block">
      <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.03] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={character.portrait_url}
          alt={character.name}
          title={character.name}
          subtitle={categoryLabel}
          variant="portrait"
          className="transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80" />
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-sm sm:text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {character.name}
        </h3>
        <p className="text-xs text-[#A1A1AA] truncate">{categoryLabel}</p>
      </div>
    </Link>
  );
}

export function CastCard({ person }: { person: any }) {
  const img = person.custom_profile_url || person.profile_url;
  return (
    <Link to={`/cast/${person.slug}`} className="group block text-center">
      <div className="relative aspect-square rounded-full overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.04] group-hover:ring-white/30 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)] mx-auto">
        <Artwork
          src={img}
          alt={person.name}
          title={person.name}
          subtitle={person.known_for_department || 'Cast & Crew'}
          variant="portrait"
          className="transition-transform duration-300 group-hover:scale-[1.04]"
        />
      </div>
      <div className="mt-3 px-1 space-y-0.5">
        <h3 className="text-sm font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {person.name}
        </h3>
        <p className="text-xs text-[#A1A1AA] truncate">
          {person.known_character || person.known_characters || person.known_for_department || 'MCU Contributor'}
          {person.appearance_count ? ` · ${person.appearance_count} Credits` : ''}
        </p>
      </div>
    </Link>
  );
}

export function CollectionCard({ collection }: { collection: any }) {
  const img = collection.banner_url || collection.poster_url;
  return (
    <Link to={`/collections/${collection.slug}`} className="group block">
      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.025] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={img}
          alt={collection.title}
          title={collection.title}
          subtitle={collection.item_count !== undefined ? `${collection.item_count} Titles` : 'MCU Collection'}
          variant="banner"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {collection.title}
        </h3>
        <p className="text-xs text-[#A1A1AA] line-clamp-1">
          {collection.item_count !== undefined ? `${collection.item_count} ${collection.item_count === 1 ? 'Title' : 'Titles'} · ` : ''}
          {collection.description || 'Curated Marvel Cinematic Universe collection.'}
        </p>
      </div>
    </Link>
  );
}

export function PhaseCard({ phase }: { phase: any }) {
  return (
    <Link to={`/phases/${phase.slug}`} className="group block">
      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.025] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        <Artwork
          src={phase.banner_url}
          alt={phase.name}
          title={phase.name}
          subtitle={phase.saga_name || `Phase ${phase.phase_number}`}
          variant="banner"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {phase.name}
        </h3>
        <p className="text-xs font-mono-tabular text-[#A1A1AA] truncate">
          {phase.saga_name ? `${phase.saga_name} · ` : ''}
          {phase.movie_count ?? 0} Movies · {phase.series_count ?? 0} Series
        </p>
      </div>
    </Link>
  );
}

export function VideoCard({
  video,
  fallbackBackdrop,
}: {
  video: any;
  fallbackBackdrop?: string | null;
}) {
  const isYouTube = !video.site || String(video.site).toLowerCase() === 'youtube';
  const encodedKey = video.video_key ? encodeURIComponent(video.video_key) : '';
  const primaryThumb = isYouTube && encodedKey ? `https://i.ytimg.com/vi/${encodedKey}/hq720.jpg` : null;
  const fallbackThumb = isYouTube && encodedKey ? `https://i.ytimg.com/vi/${encodedKey}/mqdefault.jpg` : null;

  const [thumbSrc, setThumbSrc] = useState<string | null>(primaryThumb);
  const [thumbFailed, setThumbFailed] = useState(false);

  const handleThumbError = () => {
    if (thumbSrc === primaryThumb && fallbackThumb) {
      setThumbSrc(fallbackThumb);
    } else {
      setThumbFailed(true);
    }
  };

  const watchUrl = isYouTube && encodedKey ? `https://www.youtube.com/watch?v=${encodedKey}` : '#';

  return (
    <a
      href={watchUrl}
      target="_blank"
      rel="noreferrer"
      className="group block"
    >
      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-200 group-hover:scale-[1.03] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        {thumbSrc && !thumbFailed ? (
          <img
            src={thumbSrc}
            alt={video.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={handleThumbError}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <Artwork
            src={fallbackBackdrop}
            alt={video.name}
            title={video.name}
            subtitle={video.video_type || 'Video'}
            variant="backdrop"
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-black/60 backdrop-blur-md ring-1 ring-white/25 text-white transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#E62429]/90 group-hover:ring-white/40 shadow-lg">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </div>
        <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/55 backdrop-blur-sm text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="mt-2.5 px-0.5 space-y-0.5">
        <h3 className="text-[15px] font-semibold text-white group-hover:text-[#A1A1AA] transition-colors truncate">
          {video.name}
        </h3>
        <p className="text-xs text-[#A1A1AA] font-mono-tabular truncate">
          {video.video_type || 'Trailer'} · {video.site || 'YouTube'}
        </p>
      </div>
    </a>
  );
}

export function HeroBanner({
  image,
  title,
  kicker,
  meta,
  overview,
  primaryTo,
  primaryLabel,
  secondaryTo,
  secondaryLabel,
  trailerUrl,
}: {
  image?: string | null;
  title: string;
  kicker?: string;
  meta?: Array<string | number | null | undefined | false>;
  overview?: string | null;
  primaryTo: string;
  primaryLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  trailerUrl?: string | null;
}) {
  return (
    <section className="relative min-h-[76vh] lg:min-h-[84vh] flex items-end overflow-hidden">
      <div className="absolute inset-0">
        <Artwork
          src={image}
          alt={title}
          title={title}
          variant="backdrop"
          priority
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08090D] via-[#08090D]/55 to-[#08090D]/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08090D]/90 via-[#08090D]/40 to-transparent" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-28 pb-12 sm:pb-18"
      >
        <div className="max-w-2xl">
          {kicker && (
            <p className="text-xs font-medium tracking-wide text-[#A1A1AA] mb-2.5">{kicker}</p>
          )}
          <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[1.02] [text-wrap:balance]">
            {title}
          </h1>
          {meta && meta.length > 0 && <MetadataRow items={meta} className="mt-3.5" />}
          {overview && (
            <p className="text-sm sm:text-base text-[#D4D4D8] mt-4 leading-relaxed line-clamp-3 max-w-xl">
              {overview}
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to={primaryTo}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-white text-[#08090D] hover:bg-white/90 font-semibold text-sm transition-colors whitespace-nowrap"
            >
              {primaryLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            {trailerUrl && (
              <a
                href={trailerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white/12 hover:bg-white/20 backdrop-blur-md ring-1 ring-inset ring-white/15 text-white font-medium text-sm transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" /> Watch Trailer
              </a>
            )}
            {secondaryTo && secondaryLabel && (
              <Link
                to={secondaryTo}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white/10 hover:bg-white/18 backdrop-blur-md ring-1 ring-inset ring-white/12 text-white font-medium text-sm transition-colors whitespace-nowrap"
              >
                {secondaryLabel}
              </Link>
            )}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

export function DetailHero({
  backdrop,
  trailerUrl,
  logo,
  kicker,
  title,
  tagline,
  meta,
  overview,
  actions,
  rightSlot,
  compactBottom = false,
}: {
  backdrop?: string | null;
  trailerUrl?: string | null;
  logo?: string | null;
  kicker?: string;
  title: string;
  tagline?: string | null;
  meta?: Array<string | number | null | undefined | false>;
  overview?: string | null;
  actions?: ReactNode;
  rightSlot?: ReactNode;
  compactBottom?: boolean;
}) {
  const trailerVideoId = getYouTubeVideoId(trailerUrl);
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const canExpandOverview = Boolean(overview && overview.length > 180);

  return (
    <section
      className={cn(
        'relative pt-40 sm:pt-44 overflow-hidden',
        compactBottom ? 'pb-0' : 'pb-12 border-b border-white/10'
      )}
    >
      <div className="absolute inset-0">
        <div className="absolute inset-x-0 top-0 aspect-video overflow-hidden sm:inset-0 sm:aspect-auto">
          {trailerVideoId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerVideoId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerVideoId}&playsinline=1&rel=0&modestbranding=1&showinfo=0&autohide=1&iv_load_policy=3&disablekb=1&fs=0`}
              title={`${title} trailer background`}
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              aria-hidden="true"
              tabIndex={-1}
              className="pointer-events-none absolute inset-0 h-full w-full scale-[1.4] sm:left-1/2 sm:top-1/2 sm:h-[56.25vw] sm:w-[177.78vh] sm:min-h-full sm:min-w-full sm:-translate-x-1/2 sm:-translate-y-1/2"
            />
          ) : (
            <Artwork
              src={backdrop}
              alt={title}
              title={title}
              variant="backdrop"
              priority
              className="object-contain object-top sm:object-cover"
            />
          )}
          <div className="absolute inset-x-0 bottom-0 h-24 sm:h-48 bg-gradient-to-t from-[#08090D] via-[#08090D]/55 to-transparent" />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8"
      >
        <div className="flex flex-col md:flex-row gap-8 items-center md:items-start justify-between text-center md:text-left">
          <div className="flex w-full flex-col md:flex-row gap-7 items-center md:items-start flex-1 min-w-0 md:w-auto">
            <div className="w-full md:w-auto flex-1 min-w-0 pt-1 text-center md:text-left">
              {kicker && <p className="text-xs font-medium text-[#A1A1AA] font-mono-tabular">{kicker}</p>}
              {logo ? (
                <img src={safeImageUrl(logo) || undefined} alt={title} referrerPolicy="no-referrer" className="max-h-12 sm:max-h-14 max-w-[18rem] sm:max-w-[22rem] w-auto object-contain mt-2 mx-auto md:mx-0" />
              ) : (
                <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight mt-2 [text-wrap:balance]">
                  {title}
                </h1>
              )}
              {tagline && <p className="text-sm italic text-[#A1A1AA] mt-2">{tagline}</p>}
              {meta && meta.length > 0 && <MetadataRow items={meta} className="mt-4 justify-center md:justify-start" />}
              {overview && (
                <>
                  <p
                    className={cn(
                      'text-xs sm:text-sm text-center text-[#D4D4D8] leading-relaxed mt-5 max-w-3xl mx-auto',
                      canExpandOverview && !overviewExpanded && 'line-clamp-3'
                    )}
                  >
                    {overview}
                  </p>
                  {canExpandOverview && (
                    <button
                      type="button"
                      onClick={() => setOverviewExpanded((expanded) => !expanded)}
                      className="mt-1 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
                    >
                      {overviewExpanded ? 'View less' : 'View more'}
                    </button>
                  )}
                </>
              )}
              {actions && <div className="mt-6 flex flex-wrap items-center justify-center md:justify-start gap-3">{actions}</div>}
            </div>
          </div>

          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>
      </motion.div>
    </section>
  );
}

export function TimelineEntry({ item }: { item: any }) {
  const link =
    item.item_type === 'movie'
      ? `/movies/${item.slug}`
      : item.item_type === 'series'
      ? `/series/${item.slug}`
      : `/series/${item.series_slug}/season/${item.season_number}`;

  const typeLabel =
    item.item_type === 'episode'
      ? `${item.series_title} · S${item.season_number}E${item.episode_number}`
      : item.item_type === 'series'
      ? 'Series'
      : 'Film';

  return (
    <div className="relative flex items-start gap-4 md:gap-6">
      <div className="hidden md:flex w-12 h-12 rounded-full bg-[#181A20] ring-1 ring-inset ring-white/15 items-center justify-center shrink-0 z-10 font-mono-tabular text-xs font-semibold text-white">
        {String(item.sequence_number).padStart(2, '0')}
      </div>

      <Link
        to={link}
        className="group flex-1 rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 hover:bg-[#181A20] hover:ring-white/25 p-4 sm:p-5 transition-all duration-200 flex flex-col sm:flex-row gap-5 items-start"
      >
        <div className="w-full sm:w-52 aspect-[16/9] rounded-xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 shrink-0">
          <Artwork
            src={item.poster_url}
            alt={item.title}
            title={item.title}
            subtitle={typeLabel}
            variant="backdrop"
            className="group-hover:scale-[1.03] transition-transform duration-300"
          />
        </div>
        <div className="flex-1 min-w-0">
          <MetadataRow
            items={[
              `#${String(item.sequence_number).padStart(2, '0')}`,
              item.timeline_year || formatYear(item.release_date),
              item.timeline_period,
              item.phase_name,
            ]}
          />
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white mt-1.5 group-hover:text-[#A1A1AA] transition-colors">
            {item.title}
          </h2>
          <MetadataRow
            items={[typeLabel, item.saga_name, item.runtime ? formatRuntime(item.runtime) : null]}
            className="mt-1 text-xs text-[#71717A]"
          />
          {item.admin_notes && (
            <p className="text-sm text-[#D4D4D8] mt-2.5 leading-relaxed">{item.admin_notes}</p>
          )}
        </div>
      </Link>
    </div>
  );
}
