import type { MarkdownIt as MarkdownItInstance, Token } from 'markdown-it';

const TASK_MARKER = /^\[([ xX])\](?:[ \t]+|$)/;

function attrSet(token: Token, name: string, value: string): void {
  const index = token.attrIndex(name);
  if (index < 0) {
    token.attrPush([name, value]);
  } else if (name === 'class') {
    const existing = String(token.attrs?.[index]?.[1] ?? '');
    const parts = existing.split(/\s+/).filter(Boolean);
    if (!parts.includes(value)) parts.push(value);
    token.attrs![index] = [name, parts.join(' ')];
  } else {
    token.attrs![index] = [name, value];
  }
}

function stripMarkerFromInline(token: Token, markerLength: number): void {
  token.content = token.content.slice(markerLength);
  const children = token.children;
  if (!children || children.length === 0) return;

  const first = children[0];
  if (first && first.type === 'text') {
    const childMatch = first.content.match(TASK_MARKER);
    if (childMatch) {
      first.content = first.content.slice(childMatch[0].length);
    } else {
      first.content = first.content.slice(markerLength);
    }
    if (!first.content) children.shift();
  }
}

function parentListIndex(tokens: Token[], listItemIndex: number): number {
  const listItem = tokens[listItemIndex];
  if (!listItem) return -1;
  const targetLevel = listItem.level - 1;
  for (let i = listItemIndex - 1; i >= 0; i--) {
    const candidate = tokens[i];
    if (
      candidate &&
      candidate.level === targetLevel &&
      (candidate.type === 'bullet_list_open' ||
        candidate.type === 'ordered_list_open')
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * GFM task lists implemented on markdown-it's token stream.
 *
 * Unlike markdown-it-task-lists' `labelAfter` mode (which re-injects raw
 * Markdown into a label and duplicates multi-line list items), this plugin only
 * removes the `[ ]` / `[x]` marker from the existing inline text token and
 * inserts a disabled checkbox at the start of the first paragraph. All parsed
 * inline nodes (emphasis, links, code spans, soft breaks) are preserved
 * exactly once.
 */
export function taskListPlugin(md: MarkdownItInstance): void {
  md.core.ruler.after('inline', 'markdown-reader-task-lists', (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const inline = tokens[i];
      const paragraphOpen = tokens[i - 1];
      const listItemOpen = tokens[i - 2];
      if (
        !inline ||
        inline.type !== 'inline' ||
        !paragraphOpen ||
        paragraphOpen.type !== 'paragraph_open' ||
        !listItemOpen ||
        listItemOpen.type !== 'list_item_open'
      ) {
        continue;
      }

      const markerMatch = inline.content.match(TASK_MARKER);
      if (!markerMatch) continue;

      const checked = markerMatch[1].toLowerCase() === 'x';
      const checkbox = new state.Token('html_inline', '', 0);
      checkbox.content =
        '<input class="task-list-item-checkbox" type="checkbox"' +
        (checked ? ' checked=""' : '') +
        ' disabled="">';

      stripMarkerFromInline(inline, markerMatch[0].length);
      if (!inline.children) inline.children = [];
      inline.children.unshift(checkbox);

      attrSet(
        listItemOpen,
        'class',
        'task-list-item' + (checked ? ' task-list-item-checked' : ''),
      );

      const listIndex = parentListIndex(tokens, i - 2);
      if (listIndex >= 0) {
        attrSet(tokens[listIndex]!, 'class', 'contains-task-list');
      }
    }
  });
}
