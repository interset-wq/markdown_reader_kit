import { describe, expect, it, vi } from 'vitest';
import {
  createReader,
  enLabels,
  formatLabel,
  labelsForLocale,
  zhCNLabels,
} from '../src/index';
import { createContent } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('localization labels', () => {
  it('uses English defaults for interface labels', async () => {
    const content = createContent();
    const onCopy = vi.fn();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: { maxSourceChars: 10, maxSourceLines: 2 },
      imageResolver: () => null,
      onCopy,
    });
    await reader.render(
      '# Heading\n\nNote[^1].\n\n```js\nconst x = 1;\n```\n\n![Cover](cover.png)\n\n```mermaid\nflowchart LR\nA-->B\n```\n\n[^1]: Footnote body.',
    );

    expect(
      content.querySelector('.heading-anchor')?.getAttribute('aria-label'),
    ).toBe('Permalink to Heading');
    expect(content.querySelector('.footnotes-title')?.textContent).toBe(
      'Footnotes',
    );
    expect(content.querySelector('.footnote-backref')?.getAttribute('aria-label')).toBe(
      'Back to reference 1',
    );
    const copyButton = content.querySelector<HTMLButtonElement>('button.code-copy')!;
    expect(copyButton.textContent).toBe('Copy');
    expect(copyButton.getAttribute('aria-label')).toBe('Copy code');
    copyButton.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(copyButton.textContent).toBe('Copied');

    expect(content.querySelector('.image-offline-label')?.textContent).toBe(
      'Image unavailable: Cover',
    );
    const imageRetry = content.querySelector('button.image-retry')!;
    expect(imageRetry.textContent).toBe('Retry');
    const notice = content.querySelector('.mermaid-notice')!;
    expect(notice.textContent).toContain('Mermaid diagram is too large');
    expect(notice.textContent).toContain('10 characters');
    expect(notice.textContent).toContain('2 lines');
  });

  it('applies custom label overrides and formats placeholders', async () => {
    const content = createContent();
    const tocHost = document.createElement('div');
    document.body.appendChild(tocHost);
    const onCopy = vi.fn();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      labels: {
        tocLabel: 'Inhaltsverzeichnis',
        tocTitle: 'Inhalt',
        headingAnchorLabel: 'Link zu {title}',
        footnoteLabel: 'Notizen',
        footnoteBackLabel: 'Zurück zu {n}',
        copy: 'Kopieren',
        copied: 'Kopiert',
        copyCode: 'Code kopieren',
        copyMermaidSource: 'Diagramm-Quelle kopieren',
        mermaidTooLarge: 'Zu groß: {maxChars}/{maxLines}',
        imageUnavailableNamed: 'Bild fehlt: {alt}',
        imageUnavailableHint: 'Kein Bild',
        imageLoadFailedTitle: 'Bildfehler',
        retry: 'Nochmal',
        retrying: 'Lädt…',
        reloading: 'Neuladen…',
        imageStillFailed: 'Immer noch kaputt',
      },
      mermaid: { maxSourceChars: 10, maxSourceLines: 2 },
      imageResolver: () => null,
      onCopy,
    });
    await reader.render(
      '# Kapitel\n\nText[^a].\n\n```js\nlet x = 1;\n```\n\n![Titel](cover.png)\n\n```mermaid\nflowchart LR\nA-->B\n```\n\n[^a]: Hinweis.',
    );

    expect(
      content.querySelector('.heading-anchor')?.getAttribute('aria-label'),
    ).toBe('Link zu Kapitel');
    expect(content.querySelector('.footnotes-title')?.textContent).toBe(
      'Notizen',
    );
    expect(content.querySelector('.footnote-backref')?.getAttribute('aria-label')).toBe(
      'Zurück zu 1',
    );
    const copyButton = content.querySelector<HTMLButtonElement>('button.code-copy')!;
    expect(copyButton.textContent).toBe('Kopieren');
    expect(copyButton.getAttribute('aria-label')).toBe('Code kopieren');
    copyButton.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(copyButton.textContent).toBe('Kopiert');

    expect(content.querySelector('.image-offline-label')?.textContent).toBe(
      'Bild fehlt: Titel',
    );
    expect(content.querySelector('.image-offline')?.getAttribute('aria-label')).toBe(
      'Bild fehlt: Titel',
    );
    const retry = content.querySelector<HTMLButtonElement>('button.image-retry')!;
    expect(retry.textContent).toBe('Nochmal');
    retry.click();
    expect(content.querySelector('.mermaid-notice')?.textContent).toBe(
      'Zu groß: 10/2',
    );

    const nav = reader.renderTOC(tocHost);
    expect(nav.getAttribute('aria-label')).toBe('Inhaltsverzeichnis');
    expect(nav.querySelector('.reader-toc-title')?.textContent).toBe('Inhalt');
  });

  it('supports built-in zh-CN labels and runtime label switching', async () => {
    const content = createContent();
    const tocHost = document.createElement('div');
    document.body.appendChild(tocHost);
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      locale: 'zh-CN',
      mermaid: { maxSourceChars: 10, maxSourceLines: 2 },
      imageResolver: () => null,
      onCopy: () => {},
    });
    await reader.render(
      '# 标题\n\n正文[^1]。\n\n```js\nlet x = 1;\n```\n\n![封面](cover.png)\n\n```mermaid\nflowchart LR\nA-->B\n```\n\n[^1]: 脚注内容。',
    );

    expect(
      content.querySelector('.heading-anchor')?.getAttribute('aria-label'),
    ).toBe('标题 的永久链接');
    expect(content.querySelector('.footnotes-title')?.textContent).toBe('脚注');
    expect(content.querySelector('.footnote-backref')?.getAttribute('aria-label')).toBe(
      '返回正文引用 1',
    );
    const copyButton = content.querySelector<HTMLButtonElement>('button.code-copy')!;
    expect(copyButton.textContent).toBe('复制');
    expect(copyButton.getAttribute('aria-label')).toBe('复制代码');
    expect(content.querySelector('.image-offline-label')?.textContent).toBe(
      '图片不可用：封面',
    );
    expect(content.querySelector('button.image-retry')?.textContent).toBe('重试');
    expect(content.querySelector('.mermaid-notice')?.textContent).toContain(
      'Mermaid 图表过大',
    );
    expect(content.querySelector('.mermaid-notice')?.textContent).toContain(
      '上限 10 个字符、2 行',
    );
    const nav = reader.renderTOC(tocHost);
    expect(nav.getAttribute('aria-label')).toBe('目录');
    expect(nav.querySelector('.reader-toc-title')?.textContent).toBe('目录');

    reader.setLabels({ copy: 'COPY', retry: 'AGAIN' });
    await reader.render('```js\nlet y = 2;\n```\n\n![封面](cover2.png)');
    expect(content.querySelector('button.code-copy')?.textContent).toBe('COPY');
    expect(content.querySelector('button.image-retry')?.textContent).toBe('AGAIN');

    reader.setLocale('en');
    await reader.render('```js\nlet z = 3;\n```');
    expect(content.querySelector('button.code-copy')?.textContent).toBe('Copy');
    expect(content.querySelector('.footnotes-title')).toBeNull();
  });

  it('exposes locale tables and formatting helpers', () => {
    expect(enLabels.footnoteLabel).toBe('Footnotes');
    expect(zhCNLabels.retry).toBe('重试');
    expect(labelsForLocale('zh-Hans')).toEqual(zhCNLabels);
    expect(labelsForLocale('en-US')).toEqual(enLabels);
    expect(labelsForLocale('fr')).toEqual(enLabels);
    expect(formatLabel('Hello {name}, {count} items', { name: 'Ada', count: 3 })).toBe(
      'Hello Ada, 3 items',
    );
    expect(formatLabel('No params')).toBe('No params');
  });
});
