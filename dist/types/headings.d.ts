import type { ReaderLabels, TocEntry } from './types';
export interface HeadingOptions {
    anchors?: boolean;
    slugify?: (text: string) => string;
}
/**
 * Assign stable, unique heading ids, optionally append permalink anchors, and
 * return a flat TOC. Runs on the sanitized DOM so raw HTML headings
 * participate too.
 */
export declare function collectHeadingsAndAnchors(root: ParentNode, labels: ReaderLabels, options?: HeadingOptions): TocEntry[];
export declare function buildTOCElement(toc: TocEntry[], labels: ReaderLabels, doc?: Document): HTMLElement;
export declare function renderTOCInto(container: Element, toc: TocEntry[], labels: ReaderLabels): HTMLElement;
