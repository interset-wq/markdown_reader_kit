#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = process.argv.slice(2);

if (files.length === 0) {
  console.error('Usage: node scripts/smoke.mjs <markdown-file> [...]');
  process.exit(1);
}

const bundlePath = path.join(root, 'dist/markdown-reader.js');
if (!fs.existsSync(bundlePath)) {
  console.error('dist/markdown-reader.js is missing; run npm run build first.');
  process.exit(1);
}
const bundle = fs.readFileSync(bundlePath, 'utf8');

const fakeMermaid = {
  initialize() {},
  parse() {
    return Promise.resolve(true);
  },
  render() {
    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><rect width="120" height="30" rx="4"></rect><text x="8" y="20">smoke</text></svg>',
      bindFunctions() {},
    };
  },
};

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

let failures = 0;

for (const file of files) {
  const absolute = path.resolve(file);
  if (!fs.existsSync(absolute)) {
    console.error(`Missing input file: ${absolute}`);
    failures += 1;
    continue;
  }
  const markdown = fs.readFileSync(absolute, 'utf8');
  const relativeDir = path
    .relative(process.cwd(), path.dirname(absolute))
    .split(path.sep)
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
  const url = `https://smoke.local/${relativeDir ? `${relativeDir}/` : ''}${encodeURIComponent(path.basename(absolute))}`;

  const dom = new JSDOM(
    '<!doctype html><html><body><main id="content"></main></body></html>',
    { url, runScripts: 'dangerously' },
  );
  const problems = [];
  const jsdomErrors = [];
  dom.virtualConsole.on('jsdomError', (error) => {
    jsdomErrors.push(String(error));
  });
  dom.window.fetch = () => {
    throw new Error('network fetch disabled during smoke test');
  };
  dom.window.XMLHttpRequest = class {
    constructor() {
      throw new Error('XMLHttpRequest disabled during smoke test');
    }
  };

  const script = dom.window.document.createElement('script');
  script.textContent = bundle;
  dom.window.document.body.appendChild(script);

  const api = dom.window.MarkdownReader;
  if (!api) {
    console.error('window.MarkdownReader was not exposed by dist bundle');
    failures += 1;
    dom.window.close();
    continue;
  }

  const content = dom.window.document.getElementById('content');
  const externalOrigin = new dom.window.URL(url).origin;
  const reader = api.createReader({
    content,
    baseUrl: url,
    assetBaseUrl: 'https://smoke.local/dist/',
    mermaid: { loader: () => fakeMermaid },
    imageResolver(raw) {
      if (/^https?:/i.test(raw)) {
        try {
          if (new dom.window.URL(raw).origin === externalOrigin) return undefined;
        } catch {
          return null;
        }
        // Simulate an offline reader: block remote images so the placeholder
        // and retry UI render without any network attempt.
        return null;
      }
      return undefined;
    },
  });

  let result;
  try {
    result = await reader.render(markdown);
  } catch (error) {
    console.error(`Render threw for ${absolute}:`, error);
    failures += 1;
    dom.window.close();
    continue;
  }

  if (jsdomErrors.length > 0) {
    problems.push(`jsdom errors: ${jsdomErrors.join('; ')}`);
  }

  const forbidden = content.querySelectorAll(
    'script, style, iframe, object, embed, form',
  );
  if (forbidden.length > 0) {
    problems.push(
      `forbidden elements survived sanitization: ${forbidden.length}`,
    );
  }

  for (const element of Array.from(content.querySelectorAll('*'))) {
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        problems.push(`event handler attribute survived: ${name}`);
      }
      if (
        name === 'style' &&
        !element.closest('.katex, .mermaid-diagram')
      ) {
        problems.push('inline style attribute survived sanitization');
      }
      if (['href', 'src', 'srcset', 'poster', 'xlink:href'].includes(name)) {
        const normalized = attr.value
          .replace(/[\u0000-\u0020\u007f-\u009f]/g, '')
          .toLowerCase();
        if (
          normalized.startsWith('javascript:') ||
          normalized.startsWith('vbscript:') ||
          normalized.startsWith('data:text/html') ||
          normalized.startsWith('data:image/svg+xml')
        ) {
          problems.push(`unsafe URL survived: ${attr.value.slice(0, 80)}`);
        }
      }
    }
  }

  const text = content.textContent || '';
  for (const sentinel of ['\uE000', '\uE100', '\uE101']) {
    if (text.includes(sentinel) || content.innerHTML.includes(sentinel)) {
      problems.push('internal placeholder sentinel leaked into output');
    }
  }

  const taskItems = Array.from(content.querySelectorAll('li.task-list-item'));
  const taskCheckboxes = Array.from(
    content.querySelectorAll('input.task-list-item-checkbox'),
  );
  if (taskItems.length !== taskCheckboxes.length) {
    problems.push(
      `task checkbox count mismatch: ${taskCheckboxes.length} checkboxes for ${taskItems.length} items`,
    );
  }
  if (content.querySelectorAll('.task-list-item-label').length > 0) {
    problems.push('task-list-item-label duplication artifact found');
  }
  for (const item of taskItems) {
    if (item.querySelector('label')) {
      problems.push('task item wrapped in label (labelAfter regression)');
      break;
    }
    if (/^\[[ xX]\]/.test(normalize(item.textContent))) {
      problems.push('task marker remained in rendered item text');
      break;
    }
  }

  const headings = Array.from(
    content.querySelectorAll('h1, h2, h3, h4, h5, h6'),
  ).filter((heading) => !heading.classList.contains('footnotes-title'));
  if (result.toc.length !== headings.length) {
    problems.push(
      `TOC/heading count mismatch: ${result.toc.length} vs ${headings.length}`,
    );
  }
  const mermaidSummary = result.mermaid;
  const mermaidCounts =
    mermaidSummary.rendered +
    mermaidSummary.failed +
    mermaidSummary.tooLarge +
    mermaidSummary.skipped;
  if (mermaidCounts !== mermaidSummary.total) {
    problems.push(
      `mermaid summary does not add up: ${JSON.stringify(mermaidSummary)}`,
    );
  }
  const mermaidNotices = content.querySelectorAll('.mermaid-notice').length;
  if (mermaidSummary.tooLarge > 0 && mermaidNotices === 0) {
    problems.push('oversized Mermaid diagram missing visible notice');
  }

  const summary = {
    file: absolute,
    markdownBytes: markdown.length,
    headings: headings.length,
    toc: result.toc.length,
    tables: content.querySelectorAll('table').length,
    codeBlocks: content.querySelectorAll('pre.hljs > code').length,
    katex: content.querySelectorAll('.katex').length,
    taskItems: taskItems.length,
    taskChecked: taskCheckboxes.filter((box) => box.hasAttribute('checked'))
      .length,
    footnotes: content.querySelectorAll('.footnote-item').length,
    images: content.querySelectorAll('img').length,
    imagePlaceholders: content.querySelectorAll('.image-offline').length,
    mermaid: mermaidSummary,
    mermaidNotices,
    problems,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (problems.length > 0) failures += 1;

  reader.destroy();
  dom.window.close();
}

if (failures > 0) {
  console.error(`Smoke test failed for ${failures} file(s).`);
  process.exit(1);
}
