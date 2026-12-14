"""TSP fund share prices -> data/tsp.json (monthly closes, G/F/C/S/I since 2003).
Primary: tsp.gov's published price file. Fallback: github.com/mckelvym/tsp_prices (mirror of tsp.gov),
merged into the existing file so history is never lost."""
import csv, io, json, os, datetime as dt, urllib.request
os.makedirs('data', exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36', 'Accept': 'text/csv,*/*'}
URLS = ['https://www.tsp.gov/data/fund-price-history.csv',
        'https://raw.githubusercontent.com/mckelvym/tsp_prices/master/tspsharePriceHistory.csv',
        'https://raw.githubusercontent.com/mckelvym/tsp_prices/main/tspsharePriceHistory.csv']
FUNDS = ['G Fund', 'F Fund', 'C Fund', 'S Fund', 'I Fund']
log = []
daily = {}
try:
    old = json.load(open('data/tsp.json'))
    for k, row in old.get('m', {}).items(): daily[k + '-28'] = row  # keep stored month-ends
except Exception: pass
for url in URLS:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: text = r.read().decode('utf-8-sig')
        rows = list(csv.DictReader(io.StringIO(text)))
        n = 0
        for row in rows:
            row = {k.strip(): (v or '').strip() for k, v in row.items() if k}
            d = row.get('Date') or row.get('date')
            if not d: continue
            try: d = dt.datetime.strptime(d, '%Y-%m-%d').date().isoformat()
            except ValueError:
                try: d = dt.datetime.strptime(d, '%b %d, %Y').date().isoformat()
                except ValueError: continue
            vals = []
            for f in FUNDS:
                try: vals.append(round(float(row.get(f, '')), 4))
                except ValueError: vals.append(None)
            if any(v is not None for v in vals): daily[d] = vals; n += 1
        log.append(f'{url}: {n} rows')
        if n > 4000: break
    except Exception as e: log.append(f'{url}: {repr(e)[:150]}')
# month-end closes
m = {}
for d in sorted(daily): m[d[:7]] = daily[d]
if m:
    json.dump({'updated': dt.date.today().isoformat(), 'funds': ['G', 'F', 'C', 'S', 'I'], 'source': 'tsp.gov share price history', 'm': m}, open('data/tsp.json', 'w'), separators=(',', ':'))
    log.append(f'wrote {len(m)} months {min(m)} -> {max(m)}')
print('\n'.join(log)); open('data/tsp-log.txt', 'w').write('\n'.join(log) + '\n')
