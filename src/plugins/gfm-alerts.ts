import type { MarkdownIt as MarkdownItInstance, Token } from 'markdown-it';
import type { AlertType } from '../alerts';

// GitHub-style alert marker: the first line of a blockquote must consist of
// the exact marker (case-insensitive) and optional trailing whitespace. Any
// trailing inline content or unknown tag leaves the blockquote untouched.
const ALERT_MARKER =
  /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/i;

function attrSet(token: Token, name: string, value: string): void {
  const index = token.attrIndex(name);
  if (index < 0) {
    token.attrPush([name, value]);
  } else if (name === 'class') {
    const existing = String(token.attrs?.[index]?.[1] ?? '');
    const parts = existing.split(/\s+/).filter(Boolean);
    if (!parts.includes(value)) parts.push(value);
    token.attrs![index] = [name, parts.join(' ')];
  } else {
    token.attrs![index] = [name, value];
  }
}

/**
 * GFM alert callouts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
 * `> [!WARNING]`, `> [!CAUTION]`) implemented on markdown-it's token stream.
 *
 * The rule runs before inline parsing so the marker line is removed from the
 * raw inline source before emphasis, links and other inline syntax are parsed.
 * The outer blockquote tokens become a `div.markdown-alert` wrapper, preserving
 * nested block Markdown (lists, code blocks, nested quotes/alerts) unchanged.
 */
export function gfmAlertsPlugin(md: MarkdownItInstance): void {
  md.core.ruler.before('inline', 'markdown-reader-gfm-alerts', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const open = tokens[i];
      if (!open || open.type !== 'blockquote_open') continue;

      const paragraphOpen = tokens[i + 1];
      const inline = tokens[i + 2];
      const paragraphClose = tokens[i + 3];
      if (
        !paragraphOpen ||
        paragraphOpen.type !== 'paragraph_open' ||
        !inline ||
        inline.type !== 'inline' ||
        !paragraphClose ||
        paragraphClose.type !== 'paragraph_close'
      ) {
        continue;
      }
      if (
        paragraphOpen.level !== open.level + 1 ||
        paragraphClose.level !== open.level + 1
      ) {
        continue;
      }

      const marker = inline.content.match(ALERT_MARKER);
      if (!marker) continue;

      const type = marker[1]!.toLowerCase() as AlertType;
      let closeIndex = -1;
      for (let j = i + 1; j < tokens.length; j++) {
        const candidate = tokens[j];
        if (
          candidate &&
          candidate.type === 'blockquote_close' &&
          candidate.level === open.level
        ) {
          closeIndex = j;
          break;
        }
      }
      if (closeIndex < 0) continue;

      open.tag = 'div';
      attrSet(open, 'class', `markdown-alert markdown-alert-${type}`);
      attrSet(open, 'role', 'note');

      const close = tokens[closeIndex]!;
      close.tag = 'div';

      const remainder = inline.content.slice(marker[0].length);
      if (remainder.trim() === '') {
        // Marker-only blockquote: drop the now-empty paragraph, keeping the
        // semantic alert wrapper for the generated title.
        tokens.splice(i + 1, 3);
      } else {
        inline.content = remainder;
      }
    }
  });
}
