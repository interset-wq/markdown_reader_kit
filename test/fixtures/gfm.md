# Release Overview

Welcome to **Markdown Reader Kit**, a compact offline reader for _embedded WebViews_.
See [the project site](https://example.com/kit), visit https://example.com/autolink,
or ping <team@example.com>.

> Offline readers should never rely on remote CDNs.
> Everything needed for rendering ships in the local bundle.

## Compatibility Matrix

| Feature | Supported | Stability | Notes |
| :--- | :---: | ---: | :--- |
| Tables | yes | stable | GFM aligned columns |
| Strikethrough | ~~no~~ yes | stable | Uses `~~text~~` |
| Task lists | custom | stable | Multi-line safe |
| Autolinks | yes | stable | https://example.com/autolink |

### Code sample

```js
export function renderNote(title, items) {
  const count = items.filter((item) => !item.done).length;
  return `${title}: ${count} open`;
}
```

Inline HTML: <kbd>Ctrl</kbd> + <kbd>K</kbd> opens search.
<mark>Highlighted</mark> and <del>removed</del> text stays readable.

- Bullet with `inline code`
- [x] Nested steps
  1. First ordered child
  2. Second ordered child

---
