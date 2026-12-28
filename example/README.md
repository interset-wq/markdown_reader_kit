# markdown-reader-kit external consumer example

This standalone project depends only on the published `markdown-reader-kit@0.4.0`
package from npm (no path or Git dependency). It proves that an unrelated
strict-CSP consumer can install the package, use its committed `dist/` assets,
local KaTeX fonts, Mermaid runtime, TypeScript declarations and license/notice
files.

```sh
npm install
npm test
```

For a browser demo, copy `node_modules/markdown-reader-kit/dist/*` into
`./vendor/` (including `fonts/` and `assets/mermaid.min.js`), then serve this
directory over HTTP and open `index.html`. The page's CSP allows only same-origin
scripts, styles and fonts with `connect-src 'none'`.
