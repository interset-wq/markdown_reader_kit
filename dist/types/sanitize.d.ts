export declare const HTML_SANITIZE_CONFIG: Record<string, unknown>;
/**
 * Merge host sanitization options over the safe defaults. Arrays are appended
 * (deduplicated) so extra attributes/tags never drop the built-in allowlist;
 * plain objects merge one level deep.
 */
export declare function mergeSanitizeConfig(overrides?: Record<string, unknown>): Record<string, unknown>;
export declare function sanitizeHtml(html: string, options?: Record<string, unknown>): string;
export declare const MERMAID_SANITIZE_CONFIG: Record<string, unknown>;
export declare function sanitizeMermaidSvg(svg: string): string;
/**
 * Restrict raw HTML form controls: the task-list plugin needs disabled
 * checkboxes, but arbitrary raw `<input>` elements from Markdown must not
 * survive sanitization.
 */
export declare function normalizeFormControls(root: ParentNode): void;
