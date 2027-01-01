# markdown-reader-kit

A self-contained, MIT-licensed **offline Markdown/GFM reader runtime** for
embedded WebViews and browsers. It bundles the stack an offline reader usually
has to assemble by hand: Markdown/GFM, task lists, footnotes, heading anchors
and TOC, syntax highlighting, KaTeX math, lazy Mermaid diagrams, DOMPurify
sanitization, local fonts, configurable URL/image resolvers, offline image
placeholders and localized labels.

Everything needed at runtime is in the committed [`dist/`](dist/) directory.
There are **no CDN references, no runtime network fetches, no `eval` or
`new Function`**, and the browser bundle works under a strict CSP.
It pairs naturally with
[`webview_content_kit`](https://github.com/interset-wq/webview_content_kit):
`webview_content_kit` serves the local assets and provides the Dart/JS bridge;
`markdown-reader-kit` is the reusable Markdown rendering layer on the page.

---

## Why this exists

Building a mobile offline reader on top of a WebView means wiring together
Markdown/GFM parsing, anchors/footnotes/task lists, DOMPurify, syntax
highlighting, KaTeX, Mermaid, strict CSP, offline behavior, and no-device
tests. A typical offline reader host app has to solve, and keep retesting,
issues like these:

- a multi-line checklist duplication bug caused by a task-list plugin
  `labelAfter` mode;
- Mermaid size guards, lazy loading, and visible source fallbacks;
- rewriting remote/relative images through a local proxy and showing a
  retryable offline placeholder;
- sanitizing raw HTML and Mermaid SVG without breaking KaTeX/Mermaid styles;
- localizing frontend labels and testing rendering in jsdom/CI without a
  device or WebView.

`markdown-reader-kit` extracts that reusable runtime into one tested package
with a documented API and committed browser-ready bundles.

---

## Features

- **GFM**: tables with alignment, strikethrough, task lists, autolinks
  (linkify), footnotes, fenced code, blockquotes, alert callouts and raw HTML.
- **GFM alert callouts**: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
  `> [!WARNING]` and `> [!CAUTION]` render as semantic `.markdown-alert`
  callouts with `role="note"`, localized accessible titles and nested Markdown
  support (lists, code blocks, task lists, links and nested quotes/alerts).
  Markers are case-insensitive and must stand alone on the blockquote's first
  line; unknown or malformed markers remain ordinary blockquotes.
- **Task lists without the `labelAfter` bug**: a custom markdown-it plugin
  removes the `[ ]` / `[x]` marker from the parsed inline token and inserts a
  disabled checkbox at the start of the first paragraph. Multi-line items keep
  their links, emphasis, code spans and soft breaks exactly once; CSS hangs
  the checkbox in the left margin without flexbox column splitting.
- **Heading anchors + TOC**: unique slugged IDs (`-1`, `-2` for duplicates),
  permalink anchors with localized `aria-label`, flat TOC entries and a
  `renderTOC(container)` helper.
- **Footnotes**: localized title, back-reference labels and normal link
  resolution inside footnote bodies.
- **KaTeX math**: `$...$`, `$$...$$`, `\(...\)` and `\[...\]`; math spans are
  protected before markdown-it parses them so TeX escapes, underscores,
  `\,`, `\{` and table pipes (`$|x|$`) survive; code blocks and code spans are
  untouched; rendered after sanitization with `trust: false`.
- **Syntax highlighting**: highlight.js common languages plus Dart,
  Dockerfile, PowerShell, nginx, HTTP, Groovy, CMake, Protobuf, Elixir,
  Erlang, Scala, Haskell and Julia; unknown languages stay escaped plain text.
- **Code blocks**: language badge, copy button with `onCopy` hook and a
  Clipboard API/`execCommand` fallback.
- **Lazy Mermaid**: `assets/mermaid.min.js` is loaded only when a document
  contains a renderable diagram; source-size guards (default **20,000 chars**
  / **500 lines**) skip oversized diagrams with a visible notice and keep the
  source; parse/render/load failures also show visible fallback notices; the
  returned SVG is sanitized before insertion.
- **Security**: DOMPurify strips scripts, style tags, iframes, objects/embeds,
  forms, meta/link/base tags and inline `style`/`srcdoc`/`formaction`/event
  attributes; unsafe URL schemes are removed; raw form inputs are removed;
  resolver results are re-validated so resolvers cannot reintroduce
  `javascript:`, `vbscript:`, `data:` or `file:` URLs.
- **Offline media**: relative links/images resolve against `baseUrl`;
  custom `linkResolver`/`imageResolver` hooks can map remote images to a
  same-origin proxy or mark them unavailable; failed/blocked images show an
  accessible placeholder with alt text and a **Retry** button (with retry
  context passed to the resolver).
- **Configurable UI**: theme (`auto`/`light`/`dark`), English and Simplified
  Chinese built-in labels, per-key label overrides, content element selection.
- **Strict-CSP friendly**: external CSS/JS only, local lazy Mermaid script,
  local KaTeX woff2 fonts, no remote assets in the built CSS, no eval.
- **Tested**: 71 Vitest + jsdom tests, committed-bundle smoke tests, a real
  Markdown smoke harness, and a demo verified in headless Chrome with real
  Mermaid + CSP.

---

## Install / use in a mobile WebView

The package is published on npm as `markdown-reader-kit`.

### Install

```bash
npm install markdown-reader-kit
```

```js
import { createReader, renderMarkdown, RECOMMENDED_CSP } from 'markdown-reader-kit';
import 'markdown-reader-kit/style.css';
```

**Alternatives:**

- Install directly from Git: `npm install github:interset-wq/markdown_reader_kit`
- Copy the committed `dist/` directory into your app’s bundled WebView assets (no build step).

### Copy-friendly layout

Ship these files together in your app’s local WebView content directory (for
example `assets/reader/`):

```text
dist/
  markdown-reader.js          # IIFE browser global -> window.MarkdownReader
  markdown-reader.esm.js      # ESM build
  markdown-reader.css         # reader styles + KaTeX CSS + local font refs
  fonts/KaTeX_*.woff2         # local math fonts (20 files)
  assets/mermaid.min.js       # lazy local Mermaid (2.5 MB, only loaded on demand)
  licenses/                   # third-party license texts
  types/                      # TypeScript declarations
```

```js
import { createReader, renderMarkdown, RECOMMENDED_CSP } from 'markdown-reader-kit';
import 'markdown-reader-kit/style.css';
```

### Browser global + strict CSP page

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
  <link rel="stylesheet" href="dist/markdown-reader.css">
</head>
<body>
  <div id="toc"></div>
  <main id="content" class="markdown-body" aria-busy="true"></main>

  <script src="dist/markdown-reader.js"></script>
  <script src="app.js"></script>
</body>
</html>
```

```js
// app.js (external script: no inline JS, no inline event handlers)
const reader = window.MarkdownReader.createReader({
  content: '#content',
  theme: 'auto',
  baseUrl: new URL('docs/note.md', location.href).href,
  assetBaseUrl: new URL('dist/', location.href).href,
});

const result = await reader.render(markdownText);
reader.renderTOC('#toc');
// result: { html, toc: [{ level, text, id }], mermaid: { total, rendered, failed, tooLarge, skipped } }
```

`assetBaseUrl` tells the lazy Mermaid loader where `assets/mermaid.min.js`
lives. For the browser global it defaults to the directory of the loaded
`markdown-reader.js`; for ESM imports set it explicitly (defaults to the
document base directory).

### External consumer example

`example/` is a standalone strict-CSP consumer that installs only the published
npm release (`npm ci && npm test`); CI verifies its assets, layout, offline
rendering, find highlights and notices.

### Pairing with `webview_content_kit`

`webview_content_kit` provides the token-guarded loopback server, CSP headers
and versioned bridge; `markdown-reader-kit` renders the Markdown on the page.

**Dart host (Flutter)** — serve your page + `dist/` and accept bridge calls:

```dart
final server = await OfflineContentServer.start(
  source: DirectoryContentSource('/path/to/reader-site'), // contains index.html, app.js, dist/
  contentSecurityPolicy: ContentSecurityPolicy.offlineDefault(),
);
final uri = server.documentUri(path: 'index.html');
```

**Page** — attach the bridge and map images/links through same-origin hooks:

```js
const kit = WebViewContentKit.attach({
  channelName: 'WebViewContentKit',
  receiveName: '__webviewContentKitReceive',
  capabilities: ['events'],
});

const reader = window.MarkdownReader.createReader({
  content: '#content',
  baseUrl: new URL('notes/note.md', location.href).href,
  assetBaseUrl: new URL('dist/', location.href).href,

  // Relative paths resolve against baseUrl. Remote images go through the
  // host's same-origin cache/proxy route (`/img?url=...`), which returns a
  // cached image when offline or 502 when unavailable (-> placeholder/retry).
  imageResolver(raw, { baseUrl }) {
    if (!/^https?:\/\//i.test(raw)) return undefined; // default baseUrl resolution
    const absolute = new URL(raw, baseUrl).href;
    if (new URL(absolute).origin === location.origin) return absolute;
    return { src: new URL(`img?url=${encodeURIComponent(absolute)}`, baseUrl).href };
  },

  // Optional: map relative Markdown links to app routes; return undefined to
  // keep the default baseUrl resolution, or null to disable a link target.
  linkResolver(href) {
    if (href.startsWith('#')) return href;
    if (href.startsWith('../')) return { href: `#/doc/${href.replace('../', '')}` };
    return undefined;
  },

  // Defaults: lazy local asset, 20,000 chars / 500 lines source guards.
  mermaid: { maxSourceChars: 20000, maxSourceLines: 500 },

  onCopy(text) {
    return kit.call('host.copyText', { text });
  },
  onLinkClick(href, info) {
    if (info.external) {
      kit.call('host.openUrl', { href });
      return true; // prevent default WebView navigation
    }
    return undefined;
  },
});

const note = await (await fetch('api/note?path=README.md')).json();
await reader.render(note.markdown);
```

Notes:

- `webview_content_kit`’s default offline CSP uses `connect-src 'self'` so
  the page can fetch `api/note`; the runtime itself needs no `connect-src`.
  If your app does not fetch, use `connect-src 'none'`.
- **Offline images**: returning `null`, `false` or `{ unavailable: true }` from
  `imageResolver` shows the placeholder immediately **without leaving an active
  `src`** in the DOM. A proxy route that returns 502 triggers the image `error`
  handler and the same placeholder. Clicking **Retry** calls `imageResolver`
  again with `{ retry: true, attempt: 1, raw, baseUrl, kind: 'image', element }`
  so your proxy can add `refresh=1`/cache-busting parameters. Without a custom
  resolver, retry appends `_reader_retry=<attempt>` to the URL.
- Resolver output is validated: unsafe schemes are rejected after resolution;
  link hooks may return custom app schemes such as `myapp://...`, but
  `javascript:`, `vbscript:`, `data:` (except raster `data:image/...;base64`
  for images), `file:` and link `blob:` are never inserted; `blob:` remains
  available for images.

### Demo

```bash
python3 -m http.server 8000
# open http://127.0.0.1:8000/demo/
```

The demo loads only local files (`demo/sample.js` embeds the sample
Markdown), uses the recommended CSP as a meta tag, lazy-loads the real local
Mermaid bundle and renders KaTeX with local fonts. Serve it over HTTP rather
than `file://` so relative assets and CSP behave like a WebView.

---

## API

### Entry points

| Entry | Use |
| --- | --- |
| `dist/markdown-reader.js` | Classic `<script>`; exposes `window.MarkdownReader` |
| `dist/markdown-reader.esm.js` | `import ... from 'markdown-reader-kit'` (named + default namespace export) |
| `dist/markdown-reader.css` | Reader styles, scoped highlight palette, bundled KaTeX CSS/fonts |
| `dist/assets/mermaid.min.js` | Lazy local Mermaid runtime copied from `mermaid@13.0.0` |
| `MarkdownReader` global | `createReader`, `renderMarkdown`, `MarkdownReader` class, `renderTOC` helpers, `RECOMMENDED_CSP`, labels, utilities, `VERSION` |

### `createReader(options)` / `new MarkdownReader(options)`

Returns a reader bound to a content element. `render()` is async because
Mermaid rendering is awaited (or resolves immediately when no diagram exists).

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | `Element \| string \| null` | `#content`, then `body` | Element or selector receiving rendered HTML. |
| `theme` | `'auto' \| 'light' \| 'dark'` | `'auto'` | Sets `data-theme` and `color-scheme` on `<html>`; `auto` follows `prefers-color-scheme`. |
| `locale` | `string` | `'en'` | Built-in labels: `en`, `zh-CN` (any `zh*` maps to Chinese). |
| `labels` | `Partial<ReaderLabels>` | — | Per-key overrides; supports `{placeholder}` formatting. |
| `baseUrl` | `string` | `document.baseURI` | Base URL for resolving relative links/images. |
| `assetBaseUrl` | `string` | script directory or document base directory | Base for `assets/mermaid.min.js`; resolve relative to `document.baseURI`. |
| `imageResolver` | `(raw, ctx) => result` | default `baseUrl` resolution | Maps/rewrites/blocks images; see below. |
| `linkResolver` | `(raw, ctx) => result` | default `baseUrl` resolution | Maps/rewrites/blocks links; hash-only links bypass it. |
| `mermaid` | `boolean \| MermaidOptions` | enabled | `{ enabled, lazy, maxSourceChars, maxSourceLines, scriptUrl, loader }`. `false` disables entirely. `lazy` defaults `true`; `false` preloads on construction. `scriptUrl` is resolved against `assetBaseUrl`. `loader` overrides script injection (useful for bundlers/tests). |
| `math` | `boolean \| MathOptions` | enabled | `{ enabled, throwOnError, strict, trust, delimiters }`. Defaults: `throwOnError: false`, `strict: 'ignore'`, `trust: false`, delimiters `$$`, `\[`, `\(`, `$`. |
| `highlight` | `boolean \| { enabled }` | enabled | Toggle highlight.js; code blocks remain styled/escaped. |
| `features` | `ReaderFeatures` | all enabled | Lightweight host toggles: `{ math, mermaid, highlight, footnotes, taskLists, anchors, sanitize, linkify, codeCopy }`. Omitted/`true` values keep the default behavior. Set a feature to `false` to skip that work. `sanitize` defaults to `true`; disabling it removes built-in DOMPurify sanitization and should only be used for already-trusted HTML. |
| `sanitizeOptions` | `Record<string, unknown>` | — | Extra DOMPurify configuration merged over `HTML_SANITIZE_CONFIG`: arrays append (deduplicated), plain objects merge one level deep, other values replace defaults. Use for host-specific attributes/URI schemes, not to weaken script protections. |
| `transformHtml` | `(html) => string` | none | Runs between Markdown rendering and sanitization; useful for replacing unsupported elements such as `<iframe>` with safe host placeholders. Exceptions are ignored. |
| `slugify` | `(text) => string` | Unicode-aware built-in | Custom heading slugifier; heading IDs and `RenderResult.toc` use it. |
| `imagePlaceholder` | `boolean` | `true` | Show built-in offline image placeholders with retry on failure. Set `false` when the host renders its own failure placeholder (for example print/PDF output). |
| `onCopy` | `(text, info) => void \| Promise` | Clipboard API fallback | `info = { language, kind: 'code' \| 'mermaid' }`. Recommended in WebViews. |
| `onLinkClick` | `(href, info, event) => boolean \| void` | none | Called for non-hash links after resolution; return `true` to prevent default navigation. `info = { href, external }` (`external` compares origin with `baseUrl`). |
| `onRender` | `(result) => void` | none | Called after DOM + Mermaid settle. Exceptions are ignored. |
| `onFind` | `(result) => void` | none | Called when `find()`, `findNext()` or `clearFind()` changes matches. `result = { query, total, index }` (1-based current match). |
| `onSelectionChange` | `(selection \| null) => void` | none | Called on document `selectionchange` for non-collapsed selections inside the content element. Selections inside `[data-reader-ui]` or `[data-reader-selection-ignore]` elements are ignored. Exceptions are ignored. |

### Reader methods

| Method | Description |
| --- | --- |
| `await render(markdown)` | Renders Markdown into the content element and resolves with `{ html, toc, mermaid }` after Mermaid finishes or falls back. Concurrent calls are sequenced; stale async results are discarded. |
| `setTheme(theme)` | Updates theme immediately; re-renders existing Mermaid diagrams best-effort when idle. |
| `getTheme()` / `getEffectiveTheme()` | Configured theme / resolved `'light' \| 'dark'`. |
| `setLabels(partial)` | Merges label overrides; affects subsequent renders and `renderTOC`. |
| `setLocale(locale, labels?)` | Resets labels to a built-in locale with optional overrides. |
| `getLabels()` | Returns a copy of the active labels. |
| `setBaseUrl(url?)` | Changes the base URL for subsequent renders. |
| `getTOC()` | Copy of the last TOC (`[{ level, text, id }]`). |
| `getLastResult()` | Last `RenderResult` or `null`. |
| `renderTOC(container, toc?)` | Renders a `<nav class="reader-toc">` with title and links into an element/selector (replaces its children) and returns the `nav`. |
| `find(query, options?)` | Highlights text matches with `<mark class="mdr-find-hit">` and focuses the first match. Options: `{ wholeWord, caseSensitive, scroll }` (defaults `wholeWord: false`, `caseSensitive: false`, `scroll: true`). Skips code blocks, form controls and `[data-reader-find-ignore]` nodes. Returns `{ query, total, index }`. |
| `findNext(direction?, options?)` | Moves to the next (`1`, default) or previous (`-1`) match. Options: `{ wrap, scroll }` (default both `true`). Returns `{ query, total, index }`. |
| `clearFind()` | Removes all find highlights and restores the original text nodes. Returns `{ query: '', total: 0, index: 0 }`. |
| `getFindResult()` | Copy of the last find result. |
| `getSelection()` | Returns the active non-collapsed selection inside the content element (`{ text, range, rect, startElement, endElement, commonAncestor }`) or `null`. |
| `clearSelection()` | Clears the window selection and emits `null` to `onSelectionChange`. |
| `setSelectionChangeHandler(handler \| null)` | Replaces or detaches the selection-change handler. `onSelectionChange` installs the initial handler. |
| `destroy()` | Removes instance-owned listeners (content click handler, theme media query listener, selection listener, find controller), clears Mermaid runtime state, invalidates pending renders, and makes future `render()` calls reject. Safe to call multiple times; it does not remove already-rendered DOM content. |

### One-shot helper

```js
const result = await MarkdownReader.renderMarkdown(markdown, {
  content: '#content',
  baseUrl: 'https://example.com/docs/note.md',
  mermaid: false,
});
```

Creates a reader, renders, and destroys it. Returns the same `RenderResult`.
`reader.destroy()` does not remove rendered DOM content.

### `RenderResult`

```ts
interface RenderResult {
  html: string;                 // final content HTML snapshot
  toc: Array<{ level: number; text: string; id: string }>;
  mermaid: {
    total: number;
    rendered: number;
    failed: number;             // attempted but parse/render/load failed
    tooLarge: number;           // skipped by maxSourceChars/maxSourceLines
    skipped: number;            // disabled/stale/detached blocks
  };
}
```

### Resolver contracts

```ts
interface ResolveContext {
  raw: string;          // original attribute value
  baseUrl: string;      // resolved base URL
  kind: 'link' | 'image';
  retry: boolean;       // true when called from the image Retry button
  attempt: number;      // 0 initially; increments on retries
  element?: Element | null;
}
```

**`imageResolver(raw, ctx)`**

| Return | Result |
| --- | --- |
| `string` / `{ src }` | Use the URL after safety validation. Unsafe URL -> placeholder. |
| `{ unavailable: true }`, `null`, `false`, `{ src: null }` | Show offline placeholder/retry immediately; no `src` is inserted. |
| `undefined` | Default resolution against `baseUrl` (on retry, default URL gets `_reader_retry=<attempt>`). |
| Throws | Treated as unavailable (placeholder). |

**`linkResolver(raw, ctx)`**

| Return | Result |
| --- | --- |
| `string` / `{ href }` | Use the URL after safety validation. Unsafe -> remove `href` + `reader-link-unsafe`. |
| `null`, `false`, `{ href: null }` | Remove `href` + `reader-link-unavailable`. |
| `undefined` | Default resolution against `baseUrl`. |
| Throws | Remove `href`. |

- Hash-only `#...` links (footnotes, heading anchors) bypass `linkResolver`.
- Relative images/links resolve with `new URL(raw, baseUrl)`: e.g. with
  `baseUrl = https://example.com/docs/note.md`, `assets/a.png` ->
  `https://example.com/docs/assets/a.png` and `/root` ->
  `https://example.com/root`.
- Image placeholders insert
  `<span class="image-offline" role="group" aria-label="...">` after the
  hidden `<img>`, with a localized label (using `alt` when present) and a
  `button.image-retry`. On `load`, the placeholder is removed and the image
  restored. On retry failure the label becomes “Still could not load…”, and
  the button is re-enabled.
- Images are staged in an inert `<template>` fragment before attachment, so
  blocked/unavailable images never get an active source or start a request.

### Labels

All user-facing strings live in `ReaderLabels`; override any key through
`labels` or `setLabels`. Built-ins: `enLabels` and `zhCNLabels` (also
`labelsForLocale(locale)`, `resolveLabels(locale, overrides)`).

Keys: `tocLabel`, `tocTitle`, `headingAnchorLabel` (`{title}`),
`footnoteLabel`, `footnoteBackLabel` (`{n}`), `alertNote`, `alertTip`,
`alertImportant`, `alertWarning`, `alertCaution`, `copy`, `copied`, `copyCode`,
`copySource`, `copyMermaidSource`, `mermaidDiagram`, `mermaidRendering`,
`mermaidTooLarge` (`{maxChars}`, `{maxLines}`), `mermaidRenderFailed`,
`mermaidLoadFailed`, `mermaidLoadError`, `mermaidNoRender`, `imageUnavailable`,
`imageUnavailableNamed` (`{alt}`), `imageUnavailableHint`,
`imageLoadFailedTitle`, `retry`, `retrying`, `reloading`, `imageStillFailed`,
`renderFailed`.

```js
const reader = MarkdownReader.createReader({
  content: '#content',
  locale: 'en',
  labels: {
    footnoteLabel: 'Notes',
    mermaidTooLarge: 'Diagram too large ({maxChars} chars / {maxLines} lines)',
    imageUnavailableNamed: 'Missing image: {alt}',
  },
});
```

### Other exports

`slugify`, `resolveBaseUrl`, `defaultResolveUrl`, `validateResolvedImageUrl`,
`validateResolvedLinkUrl`, `mermaidSourceTooLarge`, `resolveMermaidOptions`,
`buildTOCElement`, `renderTOCInto`, `sanitizeHtml`, `sanitizeMermaidSvg`,
`createMarkdownParser`, `renderMarkdownToHtml`, `readSelection`,
`clearWindowSelection`, `mergeSanitizeConfig`, `RECOMMENDED_CSP`,
`RECOMMENDED_CSP_REMOTE_MEDIA`, `VERSION`, and all TypeScript types.

---

## CSP and security notes

### Recommended CSP

Use `MarkdownReader.RECOMMENDED_CSP` (or the demo meta tag):

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data:;
media-src 'self';
font-src 'self';
connect-src 'none';
frame-src 'none';
object-src 'none';
base-uri 'none';
form-action 'none'
```

Why each directive is what it is (verified against the real local Mermaid
dynamic-script path and KaTeX in headless Chrome using `demo/index.html`):

- **`script-src 'self'` (no `'unsafe-inline'`, no `'unsafe-eval'`)**: all
  scripts are external local files. Mermaid is loaded on demand by injecting a
  same-origin `<script src="<assetBaseUrl>/assets/mermaid.min.js">`. The built
  main bundles and the Mermaid 13 bundle contain no `eval(` or `new Function(`;
  the demo renders a real Mermaid flowchart SVG under this policy with zero
  CSP violations. If you serve assets from a different origin, add that
  origin (or keep `dist/` same-origin).
- **`style-src 'self' 'unsafe-inline'` (inline styles are genuinely needed)**:
  KaTeX emits inline `style` attributes for vertical metrics/positioning, and
  Mermaid SVG output uses `<style>` elements and inline styles. The CSS file
  itself is external. Raw Markdown HTML `<style>` tags and `style` attributes
  are stripped by DOMPurify; the only `<style>` allowed is inside the
  separately sanitized Mermaid SVG. No inline script or event handler is
  needed.
- **`font-src 'self'`**: KaTeX woff2 fonts are local under `dist/fonts/`,
  referenced by relative URLs in the bundled CSS. `data:` is not required for
  fonts (add it only if your host uses data fonts).
- **`img-src 'self' data:`**: strict offline default. Raster
  `data:image/png|jpeg|gif|webp|bmp|avif;base64` images are allowed; SVG data
  images are rejected and become placeholders. Remote `http(s)` images are
  blocked by CSP -> image error -> offline placeholder/retry. Either use the
  same-origin image proxy resolver (recommended), or use
  `RECOMMENDED_CSP_REMOTE_MEDIA` which adds `https:` to `img-src`/`media-src`.
- **`connect-src 'none'`**: the runtime makes no `fetch`/`XMLHttpRequest`
  calls. If the host page fetches notes from the `webview_content_kit` server,
  use `connect-src 'self'` (as its `offlineDefault()` does).
- **`frame-src`/`object-src`/`base-uri`/`form-action 'none'`**: raw iframes,
  objects/embeds and forms are removed during sanitization; no frames are
  needed.

If you use a CSP header from `webview_content_kit`, its
`ContentSecurityPolicy.offlineDefault()` already has `script-src 'self'`,
`style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `font-src 'self'
data:`, `connect-src 'self'` and no `unsafe-eval`, which is compatible with
this runtime.

### Sanitization and URL policy

- Raw Markdown HTML is sanitized with DOMPurify using the HTML+SVG profiles
  and forbidden tags `style`, `script`, `link`, `meta`, `base`, `form`,
  `object`, `embed`, `iframe`, `frame`, `frameset`, `template`, `noscript`,
  `textarea`, `select`, `option`, `optgroup`, `button`; forbidden attributes
  include `style`, `srcdoc`, `formaction`; all `on*` attributes are removed by
  DOMPurify; `data-*` attributes are disabled.
- Raw form controls are removed after sanitization except disabled task-list
  checkboxes emitted by the task-list plugin (and any forged checkbox is
  forced disabled).
- Dangerous URL schemes in raw HTML are stripped by DOMPurify’s allowlist.
  After link/image resolver hooks run, URLs are validated again; resolver
  results cannot introduce `javascript:`, `vbscript:`, `data:` (links and
  non-raster images), `file:` or link `blob:` URLs. Trusted app-specific
  schemes (for example `myapp://`) are allowed from resolvers.
- Raw HTML `iframe` elements are removed, not converted into link cards.
- Math is rendered after sanitization by KaTeX auto-render with
  `trust: false`, `throwOnError: false`, `strict: 'ignore'`; TeX content is
  HTML-escaped when restored from protection placeholders, so math cannot
  inject markup.
- Mermaid SVG output is sanitized separately with DOMPurify (SVG+HTML
  profiles, restricted `style`/`foreignObject` allowance, scripts/forms/
  embeds forbidden) before insertion. Mermaid runs with
  `securityLevel: 'strict'`, `startOnLoad: false` and
  `suppressErrorRendering: true`; parse is called before render where
  available.
- Never build a CSP with `'unsafe-eval'` for this runtime; none is required.

---

## Supported syntax and limitations

**Supported**

- CommonMark + GFM tables (alignment via classes after sanitization),
  strikethrough, autolinks/linkify, fenced code, blockquotes, lists,
  footnotes, raw HTML (sanitized), task lists with `[ ]`/`[x]`/`[X]`
  including nested, ordered, loose and multi-line items.
- GFM alert callouts: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
  `> [!WARNING]` and `> [!CAUTION]` (case-insensitive, marker alone on the
  first blockquote line). They render as accessible `.markdown-alert` callouts
  with localized titles (`alertNote`, `alertTip`, `alertImportant`,
  `alertWarning`, `alertCaution` labels, overridable like other labels),
  nested block/inline Markdown and nested alerts. Unknown tags, malformed
  markers and markers followed by inline text on the same line remain normal
  blockquotes.
- Math: `$...$`, `$$...$$`, `\(...\)`, `\[...\]`; inline/display/table math;
  code spans/fences untouched. `$$`/`\[` display math may span lines.
- Heading anchors and flat TOC; duplicate IDs get `-1`, `-2`; Unicode/CJK
  headings supported (`slugify` uses Unicode letters/numbers).
- Mermaid fenced blocks (`language-mermaid`) with lazy loading, guards and
  fallbacks; theme switch triggers best-effort re-render.
- Localized labels with `{placeholder}` interpolation.

**Limitations / non-goals**

- Not a full Markdown editor, search index, annotation layer, book/chapter
  router, or content server; those belong to the host app or companion layers
  such as `webview_content_kit`.
- Raw HTML `<style>`/`style` attributes and iframes are stripped rather than
  preserved/degraded.
- Remote images are not automatically proxied or cached; use `imageResolver`
  or the remote-media CSP variant. `<img srcset>` entries are resolved via
  the image resolver, but retry re-resolves only the main `src`.
- Mermaid's 2.5 MB upstream bundle targets modern WebViews (ES2020-era).
  Polyfills for `Object.hasOwn`, `structuredClone` and
  `String.prototype.replaceAll` are installed before loading it for older
  WebViews, but very old engines are not guaranteed. Mermaid only supports
  its own supported diagram syntaxes; invalid diagrams fall back to source.
- Inline `$...$` math is matched on a single line and avoids leading/trailing
  spaces; malformed math is left/handled by KaTeX without aborting the
  document.
- Code copy uses `onCopy` if provided, otherwise `navigator.clipboard`, then
  `document.execCommand('copy')`; in a WebView prefer the host bridge
  (`onCopy`) because Clipboard API availability varies.
- Mermaid diagrams require the local script under `assetBaseUrl` to be
  same-origin (or allowed by your CSP `script-src`). `window.mermaid` can be
  provided by the host, or a custom `loader` can be passed.
- TypeScript declarations are emitted under `dist/types/`.

---

## Versioning

Releases follow [Semantic Versioning](https://semver.org/). Starting with
1.0.0, the documented public API, the `window.MarkdownReader` / ESM runtime
exports, CSS class hooks and the committed `dist/` entry points are stable
public contracts: breaking changes require a new major version. Additive
options, hooks and rendering features are minor releases.

## Development and testing

Requires Node `^22.13.0 || ^24.0.0 || >=26.0.0` (pinned to the supported
toolchain of Vitest 5 / jsdom 29; see `engines` and `package-lock.json`).

```bash
npm ci
npm run typecheck     # tsc --noEmit
npm run build         # rebuild dist/ (esbuild + declarations + CSS/fonts/licenses)
npm test              # Vitest + jsdom: 89 tests
npm run smoke -- path/to/file.md   # smoke-render Markdown with dist bundle + jsdom
```

`npm run build` regenerates:

- `dist/markdown-reader.js` (IIFE, `window.MarkdownReader`)
- `dist/markdown-reader.esm.js` (ESM)
- `dist/markdown-reader.css` (KaTeX CSS with woff2-only local font refs + reader CSS)
- `dist/fonts/*.woff2` (20 local KaTeX fonts)
- `dist/assets/mermaid.min.js` (copied from `mermaid@13.0.0`)
- `dist/licenses/*` (third-party license texts)
- `dist/types/*.d.ts` (TypeScript declarations)

Tests cover GFM, alert callouts, the multi-line task-list regression, footnotes/TOC/anchors,
math (including table pipes and TeX escapes), code highlighting/copy, Mermaid
guards/lazy loading/fallback/SVG sanitization, XSS and resolver URL safety,
image resolution/offline placeholder/retry, localization, CSP/offline
assumptions, committed dist assets, the browser global bundle and the ESM
bundle. Fixtures live in `test/fixtures/`. `scripts/smoke.mjs` is a reusable
headless-jsdom smoke harness used on this project’s fixtures and on real-world
including large real-world project documents such as a project's own README and changelog.

---

## License

MIT — see [LICENSE](LICENSE). Third-party components and licenses are
inventoried in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); full license
texts for runtime packages are also copied into `dist/licenses/`.
