"""Daily English Wikipedia page views for the 2026-in-bitcoin page -> data/wiki.json. Run by the daily job.
Views come from people only (no bots or crawlers). Wikimedia releases this data under CC0."""
import datetime as D, json, os, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START, END = D.date(2025, 12, 15), min(D.date(2026, 12, 31), D.date.today() - D.timedelta(1))
PAGES = [('Bitcoin', 'Bitcoin'), ('Satoshi Nakamoto', 'Satoshi_Nakamoto'), ('Quantum computing', 'Quantum_computing'), ('Michael Saylor', 'Michael_J._Saylor'), ('Kevin Warsh', 'Kevin_Warsh'),
         ('Strait of Hormuz', 'Strait_of_Hormuz'), ('Binance', 'Binance'), ('Gold standard', 'Gold_standard'), ('Recession', 'Recession'), ('Post-quantum cryptography', 'Post-quantum_cryptography')]
out = os.path.join(ROOT, 'data', 'wiki.json')
if os.path.exists(out) and json.load(open(out)).get('end') == '2026-12-31': raise SystemExit('wiki: 2026 is complete')
rows = []
for name, art in PAGES:
    u = f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{urllib.parse.quote(art, safe="")}/daily/{START:%Y%m%d}/{END:%Y%m%d}'
    try:
        j = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'keysandbones.com daily data job (https://github.com/dynastyowl/blockworx)'}), timeout=30))
        v = {i['timestamp'][:8]: i['views'] for i in j['items']}
        rows.append({'n': name, 'u': 'https://en.wikipedia.org/wiki/' + art, 'v': [v.get(f'{START + D.timedelta(k):%Y%m%d}') for k in range((END - START).days + 1)]})
    except Exception as e:
        print('wiki:', name, 'skipped,', repr(e)[:120])
    time.sleep(.5)
if len(rows) >= 5:
    last = max(k for x in rows for k, q in enumerate(x['v']) if q is not None)
    json.dump({'source': 'Wikimedia pageviews, CC0', 'start': START.isoformat(), 'end': (START + D.timedelta(last)).isoformat(), 'rows': rows}, open(out, 'w'), separators=(',', ':'))
print('wiki:', len(rows), 'pages')
