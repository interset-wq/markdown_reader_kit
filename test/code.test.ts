import { describe, expect, it, vi } from 'vitest';
import { createReader } from '../src/index';
import { createContent, readFixture } from './helpers';

describe('code highlighting and copy controls', () => {
  it('highlights known languages and escapes unknown languages', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    const markdown = `${readFixture('gfm.md')}

\`\`\`dart
Future<void> main() async {
  final count = items.length;
  print('open: $count');
}
\`\`\`

\`\`\`foobar
<img src=x onerror=alert(1)> & "quoted"
\`\`\`

\`\`\`
plain <b>text</b>
\`\`\`
`;
    await reader.render(markdown);

    const jsCode = content.querySelector('pre > code.language-js');
    expect(jsCode).not.toBeNull();
    expect(jsCode!.querySelector('.hljs-keyword')?.textContent).toBe('export');
    expect(jsCode!.querySelector('.hljs-string')).not.toBeNull();

    const dartCode = content.querySelector('pre > code.language-dart');
    expect(dartCode).not.toBeNull();
    const dartKeywords = Array.from(
      dartCode!.querySelectorAll('.hljs-keyword'),
      (node) => node.textContent,
    );
    expect(dartKeywords).toContain('void');
    expect(dartKeywords).toContain('final');
    expect(dartKeywords).toContain('async');

    const unknown = content.querySelector('pre > code.language-foobar');
    expect(unknown).not.toBeNull();
    expect(unknown!.textContent).toBe(
      '<img src=x onerror=alert(1)> & "quoted"\n',
    );
    expect(unknown!.querySelector('img')).toBeNull();
    expect(content.querySelector('img[onerror]')).toBeNull();
    const unknownWrap = unknown!.closest('.code-copy-wrap');
    expect(unknownWrap?.querySelector('.code-lang')?.textContent).toBe(
      'foobar',
    );

    const plainWrap = Array.from(content.querySelectorAll('.code-copy-wrap')).find(
      (wrap) => wrap.querySelector('pre code')?.textContent?.includes('plain <b>text</b>'),
    );
    expect(plainWrap).toBeDefined();
    expect(plainWrap?.querySelector('code')?.textContent).toBe(
      'plain <b>text</b>\n',
    );
    expect(plainWrap?.querySelector('b')).toBeNull();
    expect(plainWrap?.querySelector('.code-lang')?.textContent).toBe('text');
  });

  it('copies code through onCopy and shows copied state', async () => {
    vi.useFakeTimers();
    try {
      const content = createContent();
      const onCopy = vi.fn();
      const reader = createReader({ content, mermaid: false, onCopy });
      await reader.render('```python\nprint("hi")\n```');

      const button = content.querySelector<HTMLButtonElement>('button.code-copy')!;
      expect(button).not.toBeNull();
      expect(button.textContent).toBe('Copy');
      expect(button.getAttribute('aria-label')).toBe('Copy code');

      button.click();
      await Promise.resolve();
      await Promise.resolve();

      expect(onCopy).toHaveBeenCalledTimes(1);
      expect(onCopy).toHaveBeenCalledWith('print("hi")\n', {
        language: 'python',
        kind: 'code',
      });
      expect(button.textContent).toBe('Copied');
      expect(button.classList.contains('copied')).toBe(true);

      vi.advanceTimersByTime(1600);
      expect(button.textContent).toBe('Copy');
      expect(button.classList.contains('copied')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('labels Mermaid source copy separately', async () => {
    const content = createContent();
    const onCopy = vi.fn();
    const reader = createReader({ content, mermaid: false, onCopy });
    await reader.render('```mermaid\nflowchart LR\nA-->B\n```');

    const button = content.querySelector<HTMLButtonElement>('button.code-copy')!;
    expect(button.textContent).toBe('Copy source');
    expect(button.getAttribute('aria-label')).toBe('Copy Mermaid source');
    button.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(onCopy).toHaveBeenCalledWith('flowchart LR\nA-->B\n', {
      language: 'mermaid',
      kind: 'mermaid',
    });
  });

  it('can disable highlight.js while preserving code blocks', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      mermaid: false,
      highlight: false,
    });
    await reader.render('```javascript\nconst answer = 42;\n```');
    const code = content.querySelector('pre > code.language-javascript');
    expect(code).not.toBeNull();
    expect(code!.textContent).toContain('const answer = 42;');
    expect(code!.querySelector('span')).toBeNull();
  });
});
