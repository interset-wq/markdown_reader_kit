import { describe, expect, it, vi } from 'vitest';
import { createReader, type FindResult } from '../src/index';
import { createContent } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

describe('in-content find', () => {
  it('highlights matches with the default container', async () => {
    const content = createContent();
    const events: FindResult[] = [];
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onFind: (result) => events.push(result),
    });
    await reader.render('Alpha alpha ALPHA alphabet\n\n`alpha`\n\n# Alpha');

    const first = reader.find('alpha');
    expect(first).toEqual({ query: 'alpha', total: 5, index: 1 });
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(5);
    expect(content.querySelectorAll('mark.mdr-find-current')).toHaveLength(1);
    expect(content.querySelector('code mark')).toBeNull();
    expect(content.querySelector('mark.mdr-find-current')?.textContent).toBe(
      'Alpha',
    );

    const next = reader.findNext();
    expect(next).toEqual({ query: 'alpha', total: 5, index: 2 });
    expect(
      content.querySelectorAll('mark.mdr-find-hit')[1]?.classList.contains(
        'mdr-find-current',
      ),
    ).toBe(true);
    expect(reader.findNext(-1).index).toBe(1);
    expect(reader.findNext(-1).index).toBe(5);
    expect(reader.findNext(1, { wrap: false }).index).toBe(5);
    expect(reader.findNext(1, { wrap: false }).index).toBe(5);
    expect(reader.getFindResult()).toEqual({ query: 'alpha', total: 5, index: 5 });
    expect(events.at(-1)).toEqual({ query: 'alpha', total: 5, index: 5 });
  });

  it('supports case-sensitive and whole-word matching', async () => {
    const content = createContent();
    const reader = createReader({ content, baseUrl: BASE_URL, mermaid: false });
    await reader.render('Alpha alpha ALPHA alphabet\n\n# Alpha');

    expect(reader.find('Alpha', { caseSensitive: true })).toEqual({
      query: 'Alpha',
      total: 2,
      index: 1,
    });
    expect(reader.find('alpha', { wholeWord: true })).toEqual({
      query: 'alpha',
      total: 4,
      index: 1,
    });
    expect(reader.find('xyz').total).toBe(0);
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(0);
  });

  it('restores text nodes when searching again or clearing', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
    });
    const markdown = 'one two one & <span>one</span>';
    await reader.render(markdown);
    const before = content.innerHTML;

    reader.find('one');
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(3);
    reader.find('two');
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(1);
    expect(reader.clearFind()).toEqual({ query: '', total: 0, index: 0 });
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(0);
    expect(content.innerHTML).toBe(before);
    expect(content.textContent).toContain('one two one');
  });

  it('skips host UI, form controls and explicitly ignored nodes', async () => {
    const content = createContent();
    const reader = createReader({ content, baseUrl: BASE_URL, mermaid: false });
    await reader.render('one visible');

    const ignored = document.createElement('div');
    ignored.setAttribute('data-reader-find-ignore', '');
    ignored.textContent = 'one ignored';
    const button = document.createElement('button');
    button.textContent = 'one button';
    const textarea = document.createElement('textarea');
    textarea.textContent = 'one area';
    content.append(ignored, button, textarea);

    expect(reader.find('one').total).toBe(1);
    expect(ignored.querySelector('mark')).toBeNull();
    expect(button.querySelector('mark')).toBeNull();
  });

  it('clears highlights on render and destroy', async () => {
    const content = createContent();
    const calls: FindResult[] = [];
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onFind: (result) => calls.push(result),
    });
    await reader.render('one one');
    reader.find('one');
    expect(calls.at(-1)?.total).toBe(2);

    await reader.render('two');
    expect(calls.at(-1)).toEqual({ query: '', total: 0, index: 0 });
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(0);

    reader.find('two');
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(1);
    reader.destroy();
    expect(content.querySelectorAll('mark.mdr-find-hit')).toHaveLength(0);
    expect(content.textContent?.trim()).toBe('two');
  });

  it('ignores callback errors and reports empty queries', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onFind: vi.fn(() => {
        throw new Error('host failure');
      }),
    });
    await reader.render('text');
    expect(reader.find('   ')).toEqual({ query: '', total: 0, index: 0 });
    expect(reader.find('missing')).toEqual({
      query: 'missing',
      total: 0,
      index: 0,
    });
    expect(reader.findNext().total).toBe(0);
  });
});
