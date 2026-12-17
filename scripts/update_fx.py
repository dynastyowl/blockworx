"""Daily exchange rates so prices can be shown in other currencies -> data/fx.json.

Source: Yahoo Finance daily closes for the currency pairs below (no key needed).
Every series is stored as units of that currency per 1 US dollar, one value per calendar day from 2010-07-17
(the first day of bitcoin price history on the site), carried forward over weekends and holidays.
Run daily: python scripts/update_fx.py
"""
import json, time, urllib.request
from datetime import date, datetime, timedelta, timezone

PAIRS = {  # currency: (Yahoo symbol, True if the quote is USD per unit and must be inverted)
    'EUR': ('EURUSD=X', True), 'GBP': ('GBPUSD=X', True), 'JPY': ('JPY=X', False),
    'CAD': ('CAD=X', False), 'CHF': ('CHF=X', False), 'AUD': ('AUDUSD=X', True),
}
START = date(2010, 7, 17)


def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            last = e; time.sleep(2 * (k + 1))
    raise RuntimeError(f'{url[:90]}: {last!r}')


try:
    old = json.load(open('data/fx.json'))
except Exception:
    old = {'start': START.isoformat(), 'ccy': {}}

out, today = {}, datetime.now(timezone.utc).date()
for ccy, (sym, invert) in PAIRS.items():
    try:
        j = get(f'https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1=1262304000&period2={int(time.time()) + 86400}&interval=1d')
        r = j['chart']['result'][0]
        px = {}
        for ts, c in zip(r['timestamp'], r['indicators']['quote'][0]['close']):
            if c and c > 0: px[datetime.fromtimestamp(ts, timezone.utc).date().isoformat()] = (1 / c) if invert else c
        vals, cur, last = [], START, None
        first = min(px)
        while cur <= today:
            k = cur.isoformat()
            if k in px: last = px[k]
            vals.append(float(f'{(last if last else px[first]):.6g}'))
            cur += timedelta(days=1)
        out[ccy] = vals
        print('fx', ccy, len(px), 'quotes, newest', max(px))
    except Exception as e:
        print('fx', ccy, 'FAILED, keeping the last copy:', str(e)[:150])
        if ccy in old.get('ccy', {}): out[ccy] = old['ccy'][ccy]
    time.sleep(0.3)

json.dump({'updated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'start': START.isoformat(),
           'note': 'units of each currency per 1 US dollar, daily, carried forward over weekends; source: Yahoo Finance',
           'ccy': out}, open('data/fx.json', 'w'), separators=(',', ':'))
json.dump({'date': today.isoformat(), 'r': {k: v[-1] for k, v in out.items()}}, open('data/fx-latest.json', 'w'), separators=(',', ':'))
print('wrote fx.json with', len(out), 'currencies')
