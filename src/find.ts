import type { FindNextOptions, FindOptions, FindResult } from './types';

const FIND_IGNORE_SELECTOR = [
  'script',
  'style',
  'textarea',
  'option',
  'code',
  'pre',
  'button',
  'input',
  'select',
  'kbd',
  '[data-reader-find-ignore]',
].join(',');

function isWordChar(ch: string | undefined): boolean {
  return !!ch && /[A-Za-z0-9_]/.test(ch);
}

function matchesFor(
  text: string,
  query: string,
  caseSensitive: boolean,
  wholeWord: boolean,
): number[] {
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  if (!needle) return [];
  const hits: number[] = [];
  const checkStart = isWordChar(needle.charAt(0));
  const checkEnd = isWordChar(needle.charAt(needle.length - 1));
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    let ok = true;
    if (wholeWord) {
      if (checkStart && at > 0 && isWordChar(text.charAt(at - 1))) {
        ok = false;
      }
      const next = at + needle.length;
      if (ok && checkEnd && next < text.length && isWordChar(text.charAt(next))) {
        ok = false;
      }
    }
    if (ok) {
      hits.push(at);
      from = at + needle.length;
    } else {
      from = at + 1;
    }
  }
  return hits;
}

function emptyResult(query = ''): FindResult {
  return { query, total: 0, index: 0 };
}

/**
 * Generic in-content text search controller. It highlights text node matches
 * with `<mark class="mdr-find-hit">` and tracks one current match at a time.
 */
export class FindController {
  private hits: HTMLElement[] = [];
  private index = -1;
  private query = '';
  private lastResult: FindResult = emptyResult();

  constructor(
    private readonly content: HTMLElement,
    private notify: (result: FindResult) => void,
  ) {}

  setNotifier(notify: (result: FindResult) => void): void {
    this.notify = notify;
  }

  getResult(): FindResult {
    return { ...this.lastResult };
  }

  find(query: string, options: FindOptions = {}): FindResult {
    this.clear(false);
    const trimmed = String(query ?? '').trim();
    this.query = trimmed;
    if (!trimmed) return this.emit(emptyResult());

    const nodes = this.collectTextNodes();
    for (const node of nodes) {
      this.highlightNode(
        node,
        trimmed,
        options.caseSensitive === true,
        options.wholeWord === true,
      );
    }
    this.hits = Array.from(
      this.content.querySelectorAll<HTMLElement>('mark.mdr-find-hit'),
    );
    if (this.hits.length === 0) {
      return this.emit(emptyResult(trimmed));
    }
    return this.focus(0, options.scroll !== false);
  }

  findNext(
    direction: number = 1,
    options: FindNextOptions = {},
  ): FindResult {
    if (this.hits.length === 0) return this.emit({ ...this.lastResult });
    const step = direction >= 0 ? 1 : -1;
    let next = this.index + step;
    if (next < 0 || next >= this.hits.length) {
      if (options.wrap === false) {
        return this.emit({ ...this.lastResult });
      }
      next = (next % this.hits.length + this.hits.length) % this.hits.length;
    }
    return this.focus(next, options.scroll !== false);
  }

  clear(notify = true): FindResult {
    const hadActiveQuery = this.query !== '' || this.lastResult.total > 0;
    if (this.hits.length > 0) {
      const parents = new Set<Node>();
      for (const mark of this.hits) {
        const parent = mark.parentNode;
        if (!parent) continue;
        parent.replaceChild(
          document.createTextNode(mark.textContent || ''),
          mark,
        );
        parents.add(parent);
      }
      for (const parent of parents) {
        if (typeof (parent as Node).normalize === 'function') {
          (parent as Node).normalize();
        }
      }
    }
    this.hits = [];
    this.index = -1;
    this.query = '';
    const result = emptyResult();
    this.lastResult = result;
    if (notify && hadActiveQuery) this.emit(result);
    return { ...result };
  }

  destroy(): void {
    this.clear(false);
  }

  private get excludedSelector(): string {
    return FIND_IGNORE_SELECTOR;
  }

  private collectTextNodes(): Text[] {
    const walker = document.createTreeWalker(
      this.content,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node: Node) => {
          const value = node.nodeValue || '';
          if (!value || !value.trim()) return NodeFilter.FILTER_REJECT;
          const parent = (node as Text).parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (parent.closest(this.excludedSelector)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      },
    );
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    return nodes;
  }

  private highlightNode(
    node: Text,
    query: string,
    caseSensitive: boolean,
    wholeWord: boolean,
  ): void {
    const text = node.nodeValue || '';
    const positions = matchesFor(text, query, caseSensitive, wholeWord);
    if (positions.length === 0) return;
    const fragment = document.createDocumentFragment();
    let last = 0;
    for (const at of positions) {
      if (at > last) {
        fragment.appendChild(document.createTextNode(text.slice(last, at)));
      }
      const mark = document.createElement('mark');
      mark.className = 'mdr-find-hit';
      mark.textContent = text.slice(at, at + query.length);
      fragment.appendChild(mark);
      last = at + query.length;
    }
    if (last < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(last)));
    }
    node.parentNode?.replaceChild(fragment, node);
  }

  private focus(index: number, scroll: boolean): FindResult {
    for (const mark of this.hits) {
      mark.classList.remove('mdr-find-current');
    }
    this.index = index;
    const current = this.hits[index];
    current.classList.add('mdr-find-current');
    if (scroll && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return this.emit({
      query: this.query,
      total: this.hits.length,
      index: this.index + 1,
    });
  }

  private emit(result: FindResult): FindResult {
    this.lastResult = result;
    try {
      this.notify({ ...result });
    } catch {
      /* Host callbacks must not break search. */
    }
    return { ...result };
  }
}
