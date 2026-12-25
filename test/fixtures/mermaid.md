# Architecture

```mermaid
flowchart LR
  A[Markdown] --> B(DOMPurify)
  B --> C{Has Mermaid?}
  C -- yes --> D[Lazy Mermaid]
  C -- no --> E[Static DOM]
```

## Smaller diagram

```mermaid
sequenceDiagram
  participant Host
  participant Reader
  Host->>Reader: render(markdown)
  Reader-->>Host: toc + mermaid summary
```
