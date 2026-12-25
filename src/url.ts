import type { ResolveKind } from './types';

export const DEFAULT_BASE_URL_FALLBACK = 'https://localhost/';

export function slugify(text: string): string {
  const slug = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  return slug || 'section';
}

export function resolveBaseUrl(baseUrl?: string): string {
  const fallback =
    typeof document !== 'undefined' && document.baseURI
      ? document.baseURI
      : DEFAULT_BASE_URL_FALLBACK;
  if (!baseUrl) return fallback;
  try {
    return new URL(String(baseUrl), fallback).href;
  } catch {
    return fallback;
  }
}

export function defaultResolveUrl(raw: string, baseUrl: string): string {
  const value = String(raw || '').trim();
  if (!value) return value;
  if (value.startsWith('#')) return value;
  try {
    return new URL(value, baseUrl || DEFAULT_BASE_URL_FALLBACK).href;
  } catch {
    return value;
  }
}

function normalizedSchemeValue(value: string): string {
  // Browsers ignore ASCII control characters and whitespace when parsing a
  // URL scheme, so `java\nscript:` must be treated like `javascript:`.
  return String(value || '')
    .replace(/[\u0000-\u0020\u007f-\u009f]/g, '')
    .toLowerCase();
}

const RASTER_DATA_IMAGE =
  /^data:image\/(?:png|jpe?g|gif|webp|bmp|avif);base64,[a-z0-9+/=\s]+$/i;

/**
 * Validate a link URL after sanitization/resolution. Resolvers are trusted
 * application code, but they must not be able to reintroduce script-capable
 * schemes into the DOM.
 */
export function validateResolvedLinkUrl(value: string): string | null {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  const normalized = normalizedSchemeValue(trimmed);
  if (/^(?:javascript|vbscript|data|file|blob):/.test(normalized)) return null;
  return trimmed;
}

/** Validate an image URL after sanitization/resolution. */
export function validateResolvedImageUrl(value: string): string | null {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  const normalized = normalizedSchemeValue(trimmed);
  if (/^(?:javascript|vbscript|file):/.test(normalized)) return null;
  if (normalized.startsWith('data:')) {
    return RASTER_DATA_IMAGE.test(normalized) ? trimmed : null;
  }
  return trimmed;
}

export function isUnsafeRawScheme(value: string, kind: ResolveKind): boolean {
  return kind === 'link'
    ? validateResolvedLinkUrl(value) === null
    : validateResolvedImageUrl(value) === null;
}

export function isExternalUrl(href: string, baseUrl?: string): boolean {
  const value = String(href || '').trim();
  if (!/^(?:https?:)?\/\//i.test(value)) return false;
  if (!baseUrl) return true;
  try {
    const fallback =
      typeof document !== 'undefined' && document.baseURI
        ? document.baseURI
        : DEFAULT_BASE_URL_FALLBACK;
    return new URL(value, fallback).origin !== new URL(baseUrl, fallback).origin;
  } catch {
    return true;
  }
}

export function appendCacheBust(value: string, attempt: number): string {
  try {
    const fallback =
      typeof document !== 'undefined' && document.baseURI
        ? document.baseURI
        : DEFAULT_BASE_URL_FALLBACK;
    const url = new URL(value, fallback);
    url.searchParams.set('_reader_retry', String(Math.max(1, attempt)));
    return url.href;
  } catch {
    return value;
  }
}
