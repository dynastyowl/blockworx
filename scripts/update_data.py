"""Build data/btc-daily.json: full daily BTC/USD history (UTC) from Bitstamp, Coinbase as fallback for recent days.
Runs in GitHub Actions once a day. Standard library only."""
import json, time, datetime as dt, urllib.request

UTC = dt.timezone.utc
TODAY = dt.datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
UA = {'User-Agent': 'blockworx-data/1.0 (+https://blockworx.org)'}

def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt, url, e); time.sleep(3 * (attempt + 1))
    raise RuntimeError('failed: ' + url)

rows = {}  # day (date) -> (high, low, close)
start = int(dt.datetime(2011, 8, 1, tzinfo=UTC).timestamp())
while True:
    d = get(f'https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start={start}')['data']['ohlc']
    if not d: break
    for c in d:
        day = dt.datetime.fromtimestamp(int(c['timestamp']), UTC).date()
        if dt.datetime.combine(day, dt.time(), UTC) >= TODAY: continue  # skip today's unfinished candle
        h, l, cl = float(c['high']), float(c['low']), float(c['close'])
        if cl > 0: rows[day] = (h, l, cl)
    last = max(int(c['timestamp']) for c in d)
    if len(d) < 1000 or last >= TODAY.timestamp() - 86400: break
    start = last + 86400
    time.sleep(0.4)
print('bitstamp days', len(rows))

# Fill any recent gap from Coinbase
try:
    s = TODAY - dt.timedelta(days=120)
    cb = get(f'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start={s.isoformat()}&end={TODAY.isoformat()}')
    for t, lo, hi, op, cl, v in cb:
        day = dt.datetime.fromtimestamp(t, UTC).date()
        if dt.datetime.combine(day, dt.time(), UTC) < TODAY and day not in rows:
            rows[day] = (hi, lo, cl)
except Exception as e:
    print('coinbase fill skipped', e)

days = sorted(rows)
first, last = days[0], days[-1]
H, L, C = [], [], []
prev = None
d = first
while d <= last:
    v = rows.get(d, prev)  # forward-fill missing days
    H.append(round(v[0], 2)); L.append(round(v[1], 2)); C.append(round(v[2], 2))
    prev = v; d += dt.timedelta(days=1)

out = {'source': 'Bitstamp BTC/USD daily candles (UTC), Coinbase for gaps',
       'start': first.isoformat(), 'end': last.isoformat(),
       'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'),
       'c': C, 'h': H, 'l': L}
with open('data/btc-daily.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'))
print('wrote', len(C), 'days', first, '->', last)
