"""Build standalone pages from pages/*.html fragments and keep the nav and footer identical on every page.

Fragment format: a first block of `key: value` lines (title, description, h1, lede, og, css, js, current),
then a line with `---`, then the page body HTML. Run: python scripts/build_pages.py
"""
import glob, os, re, html

V = 'p20'  # cache-busting version for shared assets on built pages
NAV = [('/', 'Home'), ('charts.html', 'Charts'), ('service-members.html', 'Service members'), ('/#index', 'Sats index'),
       ('/#hodl', 'HODL simulator'), ('/#calls', 'Scorecard'), ('learn.html', 'Learn')]
TICKER = '''<div class="ticker" aria-live="off"><div class="wrap">
<div class="tk tk-main"><span class="dot" id="tDot"></span><span class="tk-coin">BTC</span><b id="tPrice">…</b><span class="chg" id="tChg"></span></div>
<div class="tk"><span>Sats per $1</span><b id="tSats">…</b></div>
<div class="tk"><span>Block</span><b id="tHeight">…</b></div>
<div class="tk"><a class="tk-link" href="fees.html"><span>Fast fee</span><b id="tFee">…</b></a></div>
<div class="tk"><span>Next halving</span><b id="tHalving">…</b></div>
<div class="tk tk-state"><span id="tState">Connecting</span></div>
</div></div>'''
FOOTER = '''<footer><div class="wrap">
<div class="ft-top"><a href="/" aria-label="Blockworx home"><img src="assets/wordmark.png" alt="Blockworx" width="110" height="30"></a><p>Bitcoin only. Free, independent and ad-free.</p></div>
<div class="ft-cols">
<div><h4>Tools</h4><a href="charts.html">Bitcoin charts</a><a href="originals.html">Blockworx Originals</a><a href="regime.html">Regime map and strategy tester</a><a href="money.html">Money vs bitcoin</a><a href="energy.html">Energy and the cost to mine</a><a href="treasuries.html">Bitcoin treasury companies</a><a href="valuation.html">Bitcoin valuation models</a><a href="indicators.html">Indicator report cards</a><a href="calls/">Prediction track records</a><a href="service-members.html#pay">Military pay calculator</a><a href="tsp-vs-bitcoin.html">TSP vs. bitcoin</a><a href="sdp.html">Savings Deposit Program</a><a href="career.html">Career stack projector</a><a href="family-kit.html">Family emergency kit</a><a href="pcs.html">PCS move planner</a><a href="fees.html">Fee estimator</a><a href="/#index">Sats index</a><a href="/#hodl">HODL simulator</a><a href="/#calls">Prediction scorecard</a></div>
<div><h4>Learn</h4><a href="weekly/">This week in bitcoin</a><a href="learn.html">Bitcoin 101</a><a href="history.html">Bitcoin history</a><a href="satoshi.html">Who is Satoshi?</a><a href="glossary.html">Glossary</a><a href="custody.html">Self-custody guide</a><a href="scams.html">Scam alerts</a><a href="service-members.html">Service member guides</a><a href="/#blocks">Block archaeology</a></div>
<div><h4>About</h4><a href="about.html">About Blockworx</a><a href="sources.html">Data sources</a><a href="legal.html">Disclaimer and privacy</a><a href="status.html">Data status</a><a href="https://github.com/dynastyowl/blockworx/issues/new" rel="noopener">Report a problem</a></div>
</div>
<p class="ft-note">Educational information only. Nothing on this site is financial, legal or tax advice. Blockworx is not affiliated with the Department of Defense or any branch of the armed forces.</p>
<p class="ft-note ft-fresh"><a href="status.html" id="ftFresh"><i></i>Data status</a></p>
<p class="ft-note">© <span id="year">2026</span> Blockworx</p>
</div></footer>'''

SEARCH_BTN = '<button type="button" class="srch-btn" data-search aria-label="Search Blockworx"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Search</span></button>'
SITE_JS = '<script src="js/site.js?v={V}"></script>'

def nav(current):
    return '<nav aria-label="Sections">' + ''.join(
        f'<a href="{h}"{" aria-current=\"page\"" if h == current else ""}>{t}</a>' for h, t in NAV) + SEARCH_BTN + '</nav>'

def topbar(current):
    return f'''<div class="topbar">
<header><div class="wrap">
<a class="logo" href="/" aria-label="Blockworx home"><img src="assets/wordmark.png" alt="Blockworx" width="139" height="38"></a>
{nav(current)}
</div></header>
{TICKER}
</div>'''

def page(meta, body, slug):
    t, d = meta['title'], meta['description']
    og = meta.get('og', 'og.png')
    css = ''.join(f'\n<link rel="stylesheet" href="css/{c.strip()}?v={V}">' for c in meta.get('css', '').split(',') if c.strip())
    js = ''.join(f'\n<script src="js/{j.strip()}?v={V}"></script>' for j in meta.get('js', '').split(',') if j.strip())
    hero = ''
    if meta.get('h1'):
        hero = f'''<section class="ghero"><div class="wrap">
{('<p class="crumb">' + meta['crumb'] + '</p>') if meta.get('crumb') else ''}
<h1>{meta['h1']}</h1>
<p>{meta.get('lede', '')}</p>
</div></section>
'''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(t)}</title>
<meta name="description" content="{html.escape(d)}">
<link rel="canonical" href="https://blockworx.org/{slug}">
<meta property="og:title" content="{html.escape(t)}">
<meta property="og:description" content="{html.escape(d)}">
<meta property="og:image" content="https://blockworx.org/assets/{og}">
<meta property="og:url" content="https://blockworx.org/{slug}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e0e10">
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="This week in bitcoin" href="https://blockworx.org/weekly/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/site.css?v={V}">
<link rel="stylesheet" href="css/page.css?v={V}">{css}
</head>
<body>

{topbar(meta.get('current', ''))}

{hero}{body}

{FOOTER}

<script src="js/data.js?v={V}"></script>
<script src="js/live.js?v={V}"></script>
<script src="js/ticker.js?v={V}"></script>
{SITE_JS.format(V=V)}{js}
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "608ede1f8b64473787abb16dc8131432"}}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
'''

def build():
    built = []
    for f in sorted(glob.glob('pages/*.html')):
        raw = open(f, encoding='utf-8').read()
        head, body = raw.split('\n---\n', 1)
        meta = dict(l.split(':', 1) for l in head.strip().splitlines() if ':' in l)
        meta = {k.strip(): v.strip() for k, v in meta.items()}
        slug = os.path.basename(f)
        open(slug, 'w', encoding='utf-8').write(page(meta, body.strip(), slug))
        built.append(slug)
    # keep nav + footer in sync on hand-written pages
    for f, cur in [('index.html', '/'), ('charts.html', 'charts.html'), ('service-members.html', 'service-members.html')]:
        s = open(f, encoding='utf-8').read()
        s = re.sub(r'<nav aria-label="Sections">.*?</nav>', nav(cur), s, count=1, flags=re.S)
        s = re.sub(r'<footer>.*?</footer>', FOOTER, s, count=1, flags=re.S)
        s = re.sub(r'<div class="tk"><span>Fast fee</span><b id="tFee">…</b></div>', '<div class="tk"><a class="tk-link" href="fees.html"><span>Fast fee</span><b id="tFee">…</b></a></div>', s)
        if 'application/rss+xml' not in s: s = s.replace('<link rel="manifest" href="site.webmanifest">', '<link rel="manifest" href="site.webmanifest">\n<link rel="alternate" type="application/rss+xml" title="This week in bitcoin" href="https://blockworx.org/weekly/feed.xml">', 1)
        if 'js/site.js' not in s: s = s.replace('<script src="js/ticker.js', SITE_JS.format(V=V) + '\n<script src="js/ticker.js', 1)
        open(f, 'w', encoding='utf-8').write(s)
    # sitemap
    charts = sorted(f'charts/{d}/' for d in os.listdir('charts') if os.path.isfile(f'charts/{d}/index.html')) if os.path.isdir('charts') else []
    callers = (['calls/'] + sorted(f'calls/{d}/' for d in os.listdir('calls') if os.path.isfile(f'calls/{d}/index.html'))) if os.path.isdir('calls') else []
    weeks = (['weekly/'] + sorted(f'weekly/{d}/' for d in os.listdir('weekly') if os.path.isfile(f'weekly/{d}/index.html'))) if os.path.isdir('weekly') else []
    urls = ['', 'charts.html', 'service-members.html'] + built + charts + callers + weeks
    open('sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        ''.join(f'<url><loc>https://blockworx.org/{u}</loc></url>' for u in urls) + '</urlset>\n')
    print('built', built)

if __name__ == '__main__':
    build()
