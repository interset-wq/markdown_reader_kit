import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReader } from '../src/index';
import { createContent, readFixture } from './helpers';

function normalize(text: string | null | undefined): string {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let from = 0;
  while (true) {
    const index = haystack.indexOf(needle, from);
    if (index === -1) return count;
    count += 1;
    from = index + needle.length;
  }
}

describe('task lists', () => {
  it('renders multi-line checklist items once with unchecked/checked state', async () => {
    const content = createContent();
    const reader = createReader({
      content,
      baseUrl: 'https://example.com/docs/note.md',
      mermaid: false,
    });

    await reader.render(readFixture('tasks.md'));

    const items = Array.from(
      content.querySelectorAll('li.task-list-item'),
    ) as HTMLLIElement[];
    const checkboxes = Array.from(
      content.querySelectorAll<HTMLInputElement>(
        'li.task-list-item input.task-list-item-checkbox[type="checkbox"]',
      ),
    );

    expect(items).toHaveLength(11);
    expect(checkboxes).toHaveLength(11);
    expect(checkboxes.every((box) => box.disabled)).toBe(true);
    expect(checkboxes.filter((box) => box.checked)).toHaveLength(4);

    // Inline content must not be duplicated by a label wrapper (the
    // markdown-it-task-lists labelAfter multi-line regression).
    expect(content.querySelectorAll('.task-list-item-label')).toHaveLength(0);
    expect(content.querySelectorAll('li.task-list-item label')).toHaveLength(
      0,
    );
    expect(content.textContent).not.toMatch(/\[(?: |x|X)\]/);
    expect(content.textContent).not.toContain('**arm64-v8a**');

    const findByText = (needle: string): HTMLLIElement => {
      const matches = items
        .filter((item) => normalize(item.textContent).includes(needle))
        .sort(
          (a, b) =>
            (a.textContent || '').length - (b.textContent || '').length,
        );
      const found = matches[0];
      if (!found) throw new Error(`Task item not found: ${needle}`);
      return found;
    };

    // Multi-line item with bold, inline code, link and soft line breaks.
    const signed = findByText('Verify the signed Android build');
    const signedText = normalize(signed.textContent);
    expect(signed.firstElementChild?.tagName).toBe('INPUT');
    expect(signed.firstElementChild?.classList.contains('task-list-item-checkbox')).toBe(true);
    expect(countOccurrences(signedText, 'Verify the signed Android build')).toBe(1);
    expect(countOccurrences(signedText, 'arm64-v8a')).toBe(1);
    expect(countOccurrences(signedText, 'release draft')).toBe(1);
    expect(signed.querySelectorAll('strong')).toHaveLength(1);
    expect(signed.querySelector('strong')?.textContent).toBe('arm64-v8a');
    expect(signed.querySelector('code')?.textContent).toBe(
      'app-release.apk',
    );
    expect(signed.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/docs/CHANGELOG.md',
    );
    expect(signed.querySelectorAll('a')).toHaveLength(1);
    expect(
      signed.parentElement?.classList.contains('contains-task-list'),
    ).toBe(true);

    // Nested task items retain their own checkbox and inline content once.
    const review = findByText('Review the notes for');
    const nested = Array.from(
      review.querySelectorAll<HTMLLIElement>('li.task-list-item'),
    );
    expect(nested).toHaveLength(2);
    const wrappedChild = findByText('nested child that wraps onto');
    expect(wrappedChild.querySelector('input.task-list-item-checkbox')?.hasAttribute('checked')).toBe(false);
    expect(wrappedChild.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/specs',
    );
    const wrappedText = normalize(wrappedChild.textContent);
    expect(countOccurrences(wrappedText, 'nested child that wraps onto')).toBe(1);
    expect(countOccurrences(wrappedText, 'second line')).toBe(1);
    expect(wrappedChild.querySelector('input')?.nextSibling?.textContent).toContain(
      'nested child',
    );
    const checkedNested = findByText('nested child with');
    expect(
      checkedNested.querySelector('input')?.hasAttribute('checked'),
    ).toBe(true);
    expect(checkedNested.querySelector('code')?.textContent).toBe(
      'inline code',
    );

    // Uppercase X marker + emphasis
    const upper = findByText('Double-check uppercase X');
    expect(upper.querySelector('input')?.hasAttribute('checked')).toBe(true);
    expect(upper.querySelector('em')?.textContent).toBe('emphasis');
    expect(normalize(upper.textContent)).not.toContain('[X]');

    // Ordered list task items
    const orderedList = content.querySelector('ol.contains-task-list');
    expect(orderedList).not.toBeNull();
    expect(
      orderedList!.querySelectorAll(':scope > li.task-list-item'),
    ).toHaveLength(2);
    expect(
      orderedList!.querySelectorAll('input.task-list-item-checkbox'),
    ).toHaveLength(2);
    const bracketed = findByText('Ordered task with a bracketed note');
    expect(bracketed.textContent).toContain('[not a footnote]');

    // Loose task item keeps two paragraphs and its checkbox in the first one.
    const loose = findByText('Loose task item with two paragraphs');
    const paragraphs = loose.querySelectorAll(':scope > p');
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]!.firstElementChild?.classList.contains('task-list-item-checkbox')).toBe(true);
    expect(paragraphs[1]?.textContent).toBe(
      'Second paragraph of the same task item.',
    );

    // Empty task item still gets a checkbox.
    const empty = items.find(
      (item) => normalize(item.textContent) === '',
    );
    expect(empty).toBeDefined();
    expect(empty?.querySelector('input.task-list-item-checkbox')).not.toBeNull();

    // Multi-line item starting with bold, ending with a code span.
    const boldFirst = findByText('Bold first then plain text');
    const boldText = normalize(boldFirst.textContent);
    expect(countOccurrences(boldText, 'Bold first')).toBe(1);
    expect(boldFirst.querySelector('strong')?.textContent).toBe('Bold first');
    expect(boldFirst.querySelector('code')?.textContent).toBe('code span');
    expect(boldFirst.querySelector('input')).not.toBeNull();
  });

  it('resets cleanly across repeated renders', async () => {
    const content = createContent();
    const reader = createReader({ content, mermaid: false });
    const markdown = readFixture('tasks.md');

    await reader.render(markdown);
    await reader.render(markdown);
    await reader.render(markdown);

    expect(content.querySelectorAll('li.task-list-item')).toHaveLength(11);
    expect(
      content.querySelectorAll('input.task-list-item-checkbox'),
    ).toHaveLength(11);
    expect(countOccurrences(content.textContent || '', 'arm64-v8a')).toBe(1);
  });

  it('ships hanging-checkbox CSS without flexbox layout on task items', () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), 'src/styles/reader.css'),
      'utf8',
    );
    expect(css).toMatch(
      /li\.task-list-item\s*\{[^}]*position:\s*relative/s,
    );
    expect(css).toMatch(
      /li\.task-list-item input\.task-list-item-checkbox\[type="checkbox"\]\s*\{[^}]*position:\s*absolute/s,
    );
    expect(css).toMatch(
      /li\.task-list-item input\.task-list-item-checkbox\[type="checkbox"\]\s*\{[^}]*left:\s*-1\.35em/s,
    );
    // Do not make task items flex containers: mixed inline content would be
    // split into columns and multi-line items would look like tables.
    const taskItemRule = css.match(/li\.task-list-item\s*\{[^}]*\}/s)?.[0] || '';
    expect(taskItemRule).not.toContain('display: flex');
    expect(css).toMatch(/\.contains-task-list\s*\{[^}]*list-style:\s*none/s);
  });
});
