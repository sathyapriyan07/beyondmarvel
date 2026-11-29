import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useEffect } from 'react';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatYear(dateStr: string | null | undefined): string {
  if (!dateStr) return 'TBA';
  const y = dateStr.slice(0, 4);
  return /^\d{4}$/.test(y) ? y : dateStr;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Unannounced';
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return 'Runtime TBA';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function safeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return trimmed;
  } catch {
    return null;
  }
  return null;
}

export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    const fullTitle = title.includes('BeyondMarvel') ? title : `${title} — BeyondMarvel`;
    document.title = fullTitle;
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', fullTitle);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', description);
    }
  }, [title, description]);
}
