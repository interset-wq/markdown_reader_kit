import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  RECOMMENDED_CSP,
  RECOMMENDED_CSP_REMOTE_MEDIA,
  createReader,
  renderMarkdown,
} from '../src/index';
import {
  createContent,
  createFakeMermaid,
  flushMicrotasks,
  readFixture,
} from './helpers';

const ROOT = process.cwd();

describe('offline and CSP assumptions', () => {
  it('documents a strict recommended CSP without eval or inline scripts', () => {
    expect(RECOMMENDED_CSP).toContain("default-src 'self'");
    expect(RECOMMENDED_CSP).toContain("script-src 'self'");
    expect(RECOMMENDED_CSP).not.toContain('unsafe-eval');
    expect(RECOMMENDED_CSP).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(RECOMMENDED_CSP).toContain("style-src 'self' 'unsafe-inline'");
    expect(RECOMMENDED_CSP).toContain("img-src 'self' data:");
    expect(RECOMMENDED_CSP).toContain("font-src 'self'");
    expect(RECOMMENDED_CSP).toContain("connect-src 'none'");
    expect(RECOMMENDED_CSP).toContain("frame-src 'none'");
    expect(RECOMMENDED_CSP).toContain("object-src 'none'");
    expect(RECOMMENDED_CSP).toContain("base-uri 'none'");
    expect(RECOMMENDED_CSP).toContain("form-action 'none'");
    expect(RECOMMENDED_CSP).not.toMatch(/https?:/);

    expect(RECOMMENDED_CSP_REMOTE_MEDIA).toContain("img-src 'self' data: https:");
    expect(RECOMMENDED_CSP_REMOTE_MEDIA).toContain("media-src 'self' https:");
    expect(RECOMMENDED_CSP_REMOTE_MEDIA).toContain("script-src 'self'");
    expect(RECOMMENDED_CSP_REMOTE_MEDIA).not.toContain('unsafe-eval');
  });

  it('renders without fetch or XMLHttpRequest calls', async () => {
    const content = createContent();
    const fetchSpy = vi.fn(() => {
      throw new Error('network fetch is forbidden');
    });
    const originalFetch = globalThis.fetch;
    const originalXhr = window.XMLHttpRequest;
    class ForbiddenXHR {
      constructor() {
        throw new Error('XMLHttpRequest is forbidden');
      }
    }
    (globalThis as unknown as { fetch: unknown }).fetch = fetchSpy;
    (window as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest =
      ForbiddenXHR;
    try {
      const reader = createReader({
        content,
        baseUrl: 'https://offline.test/docs/note.md',
        assetBaseUrl: 'https://offline.test/dist/',
        mermaid: { loader: () => createFakeMermaid() },
        imageResolver: (raw) =>
          /^https?:/i.test(raw) ? null : undefined,
      });
      const result = await reader.render(readFixture('kitchen-sink.md'));
      expect(result.toc.length).toBeGreaterThan(0);
      expect(result.mermaid.rendered).toBe(1);
      expect(content.querySelectorAll('.katex').length).toBeGreaterThan(0);
      expect(content.querySelectorAll('.image-offline')).toHaveLength(0);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(result.html).not.toContain('http://cdn');
    } finally {
      (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
      (window as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest =
        originalXhr;
    }
  });

  it('resolves the default lazy Mermaid script to a same-origin local asset', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://reader.test/docs/note.md',
      mermaid: {},
    });
    const pending = reader.render('```mermaid\nflowchart LR\nA-->B\n```');
    await flushMicrotasks();

    const script = document.querySelector<HTMLScriptElement>(
      'script[data-markdown-reader-mermaid]',
    );
    expect(script).not.toBeNull();
    const scriptUrl = new URL(script!.src);
    expect(scriptUrl.origin).toBe(window.location.origin);
    expect(scriptUrl.pathname).toBe('/docs/assets/mermaid.min.js');
    expect(scriptUrl.href).not.toMatch(/cdn|unpkg|jsdelivr/i);

    // Settle the pending render without network access.
    script!.dispatchEvent(new Event('error'));
    const result = await pending;
    expect(result.mermaid.failed).toBe(1);
  });

  it('ships committed offline bundles, local fonts, and a sanitized-URL-free CSS', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
    ) as { version: string };
    const files = [
      'dist/markdown-reader.js',
      'dist/markdown-reader.esm.js',
      'dist/markdown-reader.css',
      'dist/assets/mermaid.min.js',
      'dist/types/index.d.ts',
    ];
    for (const file of files) {
      expect(fs.existsSync(path.join(ROOT, file)), file).toBe(true);
      expect(fs.statSync(path.join(ROOT, file)).size, file).toBeGreaterThan(100);
    }

    const css = fs.readFileSync(
      path.join(ROOT, 'dist/markdown-reader.css'),
      'utf8',
    );
    expect(css).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\//i);
    expect(css).not.toMatch(/@import\s+['"]?(?:https?:)?\/\//i);
    expect(css).toContain('@font-face');
    expect(css).toContain('li.task-list-item');
    expect(css).toContain('.mermaid-notice');
    const fontRefs = new Set(
      Array.from(css.matchAll(/url\(fonts\/([^)]+)\)/g), (match) => match[1]!),
    );
    expect(fontRefs.size).toBeGreaterThanOrEqual(15);
    for (const font of fontRefs) {
      expect(fs.existsSync(path.join(ROOT, 'dist/fonts', font)), font).toBe(
        true,
      );
    }

    const forbiddenCdn =
      /cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.skypack\.dev/i;
    for (const file of ['dist/markdown-reader.js', 'dist/markdown-reader.esm.js']) {
      const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
      expect(code).toContain('MarkdownReader');
      expect(code).not.toMatch(/\beval\s*\(|new Function\s*\(/);
      expect(code).not.toMatch(forbiddenCdn);
    }
    const mermaid = fs.readFileSync(
      path.join(ROOT, 'dist/assets/mermaid.min.js'),
      'utf8',
    );
    expect(mermaid.length).toBeGreaterThan(1_000_000);
    expect(mermaid).toContain('globalThis.mermaid');
    expect(mermaid).not.toMatch(/\beval\s*\(|new Function\s*\(/);
    expect(mermaid).not.toMatch(forbiddenCdn);

    // Browser global and ESM bundles match the package version.
    const browser = fs.readFileSync(
      path.join(ROOT, 'dist/markdown-reader.js'),
      'utf8',
    );
    expect(browser).toContain(`v${pkg.version}`);
  });

  it('keeps the demo page free of inline scripts and inline event handlers', () => {
    const html = fs.readFileSync(
      path.join(ROOT, 'demo/index.html'),
      'utf8',
    );
    expect(html).toContain('../dist/markdown-reader.css');
    expect(html).toContain('../dist/markdown-reader.js');
    expect(html).toContain('Content-Security-Policy');
    const cspMatch = html.match(
      /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/,
    );
    expect(cspMatch).not.toBeNull();
    const csp = cspMatch![1]!;
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toContain('javascript:');
    const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/gi));
    expect(scripts.length).toBeGreaterThanOrEqual(3);
    for (const match of scripts) {
      expect(match[1]).toMatch(/\bsrc="/);
    }
  });

  it('supports the one-shot renderMarkdown helper with an element selector', async () => {
    document.body.innerHTML = '<div id="one-shot"></div>';
    const result = await renderMarkdown('# One Shot\n\nText', {
      content: '#one-shot',
      mermaid: false,
    });
    expect(result.toc[0]).toEqual({
      level: 1,
      text: 'One Shot',
      id: 'one-shot',
    });
    expect(document.querySelector('#one-shot h1')?.textContent).toContain(
      'One Shot',
    );
  });
});
