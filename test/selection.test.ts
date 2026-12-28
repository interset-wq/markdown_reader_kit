import { describe, expect, it, vi } from 'vitest';
import {
  clearWindowSelection,
  createReader,
  readSelection,
  type ReaderSelection,
} from '../src/index';
import { createContent } from './helpers';

const BASE_URL = 'https://example.com/docs/note.md';

function selectRange(range: Range): void {
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}

function rangeFor(element: Element, start = 0, end?: number): Range {
  const text = element.firstChild!;
  const length = end ?? (text.textContent || '').length;
  const range = document.createRange();
  range.setStart(text, start);
  range.setEnd(text, length);
  return range;
}

describe('selection hooks', () => {
  it('reports non-empty selections inside content and clears them', async () => {
    const content = createContent();
    const events: Array<ReaderSelection | null> = [];
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onSelectionChange: (selection) => events.push(selection),
    });
    await reader.render('Hello **world** and more');
    const paragraph = content.querySelector('p')!;
    const range = document.createRange();
    range.setStart(paragraph.firstChild!, 0);
    range.setEnd(paragraph.querySelector('strong')!.firstChild!, 5);
    selectRange(range);
    document.dispatchEvent(new Event('selectionchange'));

    const selection = reader.getSelection();
    expect(selection).not.toBeNull();
    expect(selection?.text).toBe('Hello world');
    expect(selection?.range).toBeInstanceOf(Range);
    expect(selection?.startElement).toBe(paragraph);
    expect(selection?.commonAncestor).toBe(paragraph);
    expect(events).toHaveLength(1);
    expect(events[0]?.text).toBe('Hello world');

    reader.clearSelection();
    expect(window.getSelection()?.rangeCount ?? 0).toBe(0);
    expect(events.at(-1)).toBeNull();
    expect(reader.getSelection()).toBeNull();
  });

  it('ignores collapsed, whitespace and outside selections', async () => {
    const content = createContent();
    const events: Array<ReaderSelection | null> = [];
    const reader = createReader({
      content,
      baseUrl: BASE_URL,
      mermaid: false,
      onSelectionChange: (selection) => events.push(selection),
    });
    await reader.render('Alpha beta');

    const paragraph = content.querySelector('p')!;
    const collapsed = document.createRange();
    collapsed.setStart(paragraph.firstChild!, 2);
    collapsed.setEnd(paragraph.firstChild!, 2);
    selectRange(collapsed);
    document.dispatchEvent(new Event('selectionchange'));
    expect(reader.getSelection()).toBeNull();

    const spaces = document.createRange();
    spaces.setStart(paragraph.firstChild!, 5);
    spaces.setEnd(paragraph.firstChild!, 6);
    selectRange(spaces);
    document.dispatchEvent(new Event('selectionchange'));
    expect(reader.getSelection()).toBeNull();

    const outside = document.createElement('p');
    outside.textContent = 'outside text';
    document.body.appendChild(outside);
    selectRange(rangeFor(outside));
    document.dispatchEvent(new Event('selectionchange'));
    expect(readSelection(content)).toBeNull();
    expect(events.every((entry) => entry === null)).toBe(true);
  });

  it('skips host UI marked with data-reader-ui', async () => {
    const content = createContent();
    const reader = createReader({ content, baseUrl: BASE_URL, mermaid: false });
    await reader.render('Visible');
    const toolbar = document.createElement('div');
    toolbar.setAttribute('data-reader-ui', '');
    toolbar.textContent = 'Toolbar action';
    content.appendChild(toolbar);

    selectRange(rangeFor(toolbar));
    expect(reader.getSelection()).toBeNull();
  });

  it('supports replacing and detaching the selection handler', async () => {
    const content = createContent();
    const first = vi.fn();
    const second = vi.fn();
    const reader = createReader({ content, baseUrl: BASE_URL, mermaid: false });
    await reader.render('Alpha beta');
    const paragraph = content.querySelector('p')!;

    reader.setSelectionChangeHandler(first);
    selectRange(rangeFor(paragraph, 0, 5));
    document.dispatchEvent(new Event('selectionchange'));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();

    reader.setSelectionChangeHandler(second);
    document.dispatchEvent(new Event('selectionchange'));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(second.mock.calls[0]?.[0]?.text).toBe('Alpha');

    reader.setSelectionChangeHandler(null);
    document.dispatchEvent(new Event('selectionchange'));
    expect(second).toHaveBeenCalledTimes(1);

    reader.setSelectionChangeHandler(vi.fn());
    reader.destroy();
    clearWindowSelection();
    expect(readSelection(content)).toBeNull();
  });

  it('clearWindowSelection and readSelection are safe without a selection', () => {
    const content = createContent();
    document.body.innerHTML = '<main id="content"></main>';
    clearWindowSelection();
    expect(readSelection(content)).toBeNull();
  });
});
