export declare const HTML_SANITIZE_CONFIG: Record<string, unknown>;
export declare function sanitizeHtml(html: string): string;
export declare const MERMAID_SANITIZE_CONFIG: Record<string, unknown>;
export declare function sanitizeMermaidSvg(svg: string): string;
/**
 * Restrict raw HTML form controls: the task-list plugin needs disabled
 * checkboxes, but arbitrary raw `<input>` elements from Markdown must not
 * survive sanitization.
 */
export declare function normalizeFormControls(root: ParentNode): void;
