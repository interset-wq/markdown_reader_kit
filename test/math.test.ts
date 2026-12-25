import { describe, expect, it } from 'vitest';
import { createReader } from '../src/index';
import { createContent, readFixture } from './helpers';

describe('KaTeX math', () => {
  it('renders inline, display, bracket and table math without corrupting TeX', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });

    await reader.render(readFixture('math.md'));

    expect(content.querySelectorAll('.katex')).toHaveLength(8);
    expect(content.querySelectorAll('.katex-display')).toHaveLength(2);
    expect(content.querySelectorAll('table .katex')).toHaveLength(4);

    const annotations = Array.from(
      content.querySelectorAll('.katex-mathml annotation'),
    ).map((node) => node.textContent || '');
    expect(annotations.some((text) => text.includes('e^{i\\pi} + 1 = 0'))).toBe(
      true,
    );
    expect(annotations.some((text) => text.includes('a^2 + b^2 = c^2'))).toBe(
      true,
    );
    expect(annotations.some((text) => text.includes('\\,dx'))).toBe(true);
    expect(annotations.some((text) => text.includes('|x|'))).toBe(true);
    expect(annotations.some((text) => text.includes('\\lVert y \\rVert_2'))).toBe(
      true,
    );
    expect(
      annotations.some((text) => text.includes('\\sqrt{x_1^2 + x_2^2}')),
    ).toBe(true);

    // Table with pipes inside math stays intact with two rows / three columns.
    const table = content.querySelector('table');
    expect(table?.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(table?.querySelectorAll('tbody tr:first-child td')).toHaveLength(3);
    expect(table?.querySelector('thead')?.textContent).toContain('Expression');

    // No placeholder sentinels leak into the DOM.
    expect(content.innerHTML).not.toContain('\uE000');
    expect(content.innerHTML).not.toContain('\uE100');
    expect(content.innerHTML).not.toContain('\uE101');

    // Code stays literal.
    const inlineCode = content.querySelector('code');
    expect(inlineCode?.textContent).toBe('$not math$');
    expect(inlineCode?.querySelector('.katex')).toBeNull();
    const fencedCode = Array.from(content.querySelectorAll('pre code')).find(
      (code) => code.textContent?.includes('const formula'),
    );
    expect(fencedCode?.textContent).toContain('const formula = "$x^2$";');
    expect(fencedCode?.querySelector('.katex')).toBeNull();

    // Broken math must not abort the rest of the document.
    expect(content.textContent).toContain(
      'Broken math does not abort rendering:',
    );
  });

  it('can be disabled', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
      math: false,
    });
    await reader.render('Inline $x^2$ and $$y^2$$ formula.');
    expect(content.querySelector('.katex')).toBeNull();
    expect(content.textContent).toContain('$x^2$');
    expect(content.textContent).toContain('$$y^2$$');
  });
});
