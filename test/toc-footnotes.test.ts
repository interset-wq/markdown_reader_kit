import { describe, expect, it } from 'vitest';
import { createReader, slugify } from '../src/index';
import { createContent, readFixture } from './helpers';

describe('headings, TOC and footnotes', () => {
  it('assigns unique slugged ids, adds permalinks and builds a TOC', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });

    const result = await reader.render(readFixture('toc-footnotes.md'));

    expect(result.toc).toEqual([
      { level: 1, text: 'Field Guide', id: 'field-guide' },
      { level: 2, text: 'Getting Started', id: 'getting-started' },
      { level: 3, text: 'Install & Run', id: 'install-run' },
      { level: 2, text: 'Getting Started', id: 'getting-started-1' },
      {
        level: 2,
        text: 'Café déjà vu — 日本語',
        id: 'café-déjà-vu-日本語',
      },
    ]);
    expect(reader.getTOC()).toEqual(result.toc);

    const headings = Array.from(
      content.querySelectorAll('h1, h2, h3, h4, h5, h6:not(.footnotes-title)'),
    ).filter((heading) => !heading.classList.contains('footnotes-title'));
    expect(headings).toHaveLength(5);
    headings.forEach((heading, index) => {
      const anchor = heading.querySelector('a.heading-anchor');
      expect(anchor).not.toBeNull();
      const id = heading.getAttribute('id');
      expect(anchor?.getAttribute('href')).toBe(`#${id}`);
      expect(anchor?.textContent).toBe('#');
      expect(anchor?.getAttribute('aria-label')).toBe(
        `Permalink to ${result.toc[index]?.text}`,
      );
    });

    const secondGettingStarted = content.querySelector('#getting-started-1');
    expect(secondGettingStarted?.tagName).toBe('H2');
    expect(secondGettingStarted?.textContent).toBe('Getting Started#');
    expect(secondGettingStarted?.nextElementSibling?.textContent).toBe(
      'Duplicate heading text.',
    );
    expect(
      content.querySelector('#getting-started .heading-anchor')?.getAttribute(
        'href',
      ),
    ).toBe('#getting-started');
  });

  it('renders localized footnotes, backrefs and resolved relative links', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });
    const result = await reader.render(readFixture('toc-footnotes.md'))

    const refs = content.querySelectorAll('.footnote-ref a');
    expect(refs).toHaveLength(3);
    for (const ref of refs) {
      expect(ref.getAttribute('href')).toMatch(/^#fn\d/);
    }

    const section = content.querySelector('section.footnotes');
    expect(section).not.toBeNull();
    expect(section?.getAttribute('aria-label')).toBe('Footnotes');
    const title = section?.querySelector('.footnotes-title');
    expect(title?.textContent).toBe('Footnotes');

    expect(content.querySelectorAll('.footnote-item')).toHaveLength(2);
    const backrefs = Array.from(content.querySelectorAll('.footnote-backref'));
    expect(backrefs).toHaveLength(3);
    for (const backref of backrefs) {
      expect(backref.getAttribute('aria-label')).toMatch(
        /^Back to reference /,
      );
    }

    // Resolver defaults keep hash links local but resolve relative links.
    expect(
      content.querySelector('.footnotes a[href="https://example.com/terminal.md"]')
        ?.textContent,
    ).toBe('local link');
    expect(result.toc.map((entry) => entry.text)).not.toContain('Footnotes');
  });

  it('renders a TOC element into a container', async () => {
    const content = createContent();
    const tocHost = document.createElement('aside');
    tocHost.id = 'toc';
    document.body.appendChild(tocHost);
    const reader = createReader({ content, mermaid: false });
    await reader.render(readFixture('toc-footnotes.md'));

    const nav = reader.renderTOC('#toc');
    expect(nav.classList.contains('reader-toc')).toBe(true);
    expect(nav.getAttribute('aria-label')).toBe('Table of contents');
    expect(nav.querySelector('.reader-toc-title')?.textContent).toBe(
      'Contents',
    );
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links).toHaveLength(5);
    expect(links[0]?.getAttribute('href')).toBe('#field-guide');
    expect(links[0]?.textContent).toBe('Field Guide');
    expect(links[2]?.textContent).toBe('Install & Run');
    expect(
      nav.querySelectorAll('.reader-toc-item')[4]?.getAttribute('data-level'),
    ).toBe('2');
    expect(tocHost.firstElementChild).toBe(nav);

    // Re-rendering replaces the previous nav rather than appending another.
    reader.renderTOC(tocHost);
    expect(tocHost.querySelectorAll('.reader-toc')).toHaveLength(1);
  });

  it('slugifies punctuation, unicode and empty headings', () => {
    expect(slugify('Hello, World!')).toBe('hello-world');
    expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces');
    expect(slugify('C++ & Rust')).toBe('c-rust');
    expect(slugify('Café déjà vu — 日本語')).toBe('café-déjà-vu-日本語');
    expect(slugify('!!!')).toBe('section');
  });
});
