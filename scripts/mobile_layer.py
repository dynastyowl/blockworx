"""Attach the phone-only layer to every built page.

css/mobile.css is linked with media="(max-width: 760px)", so desktop browsers
never apply it. js/mobile.js loads everywhere but does nothing unless that same
media query matches. Run this after every other page builder; it is idempotent.
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
V = re.search(r"^V = '([^']+)'", (ROOT / 'scripts/build_pages.py').read_text(), re.M).group(1)
BP = 760
CSS = f'<link rel="stylesheet" href="/css/mobile.css?v={V}" media="(max-width: {BP}px)" data-mobile>'
JS = f'<script src="/js/mobile.js?v={V}" defer data-mobile></script>'
OLD = re.compile(r'\n?<(?:link|script)[^>]*data-mobile[^>]*>(?:</script>)?')

n = 0
for f in ROOT.rglob('*.html'):
    rel = f.relative_to(ROOT).parts
    if rel[0] in ('.git', 'node_modules', 'pages') or '</head>' not in (s := f.read_text()):
        continue
    t = OLD.sub('', s).replace('</head>', CSS + '\n</head>', 1)
    t = t.replace('</body>', JS + '\n</body>', 1) if '</body>' in t else t + JS
    if t != s:
        f.write_text(t); n += 1
print(f'mobile layer: {n} pages updated (v={V}, max-width {BP}px)')
