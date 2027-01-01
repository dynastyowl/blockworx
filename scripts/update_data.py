"""Build data/btc-daily.json: full daily BTC/USD history (UTC).
Sources, merged by day: Bitstamp daily candles (2011+, primary), Coin Metrics community PriceUSD
(2010+, fills early history and gaps), Coinbase daily candles (recent gaps).
Runs in GitHub Actions once a day. Standard library only. Never crashes: writes data/update-log.txt."""
import json, os, time, traceback, datetime as dt, urllib.request
os.makedirs("data", exist_ok=True)

UTC = dt.timezone.utc
TODAY = dt.datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; keysandbones-data/1.1; +https://keysandbones.com)', 'Accept': 'application/json'}
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.append(s)

def get(url):
    last = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.load(r)
        except Exception as e:
            last = e; log('  retry', attempt + 1, url[:110], repr(e)[:200]); time.sleep(2 * (attempt + 1))
    raise RuntimeError(f'failed {url[:110]}: {last!r}')

def day_of(ts): return dt.datetime.fromtimestamp(ts, UTC).date()
done = lambda d: dt.datetime.combine(d, dt.time(), UTC) < TODAY   # only finished days

bitstamp, cm, cb = {}, {}, {}
try:
    end = int(TODAY.timestamp()); floor = int(dt.datetime(2011, 8, 1, tzinfo=UTC).timestamp())
    while end > floor:   # page backwards: Bitstamp returns the `limit` candles ending at `end`
        j = get(f'https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&end={end}')
        d = (j.get('data') or {}).get('ohlc') or []
        if not d: log('bitstamp: empty page', str(j)[:200]); break
        for c in d:
            day = day_of(int(c['timestamp']))
            if done(day) and float(c['close']) > 0: bitstamp[day] = (float(c['high']), float(c['low']), float(c['close']))
        first = min(int(c['timestamp']) for c in d)
        if first >= end or len(d) < 2: break
        end = first - 86400; time.sleep(0.5)
    log('bitstamp days:', len(bitstamp), 'from', min(bitstamp) if bitstamp else None)
except Exception:
    log('bitstamp FAILED:', traceback.format_exc()[-600:])

try:
    url = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2010-07-01&paging_from=start&page_size=10000'
    while url:
        j = get(url)
        for r in j.get('data', []):
            if r.get('PriceUSD'):
                day = dt.date.fromisoformat(r['time'][:10])
                if done(day): p = float(r['PriceUSD']); cm[day] = (p, p, p)
        url = j.get('next_page_url')
    log('coinmetrics days:', len(cm))
except Exception:
    log('coinmetrics FAILED:', traceback.format_exc()[-600:])

try:
    for back in (600, 300):
        s = TODAY - dt.timedelta(days=back); e = min(TODAY, s + dt.timedelta(days=299))
        for t, lo, hi, op, cl, v in get(f'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start={s.isoformat()}&end={e.isoformat()}'):
            day = day_of(t)
            if done(day): cb[day] = (hi, lo, cl)
    log('coinbase days:', len(cb))
except Exception:
    log('coinbase FAILED:', traceback.format_exc()[-600:])

rows = {**cm, **cb, **bitstamp}   # priority: Bitstamp > Coinbase > Coin Metrics
if len(rows) > 1000:
    days = sorted(rows); first, last = days[0], days[-1]
    H, L, C = [], [], []; prev = None; d = first
    while d <= last:
        v = rows.get(d, prev)
        H.append(round(v[0], 4 if v[2] < 1 else 2)); L.append(round(v[1], 4 if v[2] < 1 else 2)); C.append(round(v[2], 4 if v[2] < 1 else 2))
        prev = v; d += dt.timedelta(days=1)
    src = [n for n, s in (('Bitstamp', bitstamp), ('Coinbase', cb), ('Coin Metrics', cm)) if s]
    out = {'source': ' + '.join(src) + ' daily BTC/USD (UTC)', 'start': first.isoformat(), 'end': last.isoformat(),
           'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'), 'c': C, 'h': H, 'l': L}
    with open('data/btc-daily.json', 'w') as f: json.dump(out, f, separators=(',', ':'))
    log('wrote', len(C), 'days', first, '->', last)
else:
    log('NOT writing: only', len(rows), 'days collected')

with open('data/update-log.txt', 'w') as f: f.write(dt.datetime.now(UTC).isoformat() + '\n' + '\n'.join(LOG) + '\n')
