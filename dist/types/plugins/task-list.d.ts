import type { MarkdownIt as MarkdownItInstance } from 'markdown-it';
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
export declare function taskListPlugin(md: MarkdownItInstance): void;
