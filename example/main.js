(function () {
  'use strict';

  var content = document.getElementById('content');
  var reader = window.MarkdownReader.createReader({
    content: content,
    locale: 'en',
    theme: 'auto',
    baseUrl: new URL('sample.md', location.href).href,
    assetBaseUrl: new URL('./vendor/', location.href).href,
  });

  reader
    .render(
      [
        '# Strict-CSP consumer',
        '',
        'This page installs only the published npm package and copies its',
        '`dist/` files into `./vendor/`.',
        '',
        '> [!NOTE]',
        '> Rendered entirely offline with no inline scripts.',
        '',
        'Inline math $a^2 + b^2 = c^2$ and a fenced block:',
        '',
        '```js',
        'console.log("hello");',
        '```',
      ].join('\n'),
    )
    .then(function () {
      content.setAttribute('aria-busy', 'false');
    })
    .catch(function (error) {
      content.setAttribute('aria-busy', 'false');
      content.textContent = String(error && error.message ? error.message : error);
    });
})();
