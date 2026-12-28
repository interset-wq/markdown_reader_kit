import DOMPurify from 'dompurify';

type Purifier = {
  sanitize(dirty: string, config?: Record<string, unknown>): string;
  isSupported?: boolean;
};

function purifier(): Purifier {
  const candidate = DOMPurify as unknown as Purifier;
  if (!candidate || typeof candidate.sanitize !== 'function') {
    throw new Error(
      'markdown-reader-kit requires a DOM (DOMPurify could not find window)',
    );
  }
  return candidate;
}

const SAFE_URI_REGEXP =
  /^(?:(?:(?:f|ht)tps?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i;

export const HTML_SANITIZE_CONFIG: Record<string, unknown> = {
  USE_PROFILES: { html: true, svg: true, svgFilters: true },
  ADD_ATTR: [
    'align',
    'role',
    'srcset',
    'sizes',
    'controls',
    'poster',
    'playsinline',
    'open',
    'colspan',
    'rowspan',
    'start',
    'reversed',
    'checked',
    'disabled',
    'type',
  ],
  ALLOWED_URI_REGEXP: SAFE_URI_REGEXP,
  FORBID_TAGS: [
    'style',
    'script',
    'link',
    'meta',
    'base',
    'form',
    'object',
    'embed',
    'iframe',
    'frame',
    'frameset',
    'template',
    'noscript',
    'textarea',
    'select',
    'option',
    'optgroup',
    'button',
  ],
  FORBID_ATTR: ['style', 'srcdoc', 'formaction'],
  ALLOW_DATA_ATTR: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/**
 * Merge host sanitization options over the safe defaults. Arrays are appended
 * (deduplicated) so extra attributes/tags never drop the built-in allowlist;
 * plain objects merge one level deep.
 */
export function mergeSanitizeConfig(
  overrides?: Record<string, unknown>,
): Record<string, unknown> {
  if (!overrides) return HTML_SANITIZE_CONFIG;
  const merged: Record<string, unknown> = { ...HTML_SANITIZE_CONFIG };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    const current = merged[key];
    if (Array.isArray(current) && Array.isArray(value)) {
      merged[key] = Array.from(new Set([...current, ...value]));
    } else if (isPlainObject(current) && isPlainObject(value)) {
      merged[key] = { ...current, ...value };
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

export function sanitizeHtml(
  html: string,
  options?: Record<string, unknown>,
): string {
  return purifier().sanitize(html, mergeSanitizeConfig(options));
}

export const MERMAID_SANITIZE_CONFIG: Record<string, unknown> = {
  USE_PROFILES: { html: true, svg: true, svgFilters: true },
  HTML_INTEGRATION_POINTS: { foreignobject: true },
  ADD_TAGS: ['style', 'foreignObject'],
  ADD_ATTR: [
    'dominant-baseline',
    'text-anchor',
    'xmlns',
    'xmlns:xlink',
    'xlink:href',
  ],
  FORBID_TAGS: [
    'script',
    'link',
    'meta',
    'base',
    'form',
    'object',
    'embed',
    'iframe',
    'input',
    'textarea',
    'button',
    'select',
  ],
  FORBID_ATTR: ['srcdoc', 'formaction'],
  ALLOW_DATA_ATTR: false,
};

export function sanitizeMermaidSvg(svg: string): string {
  return purifier().sanitize(svg, MERMAID_SANITIZE_CONFIG);
}

/**
 * Restrict raw HTML form controls: the task-list plugin needs disabled
 * checkboxes, but arbitrary raw `<input>` elements from Markdown must not
 * survive sanitization.
 */
export function normalizeFormControls(root: ParentNode): void {
  root.querySelectorAll('input').forEach((input) => {
    const isTaskCheckbox =
      input.getAttribute('type')?.toLowerCase() === 'checkbox' &&
      input.classList.contains('task-list-item-checkbox');
    if (!isTaskCheckbox) {
      input.remove();
      return;
    }
    input.setAttribute('disabled', '');
    input.setAttribute('type', 'checkbox');
  });
}
