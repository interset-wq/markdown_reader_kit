export interface ProtectedMath {
  text: string;
  replacements: string[];
}

const PLACEHOLDER_START = '\uE100';
const PLACEHOLDER_END = '\uE101';
const PLACEHOLDER_RE = /\uE100(\d+)\uE101/g;

function placeholderFor(index: number): string {
  return `${PLACEHOLDER_START}${index}${PLACEHOLDER_END}`;
}

function escapeForHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function findClosingDelimiter(
  source: string,
  from: number,
  closing: string,
): number {
  let index = from;
  while (index < source.length) {
    const found = source.indexOf(closing, index);
    if (found === -1) return -1;
    // Count preceding backslashes: an odd number escapes the delimiter.
    let backslashes = 0;
    for (let i = found - 1; i >= 0 && source[i] === '\\'; i--) {
      backslashes += 1;
    }
    if (backslashes % 2 === 0) return found;
    index = found + closing.length;
  }
  return -1;
}

function findInlineDollar(source: string, from: number): number {
  let index = from;
  while (index < source.length) {
    const ch = source[index]!;
    if (ch === '\n') return -1;
    if (ch === '\\') {
      index += 2;
      continue;
    }
    if (ch === '$') {
      // Avoid treating escaped dollars and `$$` as the inline closing marker.
      if (source[index + 1] === '$') return -1;
      return index;
    }
    index += 1;
  }
  return -1;
}

/**
 * Hide math spans from markdown-it before parsing.
 *
 * markdown-it processes backslash escapes, emphasis and GFM table pipes before
 * KaTeX runs, which corrupts TeX such as `\,`, `\{`, `_` or `$|x|$` in tables.
 * Replacing complete math spans with inert placeholders and restoring them
 * after sanitization preserves the original TeX for KaTeX auto-render.
 * Fenced code blocks and inline code spans are left untouched.
 */
export function protectMath(source: string): ProtectedMath {
  const input = String(source || '');
  const output: string[] = [];
  const replacements: string[] = [];
  const push = (text: string): boolean => {
    if (!text) return output.length > 0 && output[output.length - 1]!.endsWith('\n');
    output.push(text);
    return text.endsWith('\n');
  };

  let i = 0;
  let atLineStart = true;
  let fenceChar = '';
  let fenceLength = 0;

  while (i < input.length) {
    if (atLineStart) {
      const lineEnd = input.indexOf('\n', i);
      const end = lineEnd === -1 ? input.length : lineEnd;
      const line = input.slice(i, end);
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fenceChar) {
        if (
          fenceMatch &&
          fenceMatch[1]!.charAt(0) === fenceChar &&
          fenceMatch[1]!.length >= fenceLength
        ) {
          fenceChar = '';
          fenceLength = 0;
        }
        const chunk = input.slice(i, lineEnd === -1 ? input.length : lineEnd + 1);
        atLineStart = push(chunk);
        i = lineEnd === -1 ? input.length : lineEnd + 1;
        continue;
      }
      if (fenceMatch) {
        fenceChar = fenceMatch[1]!.charAt(0);
        fenceLength = fenceMatch[1]!.length;
        const chunk = input.slice(i, lineEnd === -1 ? input.length : lineEnd + 1);
        atLineStart = push(chunk);
        i = lineEnd === -1 ? input.length : lineEnd + 1;
        continue;
      }
    }

    const ch = input[i]!;

    if (ch === '`') {
      let run = 1;
      while (input[i + run] === '`') run += 1;
      const marker = '`'.repeat(run);
      const close = input.indexOf(marker, i + run);
      if (close !== -1) {
        const chunk = input.slice(i, close + run);
        atLineStart = push(chunk);
        i = close + run;
        continue;
      }
      atLineStart = push(input.slice(i, i + run));
      i += run;
      continue;
    }

    if (ch === '\\' && i + 1 < input.length) {
      const next = input[i + 1]!;
      if (next === '(' || next === '[') {
        const closing = next === '(' ? '\\)' : '\\]';
        const close = findClosingDelimiter(input, i + 2, closing);
        if (close !== -1) {
          const raw = input.slice(i, close + 2);
          if (raw.slice(2, -2).trim()) {
            output.push(placeholderFor(replacements.length));
            replacements.push(raw);
            i = close + 2;
            atLineStart = false;
            continue;
          }
        }
      }
      if ('$\\`*_[]()'.includes(next)) {
        atLineStart = push(input.slice(i, i + 2));
        i += 2;
        continue;
      }
      atLineStart = push(ch);
      i += 1;
      continue;
    }

    if (ch === '$') {
      if (input[i + 1] === '$') {
        const close = findClosingDelimiter(input, i + 2, '$$');
        if (close !== -1) {
          const raw = input.slice(i, close + 2);
          if (raw.slice(2, -2).trim()) {
            output.push(placeholderFor(replacements.length));
            replacements.push(raw);
            i = close + 2;
            atLineStart = false;
            continue;
          }
        }
        atLineStart = push('$$');
        i += 2;
        continue;
      }

      const close = findInlineDollar(input, i + 1);
      if (close !== -1) {
        const raw = input.slice(i, close + 1);
        const inner = input.slice(i + 1, close);
        if (inner.trim() && !/^\s|\s$/.test(inner)) {
          output.push(placeholderFor(replacements.length));
          replacements.push(raw);
          i = close + 1;
          atLineStart = false;
          continue;
        }
      }
      atLineStart = push('$');
      i += 1;
      continue;
    }

    atLineStart = push(ch);
    i += 1;
  }

  return { text: output.join(''), replacements };
}

/**
 * Restore protected math spans after DOMPurify, HTML-escaping the raw TeX so
 * restored content is still parsed as text, not markup.
 */
export function restoreProtectedMath(
  html: string,
  replacements: string[],
): string {
  return html.replace(PLACEHOLDER_RE, (_match, index: string) => {
    const raw = replacements[Number(index)];
    return raw === undefined ? '' : escapeForHtml(raw);
  });
}
