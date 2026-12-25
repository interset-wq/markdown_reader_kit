import type { ResolveKind } from './types';
export declare const DEFAULT_BASE_URL_FALLBACK = "https://localhost/";
export declare function slugify(text: string): string;
export declare function resolveBaseUrl(baseUrl?: string): string;
export declare function defaultResolveUrl(raw: string, baseUrl: string): string;
/**
 * Validate a link URL after sanitization/resolution. Resolvers are trusted
 * application code, but they must not be able to reintroduce script-capable
 * schemes into the DOM.
 */
export declare function validateResolvedLinkUrl(value: string): string | null;
/** Validate an image URL after sanitization/resolution. */
export declare function validateResolvedImageUrl(value: string): string | null;
export declare function isUnsafeRawScheme(value: string, kind: ResolveKind): boolean;
export declare function isExternalUrl(href: string, baseUrl?: string): boolean;
export declare function appendCacheBust(value: string, attempt: number): string;
