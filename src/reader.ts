import type { MarkdownIt as MarkdownItInstance } from 'markdown-it';
import renderMathInElement from 'katex/contrib/auto-render';
import type {
  FindNextOptions,
  FindOptions,
  FindResult,
  LinkClickInfo,
  MathDelimiter,
  MathOptions,
  MermaidSummary,
  ReaderFeatures,
  ReaderLabels,
  ReaderOptions,
  ReaderSelection,
  RenderResult,
  Theme,
  TocEntry,
} from './types';
import {
  createMarkdownParser,
  renderMarkdownToHtml,
} from './markdown';
import {
  normalizeFormControls,
  sanitizeHtml,
} from './sanitize';
import {
  decorateCodeBlocks,
  decorateFootnotes,
  fixPictureElements,
  wrapTables,
} from './code';
import { decorateAlerts } from './alerts';
import {
  collectHeadingsAndAnchors,
  renderTOCInto,
} from './headings';
import {
  finalizeImages,
  processImages,
  processLinks,
} from './media';
import {
  MermaidRenderer,
  resolveMermaidOptions,
} from './mermaid';
import {
  protectMath,
  restoreProtectedMath,
} from './plugins/math';
import {
  formatLabel,
  resolveLabels,
} from './i18n';
import { isExternalUrl, resolveBaseUrl } from './url';
import { FindController } from './find';
import { clearWindowSelection, readSelection } from './selection';

const DEFAULT_MATH_DELIMITERS: MathDelimiter[] = [
  { left: '$$', right: '$$', display: true },
  { left: '\\[', right: '\\]', display: true },
  { left: '\\(', right: '\\)', display: false },
  { left: '$', right: '$', display: false },
];

const CAPTURED_SCRIPT_SRC: string | null =
  typeof document !== 'undefined'
    ? (document.currentScript as HTMLScriptElement | null)?.src || null
    : null;

function detectAssetBaseUrl(): string {
  if (CAPTURED_SCRIPT_SRC) {
    try {
      return new URL('.', CAPTURED_SCRIPT_SRC).href;
    } catch {
      /* Fall through to document base. */
    }
  }
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL('.', document.baseURI).href;
    } catch {
      /* Fall through. */
    }
  }
  return 'https://localhost/';
}

function resolveAssetBaseUrl(option?: string): string {
  if (option) {
    try {
      const fallback =
        typeof document !== 'undefined' && document.baseURI
          ? document.baseURI
          : 'https://localhost/';
      return new URL(option, fallback).href;
    } catch {
      /* Fall through to default. */
    }
  }
  return detectAssetBaseUrl();
}

function resolveContentElement(
  content: ReaderOptions['content'],
): HTMLElement {
  if (content instanceof Element) return content as HTMLElement;
  if (typeof content === 'string') {
    const found = document.querySelector(content);
    if (!found) {
      throw new Error(`markdown-reader-kit: content element not found: ${content}`);
    }
    return found as HTMLElement;
  }
  const byId = document.getElementById('content');
  if (byId) return byId;
  if (!document.body) {
    throw new Error('markdown-reader-kit: document.body is not available');
  }
  return document.body;
}

interface ResolvedMathSettings {
  enabled: boolean;
  throwOnError: boolean;
  strict: 'ignore' | 'warn' | 'error' | boolean;
  trust: boolean | ((context: unknown) => boolean);
  delimiters: MathDelimiter[];
}

function resolveMathSettings(value?: boolean | MathOptions): ResolvedMathSettings {
  if (value === false) {
    return {
      enabled: false,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      delimiters: DEFAULT_MATH_DELIMITERS.map((d) => ({ ...d })),
    };
  }
  const opts: MathOptions = value && typeof value === 'object' ? value : {};
  return {
    enabled: opts.enabled !== false,
    throwOnError: opts.throwOnError ?? false,
    strict: opts.strict ?? 'ignore',
    trust: opts.trust ?? false,
    delimiters: (opts.delimiters || DEFAULT_MATH_DELIMITERS).map((d) => ({
      ...d,
    })),
  };
}

interface ResolvedFeatures {
  math: boolean;
  mermaid: boolean;
  highlight: boolean;
  footnotes: boolean;
  taskLists: boolean;
  anchors: boolean;
  sanitize: boolean;
  linkify: boolean;
  codeCopy: boolean;
}

function resolveHighlightEnabled(
  value: ReaderOptions['highlight'],
  features?: ReaderFeatures,
): boolean {
  if (features?.highlight === false) return false;
  if (value === false) return false;
  if (value && typeof value === 'object' && value.enabled === false) {
    return false;
  }
  return true;
}

function resolveFeatures(options: ReaderOptions): ResolvedFeatures {
  const features = options.features || {};
  const highlight = resolveHighlightEnabled(options.highlight, features);
  const math = features.math !== false && options.math !== false;
  const mermaid = features.mermaid !== false && options.mermaid !== false;
  return {
    math,
    mermaid,
    highlight,
    footnotes: features.footnotes !== false,
    taskLists: features.taskLists !== false,
    anchors: features.anchors !== false,
    sanitize: features.sanitize !== false,
    linkify: features.linkify !== false,
    codeCopy: features.codeCopy !== false,
  };
}

export class MarkdownReader {
  readonly content: HTMLElement;
  readonly assetBaseUrl: string;
  readonly md: MarkdownItInstance;

  private options: ReaderOptions;
  private labels: ReaderLabels;
  private theme: Theme;
  private currentEffectiveTheme: 'light' | 'dark' = 'light';
  private baseUrlOption?: string;
  private features: ResolvedFeatures;
  private mathSettings: ResolvedMathSettings;
  private mermaidSettings = resolveMermaidOptions(undefined);
  private mermaidRenderer: MermaidRenderer | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private mediaQueryListener: ((event: MediaQueryListEvent) => void) | null =
    null;
  private toc: TocEntry[] = [];
  private lastResult: RenderResult | null = null;
  private renderSeq = 0;
  private destroyed = false;
  private readonly findController: FindController;
  private selectionChangeHandler:
    | ((selection: ReaderSelection | null) => void)
    | null = null;

  private readonly handleContentClick: (event: MouseEvent) => void;
  private readonly handleSelectionChange: () => void;

  constructor(options: ReaderOptions = {}) {
    this.options = { ...options };
    this.labels = resolveLabels(options.locale, options.labels);
    this.theme = options.theme || 'auto';
    this.baseUrlOption = options.baseUrl;
    this.content = resolveContentElement(options.content);
    this.assetBaseUrl = resolveAssetBaseUrl(options.assetBaseUrl);
    this.findController = new FindController(this.content, (result) => {
      this.options.onFind?.(result);
    });
    this.handleSelectionChange = () => {
      if (!this.selectionChangeHandler) return;
      this.emitSelection(readSelection(this.content));
    };
    if (typeof options.onSelectionChange === 'function') {
      this.setSelectionChangeHandler(options.onSelectionChange);
    }
    this.features = resolveFeatures(options);
    this.mathSettings = resolveMathSettings(options.math);
    if (!this.features.math) {
      this.mathSettings.enabled = false;
    }

    this.md = createMarkdownParser({
      highlight: this.features.highlight,
      linkify: this.features.linkify,
      footnotes: this.features.footnotes,
      taskLists: this.features.taskLists,
    });

    this.mermaidSettings = resolveMermaidOptions(options.mermaid);
    if (this.features.mermaid && this.mermaidSettings.enabled) {
      this.mermaidRenderer = new MermaidRenderer({
        getLabels: () => this.labels,
        getTheme: () => this.currentEffectiveTheme,
        getAssetBaseUrl: () => this.assetBaseUrl,
        settings: this.mermaidSettings,
      });
      if (!this.mermaidSettings.lazy) {
        this.mermaidRenderer.preload();
      }
    }

    this.handleContentClick = (event: MouseEvent) => {
      if (!this.options.onLinkClick) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || !this.content.contains(anchor)) return;
      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#')) return;
      const info: LinkClickInfo = {
        href,
        external: isExternalUrl(href, this.baseUrl),
      };
      try {
        const handled = this.options.onLinkClick(href, info, event);
        if (handled === true) event.preventDefault();
      } catch {
        /* Host hook errors should not break the reader. */
      }
    };
    this.content.addEventListener('click', this.handleContentClick);

    this.applyTheme(this.theme);
    this.bindMediaQuery();
  }

  private get baseUrl(): string {
    return resolveBaseUrl(this.baseUrlOption);
  }

  private bindMediaQuery(): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    this.mediaQuery = query;
    this.mediaQueryListener = () => {
      if (this.theme === 'auto') this.applyTheme('auto');
    };
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', this.mediaQueryListener);
    } else if (typeof query.addListener === 'function') {
      query.addListener(this.mediaQueryListener);
    }
  }

  private prefersDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    try {
      return !!window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  }

  private applyTheme(theme: Theme): void {
    this.theme = theme;
    const effective: 'light' | 'dark' =
      theme === 'auto' ? (this.prefersDark() ? 'dark' : 'light') : theme;
    this.currentEffectiveTheme = effective;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', effective);
      document.documentElement.style.colorScheme = effective;
    }
  }

  getTheme(): Theme {
    return this.theme;
  }

  getEffectiveTheme(): 'light' | 'dark' {
    return this.currentEffectiveTheme;
  }

  setTheme(theme: Theme): void {
    this.applyTheme(theme);
    if (
      this.mermaidRenderer &&
      this.mermaidSettings.enabled &&
      this.content.getAttribute('aria-busy') !== 'true' &&
      this.content.querySelector('pre.mermaid-source')
    ) {
      this.rerenderMermaid();
    }
  }

  private rerenderMermaid(): void {
    if (!this.mermaidRenderer || this.destroyed) return;
    const seq = ++this.renderSeq;
    this.mermaidRenderer.reset(this.content);
    this.mermaidRenderer.prepare(this.content);
    void this.mermaidRenderer
      .render(this.content, () => seq === this.renderSeq)
      .then((summary) => {
        if (seq !== this.renderSeq || !this.lastResult || this.destroyed) return;
        this.lastResult = {
          ...this.lastResult,
          html: this.content.innerHTML,
          mermaid: summary,
        };
      })
      .catch(() => {
        /* Best-effort theme re-render; source remains visible. */
      });
  }

  getLabels(): ReaderLabels {
    return { ...this.labels };
  }

  setLabels(labels: Partial<ReaderLabels>): void {
    this.labels = resolveLabels(this.options.locale, {
      ...this.labels,
      ...labels,
    });
  }

  setLocale(locale: string, labels?: Partial<ReaderLabels>): void {
    this.options.locale = locale;
    this.labels = resolveLabels(locale, labels);
  }

  setBaseUrl(baseUrl?: string): void {
    this.baseUrlOption = baseUrl;
  }

  getTOC(): TocEntry[] {
    return this.toc.map((entry) => ({ ...entry }));
  }

  getLastResult(): RenderResult | null {
    return this.lastResult;
  }

  renderTOC(
    container: Element | string,
    toc: TocEntry[] = this.toc,
  ): HTMLElement {
    const target =
      typeof container === 'string'
        ? (document.querySelector(container) as Element | null)
        : container;
    if (!target) {
      throw new Error('markdown-reader-kit: TOC container not found');
    }
    return renderTOCInto(target, toc, this.labels);
  }

  private decorateMath(root: Element): void {
    if (!this.mathSettings.enabled) return;
    try {
      renderMathInElement(root as HTMLElement, {
        delimiters: this.mathSettings.delimiters,
        throwOnError: this.mathSettings.throwOnError,
        strict: this.mathSettings.strict,
        trust: this.mathSettings.trust as never,
        ignoredTags: [
          'script',
          'noscript',
          'style',
          'textarea',
          'pre',
          'code',
          'option',
        ],
      });
    } catch {
      /* Formula failures must not break the rest of the document. */
    }
  }

  async render(markdown: string): Promise<RenderResult> {
    if (this.destroyed) {
      throw new Error('markdown-reader-kit: reader has been destroyed');
    }
    const seq = ++this.renderSeq;
    const labels = this.labels;
    const content = this.content;
    content.setAttribute('aria-busy', 'true');

    let rendered: string;
    const source = String(markdown ?? '');
    const protectedMath = this.features.math
      ? protectMath(source)
      : { text: source, replacements: [] as string[] };
    try {
      rendered = renderMarkdownToHtml(this.md, protectedMath.text);
    } catch (error) {
      content.setAttribute('aria-busy', 'false');
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${labels.renderFailed}: ${message}`);
    }

    if (this.options.transformHtml) {
      try {
        const transformed = this.options.transformHtml(rendered);
        if (typeof transformed === 'string') rendered = transformed;
      } catch {
        /* Host transforms must not break rendering. */
      }
    }

    const sanitized = this.features.sanitize
      ? sanitizeHtml(rendered, this.options.sanitizeOptions)
      : rendered;
    const clean = this.features.math
      ? restoreProtectedMath(sanitized, protectedMath.replacements)
      : sanitized;

    // Stage the DOM in an inert <template> fragment so images are resolved or
    // replaced with offline placeholders before the browser can request them.
    const template = document.createElement('template');
    template.innerHTML = clean;
    const staged = template.content;

    if (this.features.sanitize) {
      normalizeFormControls(staged);
    }

    const mediaDeps = {
      baseUrl: this.baseUrl,
      labels,
      imageResolver: this.options.imageResolver,
      linkResolver: this.options.linkResolver,
      imagePlaceholder: this.options.imagePlaceholder,
    };
    fixPictureElements(staged);
    processLinks(staged, mediaDeps);
    processImages(staged, mediaDeps);

    const toc = collectHeadingsAndAnchors(staged, labels, {
      anchors: this.features.anchors,
      slugify: this.options.slugify,
    });
    decorateAlerts(staged, labels);
    if (this.features.footnotes) {
      decorateFootnotes(staged, labels);
    }
    if (this.features.codeCopy) {
      decorateCodeBlocks(staged, {
        labels,
        onCopy: this.options.onCopy,
      });
    }
    wrapTables(staged);

    this.findController.clear();
    content.replaceChildren();
    content.appendChild(staged);
    finalizeImages(content);
    this.decorateMath(content);

    let mermaidSummary: MermaidSummary = {
      total: 0,
      rendered: 0,
      failed: 0,
      tooLarge: 0,
      skipped: 0,
    };
    if (this.mermaidRenderer && this.features.mermaid && this.mermaidSettings.enabled) {
      this.mermaidRenderer.prepare(content);
      try {
        mermaidSummary = await this.mermaidRenderer.render(
          content,
          () => seq === this.renderSeq,
        );
      } catch {
        mermaidSummary = {
          ...mermaidSummary,
          total: content.querySelectorAll('pre.mermaid-source').length,
          failed:
            content.querySelectorAll('pre.mermaid-source').length -
            content.querySelectorAll('pre.mermaid-too-large').length,
        };
      }
    }

    if (seq !== this.renderSeq || this.destroyed) {
      return { html: '', toc, mermaid: mermaidSummary };
    }

    content.setAttribute('aria-busy', 'false');
    this.toc = toc;
    const result: RenderResult = {
      html: content.innerHTML,
      toc,
      mermaid: mermaidSummary,
    };
    this.lastResult = result;
    if (this.options.onRender) {
      try {
        this.options.onRender(result);
      } catch {
        /* Render callbacks must not break rendering. */
      }
    }
    return result;
  }

  find(query: string, options: FindOptions = {}): FindResult {
    return this.findController.find(query, options);
  }

  findNext(
    direction: number = 1,
    options: FindNextOptions = {},
  ): FindResult {
    return this.findController.findNext(direction, options);
  }

  clearFind(): FindResult {
    return this.findController.clear();
  }

  getFindResult(): FindResult {
    return this.findController.getResult();
  }

  getSelection(): ReaderSelection | null {
    return readSelection(this.content);
  }

  clearSelection(): void {
    clearWindowSelection();
    this.emitSelection(null);
  }

  setSelectionChangeHandler(
    handler: ((selection: ReaderSelection | null) => void) | null,
  ): void {
    if (this.destroyed) return;
    if (this.selectionChangeHandler === handler) return;
    if (this.selectionChangeHandler && typeof document !== 'undefined') {
      document.removeEventListener('selectionchange', this.handleSelectionChange);
    }
    this.selectionChangeHandler = handler;
    if (handler && typeof document !== 'undefined') {
      document.addEventListener('selectionchange', this.handleSelectionChange);
    }
  }

  private emitSelection(selection: ReaderSelection | null): void {
    const handler = this.selectionChangeHandler;
    if (!handler) return;
    try {
      handler(selection);
    } catch {
      /* Host callbacks must not break selection tracking. */
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.setSelectionChangeHandler(null);
    this.destroyed = true;
    this.renderSeq += 1;
    this.findController.destroy();
    this.content.removeEventListener('click', this.handleContentClick);
    if (this.mediaQuery && this.mediaQueryListener) {
      if (typeof this.mediaQuery.removeEventListener === 'function') {
        this.mediaQuery.removeEventListener('change', this.mediaQueryListener);
      } else if (typeof this.mediaQuery.removeListener === 'function') {
        this.mediaQuery.removeListener(this.mediaQueryListener);
      }
    }
    this.mediaQuery = null;
    this.mediaQueryListener = null;
    this.mermaidRenderer?.destroy();
    this.mermaidRenderer = null;
  }
}

export function createReader(options: ReaderOptions = {}): MarkdownReader {
  return new MarkdownReader(options);
}

export async function renderMarkdown(
  markdown: string,
  options: ReaderOptions = {},
): Promise<RenderResult> {
  const reader = new MarkdownReader(options);
  try {
    return await reader.render(markdown);
  } finally {
    reader.destroy();
  }
}

export { formatLabel };
