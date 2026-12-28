import {
  MarkdownReader,
  createReader,
  renderMarkdown,
  formatLabel,
} from './reader';
import {
  enLabels,
  zhCNLabels,
  labelsForLocale,
  resolveLabels,
  LABEL_KEYS,
} from './i18n';
import {
  slugify,
  resolveBaseUrl,
  defaultResolveUrl,
  validateResolvedImageUrl,
  validateResolvedLinkUrl,
} from './url';
import {
  MermaidRenderer,
  mermaidSourceTooLarge,
  resolveMermaidOptions,
  DEFAULT_MERMAID_MAX_SOURCE_CHARS,
  DEFAULT_MERMAID_MAX_SOURCE_LINES,
} from './mermaid';
import { buildTOCElement, renderTOCInto } from './headings';
import {
  sanitizeHtml,
  sanitizeMermaidSvg,
  mergeSanitizeConfig,
  HTML_SANITIZE_CONFIG,
  MERMAID_SANITIZE_CONFIG,
} from './sanitize';
import {
  createMarkdownParser,
  renderMarkdownToHtml,
} from './markdown';
import { VERSION } from './version';
import { clearWindowSelection, readSelection } from './selection';

export * from './types';
export {
  MarkdownReader,
  createReader,
  renderMarkdown,
  formatLabel,
  enLabels,
  zhCNLabels,
  labelsForLocale,
  resolveLabels,
  LABEL_KEYS,
  slugify,
  resolveBaseUrl,
  defaultResolveUrl,
  validateResolvedImageUrl,
  validateResolvedLinkUrl,
  MermaidRenderer,
  mermaidSourceTooLarge,
  resolveMermaidOptions,
  DEFAULT_MERMAID_MAX_SOURCE_CHARS,
  DEFAULT_MERMAID_MAX_SOURCE_LINES,
  buildTOCElement,
  renderTOCInto,
  sanitizeHtml,
  sanitizeMermaidSvg,
  mergeSanitizeConfig,
  HTML_SANITIZE_CONFIG,
  MERMAID_SANITIZE_CONFIG,
  createMarkdownParser,
  renderMarkdownToHtml,
  readSelection,
  clearWindowSelection,
  VERSION,
};

export const RECOMMENDED_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export const RECOMMENDED_CSP_REMOTE_MEDIA = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "media-src 'self' https:",
  "font-src 'self'",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const api = {
  MarkdownReader,
  createReader,
  renderMarkdown,
  formatLabel,
  enLabels,
  zhCNLabels,
  labelsForLocale,
  resolveLabels,
  LABEL_KEYS,
  slugify,
  resolveBaseUrl,
  defaultResolveUrl,
  validateResolvedImageUrl,
  validateResolvedLinkUrl,
  MermaidRenderer,
  mermaidSourceTooLarge,
  resolveMermaidOptions,
  DEFAULT_MERMAID_MAX_SOURCE_CHARS,
  DEFAULT_MERMAID_MAX_SOURCE_LINES,
  buildTOCElement,
  renderTOCInto,
  sanitizeHtml,
  sanitizeMermaidSvg,
  mergeSanitizeConfig,
  HTML_SANITIZE_CONFIG,
  MERMAID_SANITIZE_CONFIG,
  createMarkdownParser,
  renderMarkdownToHtml,
  readSelection,
  clearWindowSelection,
  RECOMMENDED_CSP,
  RECOMMENDED_CSP_REMOTE_MEDIA,
  VERSION,
};

export default api;
