window.DEMO_MARKDOWN = `# markdown-reader-kit demo

This page is rendered **entirely offline** from the committed \`dist/\` bundle.
It uses the browser global \`window.MarkdownReader\`, local KaTeX fonts and an
on-demand local Mermaid script.

> The Content-Security-Policy meta tag in this page allows only same-origin
> scripts and fonts. Only inline styles are allowed, for KaTeX/Mermaid output.

## Checklist

- [ ] Confirm that this multi-line task item keeps its
  [inline link](https://example.com/specs), **bold text** and \`code span\`
  exactly once, with the checkbox hanging in the left margin.
- [x] Render GFM tables, strikethrough, footnotes and heading anchors.
- [ ] Load Mermaid lazily only when a diagram is present.

## Formula and table

| Symbol | Formula | Note |
| :--- | :---: | ---: |
| Norm | $\\lVert x \\rVert_2 = \\sqrt{\\sum_i x_i^2}$ | rendered |
| Euler | $e^{i\\pi} + 1 = 0$ | inline |

Display math:

$$
\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}
$$

## Diagram

\`\`\`mermaid
flowchart LR
  A[Markdown] --> B[DOMPurify]
  B --> C[KaTeX + highlight.js]
  B --> D[Lazy Mermaid]
\`\`\`

## Code

\`\`\`dart
Future<void> main() async {
  final reader = MarkdownReader.createReader(content: '#content');
  final result = await reader.render(markdown);
  print('headings: \${result.toc.length}');
}
\`\`\`

## Local image

![Local architecture diagram](assets/offline-reader.svg)

<details>
<summary>Safe raw HTML</summary>
<p>Press <kbd>Ctrl</kbd> + <kbd>K</kbd> to search in your host app.</p>
</details>

A footnote explains the offline contract.[^offline]

[^offline]: Every asset (fonts, Mermaid, CSS) is served from the local
    bundle directory; no CDN is contacted.
`;
