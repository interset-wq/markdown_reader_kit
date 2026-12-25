import { describe, expect, it, vi } from 'vitest';
import { createReader } from '../src/index';
import {
  createContent,
  dispatchImageEvent,
  readFixture,
} from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('images and links', () => {
  it('resolves relative images, srcsets, media and links against baseUrl by default', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    await reader.render(readFixture('media.md'));

    expect(
      content.querySelector('img[alt="Architecture diagram"]')?.getAttribute('src'),
    ).toBe('https://example.com/docs/assets/diagram.png');
    expect(
      content.querySelector('img[alt="Remote badge"]')?.getAttribute('src'),
    ).toBe('https://cdn.example.com/badge.svg');
    expect(
      content.querySelector('picture source')?.getAttribute('srcset'),
    ).toBe(
      'https://example.com/docs/assets/hero-2x.webp 2x, https://example.com/docs/assets/hero.webp 1x',
    );
    expect(
      content.querySelector('img[alt="Hero"]')?.getAttribute('src'),
    ).toBe('https://example.com/docs/assets/hero.png');
    expect(
      content.querySelector('img[alt="Thumb"]')?.getAttribute('srcset'),
    ).toBe(
      'https://example.com/docs/assets/thumb-1x.png 1x, https://example.com/docs/assets/thumb-2x.png 2x',
    );
    expect(
      content.querySelector('video')?.getAttribute('poster'),
    ).toBe('https://example.com/docs/assets/poster.jpg');
    expect(
      content.querySelector('video source')?.getAttribute('src'),
    ).toBe('https://example.com/docs/assets/clip.mp4');
    expect(
      content.querySelector('img[alt="Hero"]')?.getAttribute('loading'),
    ).toBe('lazy');

    const next = content.querySelector(
      'a[href="https://example.com/other/chapter.md#details"]',
    );
    expect(next?.textContent).toBe('Next chapter');
    expect(next?.getAttribute('rel')).toContain('noopener');
    expect(next?.getAttribute('rel')).toContain('noreferrer');
    expect(
      content.querySelector('a[href="https://example.com/root/page.html"]')
        ?.textContent,
    ).toBe('Root page');
    expect(
      content.querySelector('a[href="mailto:team@example.com"]')?.textContent,
    ).toBe('Mail us');
    expect(
      content.querySelector('p a[href="#media-and-links"]')?.textContent,
    ).toBe('Jump to media');
    expect(
      content.querySelector('a[href="https://example.com/upstream"]')
        ?.textContent,
    ).toBe('Upstream');
  });

  it('passes raw URLs and context to custom image resolvers', async () => {
    const content = createContent();
    const calls: Array<{ raw: string; kind: string; retry: boolean; attempt: number }> = [];
    const imageResolver = vi.fn((raw: string, ctx) => {
      calls.push({
        raw,
        kind: ctx.kind,
        retry: ctx.retry,
        attempt: ctx.attempt,
      });
      if (/^https?:\/\//i.test(raw)) {
        return { src: `/img?url=${encodeURIComponent(raw)}` };
      }
      return undefined;
    });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imageResolver,
    });
    await reader.render(readFixture('media.md'));

    expect(imageResolver).toHaveBeenCalled();
    expect(calls.every((call) => call.kind === 'image')).toBe(true);
    expect(calls.every((call) => call.retry === false && call.attempt === 0)).toBe(true);
    expect(calls.map((call) => call.raw)).toEqual(
      expect.arrayContaining([
        'assets/diagram.png',
        'https://cdn.example.com/badge.svg',
        'assets/hero.webp',
        'assets/hero.png',
        'assets/thumb.png',
        'https://cdn.example.com/cover.jpg',
        'assets/poster.jpg',
      ]),
    );

    expect(
      content.querySelector('img[alt="Remote badge"]')?.getAttribute('src'),
    ).toBe('/img?url=https%3A%2F%2Fcdn.example.com%2Fbadge.svg');
    expect(
      content.querySelector('img[alt="Architecture diagram"]')?.getAttribute('src'),
    ).toBe('https://example.com/docs/assets/diagram.png');
  });

  it('shows the offline placeholder immediately for unavailable or failed resolvers', async () => {
    const content = createContent();
    const imageResolver = vi.fn((raw: string) => {
      if (raw === 'https://cdn.example.com/cover.jpg') {
        return { unavailable: true };
      }
      if (raw === 'https://cdn.example.com/badge.svg') return null;
      if (raw === 'assets/diagram.png') throw new Error('offline');
      return undefined;
    });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imageResolver,
    });
    await reader.render(`![Offline cover](https://cdn.example.com/cover.jpg)

![Badge](https://cdn.example.com/badge.svg)

![Diagram](assets/diagram.png)

![Still here](/still.png)`);

    const images = Array.from(content.querySelectorAll('img'));
    expect(images).toHaveLength(4);
    for (const alt of ['Offline cover', 'Badge', 'Diagram']) {
      const img = images.find((el) => el.getAttribute('alt') === alt)!;
      expect(img.getAttribute('src')).toBeNull();
      expect(img.hidden).toBe(true);
      expect(img.classList.contains('image-error')).toBe(true);
      const holder = img.nextElementSibling as HTMLElement;
      expect(holder.classList.contains('image-offline')).toBe(true);
      expect(holder.getAttribute('role')).toBe('group');
      expect(holder.getAttribute('aria-label')).toBe(
        `Image unavailable: ${alt}`,
      );
      expect(holder.querySelector('.image-offline-label')?.textContent).toBe(
        `Image unavailable: ${alt}`,
      );
      expect(holder.querySelector('button.image-retry')?.textContent).toBe(
        'Retry',
      );
    }
    const still = images.find((el) => el.getAttribute('alt') === 'Still here')!;
    expect(still.getAttribute('src')).toBe('https://example.com/still.png');
    expect(still.hidden).toBe(false);
  });

  it('shows placeholder and retry UI, then recovers on load', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    await reader.render('![Architecture diagram](assets/diagram.png)');

    const img = content.querySelector<HTMLImageElement>('img')!;
    expect(img.getAttribute('src')).toBe(
      'https://example.com/docs/assets/diagram.png',
    );
    dispatchImageEvent(img, 'error');

    let holder = img.nextElementSibling as HTMLElement;
    expect(holder?.classList.contains('image-offline')).toBe(true);
    expect(img.hidden).toBe(true);
    expect(img.getAttribute('aria-hidden')).toBe('true');
    expect(img.getAttribute('src')).toBeNull();
    expect(img.classList.contains('image-error')).toBe(true);
    expect(img.title).toBe(
      'Image failed to load (may be offline or link expired)',
    );
    expect(holder.querySelector('.image-offline-label')?.textContent).toBe(
      'Image unavailable: Architecture diagram',
    );
    let retry = holder.querySelector<HTMLButtonElement>('button.image-retry')!;

    // Repeated error events must not create duplicate placeholders.
    dispatchImageEvent(img, 'error');
    expect(content.querySelectorAll('.image-offline')).toHaveLength(1);

    retry.click();
    expect(retry.disabled).toBe(true);
    expect(retry.textContent).toBe('Retrying…');
    expect(holder.classList.contains('image-offline-loading')).toBe(true);
    expect(holder.querySelector('.image-offline-label')?.textContent).toBe(
      'Reloading…',
    );
    expect(img.getAttribute('src')).toBe(
      'https://example.com/docs/assets/diagram.png?_reader_retry=1',
    );

    dispatchImageEvent(img, 'load');
    expect(content.querySelector('.image-offline')).toBeNull();
    expect(img.hidden).toBe(false);
    expect(img.hasAttribute('aria-hidden')).toBe(false);
    expect(img.classList.contains('image-error')).toBe(false);
    expect(img.title).toBe('');

    // A second failure shows the placeholder again with another attempt.
    dispatchImageEvent(img, 'error');
    holder = img.nextElementSibling as HTMLElement;
    expect(holder.classList.contains('image-offline')).toBe(true);
    retry = holder.querySelector<HTMLButtonElement>('button.image-retry')!;
    retry.click();
    expect(img.getAttribute('src')).toBe(
      'https://example.com/docs/assets/diagram.png?_reader_retry=2',
    );
    dispatchImageEvent(img, 'error');
    expect(retry.disabled).toBe(false);
    expect(retry.textContent).toBe('Retry');
    expect(holder.classList.contains('image-offline-loading')).toBe(false);
    expect(holder.querySelector('.image-offline-label')?.textContent).toBe(
      'Still could not load; check your network and retry',
    );

    retry.click();
    expect(img.getAttribute('src')).toBe(
      'https://example.com/docs/assets/diagram.png?_reader_retry=3',
    );
    dispatchImageEvent(img, 'load');
    expect(content.querySelector('.image-offline')).toBeNull();
    expect(img.hidden).toBe(false);
  });

  it('retries through the custom resolver with retry context', async () => {
    const content = createContent();
    const calls: Array<{ raw: string; retry: boolean; attempt: number }> = [];
    const imageResolver = vi.fn((raw: string, ctx) => {
      calls.push({ raw, retry: ctx.retry, attempt: ctx.attempt });
      if (!ctx.retry) {
        return `/img?url=${encodeURIComponent(raw)}`;
      }
      return `/img?url=${encodeURIComponent(raw)}&refresh=1&attempt=${ctx.attempt}`;
    });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imageResolver,
    });
    await reader.render('![Proxied image](https://cdn.example.com/a.png)');

    const img = content.querySelector<HTMLImageElement>('img')!;
    expect(img.getAttribute('src')).toBe(
      '/img?url=https%3A%2F%2Fcdn.example.com%2Fa.png',
    );
    dispatchImageEvent(img, 'error');
    const retry = content.querySelector<HTMLButtonElement>('button.image-retry')!;
    retry.click();

    expect(calls).toEqual([
      { raw: 'https://cdn.example.com/a.png', retry: false, attempt: 0 },
      { raw: 'https://cdn.example.com/a.png', retry: true, attempt: 1 },
    ]);
    expect(img.getAttribute('src')).toBe(
      '/img?url=https%3A%2F%2Fcdn.example.com%2Fa.png&refresh=1&attempt=1',
    );
    dispatchImageEvent(img, 'load');
    expect(content.querySelector('.image-offline')).toBeNull();
    expect(img.hidden).toBe(false);
  });

  it('keeps the retry button usable when a retry resolves to unavailable', async () => {
    const content = createContent();
    let calls = 0;
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      imageResolver: () => {
        calls += 1;
        return calls === 1 ? '/img?url=a' : null;
      },
    });
    await reader.render('![Retryable](https://cdn.example.com/a.png)');
    const img = content.querySelector<HTMLImageElement>('img')!;
    dispatchImageEvent(img, 'error');
    const holder = img.nextElementSibling as HTMLElement;
    const retry = holder.querySelector<HTMLButtonElement>('button.image-retry')!;
    retry.click();
    await Promise.resolve();
    expect(holder.querySelector('.image-offline-label')?.textContent).toBe(
      'Still could not load; check your network and retry',
    );
    expect(retry.disabled).toBe(false);
    expect(retry.textContent).toBe('Retry');
    expect(img.getAttribute('src')).toBeNull();
  });

  it('synthesizes an img for a picture with only a source element', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    await reader.render(
      '<picture><source srcset="assets/only.webp 1x" type="image/webp"></picture>',
    );
    const img = content.querySelector<HTMLImageElement>('picture img')!;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe('https://example.com/docs/assets/only.webp');
    expect(img.getAttribute('alt')).toBe('');
    dispatchImageEvent(img, 'error');
    expect(img.nextElementSibling?.classList.contains('image-offline')).toBe(true);
    expect(
      img.nextElementSibling?.querySelector('.image-offline-label')?.textContent,
    ).toBe('Image unavailable (offline or link expired)');
  });

  it('supports custom link resolvers and onLinkClick interception', async () => {
    const content = createContent();
    const onLinkClick = vi.fn((href: string, info: { href: string; external: boolean }) => {
      if (info.external) return true;
      return undefined;
    });
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onLinkClick,
      linkResolver: (raw) => {
        if (raw === '../custom.md') return { href: 'myapp://doc/custom' };
        if (raw === '../blocked.md') return null;
        return undefined;
      },
    });
    await reader.render(
      '[External](https://other.example/page) [Internal](../guide.md#x) [Custom](../custom.md) [Blocked](../blocked.md) [Anchor](#media-and-links) [Mail](mailto:team@example.com)',
    );

    const anchors = Array.from(content.querySelectorAll('a'));
    const find = (text: string) => anchors.find((a) => a.textContent === text)!;
    expect(find('Custom').getAttribute('href')).toBe('myapp://doc/custom');
    const blocked = find('Blocked');
    expect(blocked.hasAttribute('href')).toBe(false);
    expect(blocked.classList.contains('reader-link-unavailable')).toBe(true);

    const externalEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    find('External').dispatchEvent(externalEvent);
    expect(externalEvent.defaultPrevented).toBe(true);
    expect(onLinkClick).toHaveBeenLastCalledWith(
      'https://other.example/page',
      { href: 'https://other.example/page', external: true },
      externalEvent,
    );

    // Let the event bubble to the document, observe that the reader did not
    // prevent it, then cancel it there so jsdom does not log a navigation.
    let preventedBeforeDocumentListener = true;
    const documentListener = (event: Event): void => {
      preventedBeforeDocumentListener = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', documentListener);
    const internalEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    find('Internal').dispatchEvent(internalEvent);
    document.removeEventListener('click', documentListener);
    expect(preventedBeforeDocumentListener).toBe(false);
    expect(onLinkClick).toHaveBeenLastCalledWith(
      'https://example.com/guide.md#x',
      { href: 'https://example.com/guide.md#x', external: false },
      internalEvent,
    );

    const anchorEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    find('Anchor').dispatchEvent(anchorEvent);
    expect(onLinkClick).toHaveBeenCalledTimes(2);
  });

  it('handles a custom resolver returning a string for links', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      linkResolver: (raw) =>
        raw.startsWith('../') ? `#/route/${raw.replace('../', '').replace('.md', '')}` : undefined,
    });
    await reader.render('[Route](../chapter.md) [Local](./sibling.md)');
    expect(content.querySelector('a')?.getAttribute('href')).toBe(
      '#/route/chapter',
    );
    expect(content.querySelectorAll('a')[1]?.getAttribute('href')).toBe(
      'https://example.com/docs/sibling.md',
    );
  });
});
