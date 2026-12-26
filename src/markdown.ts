import MarkdownIt from 'markdown-it';
import type { MarkdownIt as MarkdownItInstance } from 'markdown-it';
import footnote from 'markdown-it-footnote';
import hljs from 'highlight.js/lib/common';
import dart from 'highlight.js/lib/languages/dart';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import powershell from 'highlight.js/lib/languages/powershell';
import nginx from 'highlight.js/lib/languages/nginx';
import http from 'highlight.js/lib/languages/http';
import groovy from 'highlight.js/lib/languages/groovy';
import cmake from 'highlight.js/lib/languages/cmake';
import protobuf from 'highlight.js/lib/languages/protobuf';
import elixir from 'highlight.js/lib/languages/elixir';
import erlang from 'highlight.js/lib/languages/erlang';
import scala from 'highlight.js/lib/languages/scala';
import haskell from 'highlight.js/lib/languages/haskell';
import julia from 'highlight.js/lib/languages/julia';
import { taskListPlugin } from './plugins/task-list';
import { gfmAlertsPlugin } from './plugins/gfm-alerts';

const EXTRA_LANGUAGES: Array<[string, Parameters<typeof hljs.registerLanguage>[1]]> = [
  ['dart', dart],
  ['dockerfile', dockerfile],
  ['powershell', powershell],
  ['nginx', nginx],
  ['http', http],
  ['groovy', groovy],
  ['cmake', cmake],
  ['protobuf', protobuf],
  ['elixir', elixir],
  ['erlang', erlang],
  ['scala', scala],
  ['haskell', haskell],
  ['julia', julia],
];

let languagesRegistered = false;
function registerLanguages(): void {
  if (languagesRegistered) return;
  languagesRegistered = true;
  for (const [name, grammar] of EXTRA_LANGUAGES) {
    if (!hljs.getLanguage(name)) {
      hljs.registerLanguage(name, grammar);
    }
  }
}

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface MarkdownParserOptions {
  highlight?: boolean;
  linkify?: boolean;
  footnotes?: boolean;
  taskLists?: boolean;
}

export function createMarkdownParser(
  options: MarkdownParserOptions = {},
): MarkdownItInstance {
  registerLanguages();
  const highlightEnabled = options.highlight !== false;
  const linkifyEnabled = options.linkify !== false;
  const footnotesEnabled = options.footnotes !== false;
  const taskListsEnabled = options.taskLists !== false;

  const md = new MarkdownIt({
    html: true,
    linkify: linkifyEnabled,
    typographer: false,
    breaks: false,
    highlight(code: string, lang: string): string {
      const language = String(lang || '')
        .trim()
        .split(/\s+/)[0]!
        .toLowerCase();

      if (language === 'mermaid') {
        return (
          '<pre class="hljs"><code class="hljs language-mermaid">' +
          escapeHtml(code) +
          '</code></pre>'
        );
      }

      if (
        highlightEnabled &&
        language &&
        hljs.getLanguage(language)
      ) {
        try {
          const highlighted = hljs.highlight(code, {
            language,
            ignoreIllegals: true,
          }).value;
          return (
            '<pre class="hljs"><code class="hljs language-' +
            escapeHtml(language) +
            '">' +
            highlighted +
            '</code></pre>'
          );
        } catch {
          // Fall through to plain escaped code.
        }
      }

      return (
        '<pre class="hljs"><code class="hljs' +
        (language ? ' language-' + escapeHtml(language) : '') +
        '">' +
        escapeHtml(code) +
        '</code></pre>'
      );
    },
  });

  md.use(gfmAlertsPlugin);
  if (taskListsEnabled) md.use(taskListPlugin);
  if (footnotesEnabled) md.use(footnote);
  return md;
}

function normalizeTableAlignment(html: string): string {
  // markdown-it emits inline `style="text-align:..."` for GFM column
  // alignment; inline styles are stripped by sanitization, so keep alignment
  // through classes instead.
  return html.replace(
    /<(t[hd])\s+style="text-align:(left|center|right)">/g,
    '<$1 class="align-$2">',
  );
}

export function renderMarkdownToHtml(
  md: MarkdownItInstance,
  markdown: string,
): string {
  return normalizeTableAlignment(md.render(markdown));
}
