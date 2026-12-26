# Changelog

All notable changes to `markdown-reader-kit` are documented in this file.
Format follows Keep a Changelog; versions use semantic versioning.

## Unreleased

### Added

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
