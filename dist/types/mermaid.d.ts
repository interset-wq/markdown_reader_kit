import type { MermaidLike, MermaidOptions, MermaidSummary, ReaderLabels } from './types';
export declare const DEFAULT_MERMAID_MAX_SOURCE_CHARS = 20000;
export declare const DEFAULT_MERMAID_MAX_SOURCE_LINES = 500;
export interface ResolvedMermaidSettings {
    enabled: boolean;
    lazy: boolean;
    maxSourceChars: number;
    maxSourceLines: number;
    scriptUrl?: string;
    loader?: () => MermaidLike | Promise<MermaidLike>;
}
export declare function resolveMermaidOptions(value?: boolean | MermaidOptions): ResolvedMermaidSettings;
export declare function mermaidSourceTooLarge(source: string, settings: Pick<ResolvedMermaidSettings, 'maxSourceChars' | 'maxSourceLines'>): boolean;
export interface MermaidDeps {
    getLabels(): ReaderLabels;
    getTheme(): 'light' | 'dark';
    getAssetBaseUrl(): string;
    settings: ResolvedMermaidSettings;
}
export declare function installMermaidPolyfills(): void;
export declare class MermaidRenderer {
    private readonly deps;
    private loadPromise;
    private pending;
    private preparedSummary;
    private runCounter;
    constructor(deps: MermaidDeps);
    get settings(): ResolvedMermaidSettings;
    preload(): void;
    reset(root: Element): void;
    destroy(): void;
    prepare(root: Element): MermaidSummary;
    render(root: Element, isCurrent: () => boolean): Promise<MermaidSummary>;
    private load;
}
