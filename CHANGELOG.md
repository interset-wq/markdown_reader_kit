# Changelog

All notable changes to `markdown-reader-kit` are documented in this file.
Format follows Keep a Changelog; versions use semantic versioning.

## v1.0.0 (2027-01-01)

### Changed

- Promoted the package to 1.0.0 with no breaking changes since 0.4.0. The
  documented public API, runtime exports, CSS hooks and committed `dist/`
  entry points are now covered by Semantic Versioning; breaking changes require
  a new major release.
- README documents the stability and versioning policy.

## v0.4.0 (2026-12-28)

### Added

- Host integration hooks: `sanitizeOptions` (safe merge over DOMPurify
  defaults via exported `mergeSanitizeConfig`), `transformHtml` before
  sanitization, custom `slugify` for heading IDs/TOC, `imagePlaceholder: false`
  for hosts that render their own image fallback, and `features.codeCopy` to
  disable code-copy wrappers (for print/PDF output).
- SVG `<image href/xlink:href>` URLs now resolve through `imageResolver` and
  media URL validation alongside `<img>`, `<picture>`, video, audio and poster
  sources.

## v0.3.0 (2026-12-28)

### Added

- Built-in in-content search controller: `reader.find(query, options)` with
  whole-word/case-sensitive matching, `<mark class="mdr-find-hit">` highlighting,
  current-match styling, and skipping of code blocks, form controls,
  `[data-reader-find-ignore]` nodes and host UI. `findNext()`, `clearFind()`,
  `getFindResult()` and the `onFind` callback complete the generic find API.
- Selection hooks: `readSelection(content)` / `clearWindowSelection()` exports,
  `reader.getSelection()`, `reader.clearSelection()`,
  `reader.setSelectionChangeHandler()` and the `onSelectionChange` option.
  Host UI can opt out with
  `[data-reader-ui]`/`[data-reader-selection-ignore]`.
- Exported find/selection TypeScript types (`FindOptions`, `FindNextOptions`,
  `FindResult`, `ReaderSelection`).

### Changed

- Find highlights are cleared when `render()` replaces content or `destroy()`
  runs.

## v0.2.2 (2026-12-26)

### Fixed

- Configure npm publish to use GitHub OIDC trusted publishing (remove the
  setup-node token placeholder) so Actions can publish without an npm token.

## v0.2.1 (2026-12-26)

### Fixed

- Fixed the npm publish GitHub Actions workflow to use trusted publishing
  (`--provenance`, no registry-token placeholder) so tagged releases can be
  published automatically.

## v0.2.0 (2026-12-26)

### Added

- `destroy()` on `MarkdownReader` instances cleans up instance-owned runtime
  listeners/state (content click handler, theme media query listener, Mermaid
  renderer state), invalidates pending renders, is idempotent, and makes
  further `render()` calls reject.
- `ReaderOptions.features` toggles for lightweight hosts:
  `math`, `mermaid`, `highlight`, `footnotes`, `taskLists`, `anchors`,
  `sanitize`, and `linkify`. Defaults preserve existing rendering and
  sanitization remains enabled unless `features.sanitize` is explicitly set to
  `false`.
- GFM alert callouts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
  `> [!WARNING]`, `> [!CAUTION]`): case-insensitive, token-stream detection
  that turns matching blockquotes into semantic `.markdown-alert` callouts with
  `role="note"`, localized accessible titles (`alertNote`, `alertTip`,
  `alertImportant`, `alertWarning`, `alertCaution`), nested Markdown content
  and light/dark styling in `dist/markdown-reader.css`. Unknown, malformed or
  inline marker lines remain ordinary blockquotes and all callout content is
  still sanitized by DOMPurify.
- README now documents npm installation (`npm install markdown-reader-kit`)
  and removes the stale “not yet published” notice and alert limitation.

### Changed

- README motivation/examples were rewritten to be generic for Markdown/WebView
  host apps, removing project-specific inaccessible references.
- README installation now prefers the published npm package (`npm install markdown-reader-kit`) and keeps Git/local `dist/` copy as alternatives.

## v0.1.0 (2026-12-25)

### Added

- Offline browser bundle (`dist/markdown-reader.js`, `window.MarkdownReader`),
  ESM bundle (`dist/markdown-reader.esm.js`), CSS and local KaTeX fonts.
- GFM tables, strikethrough, linkify, footnotes, heading anchors and TOC.
- Multi-line-safe task lists with hanging checkboxes (no `labelAfter`
  duplication), custom task-list plugin.
- KaTeX math with pre-parse math protection (backslash escapes, pipes in
  tables, inline/display bracket and dollar delimiters).
- highlight.js fenced code highlighting, language badges and copy hook.
- Lazy/on-demand local Mermaid with source-size guards (20,000 chars / 500
  lines by default), visible fallback notices and sanitized SVG output.
- DOMPurify sanitization for raw HTML and Mermaid SVG, URL validation after
  custom link/image resolvers.
- Configurable base URL, asset base URL, image/link resolvers, offline image
  placeholder with retry UI, theme switching and English/Chinese labels with
  overrides.
- Strict-CSP demo verified with real local Mermaid loading in headless Chrome.
- Vitest + jsdom test suite, committed-bundle smoke tests, and a reusable
  Markdown smoke harness (`npm run smoke -- <file>`).
