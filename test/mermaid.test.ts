import { describe, expect, it, vi } from 'vitest';
import { createReader } from '../src/index';
import {
  createContent,
  createFakeMermaid,
  flushMicrotasks,
  readFixture,
} from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('Mermaid rendering', () => {
  it('loads lazily only when a renderable diagram exists', async () => {
    const content = createContent();
    const loader = vi.fn(() => createFakeMermaid());
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader },
    });

    const result = await reader.render(readFixture('gfm.md'));

    expect(loader).not.toHaveBeenCalled();
    expect(result.mermaid).toEqual({
      total: 0,
      rendered: 0,
      failed: 0,
      tooLarge: 0,
      skipped: 0,
    });
    expect(document.querySelector('script[data-markdown-reader-mermaid]')).toBeNull();
  });

  it('renders diagrams with strict security settings and sanitizes SVG output', async () => {
    const content = createContent();
    const fake = createFakeMermaid({
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" onload="window.__xss=1">
        <style>.node { fill: red; }</style>
        <script>window.__xss = 'svg-script'</script>
        <g class="node" onclick="window.__xss=2">
          <rect width="100" height="40" onmouseover="window.__xss=3"></rect>
        </g>
        <foreignObject width="100" height="40"><div onclick="window.__xss=4">Label</div></foreignObject>
        <a xlink:href="javascript:alert(1)"><text>bad</text></a>
      </svg>`,
    });
    const loader = vi.fn(() => fake);
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader },
    });

    const result = await reader.render(readFixture('mermaid.md'));

    expect(loader).toHaveBeenCalledTimes(1);
    expect(result.mermaid).toEqual({
      total: 2,
      rendered: 2,
      failed: 0,
      tooLarge: 0,
      skipped: 0,
    });
    expect(fake.initCalls).toHaveLength(1);
    expect(fake.initCalls[0]).toMatchObject({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: 'default',
    });
    expect(fake.parseCalls).toHaveLength(2);
    expect(fake.renderCalls).toHaveLength(2);
    expect(fake.bindCalls).toHaveLength(2);

    const diagrams = content.querySelectorAll('.mermaid-diagram');
    expect(diagrams).toHaveLength(2);
    const diagram = diagrams[0]!;
    expect(diagram.getAttribute('role')).toBe('img');
    expect(diagram.getAttribute('aria-label')).toBe('Mermaid diagram');
    expect(diagram.querySelector('script')).toBeNull();
    expect(diagram.querySelector('[onload]')).toBeNull();
    expect(diagram.querySelector('[onclick]')).toBeNull();
    expect(diagram.querySelector('[onmouseover]')).toBeNull();
    expect(diagram.querySelector('a[href^="javascript"]')).toBeNull();
    expect(diagram.querySelector('style')).not.toBeNull();
    expect(diagram.querySelector('foreignObject div')?.textContent).toBe(
      'Label',
    );
    expect((window as unknown as { __xss?: unknown }).__xss).toBeUndefined();

    const sources = content.querySelectorAll('pre.mermaid-source');
    expect(sources).toHaveLength(2);
    for (const source of sources) {
      expect(source.classList.contains('mermaid-rendered')).toBe(true);
    }
    expect(content.querySelectorAll('.mermaid-notice')).toHaveLength(0);
  });

  it('guards oversized sources by character count without loading Mermaid', async () => {
    const content = createContent();
    const loader = vi.fn(() => createFakeMermaid());
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader, maxSourceChars: 40, maxSourceLines: 100 },
    });
    const source = 'flowchart LR\nA[This label is much longer than forty characters]-->B\n';
    const result = await reader.render(`\`\`\`mermaid\n${source}\`\`\``);

    expect(loader).not.toHaveBeenCalled();
    expect(result.mermaid).toEqual({
      total: 1,
      rendered: 0,
      failed: 0,
      tooLarge: 1,
      skipped: 0,
    });
    const notice = content.querySelector('.mermaid-notice');
    expect(notice?.getAttribute('role')).toBe('note');
    expect(notice?.textContent).toContain('too large');
    expect(notice?.textContent).toContain('40 characters');
    expect(notice?.textContent).toContain('100 lines');
    const pre = content.querySelector('pre.mermaid-source');
    expect(pre?.classList.contains('mermaid-too-large')).toBe(true);
    expect(pre?.classList.contains('mermaid-rendered')).toBe(false);
    expect(pre?.textContent).toContain(source);
    expect(content.querySelector('.mermaid-diagram')).toBeNull();
    expect(document.querySelector('script[data-markdown-reader-mermaid]')).toBeNull();
  });

  it('guards oversized sources by line count and renders smaller neighbours', async () => {
    const content = createContent();
    const fake = createFakeMermaid();
    const loader = vi.fn(() => fake);
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader, maxSourceChars: 20000, maxSourceLines: 5 },
    });
    const longDiagram = Array.from({ length: 8 }, (_, i) => `  N${i}-->N${i + 1}`).join('\n');
    const markdown = `\`\`\`mermaid\nflowchart LR\nA-->B\n\`\`\`\n\n\`\`\`mermaid\n${longDiagram}\n\`\`\`\n`;
    const result = await reader.render(markdown);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(result.mermaid).toEqual({
      total: 2,
      rendered: 1,
      failed: 0,
      tooLarge: 1,
      skipped: 0,
    });
    expect(content.querySelectorAll('.mermaid-diagram')).toHaveLength(1);
    const notices = content.querySelectorAll('.mermaid-notice');
    expect(notices).toHaveLength(1);
    expect(notices[0]?.textContent).toContain('too large');
    expect(notices[0]?.textContent).toContain('5 lines');
  });

  it('shows a visible fallback notice when parsing or rendering fails', async () => {
    const content = createContent();
    const fake = createFakeMermaid({ parseError: new Error('bad syntax') });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader: () => fake },
    });

    const result = await reader.render('```mermaid\nnot a valid diagram\n```');

    expect(result.mermaid.failed).toBe(1);
    expect(result.mermaid.rendered).toBe(0);
    const notice = content.querySelector('.mermaid-notice');
    expect(notice?.textContent).toContain('failed to render');
    expect(content.querySelector('.mermaid-diagram')).toBeNull();
    const pre = content.querySelector('pre.mermaid-source');
    expect(pre?.classList.contains('mermaid-render-failed')).toBe(true);
    expect(pre?.classList.contains('mermaid-rendered')).toBe(false);
    expect(pre?.textContent).toContain('not a valid diagram');
  });

  it('continues with later diagrams when one fails to render', async () => {
    const content = createContent();
    const fake = createFakeMermaid();
    const originalRender = fake.render;
    fake.render = (id, source) => {
      if (source.includes('BROKEN')) {
        return Promise.reject(new Error('broken diagram'));
      }
      return originalRender.call(fake, id, source);
    };
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader: () => fake },
    });
    const result = await reader.render(
      '```mermaid\nBROKEN\n```\n\n```mermaid\nflowchart LR\nA-->B\n```',
    );

    expect(result.mermaid).toMatchObject({
      total: 2,
      rendered: 1,
      failed: 1,
      tooLarge: 0,
    });
    expect(content.querySelectorAll('.mermaid-diagram')).toHaveLength(1);
    const notices = content.querySelectorAll('.mermaid-notice');
    expect(notices).toHaveLength(1);
    expect(notices[0]?.textContent).toContain('failed to render');
    expect(content.querySelectorAll('pre.mermaid-source.mermaid-rendered')).toHaveLength(1);
  });

  it('shows a visible fallback notice when the loader fails', async () => {
    const content = createContent();
    const loader = vi.fn(async () => {
      throw new Error('network disabled');
    });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader },
    });
    const result = await reader.render(
      '```mermaid\nflowchart LR\nA-->B\n```\n\n```mermaid\nflowchart LR\nC-->D\n```',
    );

    expect(result.mermaid).toEqual({
      total: 2,
      rendered: 0,
      failed: 2,
      tooLarge: 0,
      skipped: 0,
    });
    const notices = content.querySelectorAll('.mermaid-notice');
    expect(notices).toHaveLength(2);
    for (const notice of notices) {
      expect(notice.textContent).toContain('failed to load');
    }
    expect(content.querySelectorAll('.mermaid-diagram')).toHaveLength(0);
    expect(content.querySelectorAll('pre.mermaid-source')).toHaveLength(2);
  });

  it('treats an SVG that sanitizes to empty as a render failure', async () => {
    const content = createContent();
    const fake = createFakeMermaid({ svg: '<script>alert(1)</script>' });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader: () => fake },
    });
    const result = await reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    expect(result.mermaid.failed).toBe(1);
    expect(content.querySelector('.mermaid-notice')?.textContent).toContain(
      'failed to render',
    );
  });

  it('injects the local mermaid.min.js script on demand and uses its global', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      assetBaseUrl: 'https://local.test/dist/',
      mermaid: {},
    });
    const pending = reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    await flushMicrotasks();

    const script = document.querySelector<HTMLScriptElement>(
      'script[data-markdown-reader-mermaid]',
    );
    expect(script).not.toBeNull();
    expect(script?.src).toBe('https://local.test/dist/assets/mermaid.min.js');
    expect(script?.async).toBe(true);
    expect(content.querySelector('.mermaid-notice')?.textContent).toContain(
      'Rendering Mermaid diagram',
    );

    const fake = createFakeMermaid();
    (window as unknown as { mermaid?: unknown }).mermaid = fake;
    script!.dispatchEvent(new Event('load'));
    const result = await pending;

    expect(result.mermaid.rendered).toBe(1);
    expect(content.querySelectorAll('.mermaid-diagram')).toHaveLength(1);
    expect(content.querySelectorAll('.mermaid-notice')).toHaveLength(0);
  });

  it('shows a load fallback when the injected script errors', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      assetBaseUrl: 'https://local.test/dist/',
      mermaid: {},
    });
    const pending = reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    await flushMicrotasks();
    const script = document.querySelector<HTMLScriptElement>(
      'script[data-markdown-reader-mermaid]',
    );
    expect(script).not.toBeNull();
    script!.dispatchEvent(new Event('error'));
    const result = await pending;

    expect(result.mermaid.failed).toBe(1);
    expect(result.mermaid.rendered).toBe(0);
    expect(content.querySelector('.mermaid-notice')?.textContent).toContain(
      'failed to load',
    );
    expect(document.querySelector('script[data-markdown-reader-mermaid]')).toBeNull();
  });

  it('uses an existing window.mermaid without injecting a script', async () => {
    const content = createContent();
    const fake = createFakeMermaid();
    (window as unknown as { mermaid?: unknown }).mermaid = fake;
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      assetBaseUrl: 'https://local.test/dist/',
      mermaid: {},
    });
    const result = await reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    expect(result.mermaid.rendered).toBe(1);
    expect(fake.renderCalls).toHaveLength(1);
    expect(document.querySelector('script[data-markdown-reader-mermaid]')).toBeNull();
  });

  it('is disabled with mermaid: false', async () => {
    const content = createContent();
    const fake = createFakeMermaid();
    (window as unknown as { mermaid?: unknown }).mermaid = fake;
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    const result = await reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    expect(result.mermaid).toEqual({
      total: 0,
      rendered: 0,
      failed: 0,
      tooLarge: 0,
      skipped: 0,
    });
    expect(fake.renderCalls).toHaveLength(0);
    expect(content.querySelector('.mermaid-diagram')).toBeNull();
    expect(content.querySelector('pre > code.language-mermaid')?.textContent).toContain(
      'flowchart LR',
    );
  });

  it('re-renders existing diagrams when the theme changes', async () => {
    const content = createContent();
    const fake = createFakeMermaid();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      theme: 'dark',
      mermaid: { loader: () => fake },
    });
    await reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    expect(fake.initCalls[0]?.theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    reader.setTheme('light');
    await vi.waitFor(() => {
      expect(fake.initCalls.length).toBeGreaterThanOrEqual(2);
    });
    expect(fake.initCalls[fake.initCalls.length - 1]?.theme).toBe('default');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(content.querySelectorAll('.mermaid-diagram')).toHaveLength(1);
  });

  it('preloads Mermaid eagerly when lazy is false', () => {
    const content = createContent();
    const loader = vi.fn(() => createFakeMermaid());
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { loader, lazy: false },
    });
    expect(loader).toHaveBeenCalledTimes(1);
    reader.destroy();
  });
});
