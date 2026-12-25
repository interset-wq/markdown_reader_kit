(function () {
  'use strict';

  var content = document.getElementById('content');
  var tocHost = document.getElementById('toc');
  var themeButton = document.getElementById('demo-theme');
  var localeSelect = document.getElementById('demo-locale');
  var themes = ['auto', 'light', 'dark'];
  var themeIndex = 0;
  var locale = 'en';

  var reader = window.MarkdownReader.createReader({
    content: content,
    locale: locale,
    theme: 'auto',
    baseUrl: new URL('sample.md', location.href).href,
    assetBaseUrl: new URL('../dist/', location.href).href,
    onLinkClick: function (href, info) {
      if (info.external) {
        window.open(href, '_blank', 'noopener');
        return true;
      }
      return undefined;
    },
  });

  function render() {
    return reader.render(window.DEMO_MARKDOWN).then(function () {
      reader.renderTOC(tocHost);
    });
  }

  themeButton.addEventListener('click', function () {
    themeIndex = (themeIndex + 1) % themes.length;
    var next = themes[themeIndex];
    reader.setTheme(next);
    themeButton.textContent = 'Theme: ' + next;
  });

  localeSelect.addEventListener('change', function () {
    locale = localeSelect.value;
    reader.setLocale(locale);
    reader.renderTOC(tocHost);
    render();
  });

  var initial = document.documentElement.getAttribute('data-theme');
  themeButton.textContent = 'Theme: auto (' + initial + ')';
  render();
})();
