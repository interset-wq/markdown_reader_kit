import type { ReaderLabels, TocEntry } from './types';
import { formatLabel } from './i18n';
import { slugify } from './url';

function headingText(heading: Element): string {
  return String(heading.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base || 'section';
  if (!used.has(id)) return id;
  let suffix = 1;
  while (used.has(`${id}-${suffix}`)) suffix += 1;
  id = `${id}-${suffix}`;
  return id;
}

export interface HeadingOptions {
  anchors?: boolean;
  slugify?: (text: string) => string;
}

/**
 * Assign stable, unique heading ids, optionally append permalink anchors, and
 * return a flat TOC. Runs on the sanitized DOM so raw HTML headings
 * participate too.
 */
export function collectHeadingsAndAnchors(
  root: ParentNode,
  labels: ReaderLabels,
  options: HeadingOptions = {},
): TocEntry[] {
  const doc = root.ownerDocument || document;
  const used = new Set<string>();
  const toc: TocEntry[] = [];
  const headings = Array.from(
    root.querySelectorAll('h1, h2, h3, h4, h5, h6'),
  );
  const anchorsEnabled = options.anchors !== false;
  const slugifyText = options.slugify || slugify;

  for (const heading of headings) {
    const text = headingText(heading);
    const existingId = heading.getAttribute('id');
    const baseId =
      existingId && existingId.trim() ? existingId.trim() : slugifyText(text);
    const id = uniqueId(baseId, used);
    used.add(id);
    heading.setAttribute('id', id);

    const level = parseInt(heading.tagName.substring(1), 10);
    const displayText = text.slice(0, 200);
    toc.push({ level, text: displayText, id });

    if (anchorsEnabled) {
      const anchor = doc.createElement('a');
      anchor.className = 'heading-anchor';
      anchor.setAttribute('href', `#${id}`);
      anchor.setAttribute(
        'aria-label',
        formatLabel(labels.headingAnchorLabel, { title: displayText || id }),
      );
      anchor.textContent = '#';
      heading.appendChild(anchor);
    }
  }

  return toc;
}

export function buildTOCElement(
  toc: TocEntry[],
  labels: ReaderLabels,
  doc: Document = document,
): HTMLElement {
  const nav = doc.createElement('nav');
  nav.className = 'reader-toc';
  nav.setAttribute('aria-label', labels.tocLabel);

  const title = doc.createElement('div');
  title.className = 'reader-toc-title';
  title.textContent = labels.tocTitle;
  nav.appendChild(title);

  const list = doc.createElement('ol');
  list.className = 'reader-toc-list';
  for (const entry of toc) {
    const item = doc.createElement('li');
    item.className = `reader-toc-item toc-level-${entry.level}`;
    item.setAttribute('data-level', String(entry.level));
    const link = doc.createElement('a');
    link.setAttribute('href', `#${entry.id}`);
    link.textContent = entry.text;
    item.appendChild(link);
    list.appendChild(item);
  }
  nav.appendChild(list);
  return nav;
}

export function renderTOCInto(
  container: Element,
  toc: TocEntry[],
  labels: ReaderLabels,
): HTMLElement {
  const nav = buildTOCElement(toc, labels, container.ownerDocument || document);
  container.replaceChildren(nav);
  return nav;
}
