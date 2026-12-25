# Changelog

All notable changes to `markdown-reader-kit` are documented in this file.
Format follows Keep a Changelog; versions use semantic versioning.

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
