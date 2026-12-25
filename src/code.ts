import type { CopyInfo, ReaderLabels } from './types';
import { formatLabel } from './i18n';

export interface CodeBlockDeps {
  labels: ReaderLabels;
  onCopy?: (text: string, info: CopyInfo) => void | Promise<void>;
}

function languageFromCode(code: Element): string {
  const classes = Array.from(code.classList);
  for (const cls of classes) {
    if (cls.startsWith('language-') && cls.length > 'language-'.length) {
      return cls.slice('language-'.length);
    }
  }
  return 'text';
}

function fallbackCopy(doc: Document, text: string): boolean {
  try {
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    doc.body.appendChild(area);
    area.select();
    const ok =
      typeof doc.execCommand === 'function' && doc.execCommand('copy');
    area.remove();
    return !!ok;
  } catch {
    return false;
  }
}

async function copyText(
  doc: Document,
  text: string,
  deps: CodeBlockDeps,
  info: CopyInfo,
): Promise<boolean> {
  if (deps.onCopy) {
    try {
      await deps.onCopy(text, info);
      return true;
    } catch {
      return false;
    }
  }
  const clipboard = (doc.defaultView as Window | null)?.navigator?.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand for older WebViews.
    }
  }
  return fallbackCopy(doc, text);
}

export function decorateCodeBlocks(
  root: ParentNode,
  deps: CodeBlockDeps,
): void {
  const doc = root.ownerDocument || document;
  const preBlocks = Array.from(root.querySelectorAll('pre.hljs'));

  for (const pre of preBlocks) {
    const parent = pre.parentElement;
    if (parent && parent.classList.contains('code-copy-wrap')) continue;
    const code = pre.querySelector('code');
    if (!code) continue;

    const source = code.textContent || '';
    const language = languageFromCode(code);
    const isMermaid = language === 'mermaid';

    const wrap = doc.createElement('div');
    wrap.className = 'code-copy-wrap';
    pre.parentNode?.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    const lang = doc.createElement('span');
    lang.className = 'code-lang';
    lang.textContent = language;
    wrap.appendChild(lang);

    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.textContent = isMermaid ? deps.labels.copySource : deps.labels.copy;
    button.setAttribute(
      'aria-label',
      isMermaid ? deps.labels.copyMermaidSource : deps.labels.copyCode,
    );

    const info: CopyInfo = {
      language,
      kind: isMermaid ? 'mermaid' : 'code',
    };
    const idleLabel = button.textContent;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;

    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const ok = await copyText(doc, source, deps, info);
      if (!ok) return;
      button.textContent = deps.labels.copied;
      button.classList.add('copied');
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        button.textContent = idleLabel;
        button.classList.remove('copied');
        resetTimer = null;
      }, 1600);
    });

    wrap.appendChild(button);
  }
}

export function wrapTables(root: ParentNode): void {
  const doc = root.ownerDocument || document;
  const tables = Array.from(root.querySelectorAll('table'));
  for (const table of tables) {
    const parent = table.parentElement;
    if (parent && parent.classList.contains('table-scroll')) continue;
    const wrap = doc.createElement('div');
    wrap.className = 'table-scroll';
    table.parentNode?.insertBefore(wrap, table);
    wrap.appendChild(table);
  }
}

export function fixPictureElements(root: ParentNode): void {
  const doc = root.ownerDocument || document;
  root.querySelectorAll('picture').forEach((picture) => {
    if (picture.querySelector('img')) return;
    const source = picture.querySelector('source[srcset], source[src]');
    if (!source) return;
    const raw =
      source.getAttribute('srcset') || source.getAttribute('src') || '';
    const first = raw.split(',')[0]?.trim().split(/\s+/)[0] || '';
    if (!first) return;
    const img = doc.createElement('img');
    img.setAttribute('src', first);
    img.setAttribute('alt', '');
    picture.appendChild(img);
  });
}

export function decorateFootnotes(
  root: ParentNode,
  labels: ReaderLabels,
): void {
  const doc = root.ownerDocument || document;
  const sections = Array.from(root.querySelectorAll('.footnotes'));
  for (const section of sections) {
    if (section.querySelector('.footnotes-title')) continue;
    section.setAttribute('aria-label', labels.footnoteLabel);
    const title = doc.createElement('h2');
    title.className = 'footnotes-title';
    title.textContent = labels.footnoteLabel;
    section.insertBefore(title, section.firstChild);
  }
  root.querySelectorAll('.footnote-backref').forEach((link, index) => {
    const existing = link.getAttribute('aria-label');
    if (existing) return;
    const refId = link.getAttribute('href') || '';
    const match = refId.match(/fnref(.+)$/);
    const n = match?.[1] || String(index + 1);
    link.setAttribute(
      'aria-label',
      formatLabel(labels.footnoteBackLabel, { n }),
    );
  });
}
