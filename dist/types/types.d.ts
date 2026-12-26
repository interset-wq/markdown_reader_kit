export type Theme = 'light' | 'dark' | 'auto';
export interface ReaderLabels {
    tocLabel: string;
    tocTitle: string;
    headingAnchorLabel: string;
    footnoteLabel: string;
    footnoteBackLabel: string;
    alertNote: string;
    alertTip: string;
    alertImportant: string;
    alertWarning: string;
    alertCaution: string;
    copy: string;
    copied: string;
    copyCode: string;
    copySource: string;
    copyMermaidSource: string;
    mermaidDiagram: string;
    mermaidRendering: string;
    mermaidTooLarge: string;
    mermaidRenderFailed: string;
    mermaidLoadFailed: string;
    mermaidLoadError: string;
    mermaidNoRender: string;
    imageUnavailable: string;
    imageUnavailableNamed: string;
    imageUnavailableHint: string;
    imageLoadFailedTitle: string;
    retry: string;
    retrying: string;
    reloading: string;
    imageStillFailed: string;
    renderFailed: string;
}
export type ResolveKind = 'link' | 'image';
export interface ResolveContext {
    raw: string;
    baseUrl: string;
    kind: ResolveKind;
    retry: boolean;
    attempt: number;
    element?: Element | null;
}
export interface ImageResolveResultObject {
    src?: string | null;
    unavailable?: boolean;
}
export type ImageResolverResult = string | ImageResolveResultObject | null | false | undefined;
export type ImageResolver = (raw: string, context: ResolveContext) => ImageResolverResult;
export interface LinkResolveResultObject {
    href?: string | null;
}
export type LinkResolverResult = string | LinkResolveResultObject | null | false | undefined;
export type LinkResolver = (raw: string, context: ResolveContext) => LinkResolverResult;
export interface MermaidRenderResult {
    svg: string;
    bindFunctions?: (element: Element) => void;
}
export interface MermaidLike {
    initialize(config: Record<string, unknown>): void;
    parse?(source: string): unknown | Promise<unknown>;
    render(id: string, source: string): string | MermaidRenderResult | Promise<string | MermaidRenderResult>;
}
export interface MermaidOptions {
    enabled?: boolean;
    /** Only load the local Mermaid script when a renderable diagram exists. */
    lazy?: boolean;
    maxSourceChars?: number;
    maxSourceLines?: number;
    /** Overrides the default local `assets/mermaid.min.js` under `assetBaseUrl`. */
    scriptUrl?: string;
    /** Custom loader, useful for bundlers or tests; takes precedence over script injection. */
    loader?: () => MermaidLike | Promise<MermaidLike>;
}
export interface MathDelimiter {
    left: string;
    right: string;
    display: boolean;
}
export interface MathOptions {
    enabled?: boolean;
    throwOnError?: boolean;
    strict?: 'ignore' | 'warn' | 'error' | boolean;
    trust?: boolean | ((context: unknown) => boolean);
    delimiters?: MathDelimiter[];
}
export interface HighlightOptions {
    enabled?: boolean;
}
export interface ReaderFeatures {
    /** Render inline/display math with KaTeX. Default: true. */
    math?: boolean;
    /** Render fenced Mermaid diagrams. Default: true. */
    mermaid?: boolean;
    /** Syntax-highlight fenced code blocks with highlight.js. Default: true. */
    highlight?: boolean;
    /** Enable markdown-it footnote parsing and footnote UI decoration. Default: true. */
    footnotes?: boolean;
    /** Enable GFM-style task list checkboxes. Default: true. */
    taskLists?: boolean;
    /** Add permalink anchors to headings. Default: true. */
    anchors?: boolean;
    /**
     * Sanitize rendered HTML with DOMPurify. Default: true.
     * Disabling this removes the built-in XSS protection and should only be
     * used when the HTML is already trusted or sanitized by the host.
     */
    sanitize?: boolean;
    /** Auto-link plain URLs in text. Default: true. */
    linkify?: boolean;
}
export interface CopyInfo {
    language: string;
    kind: 'code' | 'mermaid';
}
export interface LinkClickInfo {
    href: string;
    external: boolean;
}
export interface TocEntry {
    level: number;
    text: string;
    id: string;
}
export interface MermaidSummary {
    total: number;
    rendered: number;
    failed: number;
    tooLarge: number;
    skipped: number;
}
export interface RenderResult {
    html: string;
    toc: TocEntry[];
    mermaid: MermaidSummary;
}
export interface ReaderOptions {
    /** Element or selector receiving rendered Markdown. Defaults to `#content`, then `body`. */
    content?: Element | string | null;
    theme?: Theme;
    locale?: string;
    labels?: Partial<ReaderLabels>;
    /** Base URL for resolving relative links and images. Defaults to `document.baseURI`. */
    baseUrl?: string;
    /** Base URL for local runtime assets (Mermaid). Defaults to the bundle script directory. */
    assetBaseUrl?: string;
    imageResolver?: ImageResolver;
    linkResolver?: LinkResolver;
    mermaid?: boolean | MermaidOptions;
    math?: boolean | MathOptions;
    highlight?: boolean | HighlightOptions;
    /** Feature toggles for expensive/optional features. Defaults preserve existing behavior. */
    features?: ReaderFeatures;
    onCopy?: (text: string, info: CopyInfo) => void | Promise<void>;
    onLinkClick?: (href: string, info: LinkClickInfo, event: MouseEvent) => boolean | void;
    onRender?: (result: RenderResult) => void;
}
export interface RenderTOCNavigateOptions {
    /** Scroll the target heading into view when a TOC link is clicked. */
    scroll?: boolean;
}
