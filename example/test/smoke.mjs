import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const packageJsonPath = require.resolve('markdown-reader-kit/package.json');
const packageRoot = path.dirname(packageJsonPath);
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

check(pkg.name === 'markdown-reader-kit', `unexpected package ${pkg.name}`);
check(pkg.version === '1.0.0', `expected published 1.0.0, got ${pkg.version}`);

const dist = path.join(packageRoot, 'dist');
for (const relative of [
  'markdown-reader.js',
  'markdown-reader.esm.js',
  'markdown-reader.css',
  'assets/mermaid.min.js',
  'types/index.d.ts',
  'types/find.d.ts',
  'types/selection.d.ts',
]) {
  check(
    fs.existsSync(path.join(dist, relative)),
    `missing dist/${relative}`,
  );
}
const css = fs.readFileSync(path.join(dist, 'markdown-reader.css'), 'utf8');
check(!/url\(\s*['"]?(?:https?:)?\/\//i.test(css), 'CSS references a remote URL');
check(css.includes('@font-face'), 'CSS is missing local KaTeX font faces');
const fonts = new Set(
  Array.from(css.matchAll(/url\(fonts\/([^)]+)\)/g), (match) => match[1]),
);
check(fonts.size >= 15, `expected KaTeX fonts, found ${fonts.size}`);
for (const font of fonts) {
  check(
    fs.existsSync(path.join(dist, 'fonts', font)),
    `missing dist/fonts/${font}`,
  );
}
const licenses = fs.readFileSync(
  path.join(packageRoot, 'THIRD_PARTY_NOTICES.md'),
  'utf8',
);
check(licenses.toLowerCase().includes('dompurify'), 'notices missing DOMPurify');
check(licenses.includes('MPL-2.0'), 'notices missing MPL-2.0 disclosure');
check(fs.existsSync(path.join(packageRoot, 'LICENSE')), 'missing LICENSE');

// Strict-CSP static page wiring.
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check(
  html.includes("default-src 'self'") &&
    html.includes("script-src 'self'") &&
    html.includes("connect-src 'none'") &&
    !html.includes('unsafe-eval'),
  'index.html strict CSP is missing or weakened',
);

const bundle = fs.readFileSync(path.join(dist, 'markdown-reader.js'), 'utf8');
const dom = new JSDOM(
  '<!doctype html><html><body><main id="content"></main></body></html>',
  {
    url: 'https://consumer.test/docs/note.md',
    runScripts: 'dangerously',
  },
);
const win = dom.window;
win.fetch = () => {
  throw new Error('network fetch must not be used');
};
win.XMLHttpRequest = class {
  constructor() {
    throw new Error('XMLHttpRequest must not be used');
  }
};
const script = win.document.createElement('script');
script.textContent = bundle;
win.document.body.appendChild(script);
const api = win.MarkdownReader;
check(!!api, 'window.MarkdownReader missing');
if (api) {
  const content = win.document.getElementById('content');
  const reader = api.createReader({
    content,
    baseUrl: 'https://consumer.test/docs/note.md',
    locale: 'en',
    features: { anchors: false },
    mermaid: {
      loader: () => ({
        initialize() {},
        parse: () => true,
        render: () => ({
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
        }),
      }),
    },
    linkResolver: (raw) => raw,
  });
  const result = await reader.render(
    [
      '# Hello',
      '',
      '> [!TIP]',
      '> Strict CSP content',
      '',
      'Math $a^2+b^2=c^2$ and `const x = 1;`.',
      '',
      '- [x] done',
      '',
      '![offline](missing.png)',
      '',
      '```js',
      'const y = 2;',
      '```',
      '',
      '```mermaid',
      'flowchart LR',
      'A-->B',
      '```',
      '',
      'Search terms here.',
    ].join('\n'),
  );
  check(result.toc.length === 1, 'expected one heading in TOC');
  check(!!content.querySelector('.markdown-alert-tip'), 'alert missing');
  check(!!content.querySelector('.katex'), 'KaTeX output missing');
  check(!!content.querySelector('.code-copy'), 'code copy button missing');
  check(!!content.querySelector('.mermaid-diagram'), 'Mermaid missing');
  const image = content.querySelector('img');
  check(!!image, 'image missing');
  if (image) {
    image.dispatchEvent(new win.Event('error'));
    check(
      !!content.querySelector('.image-offline .image-retry'),
      'offline image placeholder/retry missing',
    );
  }
  reader.find('search');
  check(
    content.querySelectorAll('mark.mdr-find-hit').length === 1,
    'find highlights missing',
  );
  reader.clearFind();
  reader.destroy();
}
dom.window.close();

if (failures.length > 0) {
  console.error('External consumer smoke failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('External consumer smoke passed for markdown-reader-kit', pkg.version);
