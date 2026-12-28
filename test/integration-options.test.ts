import { describe, expect, it, vi } from 'vitest';
import {
  createReader,
  mergeSanitizeConfig,
  type ReaderLabels,
} from '../src/index';
import { createContent, dispatchImageEvent } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('host integration options', () => {
  it('merges sanitizeOptions without dropping built-in allowlists', async () => {
    const merged = mergeSanitizeConfig({
      ADD_ATTR: ['target'],
      ALLOWED_URI_REGEXP: /^(?:custom):/i,
    });
    expect(merged.ADD_ATTR).toEqual(
      expect.arrayContaining(['align', 'srcset', 'target']),
    );
    expect(merged.FORBID_TAGS).toEqual(
      expect.arrayContaining(['script', 'iframe']),
    );

    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      sanitizeOptions: {
        ADD_ATTR: ['target'],
        ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|custom):|[^a-z])/i,
      },
    });
    await reader.render(
      '<a href="custom:note">custom</a>' +
        '<a href="https://example.com" target="_blank">external</a>' +
        '<script>x()</script>',
    );
    const anchors = content.querySelectorAll('a');
    expect(anchors[0]?.getAttribute('href')).toBe('custom:note');
    expect(anchors[1]?.getAttribute('href')).toBe('https://example.com/');
    expect(anchors[1]?.getAttribute('target')).toBe('_blank');
    expect(anchors[1]?.getAttribute('rel')).toContain('noopener');
    expect(content.querySelector('script')).toBeNull();
  });

  it('runs transformHtml before sanitization', async () => {
    const content = createContent();
    const transform = vi.fn((html: string) =>
      html.replace(
        /<iframe[^>]*src="([^"]*)"[^>]*><\/iframe>/g,
        '<p class="embed-placeholder">$1</p>',
      ),
    );
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      transformHtml: transform,
    });
    await reader.render('<iframe src="https://video.example/x"></iframe>');
    expect(transform).toHaveBeenCalledTimes(1);
    expect(content.querySelector('iframe')).toBeNull();
    expect(content.querySelector('.embed-placeholder')?.textContent).toBe(
      'https://video.example/x',
    );
  });

  it('supports custom slugify for headings and TOC', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { anchors: false },
      slugify: (text) => `x-${text.trim().toLowerCase().replace(/\s+/g, '_')}`,
    });
    const result = await reader.render('# Hello World');
    expect(result.toc).toEqual([
      { level: 1, text: 'Hello World', id: 'x-hello_world' },
    ]);
    expect(content.querySelector('h1')?.id).toBe('x-hello_world');
    expect(content.querySelector('.heading-anchor')).toBeNull();
  });

  it('can disable code-copy wrappers for print output', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      features: { codeCopy: false },
    });
    await reader.render('```js\nconst x = 1;\n```');
    expect(content.querySelector('.code-copy-wrap')).toBeNull();
    expect(content.querySelector('.code-copy')).toBeNull();
    expect(content.querySelector('pre.hljs code.language-js')?.textContent).toContain(
      'const x',
    );
  });

  it('resolves SVG image href attributes through imageResolver', async () => {
    const content = createContent();
    const resolver = vi.fn((raw: string) =>
      raw.startsWith('http') ? raw : `https://cdn.example/${raw}`,
    );
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imageResolver: resolver,
    });
    await reader.render(
      '<svg><image href="pic.png" xlink:href="other.png"></image></svg>',
    );
    const image = content.querySelector('svg image');
    expect(image?.getAttribute('href')).toBe('https://cdn.example/pic.png');
    expect(image?.getAttribute('xlink:href')).toBe(
      'https://cdn.example/other.png',
    );
  });

  it('can skip image placeholders for hosts that render their own', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imagePlaceholder: false,
    });
    await reader.render('![alt](broken.png)');
    const img = content.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('https://example.com/docs/broken.png');
    dispatchImageEvent(img, 'error');
    expect(content.querySelector('.image-offline')).toBeNull();
    expect(img.classList.contains('image-error')).toBe(true);
  });

  it('defaults keep package labels compatible with host overrides', async () => {
    const content = createContent();
    const labels: Partial<ReaderLabels> = {
      copy: '桥复制',
      retry: '再试',
      imageUnavailableNamed: '图片不可用：{alt}',
    };
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      locale: 'zh-CN',
      labels,
    });
    await reader.render('```js\n1\n```\n\n![图](missing.png)');
    expect(content.querySelector('.code-copy')?.textContent).toBe('桥复制');
    const img = content.querySelector('img')!;
    dispatchImageEvent(img, 'error');
    expect(content.querySelector('.image-retry')?.textContent).toBe('再试');
    expect(content.querySelector('.image-offline-label')?.textContent).toBe(
      '图片不可用：图',
    );
  });
});
