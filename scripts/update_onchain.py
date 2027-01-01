"""Build data/onchain.json (daily network + valuation metrics) and data/fng.json (Fear & Greed).
Sources: Coin Metrics community API (no key, Creative Commons), Blockchain.com Charts API, alternative.me.
Each metric is fetched separately so one missing metric never breaks the rest. Logs to data/onchain-log.txt."""
import json, os, time, traceback, datetime as dt, urllib.request
os.makedirs('data', exist_ok=True)
UTC = dt.timezone.utc
UA = {'User-Agent': 'Mozilla/5.0 (compatible; keysandbones-data/1.1; +https://keysandbones.com)', 'Accept': 'application/json'}
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.append(s)
def get(url):
    last = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return json.load(r)
        except Exception as e:
            last = e; time.sleep(2 * (attempt + 1))
    raise RuntimeError(f'{url[:120]}: {last!r}')
def sig(v):
    if v is None: return None
    v = float(v)
    return 0 if v == 0 else float(f'{v:.5g}')

series = {}   # name -> {date: value}
CM = ['CapMrktCurUSD', 'CapMVRVCur', 'SplyCur', 'HashRate', 'BlkCnt', 'TxCnt', 'AdrActCnt', 'FeeTotNtv', 'IssTotNtv', 'IssTotUSD']  # others are not in the free tier
for m in CM:
    try:
        url = f'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics={m}&frequency=1d&start_time=2009-01-03&paging_from=start&page_size=10000'
        out = {}
        while url:
            j = get(url)
            for r in j.get('data', []):
                if r.get(m) not in (None, ''): out[r['time'][:10]] = sig(r[m])
            url = j.get('next_page_url')
        series[m] = out; log('coinmetrics', m, len(out))
    except Exception as e:
        log('coinmetrics', m, 'FAILED', str(e)[:300])
    time.sleep(0.8)

# Exchange balances and flows, and addresses with a balance. The public Coin Metrics dataset on GitHub
# (data/onchain-seed.json) carries their history; newer days come from the community API when it serves them.
EX = ['SplyExNtv', 'FlowInExNtv', 'FlowOutExNtv', 'AdrBalCnt']
try:
    seed = json.load(open('data/onchain-seed.json'))['m']
except Exception as e:
    seed = {}; log('onchain seed not loaded', e)
for m in EX:
    out = {d: v for d, v in zip(seed.get(m, {}).get('d', []), seed.get(m, {}).get('v', []))}
    start = (dt.date.fromisoformat(max(out)) - dt.timedelta(days=5)).isoformat() if out else '2009-01-03'
    try:
        url = f'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics={m}&frequency=1d&start_time={start}&paging_from=start&page_size=10000'
        n = 0
        while url:
            j = get(url)
            for r in j.get('data', []):
                if r.get(m) not in (None, ''): out[r['time'][:10]] = sig(r[m]); n += 1
            url = j.get('next_page_url')
        log('coinmetrics', m, n, 'new days')
    except Exception as e:
        log('coinmetrics', m, 'FAILED (history from the seed only)', str(e)[:200])
    if out: series[m] = out
    time.sleep(0.8)

BC = {'utxo-count': 'UTXOCnt', 'hash-rate': 'bc_hashrate', 'difficulty': 'bc_difficulty', 'miners-revenue': 'bc_minerrev', 'n-transactions': 'bc_txcnt', 'estimated-transaction-volume-usd': 'bc_txvolusd'}
# Blockchain.com's full-history files can lag a week or more behind its short windows, so fetch both and let the recent window win.
for chart, name in BC.items():
    out = {}
    for span in ('all', '60days'):
        try:
            j = get(f'https://api.blockchain.info/charts/{chart}?timespan={span}&sampled=false&format=json')
            for p in j.get('values', []):
                out[dt.datetime.fromtimestamp(p['x'], UTC).date().isoformat()] = sig(p['y'])
        except Exception as e:
            log('blockchain.com', chart, span, 'FAILED', str(e)[:200])
        time.sleep(0.5)
    if out: series[name] = out; log('blockchain.com', chart, len(out), 'newest', max(out))

# Fill gaps in Coin Metrics series from Blockchain.com where the meaning matches
for cm, bc in (('HashRate', 'bc_hashrate'), ('DiffMean', 'bc_difficulty'), ('TxCnt', 'bc_txcnt')):
    if not series.get(cm) and series.get(bc): series[cm] = series[bc]; log('using blockchain.com for', cm)


def last_day(d): return max(d) if d else None
yday = (dt.datetime.now(UTC).date() - dt.timedelta(days=1)).isoformat()

# Difficulty only changes every 2,016 blocks. Add retarget points from mempool.space, then carry the
# value forward day by day, which is exact between retargets.
dif = series.get('DiffMean') or {}
try:
    for a in get('https://mempool.space/api/v1/mining/difficulty-adjustments'):
        # [timestamp, height, difficulty, change]
        day = dt.datetime.fromtimestamp(a[0], UTC).date().isoformat()
        if not dif or day > last_day(dif): dif[day] = sig(a[2])
    log('mempool.space difficulty newest retarget', max(dif) if dif else None)
except Exception as e:
    log('mempool.space difficulty FAILED', str(e)[:200])
if dif:
    cur, v = dt.date.fromisoformat(min(dif)), None
    while cur.isoformat() <= yday:
        k = cur.isoformat(); v = dif.get(k, v)
        if v is not None: dif[k] = v
        cur += dt.timedelta(days=1)
    series['DiffMean'] = dif

# Miner revenue (block subsidy + fees, in dollars): extend Blockchain.com's series with the same sum from
# Coin Metrics when Blockchain.com is behind.
mr, iss, fee, cap, sup = (series.get(k) or {} for k in ('bc_minerrev', 'IssTotUSD', 'FeeTotNtv', 'CapMrktCurUSD', 'SplyCur'))
if mr and iss:
    n = 0
    for day in sorted(iss):
        if day <= last_day(mr): continue
        px = cap.get(day) / sup.get(day) if cap.get(day) and sup.get(day) else None
        if px and fee.get(day) is not None: mr[day] = sig(iss[day] + fee[day] * px); n += 1
    if n: log('miner revenue: filled', n, 'recent days from Coin Metrics')
# On-chain dollar volume: when Blockchain.com is behind, estimate the missing days from Coin Metrics'
# transaction count and price, using the median bitcoin moved per transaction over Blockchain.com's last 30 days.
# Capped at 30 days, so a long outage still shows up as stale instead of being papered over.
tv, tx = series.get('bc_txvolusd') or {}, series.get('TxCnt') or {}
px = lambda d: cap[d] / sup[d] if cap.get(d) and sup.get(d) else None
if tv and tx and last_day(tv) < yday:
    recent = [d for d in sorted(tv)[-30:] if tx.get(d) and px(d)]
    per = sorted(tv[d] / px(d) / tx[d] for d in recent)
    if len(per) >= 20:
        btc_per_tx, n, lim = per[len(per) // 2], 0, (dt.date.fromisoformat(last_day(tv)) + dt.timedelta(days=30)).isoformat()
        for d in sorted(tx):
            if last_day(tv) < d <= lim and px(d): tv[d] = sig(tx[d] * btc_per_tx * px(d)); n += 1
        log('tx volume: estimated', n, 'recent days from transaction count,', round(btc_per_tx, 3), 'BTC per transaction')

for k in ('UTXOCnt', 'bc_minerrev', 'bc_txvolusd', 'DiffMean', *EX):
    log('newest', k, last_day(series.get(k) or {}))

today = dt.datetime.now(UTC).date()
packed = {}
KEEP = set(CM) | set(EX) | {'UTXOCnt', 'DiffMean', 'bc_minerrev', 'bc_txvolusd'}
for name, d in series.items():
    if not d or name not in KEEP: continue
    days = sorted(k for k in d if k < today.isoformat())
    if not days: continue
    start = dt.date.fromisoformat(days[0]); end = dt.date.fromisoformat(days[-1])
    vals, cur = [], start
    while cur <= end:
        vals.append(d.get(cur.isoformat())); cur += dt.timedelta(days=1)
    packed[name] = {'start': start.isoformat(), 'v': vals}
with open('data/onchain.json', 'w') as f:
    json.dump({'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'),
               'source': 'Coin Metrics community data (CC license), Blockchain.com Charts API', 'm': packed}, f, separators=(',', ':'))
log('wrote onchain.json with', len(packed), 'metrics')

try:
    j = get('https://api.alternative.me/fng/?limit=0&format=json')
    rows = sorted((dt.datetime.fromtimestamp(int(r['timestamp']), UTC).date().isoformat(), int(r['value'])) for r in j['data'])
    start = dt.date.fromisoformat(rows[0][0]); d = dict(rows); vals, cur = [], start
    while cur.isoformat() <= rows[-1][0]:
        vals.append(d.get(cur.isoformat())); cur += dt.timedelta(days=1)
    with open('data/fng.json', 'w') as f:
        json.dump({'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'), 'source': 'alternative.me Crypto Fear & Greed Index', 'start': start.isoformat(), 'v': vals}, f, separators=(',', ':'))
    log('wrote fng.json', len(vals), 'days')
except Exception:
    log('fear & greed FAILED', traceback.format_exc()[-400:])

with open('data/onchain-log.txt', 'w') as f: f.write(dt.datetime.now(UTC).isoformat() + '\n' + '\n'.join(LOG) + '\n')
