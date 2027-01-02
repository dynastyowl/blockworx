"""Data freshness check. Looks at the newest data point in every feed (not just the file's timestamp),
writes data/health.json, and exits 1 if anything has stopped updating so the workflow fails and GitHub emails the owner."""
import json, os, re, sys, datetime as dt
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
today = dt.datetime.now(dt.timezone.utc).date()
D = lambda s: dt.date.fromisoformat(s[:10]) if len(s) >= 10 else dt.date.fromisoformat(s + '-01')
def load(n):
    try: return json.load(open(os.path.join(ROOT, 'data', n)))
    except Exception as e: return None
checks = []  # (feed, newest date, allowed age in days)
b = load('btc-daily.json')
checks.append(('Bitcoin daily price', D(b['end']) if b else None, 3))
f = load('fng.json')
checks.append(('Fear & Greed index', D(f['start']) + dt.timedelta(days=len(f['v']) - 1) if f else None, 5))
o = load('onchain.json')
for k, s in (o or {}).get('m', {}).items():
    checks.append((f'On-chain: {k}', D(s['start']) + dt.timedelta(days=len(s['v']) - 1), 7))
def series(label, s):
    ds = [D(x) for x in s['d'][-7:]]
    gaps = sorted((ds[i + 1] - ds[i]).days for i in range(len(ds) - 1)) or [30]
    gap = gaps[len(gaps) // 2]  # typical spacing: daily 1, weekly 7, monthly ~30, quarterly ~91, annual 365
    checks.append((label, ds[-1], 2 * gap + 35))  # allows normal publishing lag plus one missed release (and holiday weeks)
m = load('macro.json')
for k, s in (m or {}).get('s', {}).items(): series(f'FRED: {k}', s)
p = load('prices.json')
for k, s in (p or {}).get('s', {}).items(): series(f'Prices: {k}', s)
au = load('gold.json')
checks.append(('Gold daily price', D(au['d'][-1]) if au else None, 6))
fr = load('froth-src.json')
checks.append(('Strategy (MSTR) share price', D(max(fr['mstrPx'])) if fr and fr.get('mstrPx') else None, 5))
op = load('options.json')
checks.append(('Options implied volatility (OKX)', D(op['asof']) if op else None, 4))
tq = load('treasuries.json')
if tq:
    for s, q in tq.get('quotes', {}).items():
        if q: checks.append((f'Treasury stock price {s}', D(q['t']), 5))
dv = load('derivs.json')
checks.append(('Funding rates', D(dv['funding']['d'][-1]) if dv else None, 4))
lq = load('liquidity.json')
for k, s in (lq or {}).get('s', {}).items(): series(f'Liquidity: {k}', s)
t = load('tsp.json')
checks.append(('TSP share prices', D(max(t['m'])) if t else None, 45))
nw = (load('news.json') or {}).get('stories') or []
checks.append(('Bitcoin headlines', D(max(x['d'] for x in nw)) if nw else None, 3))
for n, days in (('Bitcoin Magazine', 10), ('Cointelegraph', 10), ('The Block', 14), ('Bitcoin Optech', 28)):
    ds = [x['d'] for x in nw if n in [o[0] for o in x['o']]]
    checks.append((f'Headlines: {n}', D(max(ds)) if ds else None, days))
checks.append(('Exchange fees (checked by hand)', D((load('exchanges.json') or {'checked': '2000-01-01'})['checked']), 45))
# This week in bitcoin: the issue the homepage button opens, if its page exists. Issues end on Sundays and the next one
# is written just after Sunday's close, so on Monday (UTC) last week's issue is 8 days old and this fails.
def weekly_issue():
    try:
        w = re.search(r'id="wkLink" href="/weekly/(\d{4}-\d{2}-\d{2})/"', open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).group(1)
        return D(w) if os.path.isfile(os.path.join(ROOT, 'weekly', w, 'index.html')) else None
    except Exception: return None
checks.append(('Weekly issue (This week in bitcoin)', weekly_issue(), 7))
# The homepage has to show the newest close we hold. If a page script breaks, the data moves on and the page doesn't.
def homepage():
    try:
        m = re.search(r'([A-Z][a-z]{2} \d{1,2}, 20\d\d) &middot;', open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read())
        return dt.datetime.strptime(m.group(1), '%b %d, %Y').date()
    except Exception: return None
checks.append(('Homepage price date', homepage(), (today - D(b['end'])).days if b else 1))
wh = load('whales.json')
if wh: checks.append(('Whale watch week', dt.datetime.fromtimestamp(wh['updated'], dt.timezone.utc).date(), 3))
for n in ('macro.json', 'prices.json', 'everyday.json', 'tsp.json', 'btc-daily.json'):
    if load(n) is None: checks.append((f'File {n}', None, 0))
if b:
    last = {'c': b['c'][-1], 'date': b['end']}
    # block height at the end of the last full day of on-chain data, so the ticker can estimate the
    # current height and halving countdown when the live mempool feed can't be reached
    try:
        bc = load('onchain.json')['m']['BlkCnt']
        last['height'] = int(sum(x or 0 for x in bc['v']))
        last['heightAt'] = (dt.date.fromisoformat(bc['start']) + dt.timedelta(days=len(bc['v']))).isoformat()
    except Exception:
        pass
    json.dump(last, open(os.path.join(ROOT, 'data', 'last.json'), 'w'))
# Minor feeds back a single chart and nothing else on the site (no headline number, gauge or model).
# When one falls behind it is listed and flagged on the status page, but it doesn't fail the job or turn the
# site-wide footer red. Blockchain.com's UTXO count is the only source for that series; no free alternative exists.
MINOR = {'Whale watch week', 'Exchange fees (checked by hand)', 'On-chain: UTXOCnt', 'Headlines: Bitcoin Magazine', 'Headlines: Cointelegraph', 'Headlines: The Block', 'Headlines: Bitcoin Optech'}
rows, stale, minor = [], [], []
for name, newest, allowed in checks:
    age = (today - newest).days if newest else None
    ok = age is not None and age <= allowed
    rows.append({'feed': name, 'newest': newest.isoformat() if newest else None, 'age_days': age, 'allowed_days': allowed, 'ok': ok, 'minor': name in MINOR})
    if not ok:
        msg = f'{name}: newest data {newest or "missing"} ({age if age is not None else "?"} days old, allowed {allowed})'
        (minor if name in MINOR else stale).append(msg)
json.dump({'checked': today.isoformat(), 'checked_at': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'ok': not stale, 'stale': stale, 'minor': minor, 'feeds': rows}, open(os.path.join(ROOT, 'data', 'health.json'), 'w'), indent=1)
print(f'{len(rows)} feeds checked, {len(stale)} stale, {len(minor)} minor feeds behind')
for s in minor: print('MINOR', s)
for s in stale: print('STALE', s)
if stale:
    with open(os.path.join(ROOT, 'data', 'stale.md'), 'w') as fh:
        fh.write('The daily data job found feeds that have stopped updating:\n\n' + '\n'.join('- ' + s for s in stale) +
                 '\n\nCheck the latest **Update price and on-chain data** run log for errors. Details are in `data/health.json`. This issue closes itself once every feed is current again.\n')
    sys.exit(1)
