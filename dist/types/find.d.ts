import type { FindNextOptions, FindOptions, FindResult } from './types';
/**
 * Generic in-content text search controller. It highlights text node matches
 * with `<mark class="mdr-find-hit">` and tracks one current match at a time.
 */
export declare class FindController {
    private readonly content;
    private notify;
    private hits;
    private index;
    private query;
    private lastResult;
    constructor(content: HTMLElement, notify: (result: FindResult) => void);
    setNotifier(notify: (result: FindResult) => void): void;
    getResult(): FindResult;
    find(query: string, options?: FindOptions): FindResult;
    findNext(direction?: number, options?: FindNextOptions): FindResult;
    clear(notify?: boolean): FindResult;
    destroy(): void;
    private get excludedSelector();
    private collectTextNodes;
    private highlightNode;
    private focus;
    private emit;
}
