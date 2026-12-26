import type {
  MermaidLike,
  MermaidOptions,
  MermaidSummary,
  ReaderLabels,
} from './types';
import { formatLabel } from './i18n';
import { sanitizeMermaidSvg } from './sanitize';

export const DEFAULT_MERMAID_MAX_SOURCE_CHARS = 20000;
export const DEFAULT_MERMAID_MAX_SOURCE_LINES = 500;

export interface ResolvedMermaidSettings {
  enabled: boolean;
  lazy: boolean;
  maxSourceChars: number;
  maxSourceLines: number;
  scriptUrl?: string;
  loader?: () => MermaidLike | Promise<MermaidLike>;
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

export function resolveMermaidOptions(
  value?: boolean | MermaidOptions,
): ResolvedMermaidSettings {
  if (value === false) {
    return {
      enabled: false,
      lazy: true,
      maxSourceChars: DEFAULT_MERMAID_MAX_SOURCE_CHARS,
      maxSourceLines: DEFAULT_MERMAID_MAX_SOURCE_LINES,
    };
  }
  const options: MermaidOptions =
    value && typeof value === 'object' ? value : {};
  return {
    enabled: options.enabled !== false,
    lazy: options.lazy !== false,
    maxSourceChars: positiveNumber(
      options.maxSourceChars,
      DEFAULT_MERMAID_MAX_SOURCE_CHARS,
    ),
    maxSourceLines: positiveNumber(
      options.maxSourceLines,
      DEFAULT_MERMAID_MAX_SOURCE_LINES,
    ),
    scriptUrl: options.scriptUrl,
    loader: options.loader,
  };
}

export function mermaidSourceTooLarge(
  source: string,
  settings: Pick<ResolvedMermaidSettings, 'maxSourceChars' | 'maxSourceLines'>,
): boolean {
  if (source.length > settings.maxSourceChars) return true;
  let lines = 1;
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) {
      lines += 1;
      if (lines > settings.maxSourceLines) return true;
    }
  }
  return false;
}

export interface MermaidDeps {
  getLabels(): ReaderLabels;
  getTheme(): 'light' | 'dark';
  getAssetBaseUrl(): string;
  settings: ResolvedMermaidSettings;
}

interface PendingBlock {
  pre: HTMLElement;
  source: string;
}

let polyfillsInstalled = false;

export function installMermaidPolyfills(): void {
  if (polyfillsInstalled) return;
  polyfillsInstalled = true;

  if (typeof Object.hasOwn !== 'function') {
    (Object as unknown as { hasOwn: (obj: object, key: PropertyKey) => boolean }).hasOwn =
      (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  }

  if (typeof String.prototype.replaceAll !== 'function') {
    (String.prototype as unknown as {
      replaceAll(search: string | RegExp, replacement: string): string;
    }).replaceAll = function (
      this: string,
      search: string | RegExp,
      replacement: string,
    ): string {
      if (search instanceof RegExp) {
        if (!search.global) {
          throw new TypeError('replaceAll must be called with a global RegExp');
        }
        return this.replace(search, replacement);
      }
      return this.split(String(search)).join(String(replacement));
    };
  }

  const root = globalThis as unknown as {
    structuredClone?: (value: unknown) => unknown;
  };
  if (typeof root.structuredClone !== 'function') {
    root.structuredClone = function clone<T>(value: T): T {
      const seen: unknown[] = [];
      const copies: unknown[] = [];
      const visit = (item: any): any => {
        if (item === null || typeof item !== 'object') return item;
        const existing = seen.indexOf(item);
        if (existing !== -1) return copies[existing];
        let out: any;
        if (item instanceof Date) return new Date(item.getTime());
        if (item instanceof RegExp) return new RegExp(item.source, item.flags);
        if (Array.isArray(item)) out = [];
        else if (typeof Map !== 'undefined' && item instanceof Map) {
          out = new Map();
          seen.push(item);
          copies.push(out);
          item.forEach((v: unknown, k: unknown) => {
            out.set(visit(k), visit(v));
          });
          return out;
        } else if (typeof Set !== 'undefined' && item instanceof Set) {
          out = new Set();
          seen.push(item);
          copies.push(out);
          item.forEach((v: unknown) => {
            out.add(visit(v));
          });
          return out;
        } else out = {};
        seen.push(item);
        copies.push(out);
        if (Array.isArray(item)) {
          item.forEach((v, index) => {
            out[index] = visit(v);
          });
        } else {
          Object.keys(item).forEach((key) => {
            out[key] = visit(item[key]);
          });
        }
        return out;
      };
      return visit(value);
    };
  }
}

function setNotice(pre: Element, text: string, kind: string): void {
  const parent = pre.parentElement;
  if (!parent) return;
  for (const child of Array.from(parent.children)) {
    if (child.classList.contains('mermaid-notice')) child.remove();
  }
  const doc = pre.ownerDocument || document;
  const notice = doc.createElement('div');
  notice.className = `mermaid-notice ${kind}`.trim();
  notice.setAttribute('role', 'note');
  notice.textContent = text;
  parent.insertBefore(notice, pre);
}

function removeNotice(pre: Element): void {
  const parent = pre.parentElement;
  if (!parent) return;
  for (const child of Array.from(parent.children)) {
    if (child.classList.contains('mermaid-notice')) child.remove();
  }
}

function cleanupMermaidTemp(
  doc: Document,
  id: string,
  root: Element,
): void {
  for (const nodeId of [`d${id}`, id]) {
    const node = doc.getElementById(nodeId);
    if (node && !root.contains(node)) node.remove();
  }
}

function injectMermaidScript(
  url: string,
  errorMessage: string,
  win: Window | undefined,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc =
      win?.document ??
      (typeof document !== 'undefined' ? document : undefined);
    if (!doc) {
      reject(new Error(errorMessage));
      return;
    }
    const script = doc.createElement('script');
    script.setAttribute('data-markdown-reader-mermaid', 'true');
    script.async = true;
    script.src = url;
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error(errorMessage));
    });
    (doc.head || doc.documentElement).appendChild(script);
  });
}

export class MermaidRenderer {
  private loadPromise: Promise<MermaidLike> | null = null;
  private pending: PendingBlock[] = [];
  private preparedSummary: MermaidSummary = {
    total: 0,
    rendered: 0,
    failed: 0,
    tooLarge: 0,
    skipped: 0,
  };
  private runCounter = 0;

  constructor(private readonly deps: MermaidDeps) {}

  get settings(): ResolvedMermaidSettings {
    return this.deps.settings;
  }

  preload(): void {
    if (!this.settings.enabled) return;
    void this.load().catch(() => {
      /* Rendering handles load failures with a visible fallback. */
    });
  }

  reset(root: Element): void {
    root.querySelectorAll('.mermaid-diagram').forEach((node) => node.remove());
    root.querySelectorAll('.mermaid-notice').forEach((node) => node.remove());
    root.querySelectorAll('pre.mermaid-source').forEach((pre) => {
      pre.classList.remove(
        'mermaid-rendered',
        'mermaid-render-failed',
        'mermaid-load-failed',
        'mermaid-too-large',
        'mermaid-pending',
      );
    });
    this.pending = [];
  }

  destroy(): void {
    this.pending = [];
    this.loadPromise = null;
  }

  prepare(root: Element): MermaidSummary {
    const labels = this.deps.getLabels();
    const settings = this.settings;
    this.pending = [];
    const summary: MermaidSummary = {
      total: 0,
      rendered: 0,
      failed: 0,
      tooLarge: 0,
      skipped: 0,
    };

    root.querySelectorAll('pre > code.language-mermaid').forEach((code) => {
      const pre = code.parentElement;
      if (!pre) return;
      summary.total += 1;
      pre.classList.add('mermaid-source');
      pre.classList.remove(
        'mermaid-rendered',
        'mermaid-render-failed',
        'mermaid-load-failed',
        'mermaid-too-large',
        'mermaid-pending',
      );

      const source = code.textContent || '';
      if (mermaidSourceTooLarge(source, settings)) {
        summary.tooLarge += 1;
        pre.classList.add('mermaid-too-large');
        setNotice(
          pre,
          formatLabel(labels.mermaidTooLarge, {
            maxChars: settings.maxSourceChars,
            maxLines: settings.maxSourceLines,
          }),
          'mermaid-too-large',
        );
        return;
      }

      pre.classList.add('mermaid-pending');
      setNotice(pre, labels.mermaidRendering, 'mermaid-rendering');
      this.pending.push({ pre: pre as HTMLElement, source });
    });

    this.preparedSummary = summary;
    return { ...summary };
  }

  async render(root: Element, isCurrent: () => boolean): Promise<MermaidSummary> {
    const summary: MermaidSummary = { ...this.preparedSummary };
    const labels = this.deps.getLabels();
    const pending = this.pending;
    this.pending = [];

    if (pending.length === 0) return summary;

    let mermaid: MermaidLike;
    try {
      mermaid = await this.load();
    } catch {
      if (!isCurrent()) {
        summary.skipped += pending.length;
        return summary;
      }
      for (const block of pending) {
        block.pre.classList.remove('mermaid-pending');
        block.pre.classList.add('mermaid-load-failed');
        setNotice(block.pre, labels.mermaidLoadFailed, 'mermaid-load-failed');
        summary.failed += 1;
      }
      return summary;
    }

    try {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme: this.deps.getTheme() === 'dark' ? 'dark' : 'default',
      });
    } catch {
      if (!isCurrent()) {
        summary.skipped += pending.length;
        return summary;
      }
      for (const block of pending) {
        block.pre.classList.remove('mermaid-pending');
        block.pre.classList.add('mermaid-render-failed');
        setNotice(block.pre, labels.mermaidRenderFailed, 'mermaid-render-failed');
        summary.failed += 1;
      }
      return summary;
    }

    const runId = ++this.runCounter;
    for (let index = 0; index < pending.length; index++) {
      if (!isCurrent()) {
        summary.skipped += pending.length - index;
        break;
      }
      const block = pending[index]!;
      const { pre, source } = block;
      pre.classList.remove('mermaid-pending');
      if (!pre.isConnected) {
        summary.skipped += 1;
        continue;
      }

      const doc = pre.ownerDocument || document;
      const id = `markdown-reader-mermaid-${runId}-${index}`;
      try {
        if (typeof mermaid.parse === 'function') {
          await Promise.resolve(mermaid.parse(source));
        }
        if (!isCurrent()) {
          summary.skipped += pending.length - index;
          break;
        }
        const rendered = await Promise.resolve(mermaid.render(id, source));
        if (!isCurrent()) {
          summary.skipped += pending.length - index;
          break;
        }
        if (!pre.isConnected) {
          summary.skipped += 1;
          continue;
        }

        const svg =
          typeof rendered === 'string'
            ? rendered
            : rendered && typeof rendered.svg === 'string'
              ? rendered.svg
              : '';
        if (!svg.trim()) throw new Error('empty mermaid svg');
        const clean = sanitizeMermaidSvg(svg);
        if (!clean.trim()) throw new Error('empty sanitized mermaid svg');

        const box = doc.createElement('div');
        box.className = 'mermaid-diagram';
        box.setAttribute('role', 'img');
        box.setAttribute('aria-label', labels.mermaidDiagram);
        box.innerHTML = clean;

        const parent = pre.parentElement;
        if (parent) {
          parent
            .querySelectorAll('.mermaid-diagram')
            .forEach((existing) => existing.remove());
        }
        pre.parentNode?.insertBefore(box, pre);
        pre.classList.add('mermaid-rendered');
        removeNotice(pre);

        if (
          rendered &&
          typeof rendered === 'object' &&
          typeof rendered.bindFunctions === 'function'
        ) {
          try {
            rendered.bindFunctions(box);
          } catch {
            /* Interactive bindings are optional. */
          }
        }
        summary.rendered += 1;
      } catch {
        if (!isCurrent()) {
          summary.skipped += pending.length - index;
          break;
        }
        pre.classList.remove('mermaid-rendered');
        pre.classList.add('mermaid-render-failed');
        setNotice(pre, labels.mermaidRenderFailed, 'mermaid-render-failed');
        summary.failed += 1;
      } finally {
        cleanupMermaidTemp(doc, id, root);
      }
    }

    this.preparedSummary = { ...summary };
    return summary;
  }

  private load(): Promise<MermaidLike> {
    if (this.loadPromise) return this.loadPromise;
    const win =
      typeof window !== 'undefined'
        ? (window as unknown as Window & { mermaid?: MermaidLike })
        : undefined;
    const existing = win?.mermaid;
    if (existing && typeof existing.render === 'function') {
      return Promise.resolve(existing);
    }

    const task = async (): Promise<MermaidLike> => {
      const labels = this.deps.getLabels();
      if (this.settings.loader) {
        const loaded = await Promise.resolve(this.settings.loader());
        if (!loaded || typeof loaded.render !== 'function') {
          throw new Error(labels.mermaidNoRender);
        }
        return loaded;
      }

      installMermaidPolyfills();
      const base = this.deps.getAssetBaseUrl() || 'https://localhost/';
      let url: string;
      try {
        url = new URL(
          this.settings.scriptUrl || 'assets/mermaid.min.js',
          base,
        ).href;
      } catch {
        throw new Error(labels.mermaidLoadError);
      }
      await injectMermaidScript(url, labels.mermaidLoadError, win);
      const loaded = win?.mermaid;
      if (!loaded || typeof loaded.render !== 'function') {
        throw new Error(labels.mermaidNoRender);
      }
      return loaded;
    };

    this.loadPromise = task().catch((error) => {
      this.loadPromise = null;
      throw error;
    });
    return this.loadPromise;
  }
}
