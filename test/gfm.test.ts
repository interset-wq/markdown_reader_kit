import { describe, expect, it } from 'vitest';
import { createReader } from '../src/index';
import { createContent, readFixture } from './helpers';

describe('GFM rendering', () => {
  it('renders tables, strikethrough, autolinks, code and safe inline HTML', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });

    const result = await reader.render(readFixture('gfm.md'));

    expect(result.toc.map((entry) => entry.text)).toEqual([
      'Release Overview',
      'Compatibility Matrix',
      'Code sample',
    ]);

    const strong = content.querySelector('strong');
    expect(strong?.textContent).toBe('Markdown Reader Kit');
    expect(content.querySelector('em')?.textContent).toBe('embedded WebViews');

    // GFM table with alignment mapped to classes (inline styles stripped).
    const table = content.querySelector('.table-scroll > table');
    expect(table).not.toBeNull();
    expect(table!.querySelectorAll('thead th')).toHaveLength(4);
    expect(table!.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(table!.querySelector('th.align-center')?.textContent).toBe(
      'Supported',
    );
    expect(table!.querySelector('td.align-right')?.textContent).toBe('stable');
    expect(table!.querySelectorAll('th[style]')).toHaveLength(0);
    expect(table!.textContent).toContain('GFM aligned columns');

    // Strikethrough
    const strike = content.querySelector('s');
    expect(strike?.textContent).toBe('no');

    // Linkify turns bare URLs and email addresses into links.
    const autolinks = content.querySelectorAll(
      'a[href="https://example.com/autolink"]',
    );
    expect(autolinks.length).toBe(2);
    expect(
      autolinks[0]?.getAttribute('rel'),
    ).toContain('noopener');
    expect(
      content.querySelector('a[href="https://example.com/kit"]')?.textContent,
    ).toBe('the project site');
    expect(
      content.querySelector('a[href="mailto:team@example.com"]')?.textContent,
    ).toBe('team@example.com');

    // Fenced code
    const codeBlock = content.querySelector('pre > code.language-js');
    expect(codeBlock).not.toBeNull();
    expect(codeBlock!.querySelector('.hljs-keyword')).not.toBeNull();
    expect(codeBlock!.textContent).toContain('export function renderNote');

    // Safe raw inline HTML
    expect(content.querySelectorAll('kbd')).toHaveLength(2);
    expect(content.querySelector('mark')?.textContent).toBe('Highlighted');
    expect(content.querySelector('del')?.textContent).toBe('removed');

    // Nested ordered list inside bullet list
    const nestedOrdered = content.querySelectorAll('ul li ol li');
    expect(nestedOrdered).toHaveLength(2);
    expect(nestedOrdered[0]?.textContent).toContain('First ordered child');

    expect(content.querySelector('hr')).not.toBeNull();
    expect(content.querySelector('blockquote')?.textContent).toContain(
      'Offline readers should never rely on remote CDNs.',
    );
    expect(content.querySelector('h1')?.getAttribute('id')).toBe(
      'release-overview',
    );
    expect(result.html).toContain('class="table-scroll"');
  });
});
