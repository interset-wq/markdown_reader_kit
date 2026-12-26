import type { MarkdownIt as MarkdownItInstance } from 'markdown-it';
export declare function escapeHtml(value: string): string;
export interface MarkdownParserOptions {
    highlight?: boolean;
    linkify?: boolean;
    footnotes?: boolean;
    taskLists?: boolean;
}
export declare function createMarkdownParser(options?: MarkdownParserOptions): MarkdownItInstance;
export declare function renderMarkdownToHtml(md: MarkdownItInstance, markdown: string): string;
