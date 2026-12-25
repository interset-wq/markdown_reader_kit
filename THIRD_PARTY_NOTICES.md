# Third-Party Licenses and Attribution

`markdown-reader-kit` itself is released under the [MIT License](LICENSE).
This file inventories the third-party components bundled in the committed
`dist/` artifacts or used to build and test the package.

> Update this file whenever `package.json`, `package-lock.json` or
> `assets/reader`-style vendor inputs change. License texts for the direct
> runtime packages are copied into `dist/licenses/` by `npm run build`.

## 1. Direct runtime dependencies (bundled in `dist/markdown-reader*.js`)

| Package | Version | License | Purpose / distribution |
| --- | --- | --- | --- |
| [`markdown-it`](https://github.com/markdown-it/markdown-it) | 15.2.1 | MIT | Markdown/GFM parser, bundled in JS |
| [`markdown-it-footnote`](https://github.com/markdown-it/markdown-it-footnote) | 4.1.0 | MIT | Footnote plugin, bundled in JS |
| [`DOMPurify`](https://github.com/cure53/DOMPurify) | 3.5.2 | MPL-2.0 OR Apache-2.0 | HTML/SVG sanitization, bundled in JS. Distributed under the Apache-2.0 option; both license texts are in `dist/licenses/`. |
| [`highlight.js`](https://github.com/highlightjs/highlight.js) | 11.13.0 | BSD-3-Clause | Fenced code syntax highlighting (common languages + extra grammars), bundled in JS |
| [`KaTeX`](https://github.com/KaTeX/KaTeX) | 0.19.1 | MIT | Math rendering (JS bundled; CSS and woff2 fonts copied to `dist/`), `contrib/auto-render` |
| [`mermaid`](https://github.com/mermaid-js/mermaid) | 13.0.0 | MIT | Optional lazy diagram runtime, copied unmodified to `dist/assets/mermaid.min.js` |

## 2. Transitive runtime dependencies

These packages are installed by the production dependencies. Packages marked
"bundled" are included in the esbuild output; `commander` is a Node CLI
dependency of KaTeX and is not shipped in `dist/`.

| Package | Version | License | Distribution |
| --- | --- | --- | --- |
| `@mermaid-js/core` and 35 `@mermaid-js/diagram-*` / `mermaid-base` / `shared` packages | 13.0.0 | MIT | Bundled inside upstream `mermaid.min.js` |
| `@types/trusted-types` | 2.0.7 | MIT | Type definitions only, not shipped |
| `argparse` | 3.0.5 | PSF-2.0 | Bundled via markdown-it |
| `commander` | 15.1.0 | MIT | KaTeX CLI dependency, not shipped |
| `entities` | 8.1.0 | BSD-2-Clause | Bundled via markdown-it |
| `linkify-it` | 6.1.2 | MIT | Bundled via markdown-it |
| `mdurl` | 2.1.0 | MIT | Bundled via markdown-it |
| `punycode.js` | 2.3.1 | MIT | Bundled via markdown-it / linkify-it |
| `uc.micro` | 3.0.0 | MIT | Bundled via linkify-it |

### Upstream Mermaid bundle notices

`dist/assets/mermaid.min.js` is copied unmodified from `mermaid@13.0.0`. Its
header embeds third-party notices for code bundled into the Mermaid CDN build,
including:

- `d3-sankey`, `d3-array`, `d3-shape`, `d3-hierarchy`, `d3-format`
  (BSD-3-Clause, Mike Bostock and contributors)
- `venn.js`
- `fmin`
- `@braintree/sanitize-url`
- `mermaid-ascii`
- `@mermaid-js/core`

The complete notices text is preserved at the top of
`dist/assets/mermaid.min.js` and copied to
`dist/licenses/mermaid.THIRD_PARTY_NOTICES.txt`.

## 3. Local assets copied to `dist/`

| Asset | Source | License | Notes |
| --- | --- | --- | --- |
| `dist/markdown-reader.css` | This project + KaTeX 0.19.1 CSS | MIT | KaTeX CSS appended with local `url(fonts/...)` woff2 references; highlight.js theme is an original CSS variable palette |
| `dist/fonts/KaTeX_*.woff2` (20 files) | KaTeX 0.19.1 | MIT | Local math fonts; no `.woff`/`.ttf` fallbacks or remote font URLs |
| `dist/assets/mermaid.min.js` | mermaid 13.0.0 | MIT + bundled third-party notices | Lazy-loaded same-origin script |
| `dist/licenses/*` | Upstream packages | See table | License texts copied by the build script |

## 4. Development-only tooling (not distributed)

| Package | Version | License | Purpose |
| --- | --- | --- | --- |
| [`esbuild`](https://github.com/evanw/esbuild) | 0.28.2 | MIT | JS/CSS bundling |
| [`typescript`](https://github.com/microsoft/TypeScript) | 7.1.2 | Apache-2.0 | Type checking and declaration emit |
| [`vitest`](https://github.com/vitest-dev/vitest) | 5.1.2 | MIT | Test runner |
| [`jsdom`](https://github.com/jsdom/jsdom) | 29.1.1 | MIT | Browser DOM test environment and smoke harness |
| [`@types/node`](https://github.com/DefinitelyTyped/DefinitelyTyped) | 26.6.12 | MIT | Node type definitions |
| [`@types/jsdom`](https://github.com/DefinitelyTyped/DefinitelyTyped) | 30.0.0 | MIT | jsdom type definitions |

The complete resolved list of development and optional transitive dependencies
(including platform-specific esbuild/rolldown/TypeScript binaries) is recorded
in `package-lock.json`. None of the development-only packages are included in
`dist/`.
