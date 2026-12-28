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
    /** Wrap fenced code blocks with a language label and copy button. Default: true. */
    codeCopy?: boolean;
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
export interface FindOptions {
    /** Match only whole ASCII word characters at the query boundaries. */
    wholeWord?: boolean;
    /** Match letter case exactly. Defaults to false. */
    caseSensitive?: boolean;
    /** Scroll the first match into view. Defaults to true. */
    scroll?: boolean;
}
export interface FindNextOptions {
    /** Wrap around to the first/last match. Defaults to true. */
    wrap?: boolean;
    /** Scroll the new current match into view. Defaults to true. */
    scroll?: boolean;
}
export interface FindResult {
    /** Trimmed query; empty when no search is active. */
    query: string;
    /** Total highlighted matches in the content element. */
    total: number;
    /** 1-based current match, or 0 when there is no match. */
    index: number;
}
export interface ReaderSelection {
    /** Selected text including leading/trailing whitespace as reported by DOM. */
    text: string;
    /** Active DOM range inside the reader content element. */
    range: Range;
    /** Bounding client rectangle when the environment supports it. */
    rect: DOMRect | null;
    /** Element containing the start boundary, when available. */
    startElement: Element | null;
    /** Element containing the end boundary, when available. */
    endElement: Element | null;
    /** Element wrapping the whole range, when available. */
    commonAncestor: Element | null;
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
    /**
     * Extra DOMPurify configuration merged over the built-in safe defaults.
     * Array values are appended to the default arrays (deduplicated) and plain
     * object values are merged one level deep; other values replace defaults.
     * Use only for host-specific attributes or URI schemes, never to weaken
     * script/event handling protections.
     */
    sanitizeOptions?: Record<string, unknown>;
    /**
     * Transform rendered HTML before sanitization, for example to rewrite
     * unsupported embedded elements into safe link placeholders.
     */
    transformHtml?: (html: string) => string;
    /** Custom heading slugifier; defaults to the built-in Unicode-aware slugify. */
    slugify?: (text: string) => string;
    /**
     * Show built-in offline image placeholders with retry on load failure.
     * Set to false when the host renders its own failure placeholder (for
     * example print/PDF output). Defaults to true.
     */
    imagePlaceholder?: boolean;
    onCopy?: (text: string, info: CopyInfo) => void | Promise<void>;
    onLinkClick?: (href: string, info: LinkClickInfo, event: MouseEvent) => boolean | void;
    onRender?: (result: RenderResult) => void;
    /** Called whenever `find()`, `findNext()` or `clearFind()` updates matches. */
    onFind?: (result: FindResult) => void;
    /**
     * Called on document selection changes inside the content element. Pass
     * `undefined` to avoid attaching the listener. Selections inside elements
     * marked `data-reader-ui` or `data-reader-selection-ignore` are ignored.
     */
    onSelectionChange?: (selection: ReaderSelection | null) => void;
}
export interface RenderTOCNavigateOptions {
    /** Scroll the target heading into view when a TOC link is clicked. */
    scroll?: boolean;
}
