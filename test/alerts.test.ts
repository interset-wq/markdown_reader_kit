import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createMarkdownParser,
  createReader,
  renderMarkdownToHtml,
} from '../src/index';
import { createContent } from './helpers';

const ROOT = process.cwd();

describe('GFM alert callouts', () => {
  it('renders all five alert types with semantic markup and default titles', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render(
      [
        '> [!NOTE]',
        '> Useful **information**.',
        '',
        '> [!TIP]',
        '> Helpful advice.',
        '',
        '> [!IMPORTANT]',
        '> Key detail.',
        '',
        '> [!WARNING]',
        '> Potential problem.',
        '',
        '> [!CAUTION]',
        '> Risky action.',
      ].join('\n'),
    );

    const expected = [
      ['note', 'Note', 'Useful information.'],
      ['tip', 'Tip', 'Helpful advice.'],
      ['important', 'Important', 'Key detail.'],
      ['warning', 'Warning', 'Potential problem.'],
      ['caution', 'Caution', 'Risky action.'],
    ] as const;

    const alerts = Array.from(content.querySelectorAll('.markdown-alert'));
    expect(alerts).toHaveLength(5);
    expected.forEach(([type, title, body], index) => {
      const alert = alerts[index]!;
      expect(alert.classList.contains(`markdown-alert-${type}`)).toBe(true);
      expect(alert.getAttribute('role')).toBe('note');
      expect(alert.getAttribute('aria-label')).toBe(title);
      expect(alert.tagName).toBe('DIV');
      const titleEl = alert.querySelector('.markdown-alert-title');
      expect(titleEl?.textContent).toBe(title);
      expect(alert.textContent).toContain(body);
      expect(alert.textContent).not.toContain('[!');
    });
    expect(content.querySelector('blockquote')).toBeNull();
    expect(alerts[0]?.querySelector('strong')?.textContent).toBe('information');
  });

  it('matches alert markers case-insensitively and requires the marker on its own first line', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render(
      [
        '> [!note]',
        '> lower case',
        '',
        '> [!ImPoRtAnT]',
        '> mixed case',
        '',
        '> [!tip]',
        '> inline continuation works',
        '> on the next line',
      ].join('\n'),
    );

    const alerts = Array.from(content.querySelectorAll('.markdown-alert'));
    expect(alerts).toHaveLength(3);
    expect(alerts[0]?.classList.contains('markdown-alert-note')).toBe(true);
    expect(alerts[0]?.querySelector('.markdown-alert-title')?.textContent).toBe(
      'Note',
    );
    expect(alerts[1]?.classList.contains('markdown-alert-important')).toBe(true);
    expect(alerts[2]?.classList.contains('markdown-alert-tip')).toBe(true);
    expect(alerts[2]?.textContent?.replace(/\s+/g, ' ')).toContain(
      'inline continuation works on the next line',
    );
  });

  it('leaves unknown and malformed markers as ordinary blockquotes', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    await reader.render(
      [
        '> [!UNKNOWN]',
        '> Unknown callout stays a quote.',
        '',
        '> [!NOTE] trailing inline content',
        '> Still a quote.',
        '',
        '> [!NOTE',
        '> Missing closing bracket.',
        '',
        '> Prefix text before marker',
        '> [!NOTE]',
        '',
        '> [!NOTE]',
        '>',
        '> Body after a blank quote line.',
      ].join('\n'),
    );

    // The first four are ordinary blockquotes; the fifth is a valid alert
    // whose body is a second paragraph after a blank quote line.
    expect(content.querySelectorAll('.markdown-alert')).toHaveLength(1);
    expect(content.querySelectorAll('blockquote')).toHaveLength(4);
    const quotes = Array.from(content.querySelectorAll('blockquote'));
    expect(quotes[0]?.textContent).toContain('[!UNKNOWN]');
    expect(quotes[1]?.textContent).toContain('[!NOTE] trailing inline content');
    expect(quotes[2]?.textContent).toContain('[!NOTE');
    expect(quotes[3]?.textContent).toContain('Prefix text before marker');

    const alert = content.querySelector('.markdown-alert-note')!;
    expect(alert.textContent).toContain('Body after a blank quote line.');
    expect(alert.textContent).not.toContain('[!NOTE]');
  });

  it('supports nested Markdown content, marker-only alerts and nested alerts', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });
    await reader.render(
      [
        '> [!WARNING]',
        '> - item with **bold** and [link](guide.md)',
        '> - [x] done task',
        '>',
        '> ```js',
        '> const answer = 42;',
        '> ```',
        '>',
        '> > nested quote',
        '',
        '> [!NOTE]',
        '> Outer alert',
        '>',
        '> > [!TIP]',
        '> > Inner alert with `code`',
        '',
        '> [!CAUTION]',
      ].join('\n'),
    );

    const warning = content.querySelector('.markdown-alert-warning')!;
    expect(warning.querySelector('li strong')?.textContent).toBe('bold');
    expect(warning.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/docs/guide.md',
    );
    expect(
      warning.querySelector('input.task-list-item-checkbox')?.hasAttribute(
        'checked',
      ),
    ).toBe(true);
    expect(warning.querySelector('pre code.language-js')?.textContent).toContain(
      'const answer = 42;',
    );
    expect(warning.querySelector('blockquote')?.textContent).toContain(
      'nested quote',
    );

    const alerts = Array.from(content.querySelectorAll('.markdown-alert'));
    expect(alerts).toHaveLength(4);
    const outer = content.querySelector('.markdown-alert-note')!;
    const inner = outer.querySelector('.markdown-alert-tip')!;
    expect(inner.getAttribute('aria-label')).toBe('Tip');
    expect(inner.querySelector('.markdown-alert-title')?.textContent).toBe(
      'Tip',
    );
    expect(inner.querySelector('code')?.textContent).toBe('code');
    expect(outer.firstElementChild?.classList.contains('markdown-alert-title')).toBe(
      true,
    );
    expect(outer.querySelectorAll(':scope > .markdown-alert-title')).toHaveLength(
      1,
    );

    // Marker-only alert renders just the generated title, no empty paragraph.
    const caution = content.querySelector('.markdown-alert-caution')!;
    expect(caution.children).toHaveLength(1);
    expect(caution.firstElementChild?.textContent).toBe('Caution');
  });

  it('keeps alert markup safe from XSS through content and label overrides', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
      labels: {
        alertNote: '<img src=x onerror="window.__alertLabelXss=1">',
      },
    });
    await reader.render(
      [
        '> [!NOTE]',
        '> Safe **text**',
        '> <script>window.__alertXss = 1</script>',
        '> <img src="x" onerror="window.__alertXss = 2">',
        '> <a href="javascript:alert(1)">bad link</a>',
        '',
        '> [!CAUTION] <script>window.__alertXss = 3</script>',
      ].join('\n'),
    );

    const alerts = Array.from(content.querySelectorAll('.markdown-alert'));
    expect(alerts).toHaveLength(1);
    const alert = alerts[0]!;
    expect(alert.querySelector('script')).toBeNull();
    expect(alert.querySelector('img[onerror]')).toBeNull();
    expect(alert.querySelector('[onerror]')).toBeNull();
    const badLink = Array.from(alert.querySelectorAll('a')).find(
      (a) => a.textContent === 'bad link',
    );
    expect(badLink?.hasAttribute('href')).toBe(false);
    const titleEl = alert.querySelector('.markdown-alert-title')!;
    expect(titleEl.textContent).toBe(
      '<img src=x onerror="window.__alertLabelXss=1">',
    );
    expect(titleEl.querySelectorAll('*')).toHaveLength(0);
    // Any raw image in the body is sanitized/handled normally, never carrying
    // the label override markup or event handlers.
    for (const img of Array.from(alert.querySelectorAll('img'))) {
      expect(img.hasAttribute('onerror')).toBe(false);
      expect(img.closest('.markdown-alert-title')).toBeNull();
    }
    expect(
      (window as unknown as { __alertXss?: unknown }).__alertXss,
    ).toBeUndefined();
    expect(
      (window as unknown as { __alertLabelXss?: unknown }).__alertLabelXss,
    ).toBeUndefined();

    // A malformed marker with inline script remains a normal blockquote and
    // still has raw HTML sanitized.
    const quote = content.querySelector('blockquote')!;
    expect(quote.textContent).toContain('[!CAUTION]');
    expect(quote.querySelector('script')).toBeNull();
  });

  it('uses localized titles and supports label overrides and locale switching', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      mermaid: false,
      labels: { alertWarning: 'Achtung', alertTip: 'Tipp' },
    });
    await reader.render('> [!WARNING]\n> Warnung\n\n> [!TIP]\n> Hinweis');
    expect(
      content.querySelector('.markdown-alert-warning .markdown-alert-title')
        ?.textContent,
    ).toBe('Achtung');
    expect(
      content
        .querySelector('.markdown-alert-warning')
        ?.getAttribute('aria-label'),
    ).toBe('Achtung');
    expect(
      content.querySelector('.markdown-alert-tip .markdown-alert-title')
        ?.textContent,
    ).toBe('Tipp');

    reader.setLabels({ alertCaution: 'Vorsicht' });
    await reader.render('> [!CAUTION]\n> Gefahr');
    expect(
      content.querySelector('.markdown-alert-caution .markdown-alert-title')
        ?.textContent,
    ).toBe('Vorsicht');

    reader.setLocale('zh-CN');
    await reader.render(
      [
        '> [!NOTE]',
        '> 说明内容',
        '',
        '> [!TIP]',
        '> 提示内容',
        '',
        '> [!IMPORTANT]',
        '> 重要内容',
        '',
        '> [!WARNING]',
        '> 警告内容',
        '',
        '> [!CAUTION]',
        '> 注意事项',
      ].join('\n'),
    );
    const titles = Array.from(
      content.querySelectorAll('.markdown-alert-title'),
      (el) => el.textContent,
    );
    expect(titles).toEqual(['说明', '提示', '重要', '警告', '注意']);
    const labels = reader.getLabels();
    expect([
      labels.alertNote,
      labels.alertTip,
      labels.alertImportant,
      labels.alertWarning,
      labels.alertCaution,
    ]).toEqual(['说明', '提示', '重要', '警告', '注意']);
  });

  it('works through the lower-level parser and matches the committed CSS output', () => {
    const md = createMarkdownParser();
    const html = renderMarkdownToHtml(md, '> [!TIP]\n> Parser **level**');
    expect(html).toContain('class="markdown-alert markdown-alert-tip"');
    expect(html).toContain('role="note"');
    expect(html).toContain('<strong>level</strong>');
    expect(html).not.toContain('[!TIP]');

    const css = fs.readFileSync(
      path.join(ROOT, 'dist/markdown-reader.css'),
      'utf8',
    );
    expect(css).toContain('.markdown-alert {');
    expect(css).toContain('.markdown-alert-title {');
    for (const type of ['note', 'tip', 'important', 'warning', 'caution']) {
      expect(css).toContain(`.markdown-alert-${type} {`);
    }
    expect(css).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\//i);
  });
});
