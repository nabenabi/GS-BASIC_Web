/**
 * Lightweight History API router separating the two retro machine editions:
 * - '/'       -> GoldStar FC-100 (GS-BASIC V1.0, locale: 'ko')
 * - '/phc-25' -> SANYO PHC-25    (SANYO BASIC V1.3, locale: 'ja')
 *
 * Also recognizes friendly aliases ('/sanyo', '/ja', '/jp' -> '/phc-25',
 * '/fc-100', '/ko', '/kr' -> '/') and normalizes them via replaceState.
 */

import type { Locale } from '../i18n/locale.ts';

export const ROUTE_BY_LOCALE: Record<Locale, string> = {
  ko: '/',
  ja: '/phc-25',
};

const JA_PATH_ALIASES = new Set(['/phc-25', '/phc25', '/sanyo', '/ja', '/jp']);
const KO_PATH_ALIASES = new Set(['/', '/fc-100', '/fc100', '/goldstar', '/ko', '/kr']);

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return trimmed.length === 0 ? '/' : trimmed;
}

export function resolveLocaleFromPath(pathname: string): Locale | null {
  const norm = normalizePathname(pathname);
  if (JA_PATH_ALIASES.has(norm)) return 'ja';
  if (KO_PATH_ALIASES.has(norm)) return 'ko';
  return null;
}

export function getCanonicalPath(locale: Locale): string {
  return ROUTE_BY_LOCALE[locale];
}

export function getCurrentRouteLocale(): Locale {
  if (typeof window === 'undefined') return 'ko';
  return resolveLocaleFromPath(window.location.pathname) ?? 'ko';
}

export function navigateToLocale(locale: Locale, replace = false): void {
  if (typeof window === 'undefined') return;
  const targetPath = getCanonicalPath(locale);
  const currentNorm = normalizePathname(window.location.pathname);
  if (currentNorm === targetPath && window.location.pathname === targetPath) {
    return;
  }
  if (replace) {
    window.history.replaceState({ locale }, '', targetPath);
  } else {
    window.history.pushState({ locale }, '', targetPath);
  }
}

export function normalizeInitialUrl(locale: Locale): void {
  if (typeof window === 'undefined') return;
  const targetPath = getCanonicalPath(locale);
  if (window.location.pathname !== targetPath) {
    window.history.replaceState({ locale }, '', targetPath);
  }
}

export function subscribePopState(onLocaleChange: (locale: Locale) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    const next = getCurrentRouteLocale();
    onLocaleChange(next);
  };
  window.addEventListener('popstate', handler);
  return () => {
    window.removeEventListener('popstate', handler);
  };
}
