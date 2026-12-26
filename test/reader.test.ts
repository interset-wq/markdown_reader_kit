import { describe, expect, it, vi } from 'vitest';
import { createReader, renderMarkdown } from '../src/index';
import { createContent, createFakeMermaid } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('reader lifecycle and feature toggles', () => {
  it('destroy() is safe to call multiple times and prevents further renders', async () => {
    const content = createContent();
    const reader = createReader({ content, baseUrl: BASE_URL, mermaid: false });

    await reader.render('# Hello');
    expect(content.querySelector('h1')?.textContent).toContain('Hello');

    expect(() => reader.destroy()).not.toThrow();
    expect(() => reader.destroy()).not.toThrow();

    await expect(reader.render('# After destroy')).rejects.toThrow(
      'destroyed',
    );
  });

  it('renderMarkdown() renders and destroys the temporary reader', async () => {
    const content = createContent();
    const result = await renderMarkdown('# Title', {
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });

    expect(result.html).toContain('Title');
    expect(content.querySelector('h1')?.textContent).toContain('Title');
  });

  it('disables math rendering via features.math=false', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { math: false },
    });

    await reader.render('Inline $E=mc^2$ and $$x^2$$');
    expect(content.querySelector('.katex')).toBeNull();
    expect(content.textContent).toContain('$E=mc^2$');
    expect(content.textContent).toContain('$$x^2$$');
  });

  it('disables Mermaid rendering via features.mermaid=false', async () => {
    const content = createContent();
    const loader = vi.fn(() => createFakeMermaid());
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader },
      features: { mermaid: false },
    });

    const result = await reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    expect(loader).not.toHaveBeenCalled();
    expect(result.mermaid.total).toBe(0);
    expect(content.querySelector('.mermaid-diagram')).toBeNull();
    expect(content.querySelector('pre.mermaid-source')).toBeNull();
    expect(content.querySelector('code.language-mermaid')?.textContent).toContain('A-->B');
  });

  it('disables syntax highlighting via features.highlight=false', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { highlight: false },
    });

    await reader.render('```js\nconst x = 1;\n```');
    const code = content.querySelector('code.language-js');
    expect(code).not.toBeNull();
    expect(code?.querySelector('.hljs-keyword, .hljs-number')).toBeNull();
    expect(code?.textContent).toContain('const x = 1;');
  });

  it('disables footnotes via features.footnotes=false', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { footnotes: false },
    });

    await reader.render('Text[^1]\n\n[^1]: Footnote body');
    expect(content.querySelector('.footnotes')).toBeNull();
    expect(content.querySelector('section.footnotes')).toBeNull();
    expect(content.textContent).toContain('[^1]');
  });

  it('disables task lists via features.taskLists=false', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { taskLists: false },
    });

    await reader.render('- [x] done\n- [ ] todo');
    expect(content.querySelector('input.task-list-item-checkbox')).toBeNull();
    expect(content.querySelector('.task-list-item')).toBeNull();
    expect(content.textContent).toContain('[x] done');
  });

  it('disables heading anchors via features.anchors=false but keeps IDs/TOC', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { anchors: false },
    });

    const result = await reader.render('# Hello World\n\n## Sub');
    expect(content.querySelector('.heading-anchor')).toBeNull();
    expect(content.querySelector('h1')?.id).toBe('hello-world');
    expect(result.toc).toEqual([
      { level: 1, text: 'Hello World', id: 'hello-world' },
      { level: 2, text: 'Sub', id: 'sub' },
    ]);
  });

  it('disables linkify via features.linkify=false', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { linkify: false },
    });

    await reader.render('Visit https://example.com/path');
    const link = content.querySelector('a[href="https://example.com/path"]');
    expect(link).toBeNull();
    expect(content.textContent).toContain('https://example.com/path');
  });

  it('keeps sanitization enabled by default but allows explicit opt-out', async () => {
    const safeContent = createContent();
    const safeReader = createReader({
      content: safeContent,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    await safeReader.render('<p>Hello</p><script>window.__x=1</script>');
    expect(safeContent.querySelector('script')).toBeNull();

    const rawContent = createContent();
    const rawReader = createReader({
      content: rawContent,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { sanitize: false },
    });
    await rawReader.render('<p data-x="1">Hello</p>');
    expect(rawContent.querySelector('p')?.getAttribute('data-x')).toBe('1');
  });
});
