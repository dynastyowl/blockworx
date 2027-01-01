"""Daily gold price (USD per troy ounce) -> data/gold.json and data/gold-log.txt.

Sources, tried in order:
  1. COMEX gold futures, front month (GC=F), daily closes from Yahoo Finance's public chart endpoint. Full history.
  2. freegoldapi.com (open data, github.com/olddatasets/gold-spot-downloader): daily from 2025, used to fill recent days.
  3. The monthly World Bank series already in data/prices.json, so the charts never go blank.
New data is merged into what's already saved, so a failed day never erases history.
"""
import csv, io, json, os, time, datetime as dt, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, LOG = os.path.join(ROOT, 'data', 'gold.json'), os.path.join(ROOT, 'data', 'gold-log.txt')
START = '2010-07-01'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; Keys and BonesData/1.0; +https://keysandbones.com)'}
log = []
def get(url, timeout=40):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r: return r.read()

def yahoo():
    p2 = int(time.time()) + 86400
    for host in ('query1', 'query2'):
        try:
            j = json.loads(get(f'https://{host}.finance.yahoo.com/v8/finance/chart/GC=F?period1=1262304000&period2={p2}&interval=1d&includePrePost=false'))
            r = j['chart']['result'][0]; ts, cl = r['timestamp'], r['indicators']['quote'][0]['close']
            out = {}
            for t, c in zip(ts, cl):
                if c and c > 0: out[dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat()] = round(c, 2)
            if len(out) > 1000: log.append(f'yahoo ({host}): {len(out)} days, {min(out)} to {max(out)}'); return out
            log.append(f'yahoo ({host}): only {len(out)} days')
        except Exception as e: log.append(f'yahoo ({host}) failed: {type(e).__name__}: {str(e)[:120]}')
    return {}

def freegold():
    try:
        rows = csv.DictReader(io.StringIO(get('https://freegoldapi.com/data/latest.csv').decode()))
        out = {r['date']: round(float(r['price']), 2) for r in rows if r.get('date', '') >= '2025-01-01' and (r.get('currency', 'USD') or 'USD') == 'USD' and r.get('price')}
        log.append(f'freegoldapi: {len(out)} recent days'); return out
    except Exception as e: log.append(f'freegoldapi failed: {type(e).__name__}: {str(e)[:120]}'); return {}

def monthly():
    try:
        s = json.load(open(os.path.join(ROOT, 'data', 'prices.json')))['s']['gold']
        out = {d: v for d, v in zip(s['d'], s['v']) if d >= START[:8] + '01'}
        log.append(f'monthly fallback: {len(out)} months'); return out
    except Exception as e: log.append(f'monthly fallback failed: {e}'); return {}

old, src = {}, {}
try:
    g = json.load(open(OUT)); old = dict(zip(g['d'], g['v'])); src = g.get('src', {})
except Exception: pass
y = yahoo()
merged = dict(old)
if y:
    # once daily history exists, drop any month-start placeholders it replaces
    merged = {d: v for d, v in merged.items() if not (src.get('monthly') and d in src['monthly'])}
    merged.update(y); src.pop('monthly', None)
f = freegold()
for d, v in f.items():
    if d not in y: merged[d] = v
if not merged or (not y and not old):
    m = monthly(); merged.update({d: v for d, v in m.items() if d not in merged}); src['monthly'] = sorted(m)
days = sorted(d for d in merged if d >= START)
kind = 'daily' if y or (old and not src.get('monthly')) else 'monthly fallback'
json.dump({'updated': dt.date.today().isoformat(), 'kind': kind, 'source': 'COMEX gold futures (GC=F) via Yahoo Finance; freegoldapi.com; World Bank monthly as fallback',
           'd': days, 'v': [merged[d] for d in days], 'src': src}, open(OUT, 'w'), separators=(',', ':'))
log.append(f'saved {len(days)} points ({kind}), {days[0]} to {days[-1]}, latest ${merged[days[-1]]:,.2f}')
open(LOG, 'w').write('\n'.join(log) + '\n'); print('\n'.join(log))
