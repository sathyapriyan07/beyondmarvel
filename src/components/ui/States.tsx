import { useEffect } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '../../lib/utils';

export function PageLoading() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center" role="status" aria-label="Loading page">
      <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#E62429] animate-spin" />
    </div>
  );
}

export function LoadingSkeleton({
  count = 6,
  variant = 'poster',
}: {
  count?: number;
  variant?: 'poster' | 'landscape' | 'row' | 'hero' | 'stats';
}) {
  if (variant === 'hero') {
    return (
      <div className="w-full h-[78vh] min-h-[520px] bg-[#101116] animate-pulse border-b border-white/10" />
    );
  }

  if (variant === 'stats') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-[#181A20] animate-pulse ring-1 ring-inset ring-white/5" />
        ))}
      </div>
    );
  }

  if (variant === 'row') {
    return (
      <div className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-14 rounded-xl bg-[#181A20] animate-pulse ring-1 ring-inset ring-white/5" />
        ))}
      </div>
    );
  }

  if (variant === 'landscape') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[16/9] rounded-2xl bg-[#181A20] animate-pulse ring-1 ring-inset ring-white/5" />
            <div className="h-4 w-3/4 rounded bg-[#181A20] animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[#181A20] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 sm:gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3">
          <div className="aspect-[2/3] rounded-2xl bg-[#181A20] animate-pulse ring-1 ring-inset ring-white/5" />
          <div className="h-4 w-4/5 rounded bg-[#181A20] animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-[#181A20] animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-white/10 px-6 py-14 text-center max-w-xl mx-auto">
      <Inbox className="w-8 h-8 text-[#71717A] mx-auto mb-3" aria-hidden="true" />
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <p className="text-sm text-[#A1A1AA] mt-1.5 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl bg-[#101116] ring-1 ring-inset ring-[#E62429]/35 px-6 py-10 text-center max-w-xl mx-auto">
      <AlertTriangle className="w-8 h-8 text-[#E62429] mx-auto mb-3" aria-hidden="true" />
      <h3 className="text-lg font-semibold text-white">Unable to Load Data</h3>
      <p className="text-sm text-[#A1A1AA] mt-1.5">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#E62429] hover:bg-[#cf1e23] text-white transition-colors cursor-pointer"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-4 pt-10">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 text-white disabled:opacity-40 hover:ring-white/25 transition-all whitespace-nowrap cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" /> Previous
      </button>
      <span className="text-sm font-mono-tabular text-[#A1A1AA]">
        Page <span className="text-white font-medium">{page}</span> of {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium rounded-xl bg-[#181A20] ring-1 ring-inset ring-white/10 text-white disabled:opacity-40 hover:ring-white/25 transition-all whitespace-nowrap cursor-pointer"
      >
        Next <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-2xl bg-[#181A20] ring-1 ring-inset ring-white/12 p-6 shadow-2xl"
          >
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            <p className="text-sm text-[#A1A1AA] mt-2 leading-relaxed">{description}</p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="h-10 px-4 text-sm font-medium rounded-xl bg-white/5 text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={cn(
                  'h-10 px-4 text-sm font-semibold rounded-xl transition-colors cursor-pointer',
                  destructive
                    ? 'bg-[#E62429] hover:bg-[#cf1e23] text-white'
                    : 'bg-white text-[#08090D] hover:bg-white/90'
                )}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
