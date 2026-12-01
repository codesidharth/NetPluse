"""Builds the single-file site: reads source/ and writes ./index.html (CSS and JS inlined).
Run after editing anything in source/:   python build.py
"""
import re, pathlib

root = pathlib.Path(__file__).parent
src = root / "source"
page = (src / "index.html").read_text(encoding="utf-8")

css_files = re.findall(r'<link rel="stylesheet" href="(css/[^"]+)">', page)
js_files = re.findall(r'<script src="(js/[^"]+)"></script>', page)

head = re.search(r"<head>(.*?)</head>", page, re.S).group(1)
head = re.sub(r'<link rel="stylesheet" href="css/[^"]+">\n?', "", head)

body = re.search(r"<body>(.*?)<script src=", page, re.S).group(1).strip()

css = "\n".join((src / f).read_text(encoding="utf-8") for f in css_files)
js = [(src / f).read_text(encoding="utf-8") for f in js_files]
assert not any("</script" in j for j in js), "a JS file contains </script"

guard = """<script>
(function () {
  function show(msg) {
    var b = document.getElementById('np-error');
    if (!b) { b = document.createElement('div'); b.id = 'np-error'; b.setAttribute('role', 'alert');
      b.style.cssText = 'position:fixed;z-index:999;left:0;right:0;top:0;padding:14px 18px;background:#7F1D1D;color:#fff;font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap';
      (document.body || document.documentElement).appendChild(b); }
    b.textContent = 'NetPulse could not start. ' + msg;
  }
  window.addEventListener('error', function (e) { show((e.message || 'Unknown error') + (e.lineno ? ' (line ' + e.lineno + ')' : '')); });
  window.addEventListener('unhandledrejection', function (e) { show(String(e.reason)); });
  window.addEventListener('load', function () { setTimeout(function () { var n = document.getElementById('nav'); if (n && !n.children.length) show('The app script did not run. Open the browser console (F12) and check the first red error.'); }, 1500); });
})();
</script>"""

out = (
    "<!doctype html>\n<html lang=\"en\">\n<head>" + head.rstrip() + "\n<style>\n" + css + "</style>\n" + guard + "\n</head>\n<body>\n" + body +
    "\n<noscript><p style=\"padding:24px;font-family:sans-serif\">NetPulse needs JavaScript enabled.</p></noscript>\n<script>\n" +
    "\n</script>\n<script>\n".join(js) + "\n</script>\n</body>\n</html>\n"
)
(root / "index.html").write_text(out, encoding="utf-8")
print("Wrote index.html", len(out) // 1024, "KB")
