import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
);
const version = pkg.version;
const dist = path.join(root, 'dist');
const nodeModules = path.join(root, 'node_modules');

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function logFile(file) {
  const relative = path.relative(root, file);
  console.log(`  ${relative.padEnd(38)} ${formatSize(fs.statSync(file).size)}`);
}

const banner = `/*! markdown-reader-kit v${version} | MIT License | offline Markdown reader runtime */`;

async function buildJs() {
  const common = {
    bundle: true,
    minify: true,
    target: ['es2020'],
    sourcemap: false,
    legalComments: 'eof',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'warning',
  };

  await build({
    ...common,
    entryPoints: [path.join(root, 'src/browser.ts')],
    outfile: path.join(dist, 'markdown-reader.js'),
    format: 'iife',
    banner: { js: banner },
  });

  await build({
    ...common,
    entryPoints: [path.join(root, 'src/index.ts')],
    outfile: path.join(dist, 'markdown-reader.esm.js'),
    format: 'esm',
    banner: { js: banner },
  });
}

function buildCss() {
  const katexCssPath = path.join(nodeModules, 'katex/dist/katex.min.css');
  const katexCssRaw = fs.readFileSync(katexCssPath, 'utf8');
  const katexCss = katexCssRaw
    .replace(/,url\(fonts\/[^)]+\) format\("woff"\)/g, '')
    .replace(/,url\(fonts\/[^)]+\) format\("truetype"\)/g, '');
  const fontNames = new Set();
  for (const match of katexCss.matchAll(/url\(fonts\/([^)]+\.woff2)\)/g)) {
    fontNames.add(match[1]);
  }
  if (fontNames.size === 0) {
    throw new Error('Could not find KaTeX woff2 font references');
  }
  const fontsDir = path.join(dist, 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });
  for (const fontName of fontNames) {
    const from = path.join(nodeModules, 'katex/dist/fonts', fontName);
    const to = path.join(fontsDir, fontName);
    if (!fs.existsSync(from)) {
      throw new Error(`Missing KaTeX font: ${fontName}`);
    }
    fs.copyFileSync(from, to);
  }

  const readerCss = fs.readFileSync(
    path.join(root, 'src/styles/reader.css'),
    'utf8',
  );
  const out =
    `/*! markdown-reader-kit v${version} CSS | MIT License\n` +
    ` * Includes KaTeX ${JSON.parse(fs.readFileSync(path.join(nodeModules, 'katex/package.json'), 'utf8')).version} CSS (MIT) with local woff2 fonts.\n` +
    ` */\n` +
    katexCss.trim() +
    '\n\n' +
    readerCss;
  const outPath = path.join(dist, 'markdown-reader.css');
  fs.writeFileSync(outPath, out, 'utf8');

  // Guard against accidental remote asset references in the committed CSS.
  const remoteRefs = out.match(/url\(\s*['"]?(?:https?:)?\/\//gi);
  if (remoteRefs) {
    throw new Error(`Remote URL found in built CSS: ${remoteRefs.join(', ')}`);
  }
  return { fontCount: fontNames.size };
}

function copyMermaid() {
  const assetsDir = path.join(dist, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  const mermaidSource = path.join(nodeModules, 'mermaid/dist/mermaid.min.js');
  if (!fs.existsSync(mermaidSource)) {
    throw new Error('Missing mermaid/dist/mermaid.min.js');
  }
  fs.copyFileSync(mermaidSource, path.join(assetsDir, 'mermaid.min.js'));
}

function copyThirdPartyLicenses() {
  const licensesDir = path.join(dist, 'licenses');
  fs.mkdirSync(licensesDir, { recursive: true });
  const packages = [
    'argparse',
    'dompurify',
    'entities',
    'highlight.js',
    'katex',
    'linkify-it',
    'markdown-it',
    'markdown-it-footnote',
    'mdurl',
    'mermaid',
    'punycode.js',
    'uc.micro',
  ];
  let copied = 0;
  for (const name of packages) {
    const packageDir = path.join(nodeModules, name);
    if (!fs.existsSync(packageDir)) continue;
    for (const entry of fs.readdirSync(packageDir)) {
      if (/^(LICENSE|LICENSE-.*|LICENSE\.txt|LICENSE-MIT\.txt|THIRD_PARTY_NOTICES)$/i.test(entry)) {
        const targetName = `${name}.${entry}`;
        fs.copyFileSync(
          path.join(packageDir, entry),
          path.join(licensesDir, targetName),
        );
        copied += 1;
      }
    }
  }
  return copied;
}

async function main() {
  resetDir(dist);
  await buildJs();
  const { fontCount } = buildCss();
  copyMermaid();
  const licenseCount = copyThirdPartyLicenses();

  console.log(`Built markdown-reader-kit v${version}:`);
  for (const file of [
    'dist/markdown-reader.js',
    'dist/markdown-reader.esm.js',
    'dist/markdown-reader.css',
    'dist/assets/mermaid.min.js',
  ]) {
    const full = path.join(root, file);
    if (fs.existsSync(full)) logFile(full);
  }
  console.log(`  copied ${fontCount} KaTeX woff2 fonts -> dist/fonts/`);
  console.log(`  copied ${licenseCount} third-party license files -> dist/licenses/`);
}

await main();
