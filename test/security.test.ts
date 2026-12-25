import { describe, expect, it, vi } from 'vitest';
import { createReader } from '../src/index';
import { createContent, readFixture } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

function isUnsafeUrl(value: string): boolean {
  const normalized = value
    .replace(/[\u0000-\u0020\u007f-\u009f]/g, '')
    .toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('file:') ||
    normalized.startsWith('data:text/html') ||
    normalized.startsWith('data:image/svg+xml')
  );
}

describe('sanitization and URL safety', () => {
  it('strips scripts, styles, embeds, event handlers and unsafe URLs from raw HTML', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    await reader.render(readFixture('xss.md'));

    expect(
      content.querySelectorAll(
        'script, style, iframe, object, embed, form, link, meta, base, textarea, select, option, optgroup',
      ),
    ).toHaveLength(0);

    // Raw input/button elements are removed; only reader-generated retry
    // buttons remain from the XSS fixture.
    expect(content.querySelectorAll('input')).toHaveLength(0);
    expect(
      content.querySelectorAll(
        'button:not(.code-copy):not(.image-retry)',
      ),
    ).toHaveLength(0);

    for (const element of Array.from(content.querySelectorAll('*'))) {
      for (const attr of Array.from(element.attributes)) {
        const name = attr.name.toLowerCase();
        expect(name.startsWith('on')).toBe(false);
        expect(name).not.toBe('style');
        expect(name).not.toBe('srcdoc');
        expect(name).not.toBe('formaction');
        if (['href', 'src', 'srcset', 'poster', 'xlink:href'].includes(name)) {
          expect(isUnsafeUrl(attr.value)).toBe(false);
        }
      }
    }

    // Safe raw HTML is retained.
    expect(content.querySelectorAll('kbd')).toHaveLength(1);
    expect(content.querySelector('mark')?.textContent).toBe('marked');
    const details = content.querySelector('details');
    expect(details?.hasAttribute('open')).toBe(true);
    expect(details?.querySelector('summary')?.textContent).toBe('Details');
    expect(content.querySelector('div[align="center"]')?.textContent).toBe(
      'styled div',
    );

    // Links with unsafe schemes lose their href.
    const links = Array.from(content.querySelectorAll('a'));
    const badLink = links.find((a) => a.textContent === 'bad link');
    expect(badLink?.hasAttribute('href')).toBe(false);
    expect(links.find((a) => a.textContent === 'data link')?.hasAttribute('href')).toBe(false);
    expect(links.find((a) => a.textContent === 'vbscript link')?.hasAttribute('href')).toBe(false);
    expect(links.find((a) => a.textContent === 'file link')?.hasAttribute('href')).toBe(false);
    const safeLink = links.find((a) => a.textContent === 'safe link');
    expect(safeLink?.getAttribute('href')).toBe('https://example.com/safe');
    expect(safeLink?.getAttribute('rel')).toContain('noopener');
    expect(safeLink?.getAttribute('rel')).toContain('noreferrer');

    // Safe raster data image survives; SVG data image becomes a placeholder
    // without an active src attribute.
    const pixel = content.querySelector('img[alt="pixel"]');
    expect(pixel?.getAttribute('src')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
    const svgImg = content.querySelector<HTMLImageElement>(
      'img[alt="svg data image"]',
    );
    expect(svgImg?.getAttribute('src')).toBeNull();
    expect(svgImg?.hidden).toBe(true);
    expect(svgImg?.nextElementSibling?.classList.contains('image-offline')).toBe(true);
    expect(
      (window as unknown as { __xss?: unknown }).__xss,
    ).toBeUndefined();
  });

  it('removes raw form inputs while keeping task-list checkboxes', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render(
      '- [ ] real task\n\n<input type="text" value="raw">\n<input type="password">',
    );
    const inputs = Array.from(content.querySelectorAll('input'));
    expect(inputs).toHaveLength(1);
    expect(inputs[0]?.classList.contains('task-list-item-checkbox')).toBe(true);
    expect(inputs[0]?.disabled).toBe(true);
    expect(content.querySelector('input[type="text"]')).toBeNull();
  });

  it('does not allow resolvers to reintroduce unsafe URL schemes', async () => {
    const content = createContent();
    const linkOutputs: Record<string, string | null | undefined> = {
      'one.md': 'javascript:alert(1)',
      'two.md': 'java\nscript:alert(2)',
      'three.md': 'vbscript:msgbox(1)',
      'four.md': 'data:text/html,<script>alert(1)</script>',
      'five.md': 'file:///etc/passwd',
      'six.md': 'myapp://docs/open?id=6',
      'seven.md': null,
      'eight.md': undefined,
    };
    const imageOutputs: Record<string, unknown> = {
      'one.png': 'javascript:alert(1)',
      'two.png': 'java\nscript:alert(2)',
      'three.png': 'data:image/svg+xml,<svg onload=alert(1)>',
      'four.png': 'data:text/html,<script>alert(1)</script>',
      'five.png': 'file:///etc/passwd',
      'six.png': 'data:image/png;base64,iVBORw0KGgo=',
      'seven.png': new Error('resolver failure'),
    };
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      linkResolver: (raw) => {
        if (raw === 'seven.md') return { href: null };
        if (raw === 'eight.md') return undefined;
        return linkOutputs[raw] as string | null;
      },
      imageResolver: (raw) => {
        const value = imageOutputs[raw];
        if (value instanceof Error) throw value;
        return value as string | null;
      },
    });

    const links = Object.keys(linkOutputs)
      .map((target) => `[${target}](${target})`)
      .join('\n\n');
    const images = Object.keys(imageOutputs)
      .map((target) => `![alt ${target}](${target})`)
      .join('\n\n');
    await reader.render(`${links}\n\n${images}`);

    for (const element of Array.from(content.querySelectorAll('*'))) {
      for (const attr of Array.from(element.attributes)) {
        if (['href', 'src', 'srcset', 'poster', 'xlink:href'].includes(attr.name)) {
          expect(isUnsafeUrl(attr.value)).toBe(false);
        }
      }
    }

    const anchors = Array.from(content.querySelectorAll('a'));
    for (const target of ['one.md', 'two.md', 'three.md', 'four.md', 'five.md']) {
      const link = anchors.find((a) => a.textContent === target);
      expect(link?.hasAttribute('href')).toBe(false);
      expect(link?.classList.contains('reader-link-unsafe')).toBe(true);
    }
    expect(anchors.find((a) => a.textContent === 'six.md')?.getAttribute('href')).toBe(
      'myapp://docs/open?id=6',
    );
    const unavailable = anchors.find((a) => a.textContent === 'seven.md');
    expect(unavailable?.hasAttribute('href')).toBe(false);
    expect(unavailable?.classList.contains('reader-link-unavailable')).toBe(true);
    expect(
      anchors.find((a) => a.textContent === 'eight.md')?.getAttribute('href'),
    ).toBe('https://example.com/docs/eight.md');

    const imagesEls = Array.from(content.querySelectorAll('img'));
    expect(imagesEls).toHaveLength(7);
    for (const target of ['one.png', 'two.png', 'three.png', 'four.png', 'five.png', 'seven.png']) {
      const img = imagesEls.find((el) => el.getAttribute('alt') === `alt ${target}`);
      expect(img?.getAttribute('src')).toBeNull();
      expect(img?.hidden).toBe(true);
      const placeholder = img?.nextElementSibling;
      expect(placeholder?.classList.contains('image-offline')).toBe(true);
      expect(placeholder?.querySelector('button.image-retry')).not.toBeNull();
    }
    const raster = imagesEls.find((el) => el.getAttribute('alt') === 'alt six.png');
    expect(raster?.getAttribute('src')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
    expect(raster?.hidden).toBe(false);
  });

  it('keeps HTML-looking math content inert', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render('Dollar $<img src=x onerror=alert(1)>$ end.');
    expect(content.querySelector('img')).toBeNull();
    expect(content.querySelector('[onerror]')).toBeNull();
    expect(content.querySelector('.image-offline')).toBeNull();
  });

  it('applies the task checkbox class only after normalization', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render(
      '<input type="checkbox" class="task-list-item-checkbox" checked>',
    );
    // A forged raw checkbox is disabled like plugin checkboxes and kept
    // harmless; arbitrary raw inputs were removed in the other test.
    const input = content.querySelector('input');
    expect(input?.hasAttribute('disabled')).toBe(true);
  });
});
