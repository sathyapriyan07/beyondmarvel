import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'glass' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[#F2EEE2] text-[#111111] border-2 border-[#F2EEE2] hover:bg-white',
  accent: 'bg-[#E62429] text-white border-2 border-[#E62429] hover:bg-[#CF1D22]',
  secondary: 'bg-[#202020] text-white border-2 border-[#77736A] hover:bg-[#2B2B2B]',
  glass: 'bg-[#171717] text-white border-2 border-[#77736A] hover:bg-[#242424]',
  ghost: 'bg-transparent text-[#C5C1B7] border-2 border-transparent hover:text-white hover:bg-white/5',
  danger: 'bg-transparent text-[#FF777A] border-2 border-[#E62429] hover:bg-[#E62429] hover:text-white',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-none',
  md: 'h-10 px-4 text-sm gap-2 rounded-none',
  lg: 'h-12 px-6 text-sm gap-2 rounded-none',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asLinkTo?: string;
}

export function Button({
  variant = 'primary',
  size = 'md',
  asLinkTo,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = cn(
    'inline-flex items-center justify-center font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E62429]',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );

  if (asLinkTo) {
    return (
      <Link to={asLinkTo} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

export function IconButton({
  className,
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center w-10 h-10 rounded-none bg-[#171717] text-[#C5C1B7] hover:text-white border-2 border-[#77736A] hover:border-white transition-colors duration-150 shrink-0 cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E62429]',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone,
  variant,
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'warning';
  variant?: 'neutral' | 'accent' | 'success' | 'warning';
  className?: string;
}) {
  const tones = {
    neutral: 'text-[#A1A1AA] bg-white/5 ring-white/10',
    accent: 'text-white bg-[#E62429]/20 ring-[#E62429]/40',
    success: 'text-emerald-300 bg-emerald-500/15 ring-emerald-500/30',
    warning: 'text-amber-300 bg-amber-500/15 ring-amber-500/30',
  };
  const resolvedTone = tone ?? variant ?? 'neutral';
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-none text-[11px] font-medium font-mono-tabular border border-current/50 whitespace-nowrap',
        tones[resolvedTone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function MetadataRow({
  items,
  className,
}: {
  items: Array<string | number | null | undefined | false>;
  className?: string;
}) {
  const clean = items.filter((v): v is string | number => v !== null && v !== undefined && v !== false && String(v).trim() !== '');
  if (clean.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#A1A1AA] font-mono-tabular', className)}>
      {clean.map((item, idx) => (
        <span key={`${idx}-${item}`} className="inline-flex items-center gap-2">
          {idx > 0 && <span aria-hidden="true" className="text-[#71717A]">·</span>}
          <span>{item}</span>
        </span>
      ))}
    </div>
  );
}

export function FilterDropdown({
  label,
  value,
  onChange,
  options,
  placeholder,
  className,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      {label && <label className="sr-only">{label}</label>}
      <select
        aria-label={label || placeholder || 'Filter'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none h-10 pl-3.5 pr-9 rounded-none bg-[#171717] text-sm text-white border-2 border-[#77736A] hover:border-[#F2EEE2] focus:outline-none focus:ring-2 focus:ring-[#E62429] transition-colors cursor-pointer"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#101116] text-white">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-4 h-4 text-[#71717A] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
    </div>
  );
}

export function TabNavigation<T extends string>({
  tabs,
  active,
  onChange,
  layoutId = 'bm-tab-indicator',
  className,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div className={cn('border-b-2 border-[#77736A] bg-[#101010]', className)}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 flex items-center gap-6 overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={cn(
                'relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                isActive ? 'text-white' : 'text-[#C5C1B7] hover:text-white'
              )}
            >
              <span>{t.label}</span>
              {typeof t.count === 'number' && t.count > 0 && (
                <span className="ml-1.5 text-xs font-mono-tabular text-[#71717A]">({t.count})</span>
              )}
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#E62429] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Shared editorial CMS styling constants
export const CMS_INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-none bg-[#111111] text-sm text-[#F2EEE2] placeholder-[#98948B] border-2 border-[#77736A] focus:outline-none focus:border-[#E62429] focus:ring-2 focus:ring-[#E62429] transition-colors';

export const CMS_TEXTAREA_CLASS =
  'w-full px-3.5 py-2.5 rounded-none bg-[#111111] text-sm text-[#F2EEE2] placeholder-[#98948B] border-2 border-[#77736A] focus:outline-none focus:border-[#E62429] focus:ring-2 focus:ring-[#E62429] transition-colors';

export const CMS_PANEL_CLASS =
  'bm-brutal-panel rounded-none bg-[#171717] border-2 border-[#77736A]';
