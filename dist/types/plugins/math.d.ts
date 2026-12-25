export interface ProtectedMath {
    text: string;
    replacements: string[];
}
/**
 * Hide math spans from markdown-it before parsing.
 *
 * markdown-it processes backslash escapes, emphasis and GFM table pipes before
 * KaTeX runs, which corrupts TeX such as `\,`, `\{`, `_` or `$|x|$` in tables.
 * Replacing complete math spans with inert placeholders and restoring them
 * after sanitization preserves the original TeX for KaTeX auto-render.
 * Fenced code blocks and inline code spans are left untouched.
 */
export declare function protectMath(source: string): ProtectedMath;
/**
 * Restore protected math spans after DOMPurify, HTML-escaping the raw TeX so
 * restored content is still parsed as text, not markup.
 */
export declare function restoreProtectedMath(html: string, replacements: string[]): string;
