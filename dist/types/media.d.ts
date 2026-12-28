import type { ImageResolver, LinkResolver, ReaderLabels } from './types';
export interface MediaDeps {
    baseUrl: string;
    labels: ReaderLabels;
    imageResolver?: ImageResolver;
    linkResolver?: LinkResolver;
    imagePlaceholder?: boolean;
}
export declare function processLinks(root: ParentNode, deps: MediaDeps): void;
/**
 * Called after the staged DOM is attached. A cached broken image can already
 * be `complete` with `naturalWidth === 0` without emitting a fresh error event.
 */
export declare function finalizeImages(root: ParentNode): void;
export declare function processImages(root: ParentNode, deps: MediaDeps): void;
export type { LinkResolver };
