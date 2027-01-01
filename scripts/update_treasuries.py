"""Bitcoin treasury companies: adds daily share prices (Yahoo Finance) to the hand-maintained data/treasuries-src.json
and computes each company's fundamentals. Writes data/treasuries.json. Runs in the daily job.

Definitions (money in USD millions):
  BTC NAV            = bitcoin held x bitcoin price (latest daily close in data/btc-daily.json)
  Market cap         = basic shares x share price
  Enterprise value   = market cap + debt + preferred - cash            (Strategy's own definition)
  mNAV               = enterprise value / BTC NAV
  Net asset value    = BTC NAV + cash - debt - preferred  (what's left for common shareholders)
  Premium to NAV     = market cap / net asset value                    (above 1 = paying more than the bitcoin is worth)
  Liability cover    = (debt + preferred - cash) / bitcoin held        (bitcoin price at which the bitcoin just covers what ranks ahead of the common stock)
"""
import json, os, sys, time, urllib.request
from datetime import datetime, timezone
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = json.load(open(os.path.join(ROOT, 'data/treasuries-src.json')))
prev = {}
try: prev = json.load(open(os.path.join(ROOT, 'data/treasuries.json'))).get('quotes', {})
except Exception: pass

def quote(sym):
    url = f'https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range=5d&interval=1d'
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (keysandbones.com data job)'})
            m = json.load(urllib.request.urlopen(req, timeout=20))['chart']['result'][0]['meta']
            return {'p': m['regularMarketPrice'], 'cur': m.get('currency'), 't': datetime.fromtimestamp(m['regularMarketTime'], timezone.utc).strftime('%Y-%m-%d')}
        except Exception as e:
            err = e; time.sleep(2)
    print(f'treasuries: {sym} FAILED {err}', file=sys.stderr)
    return prev.get(sym)
import urllib.parse
syms = {c['yahoo'] for c in src['companies']} | {c['fx'] for c in src['companies'] if c.get('fx')} | {c['t'] for c in src['credit']}
quotes = {s: quote(s) for s in sorted(syms)}
bd = json.load(open(os.path.join(ROOT, 'data/btc-daily.json')))
btc_px = bd['c'][-1]; btc_d = bd.get('end') or bd['start']
out = []
for c in src['companies']:
    q = quotes.get(c['yahoo']); fx = quotes.get(c['fx'])['p'] if c.get('fx') and quotes.get(c['fx']) else 1.0
    r = dict(c)
    if not q: out.append(r); continue
    px = q['p'] / fx if c['cur'] != 'USD' else q['p']   # USD per share
    to_usd = (lambda v: v / fx) if c['cur'] != 'USD' else (lambda v: v)
    debt, pref, cash = to_usd(c['debt']), to_usd(c['pref']), to_usd(c['cash'])
    nav = c['btc'] * btc_px / 1e6
    mcap = c['shares'] * px
    dil = c['diluted'] or c['shares']
    ev = mcap + debt + pref - cash
    net = nav + cash - debt - pref
    r.update(price=round(q['p'], 4), priceUSD=round(px, 4), priceDate=q['t'], fxRate=fx if c.get('fx') else None,
             debtUSD=round(debt, 1), prefUSD=round(pref, 1), cashUSD=round(cash, 1),
             nav=round(nav, 1), mcap=round(mcap, 1), mcapDil=round(dil * px, 1), ev=round(ev, 1), mnav=round(ev / nav, 3),
             netNav=round(net, 1), premium=round(mcap / net, 3) if net > 0 else None, netPerShare=round(net / dil, 4),
             satsPerShare=round(c['btc'] * 1e8 / (dil * 1e6), 1), leverage=round((debt + pref) / nav, 3),
             cover=round(max(0, (debt + pref - cash)) * 1e6 / c['btc']) if (debt + pref - cash) > 0 else 0,
             unrealized=round(btc_px / c['avgCost'] - 1, 4) if c.get('avgCost') else None)
    out.append(r)
credit = []
for k in src['credit']:
    q = quotes.get(k['t']); r = dict(k)
    if q: r.update(price=q['p'], priceDate=q['t'], yld=round(k['rate'] * k['stated'] / q['p'], 2) if k.get('rate') else None)
    credit.append(r)
res = {'updated': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'btc': btc_px, 'btcDate': btc_d, 'reviewed': src['reviewed'],
       'companies': out, 'credit': credit, 'others': src['others'], 'pending': src['pending'], 'exits': src['exits'], 'quotes': quotes}
json.dump(res, open(os.path.join(ROOT, 'data/treasuries.json'), 'w'), separators=(',', ':'))
print('treasuries: ' + ', '.join(f"{c['ticker']} mNAV {c.get('mnav')} prem {c.get('premium')}" for c in out) + f'; btc {btc_px}')
