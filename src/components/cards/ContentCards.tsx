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
  number,
  className,
}: {
  title: string;
  subtitle?: string | null;
  actionLabel?: string;
  actionTo?: string;
  number?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-end justify-between gap-4 mb-5',
        number !== undefined && 'border-t-2 border-[#77736A] pt-4',
        className
      )}
    >
      <div className="min-w-0">
        {number !== undefined && (
          <span className="mb-1 block font-mono-tabular text-xs text-[#F5D547]">
            {String(number).padStart(2, '0')}
          </span>
        )}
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
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-none bg-[#101116] border-2 border-[#77736A] text-white hover:bg-[#252525] opacity-0 group-hover/shelf:opacity-100 focus-visible:opacity-100 transition-colors duration-150 absolute left-2 top-[38%] -translate-y-1/2 z-20 cursor-pointer"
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
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-none bg-[#101116] border-2 border-[#77736A] text-white hover:bg-[#252525] opacity-0 group-hover/shelf:opacity-100 focus-visible:opacity-100 transition-colors duration-150 absolute right-2 top-[38%] -translate-y-1/2 z-20 cursor-pointer"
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
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[2/3] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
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
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[2/3] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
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
    <Link
      to={to}
      className="bm-brutal-frame group flex h-full flex-col overflow-hidden bg-[#151515] transition-colors duration-150 hover:border-[#E62429]"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-[#1C1E25]">
        <Artwork
          src={artwork}
          alt={item.title}
          title={item.title}
          subtitle={item.phase_name || (isSeries ? 'Series' : 'Film')}
          variant="backdrop"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
          <span className="border-2 border-[#F3F0E8] bg-[#0B0B0B]/90 px-2 py-1 text-[11px] font-medium text-[#F3F0E8]">
            {isSeries ? 'Series feature' : 'Film feature'}
          </span>
          {rating && <span className="font-mono-tabular text-xs text-white">{rating}</span>}
        </div>
        <div className="absolute inset-x-4 bottom-4">
          <p className="text-xs font-mono-tabular text-[#F3F0E8]">
            {formatYear(dateStr)}
            {item.phase_name ? ` · ${item.phase_name}` : ''}
          </p>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold leading-tight text-white [text-wrap:balance]">
            {item.title}
          </h3>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 border-t-2 border-[#77736A] p-4 sm:p-5">
        {item.overview && (
          <p className="line-clamp-3 text-sm leading-relaxed text-[#A5A5A5]">{item.overview}</p>
        )}
        <span className="mt-auto inline-flex items-center gap-2 text-xs font-semibold text-[#F3F0E8]">
          Explore title <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="sr-only">
          {isSeries ? 'Series' : 'Film'}
          {rating ? ` rated ${rating}` : ''}
        </span>
      </div>
    </Link>
  );
}

export function CharacterCard({ character }: { character: any }) {
  const categoryLabel =
    character.categories?.[0]?.name || character.affiliation || character.aliases?.[0] || character.species || 'MCU Character';

  return (
    <Link to={`/characters/${character.slug}`} className="group block">
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[4/5] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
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
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[3/4] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429] mx-auto">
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

export function CollectionCard({
  collection,
  sequence,
}: {
  collection: any;
  sequence?: number;
}) {
  const img = collection.banner_url || collection.poster_url;
  return (
    <Link to={`/collections/${collection.slug}`} className="group block">
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[16/9] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
        <Artwork
          src={img}
          alt={collection.title}
          title={collection.title}
          subtitle={collection.item_count !== undefined ? `${collection.item_count} Titles` : 'MCU Collection'}
          variant="banner"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        {sequence !== undefined && (
          <span className="absolute left-3 top-3 border-2 border-[#F5D547] bg-[#0B0B0B] px-2 py-1 font-mono-tabular text-xs text-[#F5D547]">
            {String(sequence).padStart(2, '0')}
          </span>
        )}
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
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[16/9] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
        <Artwork
          src={phase.banner_url}
          alt={phase.name}
          title={phase.name}
          subtitle={phase.saga_name || `Phase ${phase.phase_number}`}
          variant="banner"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        {phase.phase_number !== undefined && phase.phase_number !== null && (
          <span className="absolute left-3 top-3 border-2 border-[#F5D547] bg-[#0B0B0B] px-2 py-1 font-mono-tabular text-xs text-[#F5D547]">
            Phase {phase.phase_number}
          </span>
        )}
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
      <div className="theme-dark-surface bm-brutal-frame relative aspect-[16/9] overflow-hidden bg-[#1C1E25] transition-colors duration-150 group-hover:border-[#E62429]">
        {thumbSrc && !thumbFailed ? (
          <img
            src={thumbSrc}
            alt={video.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={handleThumbError}
            className="w-full h-full object-cover"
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
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-black/75 border-2 border-[#F2EEE2] text-white transition-colors duration-150 group-hover:bg-[#E62429]">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </div>
        <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/75 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">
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
  const cleanMeta =
    meta?.filter(
      (item): item is string | number =>
        item !== null && item !== undefined && item !== false && String(item).trim() !== ''
    ) || [];

  return (
    <section className="theme-dark-surface relative flex min-h-[78svh] items-end overflow-hidden border-b-4 border-[#F3F0E8] lg:min-h-[84svh]">
      <div className="absolute inset-0">
        <Artwork
          src={image}
          alt={title}
          title={title}
          variant="backdrop"
          priority
          className="h-full w-full object-cover object-[64%_center] sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0B] via-[#0B0B0B]/55 to-[#0B0B0B]/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0B]/95 via-[#0B0B0B]/65 to-transparent lg:via-[#0B0B0B]/30" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-28 pb-8 sm:pb-12 lg:py-28"
      >
        <div className="max-w-3xl lg:w-7/12">
          {kicker && (
            <p className="mb-4 inline-flex items-center gap-3 border-l-4 border-[#E62429] pl-3 text-xs font-medium uppercase tracking-wide text-[#F3F0E8]">
              <span className="font-mono-tabular text-[#F5D547]">01</span>
              {kicker}
            </p>
          )}
          <h1 className="font-display break-words text-5xl font-semibold leading-[0.98] tracking-tight text-white sm:text-6xl lg:text-8xl [text-wrap:balance]">
            {title}
          </h1>
          {cleanMeta.length > 0 && (
            <div className="mt-5 grid grid-cols-2 border-y-2 border-[#77736A] sm:flex sm:flex-wrap">
              {cleanMeta.map((item, index) => (
                <span
                  key={`${index}-${item}`}
                  className={cn(
                    'flex min-w-0 items-center gap-2 border-b-2 border-[#77736A] py-2 text-xs font-mono-tabular text-[#F3F0E8] sm:border-b-0 sm:border-r-2 sm:px-3 sm:text-sm',
                    index % 2 === 1 && 'border-l-2 border-[#77736A] pl-3 sm:border-l-0',
                    index === 0 && 'pl-0',
                    index === cleanMeta.length - 1 && 'border-b-0 sm:border-r-0'
                  )}
                >
                  <span className="h-1.5 w-1.5 shrink-0 bg-[#F5D547]" aria-hidden="true" />
                  <span className="min-w-0 break-words">{item}</span>
                </span>
              ))}
            </div>
          )}
          {overview && (
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#D4D4D8] sm:text-base line-clamp-3">
              {overview}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={primaryTo}
              className="inline-flex h-11 items-center gap-2 border-2 border-[#E62429] bg-[#E62429] px-5 text-sm font-semibold text-white shadow-[4px_4px_0_#111111] transition-colors hover:bg-[#C81E23] hover:border-[#C81E23] whitespace-nowrap"
            >
              {primaryLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            {secondaryTo && secondaryLabel && (
              <Link
                to={secondaryTo}
                className="inline-flex h-11 items-center gap-2 border-2 border-[#F3F0E8] bg-[#0B0B0B]/80 px-5 text-sm font-medium text-[#F3F0E8] transition-colors hover:bg-[#151515] whitespace-nowrap"
              >
                {secondaryLabel} <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
          {trailerUrl && (
            <a
              href={trailerUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-[#F3F0E8] underline decoration-[#E62429] decoration-2 underline-offset-4 transition-colors hover:text-[#F5D547]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Watch trailer
            </a>
          )}
        </div>
      </motion.div>
    </section>
  );
}

export function DetailHero({
  backdrop,
  backdropCard = false,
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
  backdropCard?: boolean;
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
  const [trailerStarted, setTrailerStarted] = useState(false);
  const canExpandOverview = Boolean(overview && overview.length > 180);
  const hasBackdropCard = backdropCard && Boolean(backdrop);

  return (
    <section
      className={cn(
        'theme-dark-surface relative overflow-hidden',
        hasBackdropCard
          ? 'pt-24 sm:pt-28 pb-8 border-b-2 border-[#77736A]'
          : cn('pt-40 sm:pt-44', compactBottom ? 'pb-0' : 'pb-12 border-b border-white/10')
      )}
    >
      {!hasBackdropCard && (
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
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          'relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8',
          hasBackdropCard && 'grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-10'
        )}
      >
        <div
          className={cn(
            'flex flex-col md:flex-row gap-8 items-start justify-between text-left',
            hasBackdropCard && 'order-2 lg:order-1'
          )}
        >
          <div className="flex w-full flex-col md:flex-row gap-7 items-start flex-1 min-w-0 md:w-auto">
            <div className="w-full md:w-auto flex-1 min-w-0 pt-1 text-left">
              {kicker && <p className="text-xs font-medium text-[#F2EEE2] font-mono-tabular border-l-4 border-[#E62429] pl-3">{kicker}</p>}
              {logo ? (
                <img src={safeImageUrl(logo) || undefined} alt={title} referrerPolicy="no-referrer" className="max-h-12 sm:max-h-14 max-w-[18rem] sm:max-w-[22rem] w-auto object-contain mt-2" />
              ) : (
                <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold text-white tracking-tight mt-2 [text-wrap:balance]">
                  {title}
                </h1>
              )}
              {tagline && <p className="text-sm text-[#C5C1B7] mt-2">{tagline}</p>}
              {meta && meta.length > 0 && <MetadataRow items={meta} className="mt-4 justify-start" />}
              {overview && (
                <>
                  <p
                    className={cn(
                      'text-sm sm:text-base text-left text-[#F2EEE2] leading-relaxed mt-5 max-w-3xl',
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
              {actions && <div className="mt-6 flex flex-wrap items-center justify-start gap-3">{actions}</div>}
            </div>
          </div>

          {rightSlot && <div className="shrink-0 mt-6 md:mt-0 md:self-end">{rightSlot}</div>}
        </div>

        {hasBackdropCard && (
          <figure className="bm-brutal-panel order-1 min-w-0 overflow-hidden lg:order-2">
            <div className="aspect-video bg-[#08090D]">
              {trailerVideoId ? (
                trailerStarted ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${trailerVideoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`}
                    title={`${title} trailer`}
                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="h-full w-full"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setTrailerStarted(true)}
                    aria-label={`Play ${title} trailer`}
                    className="relative block h-full w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#F2EEE2]"
                  >
                    <Artwork
                      src={backdrop}
                      alt={`${title} trailer preview`}
                      title={title}
                      subtitle="Trailer"
                      variant="backdrop"
                      priority
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <span className="inline-flex h-10 items-center gap-2 border-2 border-[#F2EEE2] bg-[#08090D]/90 px-3 text-xs font-medium text-white">
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        Play trailer
                      </span>
                    </span>
                  </button>
                )
              ) : (
                <Artwork
                  src={backdrop}
                  alt={`${title} backdrop`}
                  title={title}
                  subtitle="Backdrop"
                  variant="backdrop"
                  priority
                />
              )}
            </div>
            <figcaption className="flex items-center justify-between gap-3 border-t-2 border-[#77736A] px-4 py-3">
              <span className="text-sm font-medium text-[#F2EEE2]">
                {trailerVideoId ? 'Trailer' : 'Backdrop'}
              </span>
              <span className="truncate text-xs text-[#A1A1AA]">{title}</span>
            </figcaption>
          </figure>
        )}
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
      <div className="hidden md:flex w-12 h-12 rounded-none bg-[#E62429] border-2 border-[#F2EEE2] items-center justify-center shrink-0 z-10 font-mono-tabular text-xs font-semibold text-white">
        {String(item.sequence_number).padStart(2, '0')}
      </div>

      <Link
        to={link}
        className="group bm-brutal-panel flex-1 rounded-none bg-[#101116] p-4 sm:p-5 transition-colors duration-150 hover:bg-[#181A20] flex flex-col sm:flex-row gap-5 items-start"
      >
        <div className="bm-brutal-frame w-full sm:w-52 aspect-[16/9] overflow-hidden bg-[#1C1E25] shrink-0">
          <Artwork
            src={item.poster_url}
            alt={item.title}
            title={item.title}
            subtitle={typeLabel}
            variant="backdrop"
            className="transition-opacity duration-150"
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
