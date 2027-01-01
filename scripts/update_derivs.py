"""Free bitcoin derivatives data -> data/derivs.json and data/derivs-log.txt.

Funding rate: what traders holding perpetual futures pay each other every 8 hours. Positive = longs pay shorts
(crowded longs); negative = shorts pay longs (crowded shorts). Saved as a daily average, in % per 8 hours.
  1. BitMEX XBTUSD (from 2016, public API, no key)
  2. Deribit BTC-PERPETUAL (from 2019)
  3. Binance BTCUSDT (from 2019; often blocks U.S. servers)
  4. OKX BTC-USDT-SWAP (recent months)
  5. Kraken Futures PI_XBTUSD / PF_XBTUSD (from 2018, serves U.S. servers)
  6. Hyperliquid BTC (from 2023, serves U.S. servers)
Kraken and Hyperliquid settle funding hourly; their rates are scaled to 8 hours to match the others.
Open interest: no free source offers years of history, so today's total from each reachable venue is appended
every day and the history builds from here.
New data is merged into what's already saved, so a failed run never erases history.
"""
import json, os, time, datetime as dt, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, LOG = os.path.join(ROOT, 'data', 'derivs.json'), os.path.join(ROOT, 'data', 'derivs-log.txt')
UA = {'User-Agent': 'Mozilla/5.0 (compatible; Keys and BonesData/1.0; +https://keysandbones.com)'}
log = []
def get(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r: return json.loads(r.read())
day = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).date().isoformat()

def bitmex(since):
    out, start = {}, since
    try:
        while True:
            rows = get(f'https://www.bitmex.com/api/v1/funding?symbol=XBTUSD&count=500&startTime={start}&reverse=false')
            if not rows: break
            for r in rows: out.setdefault(r['timestamp'][:10], []).append(r['fundingRate'] * 100)
            if len(rows) < 500: break
            start = rows[-1]['timestamp']; time.sleep(1.1)
        log.append(f'bitmex: {len(out)} days'); return out
    except Exception as e: log.append(f'bitmex failed after {len(out)} days: {type(e).__name__}: {str(e)[:100]}'); return out

def deribit(since_ms):
    out, t = {}, since_ms
    try:
        now = int(time.time() * 1000)
        while t < now:
            end = min(now, t + 30 * 864e5)
            j = get(f'https://www.deribit.com/api/v2/public/get_funding_rate_history?instrument_name=BTC-PERPETUAL&start_timestamp={int(t)}&end_timestamp={int(end)}')
            for r in j.get('result', []): out.setdefault(day(r['timestamp']), []).append(r['interest_8h'] * 100)
            t = end; time.sleep(0.3)
        log.append(f'deribit: {len(out)} days'); return out
    except Exception as e: log.append(f'deribit failed after {len(out)} days: {type(e).__name__}: {str(e)[:100]}'); return out

def binance(since_ms):
    out, t = {}, since_ms
    try:
        while True:
            rows = get(f'https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&startTime={int(t)}&limit=1000')
            if not rows: break
            for r in rows: out.setdefault(day(r['fundingTime']), []).append(float(r['fundingRate']) * 100)
            if len(rows) < 1000: break
            t = rows[-1]['fundingTime'] + 1; time.sleep(0.3)
        log.append(f'binance: {len(out)} days'); return out
    except Exception as e: log.append(f'binance failed after {len(out)} days: {type(e).__name__}: {str(e)[:100]}'); return out

def okx():
    out = {}
    try:
        for r in get('https://www.okx.com/api/v5/public/funding-rate-history?instId=BTC-USDT-SWAP&limit=100')['data']:
            out.setdefault(day(int(r['fundingTime'])), []).append(float(r['realizedRate'] or r['fundingRate']) * 100)
        log.append(f'okx: {len(out)} days'); return out
    except Exception as e: log.append(f'okx failed: {type(e).__name__}: {str(e)[:100]}'); return out

def kraken():
    out = {}
    for sym in ('PI_XBTUSD', 'PF_XBTUSD'):
        try:
            j = get(f'https://futures.kraken.com/derivatives/api/v4/historicalfundingrates?symbol={sym}', timeout=60)
            n = 0
            for r in j.get('rates', []):
                d = r['timestamp'][:10]; out.setdefault(d, []).append(float(r['relativeFundingRate']) * 8 * 100); n += 1
            log.append(f'kraken {sym}: {n} rates')
        except Exception as e: log.append(f'kraken {sym} failed: {type(e).__name__}: {str(e)[:100]}')
    log.append(f'kraken: {len(out)} days'); return out

def hyperliquid(since_ms):
    out, t = {}, max(since_ms, 1683849600000)
    try:
        now = int(time.time() * 1000)
        while t < now:
            req = urllib.request.Request('https://api.hyperliquid.xyz/info', data=json.dumps({'type': 'fundingHistory', 'coin': 'BTC', 'startTime': int(t)}).encode(), headers={**UA, 'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as r: rows = json.loads(r.read())
            if not rows: break
            for r in rows: out.setdefault(day(r['time']), []).append(float(r['fundingRate']) * 8 * 100)
            if len(rows) < 500: break
            t = rows[-1]['time'] + 1; time.sleep(0.4)
        log.append(f'hyperliquid: {len(out)} days'); return out
    except Exception as e: log.append(f'hyperliquid failed after {len(out)} days: {type(e).__name__}: {str(e)[:100]}'); return out

def hl_oi():
    req = urllib.request.Request('https://api.hyperliquid.xyz/info', data=json.dumps({'type': 'metaAndAssetCtxs'}).encode(), headers={**UA, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r: meta, ctx = json.loads(r.read())
    k = [a['name'] for a in meta['universe']].index('BTC'); return float(ctx[k]['openInterest']) * float(ctx[k]['markPx'])

def kraken_oi():
    for t in get('https://futures.kraken.com/derivatives/api/v3/tickers')['tickers']:
        if t.get('symbol') == 'PF_XBTUSD': return float(t['openInterest']) * float(t['markPrice'])
    raise ValueError('no PF_XBTUSD')

def open_interest():
    tot, parts = 0.0, {}
    for name, fn in [('deribit', lambda: get('https://www.deribit.com/api/v2/public/get_book_summary_by_instrument?instrument_name=BTC-PERPETUAL')['result'][0]['open_interest']),  # USD
                     ('bitmex', lambda: get('https://www.bitmex.com/api/v1/instrument?symbol=XBTUSD')[0]['openInterest']),  # USD contracts
                     ('binance', lambda: float(get('https://fapi.binance.com/fapi/v1/openInterest?symbol=BTCUSDT')['openInterest']) * float(get('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT')['markPrice'])),
                     ('okx', lambda: float(get('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP')['data'][0]['oiUsd'])),
                     ('kraken', kraken_oi), ('hyperliquid', hl_oi)]:
        try: v = float(fn()); parts[name] = round(v); tot += v
        except Exception as e: log.append(f'open interest {name} failed: {type(e).__name__}')
    return round(tot), parts


MON = {m: i + 1 for i, m in enumerate(['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'])}
def deribit_expiry(code):
    """'27MAR26' -> date (Deribit contracts expire 08:00 UTC on that day)."""
    return dt.date(2000 + int(code[-2:]), MON[code[-5:-2]], int(code[:-5]))

def term_structure():
    """Deribit dated futures today: annualized premium of each expiry over the index, and the 90-day point."""
    rows = get('https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=future')['result']
    today_d, curve = dt.date.today(), []
    for r in rows:
        name = r.get('instrument_name', '')
        idx = r.get('estimated_delivery_price') or r.get('underlying_price')   # the BTC index the contract settles on
        if 'PERPETUAL' in name or r.get('mark_price') is None or not idx: continue
        days = (deribit_expiry(name.split('-')[1]) - today_d).days
        if days < 7: continue                              # the last week before expiry is too noisy to annualize
        prem = r['mark_price'] / idx - 1
        curve.append([deribit_expiry(name.split('-')[1]).isoformat(), days, round(prem * 365 / days * 100, 2), round(r.get('open_interest') or 0)])
    curve.sort(key=lambda c: c[1])
    if len(curve) < 2: raise ValueError('fewer than two dated futures')
    # 90-day annualized basis, interpolated between the expiries either side
    lo = [c for c in curve if c[1] <= 90]; hi = [c for c in curve if c[1] >= 90]
    a, b = (lo[-1] if lo else curve[0]), (hi[0] if hi else curve[-1])
    b90 = a[2] if a[1] == b[1] else a[2] + (b[2] - a[2]) * (90 - a[1]) / (b[1] - a[1])
    return curve, round(b90, 2)

def options_oi():
    """Deribit options open interest by side and by expiry (in BTC)."""
    rows = get('https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=option')['result']
    calls = puts = 0.0; by = {}
    for r in rows:
        parts = r.get('instrument_name', '').split('-')
        if len(parts) != 4: continue
        oi_ = float(r.get('open_interest') or 0)
        e = deribit_expiry(parts[1]).isoformat(); by.setdefault(e, [0.0, 0.0])
        if parts[3] == 'C': calls += oi_; by[e][0] += oi_
        else: puts += oi_; by[e][1] += oi_
    if not calls: raise ValueError('no call open interest')
    return round(calls), round(puts), [[e, round(c), round(p)] for e, (c, p) in sorted(by.items())]

def okx_history():
    """OKX's public trading statistics: daily open interest (USD, all its BTC contracts) and the options put/call
    ratio (open interest and volume). They reach back a few months, which seeds history our own recording can't."""
    oi_ = get('https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-volume?ccy=BTC&period=1D')['data']
    pcr = get('https://www.okx.com/api/v5/rubik/stat/option/open-interest-volume-ratio?ccy=BTC&period=1D')['data']
    day = lambda ts: dt.datetime.fromtimestamp(int(ts) / 1000, dt.timezone.utc).date().isoformat()
    return ({day(r[0]): round(float(r[1])) for r in oi_}, {day(r[0]): [round(float(r[1]), 3), round(float(r[2]), 3)] for r in pcr})

old = {}
try: old = json.load(open(OUT))
except Exception: pass
fund = dict(zip(old.get('funding', {}).get('d', []), old.get('funding', {}).get('v', [])))
# 2020-2023 base from an open MIT-licensed dataset (data/funding-seed.json); live sources overwrite the days they cover
try:
    seed = json.load(open(os.path.join(ROOT, 'data', 'funding-seed.json')))
    for d, v in zip(seed['d'], seed['v']): fund.setdefault(d, v)
except Exception as e: log.append(f'seed not loaded: {e}')
srcs = old.get('funding', {}).get('src', {})
last = max(fund) if fund else '2016-05-01'
since = (dt.date.fromisoformat(last) - dt.timedelta(days=3)).isoformat()
since_ms = int(dt.datetime.fromisoformat(since).replace(tzinfo=dt.timezone.utc).timestamp() * 1000)
got = {}
for name, data in [('bitmex', bitmex(since)), ('deribit', deribit(max(since_ms, 1556668800000))), ('binance', binance(max(since_ms, 1568102400000))), ('okx', okx()), ('kraken', kraken()), ('hyperliquid', hyperliquid(since_ms if '2024-06-01' in fund and '2025-06-01' in fund else 0))]:
    for d, vals in data.items(): got.setdefault(d, {})[name] = sum(vals) / len(vals)
today = dt.date.today().isoformat()
for d, by in got.items():
    if d >= today: continue                       # only finished days
    fund[d] = round(sum(by.values()) / len(by), 5); srcs[d] = '+'.join(sorted(by))
days = sorted(fund)
oi = old.get('oi', {'d': [], 'v': [], 'parts': []})
tot, parts = open_interest()
if tot and (not oi['d'] or oi['d'][-1] != today):
    oi['d'].append(today); oi['v'].append(tot); oi['parts'].append(parts)
# --- futures basis, options and OKX history (each part is kept from yesterday if its source fails) ---
extra = {k: old.get(k) for k in ('term', 'basis', 'opt', 'pcr', 'okxoi') if old.get(k)}
basis = extra.get('basis') or {'d': [], 'v': []}
try:
    curve, b90 = term_structure()
    extra['term'] = {'asof': today, 'curve': curve}
    if not basis['d'] or basis['d'][-1] != today: basis['d'].append(today); basis['v'].append(b90)
    else: basis['v'][-1] = b90
    extra['basis'] = basis; log.append(f'futures basis: 90-day {b90}% a year from {len(curve)} Deribit expiries')
except Exception as e: log.append(f'futures basis failed: {type(e).__name__}: {str(e)[:100]}')
optd = extra.get('opt') or {'d': [], 'calls': [], 'puts': []}
try:
    c, p_, by = options_oi()
    if not optd['d'] or optd['d'][-1] != today: optd['d'].append(today); optd['calls'].append(c); optd['puts'].append(p_)
    optd['byExpiry'] = by; optd['asof'] = today
    extra['opt'] = optd; log.append(f'options: Deribit open interest {c} BTC calls, {p_} BTC puts')
except Exception as e: log.append(f'options failed: {type(e).__name__}: {str(e)[:100]}')
try:
    ooi, pcr = okx_history()
    m1 = dict(zip((extra.get('okxoi') or {}).get('d', []), (extra.get('okxoi') or {}).get('v', []))); m1.update(ooi)
    m2 = dict(zip((extra.get('pcr') or {}).get('d', []), (extra.get('pcr') or {}).get('v', []))); m2.update(pcr)
    extra['okxoi'] = {'d': sorted(m1), 'v': [m1[d] for d in sorted(m1)]}
    extra['pcr'] = {'d': sorted(m2), 'v': [m2[d] for d in sorted(m2)], 'note': '[open-interest ratio, volume ratio], puts / calls, OKX'}
    log.append(f'okx history: {len(m1)} days of open interest, {len(m2)} days of put/call')
except Exception as e: log.append(f'okx history failed: {type(e).__name__}: {str(e)[:100]}')
json.dump({'updated': today, 'note': 'funding: daily mean % per 8 hours across reachable venues; oi: USD, total of reachable venues; basis: Deribit 90-day annualized futures premium, %; opt: Deribit option open interest, BTC; pcr and okxoi: OKX trading statistics',
           'funding': {'d': days, 'v': [fund[d] for d in days], 'src': {d: srcs.get(d, '') for d in days[-60:]}}, 'oi': oi, **extra}, open(OUT, 'w'), separators=(',', ':'))
log.append(f'saved funding for {len(days)} days ({days[0] if days else "-"} to {days[-1] if days else "-"}); open interest today ${tot / 1e9:.2f}B from {sorted(parts)}')
open(LOG, 'w').write('\n'.join(log) + '\n'); print('\n'.join(log))
