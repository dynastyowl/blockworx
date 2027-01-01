"""Non-FRED everyday prices for the sats index -> data/prices.json.
Gold: monthly USD per troy ounce from github.com/datasets/gold-prices (World Bank and historical records; public domain).
Big Mac: US price from The Economist's Big Mac index, github.com/TheEconomist/big-mac-data (MIT licence)."""
import csv, io, json, os, urllib.request, datetime as dt
os.makedirs('data', exist_ok=True)
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'keysandbones-data/1.1'}), timeout=60) as r:
        return r.read().decode('utf-8')
out, log = {}, []
try:
    rows = list(csv.DictReader(io.StringIO(get('https://raw.githubusercontent.com/datasets/gold-prices/main/data/monthly.csv'))))
    rows = [r for r in rows if r['Date'] >= '2009-01']
    out['gold'] = {'label': 'Gold, per troy ounce', 'd': [r['Date'] + '-01' for r in rows], 'v': [round(float(r['Price']), 2) for r in rows]}
    log.append(f"gold {len(rows)} {rows[-1]['Date']}")
except Exception as e: log.append('gold failed ' + repr(e)[:200])
try:
    rows = [r for r in csv.DictReader(io.StringIO(get('https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/output-data/big-mac-full-index.csv'))) if r['iso_a3'] == 'USA']
    rows.sort(key=lambda r: r['date'])
    out['bigmac'] = {'label': 'Big Mac, US average', 'd': [r['date'] for r in rows], 'v': [round(float(r['local_price']), 2) for r in rows]}
    log.append(f"bigmac {len(rows)} {rows[-1]['date']}")
except Exception as e: log.append('bigmac failed ' + repr(e)[:200])
print('\n'.join(log))
if out:
    old = {}
    try: old = json.load(open('data/prices.json'))['s']
    except Exception: pass
    old.update(out)
    json.dump({'updated': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 's': old}, open('data/prices.json', 'w'), separators=(',', ':'))
open('data/prices-log.txt', 'w').write('\n'.join(log) + '\n')
