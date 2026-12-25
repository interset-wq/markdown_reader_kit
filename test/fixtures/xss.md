# Security Fixture

Safe inline HTML: <kbd>Ctrl</kbd>, <mark>marked</mark>, and a
<details open><summary>Details</summary>Hidden body</details>.

<script>window.__xss = 'script';</script>
<style>body { background: url(javascript:alert(1)); }</style>
<iframe src="https://evil.example/embed"></iframe>
<object data="https://evil.example/x.swf"></object>
<embed src="https://evil.example/x.swf">
<form action="https://evil.example/post"><input type="text" value="raw"><button>Send</button></form>
<link rel="stylesheet" href="https://evil.example/evil.css">
<meta http-equiv="refresh" content="0;url=https://evil.example">
<base href="https://evil.example/">

<img src="https://cdn.example/ok.png" onerror="window.__xss='img'" style="position:fixed" alt="ok image">
<img src="javascript:alert(1)" alt="bad image">
<img src="data:image/svg+xml,<svg onload=alert(1)>" alt="svg data image">
<img src="data:image/png;base64,iVBORw0KGgo=" alt="pixel">

<a href="javascript:window.__xss='link'" onclick="window.__xss='click'">bad link</a>
<a href="data:text/html,<script>alert(1)</script>">data link</a>
<a href="vbscript:msgbox(1)">vbscript link</a>
<a href="file:///etc/passwd">file link</a>
<a href="https://example.com/safe" onclick="window.__xss='safe'">safe link</a>

<svg onload="window.__xss='svg'"><a xlink:href="javascript:alert(1)"><text>svg link</text></a><script>window.__xss='svg-script'</script></svg>
<math><mtext><img src=x onerror=alert(1)></mtext></math>

<div style="position:fixed;inset:0;background:red" align="center">styled div</div>

<textarea>raw textarea</textarea>
<select><option>option</option></select>
