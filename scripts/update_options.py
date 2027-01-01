"""Bitcoin options-implied volatility from OKX's public option summary (no key needed). Picks the listed expiry closest
to one year (or the longest available), takes the mark implied volatility of the strike nearest the forward price,
and writes data/options.json. The valuation page turns it into a one-year price range. Runs in the daily job; if OKX
is unreachable the page falls back to realized volatility and says so."""
import json, os, sys, urllib.request
from datetime import datetime, timezone
ROOT = os.path.join(os.path.dirname(__file__), '..')
url = 'https://www.okx.com/api/v5/public/opt-summary?uly=BTC-USD'
try:
    req = urllib.request.Request(url, headers={'User-Agent': 'keysandbones.com data job'})
    rows = json.load(urllib.request.urlopen(req, timeout=30))['data']
except Exception as e:
    print(f'options: OKX FAILED {e}', file=sys.stderr); sys.exit(0)
now = datetime.now(timezone.utc)
by = {}
for r in rows:
    try:
        _, _, exp, k, _ = r['instId'].split('-')
        d = datetime.strptime(exp, '%y%m%d').replace(tzinfo=timezone.utc, hour=8)
        iv, fwd = float(r.get('markVol') or 0), float(r.get('fwdPx') or 0)
        if iv <= 0 or fwd <= 0: continue
        by.setdefault(exp, {'d': d, 'fwd': fwd, 'pts': []})['pts'].append((abs(float(k) - fwd), iv, float(k)))
    except Exception:
        continue
curve = []
for exp, v in by.items():
    days = (v['d'] - now).total_seconds() / 86400
    if days < 7: continue
    atm = sorted(v['pts'])[:2]                      # the two strikes nearest the forward
    curve.append({'expiry': v['d'].strftime('%Y-%m-%d'), 'days': round(days, 1), 'iv': round(sum(p[1] for p in atm) / len(atm), 4), 'fwd': v['fwd']})
curve.sort(key=lambda c: c['days'])
if not curve:
    print('options: no usable expiries', file=sys.stderr); sys.exit(0)
pick = min(curve, key=lambda c: abs(c['days'] - 365))
out = {'asof': now.strftime('%Y-%m-%d'), 'src': 'OKX', 'expiry': pick['expiry'], 'days': pick['days'], 'atmIV': pick['iv'], 'fwd': pick['fwd'], 'curve': curve}
json.dump(out, open(os.path.join(ROOT, 'data/options.json'), 'w'), separators=(',', ':'))
print(f"options: {len(curve)} expiries, using {pick['expiry']} ({pick['days']:.0f} days) ATM IV {pick['iv']*100:.1f}% fwd {pick['fwd']:.0f}")
