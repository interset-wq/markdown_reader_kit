# Media and Links

Relative image: ![Architecture diagram](assets/diagram.png)

Remote image: ![Remote badge](https://cdn.example.com/badge.svg)

Remote image with alt text: ![Offline cover](https://cdn.example.com/cover.jpg)

Picture element:

<picture>
  <source srcset="assets/hero-2x.webp 2x, assets/hero.webp 1x" type="image/webp">
  <img src="assets/hero.png" alt="Hero">
</picture>

Image with srcset:

<img src="assets/thumb.png" srcset="assets/thumb-1x.png 1x, assets/thumb-2x.png 2x" alt="Thumb">

Relative link: [Next chapter](../other/chapter.md#details)

Root link: [Root page](/root/page.html)

Mail link: [Mail us](mailto:team@example.com)

Anchor link: [Jump to media](#media-and-links)

External link: [Upstream](https://example.com/upstream)

Media: <video poster="assets/poster.jpg" controls><source src="assets/clip.mp4" type="video/mp4"></video>
