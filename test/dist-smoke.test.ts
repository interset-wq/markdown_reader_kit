import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

function loadBrowserGlobal(): {
  dom: JSDOM;
  api: Record<string, any>;
  bundle: string;
} {
  const bundle = fs.readFileSync(
    path.join(ROOT, 'dist/markdown-reader.js'),
    'utf8',
  );
  const dom = new JSDOM(
    '<!doctype html><html><body><main id="content"></main></body></html>',
    { url: 'https://smoke.test/', runScripts: 'dangerously' },
  );
  const script = dom.window.document.createElement('script');
  script.textContent = bundle;
  dom.window.document.body.appendChild(script);
  const api = (dom.window as unknown as { MarkdownReader?: Record<string, any> })
    .MarkdownReader;
  if (!api) throw new Error('window.MarkdownReader was not exposed');
  return { dom, api, bundle };
}

describe('committed dist bundles', () => {
  it('loads dist/markdown-reader.js as window.MarkdownReader and renders offline', async () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
    ) as { version: string };
    const { dom, api } = loadBrowserGlobal();

    expect(api.VERSION).toBe(pkg.version);
    expect(typeof api.createReader).toBe('function');
    expect(typeof api.renderMarkdown).toBe('function');
    expect(typeof api.MarkdownReader).toBe('function');
    expect(typeof api.RECOMMENDED_CSP).toBe('string');
    expect(api.enLabels.footnoteLabel).toBe('Footnotes');
    expect(api.zhCNLabels.retry).toBe('重试');

    const content = dom.window.document.getElementById('content')!;
    const reader = api.createReader({
      content,
      baseUrl: 'https://smoke.test/docs/note.md',
      mermaid: false,
      onCopy: () => {},
    });
    const markdown = `# Smoke Test

- [ ] Multi-line **task** item
  with a [link](https://example.com/specs) and \`code span\`.

Inline math $e^{i\\pi} + 1 = 0$.

> [!TIP]
> Alert **callout** rendered from the committed bundle.

<script>window.__smokeXss = 1</script>

\`\`\`js
const x = 1;
\`\`\`

Reference[^1].

![Missing](https://cdn.example.com/missing.png)

[^1]: Footnote body.
`;
    const result = await reader.render(markdown);

    expect(result.toc.map((entry: { id: string }) => entry.id)).toEqual([
      'smoke-test',
    ]);
    const task = content.querySelector('li.task-list-item')!;
    expect(task.textContent?.replace(/\s+/g, ' ')).toContain(
      'Multi-line task item with a link and code span.',
    );
    expect(
      (task.textContent?.match(/Multi-line/g) || []).length,
    ).toBe(1);
    expect(task.querySelector('strong')?.textContent).toBe('task');
    expect(task.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/specs',
    );
    expect(task.querySelector('code')?.textContent).toBe('code span');
    expect(content.querySelectorAll('.katex')).toHaveLength(1);
    const alert = content.querySelector('.markdown-alert-tip')!;
    expect(alert.getAttribute('role')).toBe('note');
    expect(alert.querySelector('.markdown-alert-title')?.textContent).toBe(
      'Tip',
    );
    expect(alert.querySelector('strong')?.textContent).toBe('callout');
    expect(
      content.querySelector('.footnotes-title')?.textContent,
    ).toBe('Footnotes');
    expect(content.querySelector('.heading-anchor')).not.toBeNull();
    expect(content.querySelector('script')).toBeNull();
    expect(
      (dom.window as unknown as { __smokeXss?: unknown }).__smokeXss,
    ).toBeUndefined();
    expect(
      dom.window.document.documentElement.getAttribute('data-theme'),
    ).toMatch(/light|dark/);

    // The image request path is resolved against baseUrl and never leaves a
    // raw unsafe URL; jsdom does not fetch images by default.
    const img = content.querySelector('img[alt="Missing"]')!;
    expect(img.getAttribute('src')).toBe(
      'https://cdn.example.com/missing.png',
    );

    reader.destroy();
    dom.window.close();
  });

  it('loads dist/markdown-reader.esm.js via ESM imports', async () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
    ) as { version: string };
    const esmUrl = pathToFileURL(
      path.join(ROOT, 'dist/markdown-reader.esm.js'),
    ).href;
    const esm = (await import(/* @vite-ignore */ esmUrl)) as Record<string, any>;

    expect(esm.VERSION).toBe(pkg.version);
    expect(typeof esm.createReader).toBe('function');
    expect(typeof esm.renderMarkdown).toBe('function');
    expect(esm.enLabels.alertNote).toBe('Note');
    expect(typeof esm.default?.createReader).toBe('function');
    expect(esm.default?.VERSION).toBe(pkg.version);

    document.body.innerHTML = '<main id="esm-content"></main>';
    const result = await esm.renderMarkdown(
      '# ESM Rendering\n\n- [x] done\n\nText $a^2+b^2=c^2$',
      { content: '#esm-content', mermaid: false },
    );
    expect(result.toc[0]?.id).toBe('esm-rendering');
    const content = document.getElementById('esm-content')!;
    expect(content.querySelector('input.task-list-item-checkbox')?.hasAttribute('checked')).toBe(true);
    expect(content.querySelectorAll('.katex')).toHaveLength(1);
  });
});
