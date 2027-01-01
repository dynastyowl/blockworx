"""Adds <lastmod> to sitemap.xml and lists the pages that changed today for IndexNow.

build_pages.py writes the URL list; this runs last in the daily job (after the chart pages, weekly issues
and search index are rebuilt) and dates each URL by the last day its content actually changed.
The shared header ticker, footer and ?v= cache-busters are ignored, so a page only counts as changed
when its own content does. State lives in data/sitemap-dates.json ({url: [hash, "YYYY-MM-DD"]}).
Changed URLs go to .indexnow-pending.json (not committed) for scripts/indexnow.py.
Run: python scripts/build_sitemap.py
"""
import datetime, hashlib, json, os, re

BASE = 'https://keysandbones.com/'
STATE = 'data/sitemap-dates.json'
PENDING = '.indexnow-pending.json'


def file_for(url):
    p = url[len(BASE):]
    if p == '':
        return 'index.html'
    return p + 'index.html' if p.endswith('/') else p


def fingerprint(path):
    s = open(path, encoding='utf-8', errors='ignore').read()
    s = re.sub(r'<footer>.*?</footer>', '', s, flags=re.S)
    s = re.sub(r'<div class="ticker".*?<span id="tState">Connecting</span></div>\s*</div></div>', '', s, flags=re.S)
    s = re.sub(r'\?v=p\d+', '', s)
    return hashlib.sha1(s.encode('utf-8')).hexdigest()[:16]


def main():
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    xml = open('sitemap.xml', encoding='utf-8').read()
    urls = re.findall(r'<loc>([^<]+)</loc>', xml)
    # chart pages are built after build_pages.py writes the list, so add any new ones here
    if os.path.isdir('charts'):
        for d in sorted(os.listdir('charts')):
            u = f'{BASE}charts/{d}/'
            if os.path.isfile(f'charts/{d}/index.html') and u not in urls:
                urls.append(u)
    try:
        state = json.load(open(STATE, encoding='utf-8'))
    except (OSError, ValueError):
        state = {}
    changed, out = [], {}
    for u in urls:
        f = file_for(u)
        if not os.path.isfile(f):
            continue
        h = fingerprint(f)
        old = state.get(u)
        if old and old[0] == h:
            out[u] = old
        else:
            out[u] = [h, today]
            changed.append(u)
    body = ''.join(f'<url><loc>{u}</loc><lastmod>{out[u][1]}</lastmod></url>' for u in urls if u in out)
    open('sitemap.xml', 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + body + '</urlset>\n')
    json.dump(out, open(STATE, 'w', encoding='utf-8'), indent=0, sort_keys=True)
    json.dump(changed, open(PENDING, 'w', encoding='utf-8'))
    print(f'sitemap: {len(out)} urls, {len(changed)} changed today')


if __name__ == '__main__':
    main()
