import { useState } from 'react';
import { Film, Layers, Shield, Tv, User } from 'lucide-react';
import { cn, safeImageUrl } from '../../lib/utils';

interface ArtworkProps {
  src?: string | null;
  alt: string;
  title?: string;
  subtitle?: string;
  variant?: 'poster' | 'backdrop' | 'portrait' | 'banner';
  className?: string;
  priority?: boolean;
}

export function Artwork({
  src,
  alt,
  title,
  subtitle,
  variant = 'poster',
  className,
  priority = false,
}: ArtworkProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeImageUrl(src);

  if (validSrc && !failed) {
    return (
      <img
        src={validSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        className={cn('w-full h-full object-cover', className)}
      />
    );
  }

  const Icon =
    variant === 'portrait'
      ? User
      : variant === 'banner'
      ? Layers
      : subtitle?.toLowerCase().includes('series')
      ? Tv
      : variant === 'backdrop'
      ? Shield
      : Film;

  return (
    <div
      className={cn(
        'w-full h-full relative overflow-hidden flex flex-col justify-between p-4 sm:p-5 select-none bg-[#101116]',
        className
      )}
      style={{
        backgroundImage:
          variant === 'backdrop' || variant === 'banner'
            ? 'radial-gradient(circle at 82% 20%, rgba(230, 36, 41, 0.18), transparent 54%), radial-gradient(circle at 18% 85%, rgba(255, 255, 255, 0.06), transparent 48%), linear-gradient(155deg, #181A20 0%, #08090D 100%)'
            : 'radial-gradient(circle at 75% 18%, rgba(230, 36, 41, 0.15), transparent 50%), radial-gradient(circle at 20% 80%, rgba(255, 255, 255, 0.05), transparent 50%), linear-gradient(165deg, #1C1E25 0%, #0A0B10 100%)',
      }}
      role="img"
      aria-label={alt}
    >
      <div className="flex items-center justify-between">
        <Icon className="w-4 h-4 text-[#A1A1AA]" aria-hidden="true" />
        <span className="text-[11px] font-medium text-[#71717A] tracking-wide">BeyondMarvel</span>
      </div>
      <div className="mt-auto">
        {subtitle && (
          <p className="text-[11px] font-medium text-[#A1A1AA] mb-0.5 truncate">{subtitle}</p>
        )}
        <p className="font-display text-base sm:text-lg font-semibold leading-snug tracking-tight text-white line-clamp-2">
          {title || alt}
        </p>
      </div>
    </div>
  );
}
