# Offline Reader Field Notes

A realistic kitchen-sink document for **markdown-reader-kit**: GFM, footnotes,
math, code, diagrams, local images, and raw HTML all in one file.[^why]

## Checklist

- [ ] Render the offline bundle with **no network access** and verify that
  relative images resolve through the configured image hook.
- [x] Confirm that a multi-line task item keeps its
  [inline link](https://example.com/specs) and `code span` exactly once.
- [ ] Guard oversized Mermaid diagrams before loading the runtime.

## Data

| Metric | Formula | Status |
| :--- | :---: | ---: |
| Norm | $|x|_2 = \sqrt{\sum_i x_i^2}$ | stable |
| Identity | $e^{i\pi} + 1 = 0$ | stable |
| ~~Legacy~~ | `legacy.ts` | removed |

## Diagram

```mermaid
flowchart TD
  Markdown --> Sanitize --> Render
  Render --> Math
  Render --> Code
  Render --> Mermaid
```

## Code

```dart
Future<void> main() async {
  final reader = createReader(content: '#content');
  await reader.render(markdown);
}
```

## Media

![Network diagram](assets/network.svg)

<details>
<summary>Raw HTML that is safe</summary>
<p>Use <kbd>Ctrl</kbd>+<kbd>F</kbd> to find text.</p>
</details>

[^why]: Offline readers need deterministic rendering without a CDN.
