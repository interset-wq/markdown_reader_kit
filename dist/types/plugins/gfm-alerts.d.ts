import type { MarkdownIt as MarkdownItInstance } from 'markdown-it';
/**
 * GFM alert callouts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
 * `> [!WARNING]`, `> [!CAUTION]`) implemented on markdown-it's token stream.
 *
 * The rule runs before inline parsing so the marker line is removed from the
 * raw inline source before emphasis, links and other inline syntax are parsed.
 * The outer blockquote tokens become a `div.markdown-alert` wrapper, preserving
 * nested block Markdown (lists, code blocks, nested quotes/alerts) unchanged.
 */
export declare function gfmAlertsPlugin(md: MarkdownItInstance): void;
