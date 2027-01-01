"""US spot bitcoin ETFs: holdings, flows, trading volume and the GBTC premium, from free official sources.

Sources
  SEC EDGAR XBRL (data.sec.gov companyfacts): shares outstanding for each trust, from every 10-Q/10-K and the
      cover-page share count (dei:EntityCommonStockSharesOutstanding), plus GBTC's net asset value per share.
  Yahoo Finance daily closes and volume for each fund.
  data/btc-daily.json for the bitcoin price.

Method
  Bitcoin per share: a spot ETF trades within a fraction of a percent of its net asset value, so its close divided
  by bitcoin's close on the same day is its bitcoin per share. The daily ratio is noisy because the fund closes at
  4pm New York and bitcoin's daily close is at midnight UTC, so we use a 21-trading-day rolling median.
  For GBTC before it became an ETF (Jan 11, 2024) the share price traded far from NAV, so bitcoin per share comes
  from its reported NAV per share at each quarter end, interpolated between quarters.
  Bitcoin held = shares outstanding x bitcoin per share, at every date a filing reports a share count.
  Daily share counts are not public in a free, machine-readable form, so holdings and flows are quarterly (plus
  the newest cover-page count), not daily. The page says so.
Raw SEC values are cached in data/etfs-src.json so a failed fetch keeps the last good copy.
Run daily after update_prices: python scripts/update_etfs.py
"""
import json, math, os, statistics, time, urllib.request
from datetime import date, datetime, timedelta, timezone

UA = {'User-Agent': 'Keys and Bones data job admin@keysandbones.com', 'Accept': 'application/json'}
YUA = {'User-Agent': 'Mozilla/5.0'}
SRC = 'data/etfs-src.json'
CONVERTED = '2024-01-11'   # first day of trading for US spot bitcoin ETFs (GBTC converted the same day)
FUNDS = [  # ticker, SEC CIK, short name, sponsor
    ('IBIT', 1980994, 'iShares Bitcoin Trust', 'BlackRock'),
    ('FBTC', 1852317, 'Fidelity Wise Origin Bitcoin Fund', 'Fidelity'),
    ('GBTC', 1588489, 'Grayscale Bitcoin Trust', 'Grayscale'),
    ('BTC', 2015034, 'Grayscale Bitcoin Mini Trust', 'Grayscale'),
    ('TBIT', 1869699, '21Shares Bitcoin ETF (was ARKB)', '21Shares'),
    ('BITB', 1763415, 'Bitwise Bitcoin ETF', 'Bitwise'),
    ('HODL', 1838028, 'VanEck Bitcoin ETF', 'VanEck'),
    ('MSBT', 2103612, 'Morgan Stanley Bitcoin Trust', 'Morgan Stanley'),
    ('BRRR', 1841175, 'CoinShares Bitcoin ETF', 'CoinShares'),
    ('EZBC', 1992870, 'Franklin Bitcoin ETF', 'Franklin Templeton'),
    ('BTCO', 1855781, 'Invesco Galaxy Bitcoin ETF', 'Invesco Galaxy'),
    ('BTCW', 1850391, 'WisdomTree Bitcoin Fund', 'WisdomTree'),
]
YAHOO_ALIAS = {'TBIT': ['TBIT', 'ARKB']}   # renamed funds: try the new ticker first


def get(url, headers=UA):
    last = None
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            last = e; time.sleep(2 * (k + 1))
    raise RuntimeError(f'{url[:100]}: {last!r}')


def load(path, default=None):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


def D(s): return date.fromisoformat(s[:10])


# ---- bitcoin price -------------------------------------------------------------------------------------------
B = load('data/btc-daily.json')
B0 = D(B['start'])
BTC = {(B0 + timedelta(days=i)).isoformat(): c for i, c in enumerate(B['c']) if c}

# ---- SEC share counts (cached) -------------------------------------------------------------------------------
cache = load(SRC, {}) or {}
FORMS = ('10-Q', '10-K', '10-Q/A', '10-K/A', '10-KT')
for t, cik, _, _ in FUNDS:
    try:
        j = get(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json')
        g, d = j['facts'].get('us-gaap', {}), j['facts'].get('dei', {})
        pts = {}
        filed = {}
        def take(src, key, kind):
            # keep each value as first reported: later filings restate old share counts after a split
            for unit in src.get(key, {}).get('units', {}).values():
                for x in unit:
                    if x.get('form') in FORMS and x.get('val') is not None:
                        k = (kind, x['end'])
                        if k not in filed or x.get('filed', '') < filed[k]:
                            filed[k] = x.get('filed', ''); pts.setdefault(kind, {})[x['end']] = x['val']
        take(g, 'TemporaryEquitySharesOutstanding', 'sh'); take(g, 'SharesOutstanding', 'sh'); take(d, 'EntityCommonStockSharesOutstanding', 'sh')
        take(g, 'NetAssetValuePerShare', 'nav')
        for unit in g.get('InvestmentCompanyExpenseRatioBeforeIncentiveAllocation', {}).get('units', {}).values():
            for x in unit:
                if x.get('form') in FORMS: pts.setdefault('fee', {})[x['end']] = x['val']
        if pts.get('sh'): cache[t] = pts
        print('sec', t, len(pts.get('sh', {})), 'share counts')
    except Exception as e:
        print('sec', t, 'FAILED, keeping cache:', str(e)[:160])
    time.sleep(0.25)
json.dump(cache, open(SRC, 'w'), separators=(',', ':'))

# ---- Yahoo daily closes and volume ---------------------------------------------------------------------------
def yahoo(t):
    for sym in YAHOO_ALIAS.get(t, [t]):
        try:
            j = get(f'https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1=1420070400&period2={int(time.time()) + 86400}&interval=1d&events=split,div', YUA)
            r = j['chart']['result'][0]; q = r['indicators']['quote'][0]
            for ev in (r.get('events') or {}).get('splits', {}).values():
                CUTS.setdefault(t, set()).add(datetime.fromtimestamp(ev['date'], timezone.utc).date().isoformat())
            out = {}
            adj = (r['indicators'].get('adjclose') or [{}])[0].get('adjclose') or [None] * len(r['timestamp'])
            for ts, c, v, a in zip(r['timestamp'], q['close'], q['volume'], adj):
                if c: out[datetime.fromtimestamp(ts, timezone.utc).date().isoformat()] = (c, v or 0, a or c)
            if out: return out
        except Exception as e:
            print('yahoo', sym, 'FAILED', str(e)[:120])
    return {}

# Dates when Yahoo rescaled a fund's past prices: its share splits (read from Yahoo) and GBTC's July 31, 2024
# spin-off of the Mini Trust, which Yahoo adjusts for without listing an event.
CUTS = {'GBTC': {'2024-07-31'}}
PX = {}
for t, *_ in FUNDS:
    PX[t] = yahoo(t); print('yahoo', t, len(PX[t]), 'days'); time.sleep(0.3)


# ---- bitcoin per share ---------------------------------------------------------------------------------------
def bps_series(t):
    """date -> bitcoin per share for every trading day since the fund traded as a spot ETF."""
    days = sorted(d for d in PX[t] if d >= CONVERTED and d in BTC)
    ratio = [PX[t][d][0] / BTC[d] for d in days]
    out = {}
    for i, d in enumerate(days):
        w = ratio[max(0, i - 10): i + 11]
        out[d] = statistics.median(w)
    return out


def gbtc_nav_bps():
    """Before conversion: GBTC bitcoin per share from reported NAV per share at quarter ends, log-interpolated."""
    nav = cache.get('GBTC', {}).get('nav', {})
    pts = sorted((d, v / BTC[d]) for d, v in nav.items() if d in BTC and v and d < CONVERTED)
    return pts


BPS = {t: bps_series(t) for t, *_ in FUNDS}


def raw_bps(t, d):
    s = BPS[t]
    if not s: return None
    keys = sorted(s)
    if d <= keys[0]: return s[keys[0]] if (D(keys[0]) - D(d)).days < 20 else None
    return s[max(k for k in keys if k <= d)]


def regime(t, d):
    return sum(1 for c in CUTS.get(t, ()) if c <= d)


# Calibration: at each quarter end the fund reports its NAV per share, so its true bitcoin per share is NAV / bitcoin
# price. Dividing by our price-ratio estimate gives a factor that undoes Yahoo's rescaling of old prices (splits,
# the GBTC spin-off). Factors are only compared within the same stretch between rescalings.
K = {}
for t, *_ in FUNDS:
    pts = []
    for d, nav in (cache.get(t, {}).get('nav') or {}).items():
        rb = raw_bps(t, d)
        if d >= CONVERTED and d in BTC and rb and nav:
            pts.append((d, (nav / BTC[d]) / rb))
    K[t] = sorted(pts)


def k_at(t, d):
    same = [p for p in K[t] if regime(t, p[0]) == regime(t, d)]
    if not same: return 1.0
    near = sorted(same, key=lambda p: abs((D(p[0]) - D(d)).days))[:3]
    return statistics.median(f for _, f in near)


def bps_at(t, d):
    rb = raw_bps(t, d)
    return rb * k_at(t, d) if rb else None


# ---- holdings at each reported share count -------------------------------------------------------------------
funds_out, by_q, fund_pts = [], {}, {}
for t, cik, name, sponsor in FUNDS:
    sh = {d: v for d, v in (cache.get(t, {}).get('sh') or {}).items() if d >= '2024-01-01'}
    pts = []
    for d in sorted(sh):
        b = bps_at(t, d)
        if b and sh[d] > 1e5:
            pts.append([d, int(sh[d]), round(b, 8), round(sh[d] * b, 1)])
    # a share count filed after a split can be in post-split shares while its date is pre-split; drop any point
    # that disagrees with both of its neighbours by more than 45%
    clean = []
    for i, p in enumerate(pts):
        nb = [pts[j][3] for j in (i - 1, i + 1) if 0 <= j < len(pts)]
        if len(nb) == 2 and all(abs(p[3] / n - 1) > 0.45 for n in nb if n):   # interior points only: new funds grow fast
            print('etf', t, 'dropped outlier share count', p[0], p[1]); continue
        clean.append(p)
    pts = clean
    fee = None
    fees = cache.get(t, {}).get('fee') or {}
    if fees: fee = fees[max(fees)]
    px = PX[t]
    last_d = max(px) if px else None
    vol = [px[d][0] * px[d][1] for d in sorted(px)[-30:]] if px else []
    funds_out.append({
        't': t, 'name': name, 'sponsor': sponsor, 'cik': cik,
        'fee': fee,
        'pts': pts,                                            # [date, shares, btc per share, btc held]
        'held': pts[-1][3] if pts else None, 'heldAt': pts[-1][0] if pts else None,
        'bps': round(bps_at(t, max(BPS[t])), 8) if BPS[t] else None,
        'close': px[last_d][0] if last_d else None, 'closeAt': last_d,
        'vol30': round(sum(vol) / len(vol)) if vol else None,
        'first': min(d for d in px if d >= CONVERTED) if px and any(d >= CONVERTED for d in px) else None,
    })
    fund_pts[t] = pts

# quarter-end totals: for each fund, the reported share count nearest each quarter end (within 40 days)
def quarter_ends(a, b):
    y, m = a.year, 3 * ((a.month - 1) // 3) + 3
    while True:
        qe = (date(y, m, 28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
        if qe > b: return
        yield qe
        m += 3
        if m > 12: y, m = y + 1, m - 12
for qe in quarter_ends(D(CONVERTED), date.today()):
    for t, pts in fund_pts.items():
        near = [p for p in pts if abs((D(p[0]) - qe).days) <= 40]
        if near:
            p = min(near, key=lambda p: abs((D(p[0]) - qe).days))
            by_q.setdefault(qe.isoformat(), {})[t] = p[3]
            continue
        # no filing near the quarter end (often the year-end 10-K): interpolate between the filings either side
        bef = [p for p in pts if D(p[0]) < qe and (qe - D(p[0])).days <= 120]
        aft = [p for p in pts if D(p[0]) > qe and (D(p[0]) - qe).days <= 120]
        if bef and aft:
            (d0, h0), (d1, h1) = (D(bef[-1][0]), bef[-1][3]), (D(aft[0][0]), aft[0][3])
            by_q.setdefault(qe.isoformat(), {})[t] = h0 + (h1 - h0) * (qe - d0).days / (d1 - d0).days

quarters = sorted(by_q)
total_q = [[q, round(sum(by_q[q].values())), {k: round(v) for k, v in by_q[q].items()}] for q in quarters]

# ---- daily trading volume (all funds, USD) ---------------------------------------------------------------------
all_days = sorted({d for t in PX for d in PX[t] if d >= CONVERTED})
vol_daily = [[d, round(sum(PX[t][d][0] * PX[t][d][1] for t in PX if d in PX[t]))] for d in all_days]

# ---- GBTC premium or discount to NAV, before and after conversion --------------------------------------------
prem = []
nav_pts = gbtc_nav_bps()
gp = PX.get('GBTC', {})
for d in sorted(gp):
    if d not in BTC: continue
    if d < CONVERTED:
        before = [p for p in nav_pts if p[0] <= d]; after = [p for p in nav_pts if p[0] >= d]
        if not before or not after: continue
        (d0, b0), (d1, b1) = before[-1], after[0]
        if (D(d1) - D(d0)).days > 200: continue
        f = 0 if d1 == d0 else (D(d) - D(d0)).days / (D(d1) - D(d0)).days
        b = math.exp(math.log(b0) + f * (math.log(b1) - math.log(b0)))
    else:
        # after conversion GBTC trades at NAV: the ratio method can't measure its own premium, so we stop here
        break
    k0 = k_at('GBTC', CONVERTED)          # Yahoo's rescaling of GBTC's old closes (the 2024 spin-off)
    prem.append([d, round((gp[d][0] * k0 / (b * BTC[d]) - 1) * 100, 2)])

# ---- leveraged and inverse funds (kept apart: they hold futures and swaps, not bitcoin) -----------------------
LEV = [  # ticker, name, sponsor, daily leverage
    ('BITX', '2x Bitcoin Strategy ETF', 'Volatility Shares', 2), ('BITU', 'ProShares Ultra Bitcoin ETF', 'ProShares', 2),
    ('BTCL', 'T-Rex 2X Long Bitcoin Daily Target ETF', 'T-Rex / REX', 2),
    ('SBIT', 'ProShares UltraShort Bitcoin ETF', 'ProShares', -2), ('BTCZ', 'T-Rex 2X Inverse Bitcoin Daily Target ETF', 'T-Rex / REX', -2),
    ('BITI', 'ProShares Short Bitcoin ETF', 'ProShares', -1),
    ('BITO', 'ProShares Bitcoin ETF (futures, no leverage)', 'ProShares', 1),
]
lev_out, lv = [], {}
for t, name, sponsor, k in LEV:
    px = yahoo(t); time.sleep(0.3)
    if not px: continue
    days = sorted(px); lv[t] = (k, px)
    v30 = [px[d][0] * px[d][1] for d in days[-30:]]
    lev_out.append({'t': t, 'name': name, 'sponsor': sponsor, 'lev': k, 'first': days[0], 'start': days[0],
                    'c': [float(f'{px[d][2]:.6g}') for d in days], 'd': days,   # closes adjusted for distributions (BITO pays large ones) 'close': px[days[-1]][0], 'closeAt': days[-1],
                    'vol30': round(sum(v30) / len(v30)) if v30 else None})
    print('leveraged', t, len(days), 'days')
# daily dollar volume, long (bull) vs short (bear) leveraged funds; BITO (1x futures) is left out of both
lev_days = sorted({d for t, (k, px) in lv.items() if k != 1 for d in px})
lev_vol = [[d, round(sum(px[d][0] * px[d][1] for t, (k, px) in lv.items() if k > 1 and d in px)),
            round(sum(px[d][0] * px[d][1] for t, (k, px) in lv.items() if k < 0 and d in px))] for d in lev_days]

supply = None
try:
    oc = load('data/onchain.json')['m']['SplyCur']; supply = oc['v'][-1]
except Exception:
    pass

out = {
    'updated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
    'source': 'SEC EDGAR XBRL filings (share counts, GBTC NAV per share), Yahoo Finance (closes, volume), Keys and Bones bitcoin price',
    'supply': supply,
    'funds': sorted(funds_out, key=lambda f: -(f['held'] or 0)),
    'quarters': total_q,
    'volume': vol_daily,
    'gbtcPremium': prem,
    'leveraged': {'funds': lev_out, 'volume': lev_vol, 'note': 'Leveraged and inverse funds hold futures and swaps, not bitcoin. volume: [date, long funds USD, short funds USD].'},
}
json.dump(out, open('data/etfs.json', 'w'), separators=(',', ':'))
tot = sum(f['held'] or 0 for f in funds_out)
print(f'wrote etfs.json: {len(funds_out)} funds, {tot:,.0f} BTC at latest share counts, {len(total_q)} quarters, '
      f'{len(vol_daily)} volume days, {len(prem)} GBTC premium days')
