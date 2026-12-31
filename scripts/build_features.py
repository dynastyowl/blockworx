"""Data for the pages added on 2026-12-31. Called by build_pages.py, so it runs with the daily job.

  data/year-2026.json     2026-in-bitcoin.html  (the year is frozen once January 5, 2027 has passed)
  data/bottom.json        bottom-checklist.html (the six gate rules were fixed on 2026-12-31; do not retune them)
  data/supply-clock.json  supply-clock.html
  data/desk.json          analyst-desk.html
"""
import datetime as D, json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: json.load(open(os.path.join(ROOT, 'data', f + '.json'), encoding='utf-8'))
day = D.date.fromisoformat


def wr(f, o):
    json.dump(o, open(os.path.join(ROOT, 'data', f + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def r(v, n=2):
    return None if v is None else (round(v, n) if n else int(round(v)))


class Base:
    """Every series lined up with the daily bitcoin closes."""
    def __init__(s):
        b = rd('btc-daily'); s.b = b; s.t0 = day(b['start']); s.c = b['c']; s.n = len(s.c)
        s.oc, s.mac = rd('onchain')['m'], rd('macro')['s']

    def ix(s, d): return (day(d) - s.t0).days if isinstance(d, str) else (d - s.t0).days
    def d(s, i): return (s.t0 + D.timedelta(i)).isoformat()

    def al(s, start, v):
        o, k = [None] * s.n, s.ix(start)
        for i, x in enumerate(v):
            if 0 <= i + k < s.n: o[i + k] = x
        return o

    def on(s, k): return s.al(s.oc[k]['start'], s.oc[k]['v'])

    def dated(s, dd, vv, fill=True):
        o = [None] * s.n
        for a, v in zip(dd, vv):
            i = s.ix(a)
            if 0 <= i < s.n and v is not None: o[i] = v
        if fill:
            last = None
            for i in range(s.n):
                if o[i] is None: o[i] = last
                else: last = o[i]
        return o

    def fred(s, k, fill=True): return s.dated(s.mac[k]['d'], s.mac[k]['v'], fill)


def month_rsi(c, t0, n=14):
    """RSI of monthly closes on every day, with the month in progress at that day's price."""
    out, u, dn, k, prev = [None] * len(c), 0.0, 0.0, 0, None
    for i, p in enumerate(c):
        if prev is not None:
            g, l = max(p - prev, 0), max(prev - p, 0)
            U, L = (u + g / n, dn + l / n) if k < n else ((u * (n - 1) + g) / n, (dn * (n - 1) + l) / n)
            if k >= n - 1: out[i] = 100 - 100 / (1 + U / L) if L else 100
        if (t0 + D.timedelta(i)).month != (t0 + D.timedelta(i + 1)).month:
            if prev is not None: u, dn, k = U, L, k + 1
            prev = p
    return out


# ---------- 2026 in Bitcoin ----------
def year(B, y=2026):
    f = os.path.join(ROOT, 'data', f'year-{y}.json')
    old = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
    if old.get('final'): return
    a, z = B.ix(f'{y}-01-01'), min(B.n - 1, B.ix(f'{y}-12-31')); N = z - a + 1
    fg, bo, og, gd = rd('fng'), rd('boredom'), rd('originals'), rd('gold')
    fear = B.al(fg['start'], fg['v']); mv = [None] + [(B.c[i] / B.c[i - 1] - 1) * 100 for i in range(1, B.n)]
    rows = []

    def add(k, name, s, fmt, href, note, sm=7, show=None, late=False):
        v = s[a - sm:z + 1]
        if sum(x is not None for x in v) < N * .7: return
        w = []
        for i in range(sm, len(v)):
            q = [x for x in v[max(0, i - sm + 1):i + 1] if x is not None]; w.append(sum(q) / len(q) if q else None)
        g = [x for x in w if x is not None]; lo, hi = min(g), max(g)
        if hi <= lo: return
        p = max((i for i in range(len(w)) if w[i] is not None), key=lambda i: w[i])
        raw = (show or s)
        near = [(raw[a + j], j) for j in range(max(0, p - sm + 1), p + 1) if raw[a + j] is not None]
        best = (min if show else max)(near) if near else (w[p], p)
        rows.append({'k': k, 'n': name, 'p': best[1], 'v': fmt(best[0]), 'h': href, 't': note, 's': [None if x is None else round((x - lo) / (hi - lo) * 99) for x in w]})
    usd = lambda v: f'${v:,.0f}'
    add('price', 'Bitcoin price', B.c, usd, 'charts/btc-price/', 'The highest close of the year', 1)
    add('fear', 'Fear', [None if x is None else 100 - x for x in fear], lambda v: f'{v:.0f}/100', 'charts/fear-greed/', 'The lowest Fear & Greed reading', 7, fear)
    add('greed', 'Greed', fear, lambda v: f'{v:.0f}/100', 'charts/fear-greed/', 'The highest Fear & Greed reading')
    add('wild', 'Wild days', [None if x is None else abs(x) for x in mv], lambda v: f'{v:.1f}%', 'boredom-meter.html', 'The biggest one-day move, up or down', 3)
    add('bored', 'Boredom', B.al(bo['start'], bo['m']), lambda v: f'{v:.0f}/100', 'boredom-meter.html', 'The quietest the market got')
    add('longs', 'Bets on a rise', B.al(og['start'], og['heat']), lambda v: f'{v:.0f}/100', 'charts/leverage-heat/', 'How crowded traders betting on a rise got (Leverage Heat)')
    add('fees', 'Network fees', B.on('FeeTotNtv'), lambda v: f'{v:.1f} BTC', 'charts/fees-per-day/', 'Paid to miners in one day')
    add('tx', 'Payments', B.on('TxCnt'), lambda v: f'{v / 1000:,.0f}K', 'charts/transactions/', 'Bitcoin transactions in one day')
    add('exch', 'Coins sent to exchanges', B.on('FlowInExNtv'), lambda v: f'{v:,.0f} BTC', 'charts/exchange-netflow/', 'Moved onto exchanges in one day')
    add('hash', 'Mining power', B.on('HashRate'), lambda v: f'{v / 1e6:,.0f} EH/s' if v > 1e6 else f'{v:,.0f}', 'charts/hashrate/', 'The network’s highest daily hashrate')
    add('stress', 'Miner stress', B.al(og['start'], og['stress']), lambda v: f'{v:.0f}/100', 'charts/miner-stress/', 'The most squeezed miners got')
    add('gold', 'Gold price', B.dated(gd['d'], gd['v']), usd, 'charts/btc-vs-gold/', 'The highest close, per ounce', 1)
    add('oil', 'Oil price', B.fred('DCOILWTICO'), lambda v: f'${v:.0f}', 'sats-index.html', 'The highest close, per barrel', 1)
    add('vix', 'Stock market fear', B.fred('VIXCLS'), lambda v: f'{v:.0f}', 'charts/vix/', 'The highest close of the VIX', 3)
    add('yield', '10-year Treasury yield', B.fred('DGS10'), lambda v: f'{v:.2f}%', 'charts/treasury-yields/', 'The highest close', 1)
    add('dollar', 'US dollar', B.fred('DXY'), lambda v: f'{v:.1f}', 'charts/dxy/', 'The highest DXY reading', 1)
    wk = os.path.join(ROOT, 'data', 'wiki.json')   # Wikipedia page views (scripts/update_wiki.py)
    looked = []
    if os.path.exists(wk):
        W, main = json.load(open(wk, encoding='utf-8')), rows
        rows = []
        for x in W['rows']:
            add('w' + str(len(rows)), x['n'], B.al(W['start'], x['v']), lambda v: f'{v:,.0f}', x['u'], 'Page views in one day', 3)
        looked, rows = sorted(rows, key=lambda q: q['p']), main
    rows.sort(key=lambda q: q['p'])
    c = B.c[a:z + 1]; up = max(range(N), key=lambda i: mv[a + i]); dn = min(range(N), key=lambda i: mv[a + i])
    ms = []
    for m in range(1, 13):
        i = [k for k in range(N) if B.d(a + k)[5:7] == f'{m:02d}']
        if i: ms.append(r((c[i[-1]] / B.c[a + i[0] - 1] - 1) * 100, 1))
    wr(f'year-{y}', {'year': y, 'start': f'{y}-01-01', 'end': B.d(z), 'final': B.n - 1 >= B.ix(f'{y + 1}-01-05'), 'c': [r(x, 0) for x in c], 'm': [r(mv[a + i], 1) for i in range(N)],
                     'open': r(B.c[a - 1], 0), 'months': ms, 'hi': c.index(max(c)), 'lo': c.index(min(c)), 'up': up, 'dn': dn, 'rows': rows, 'looked': looked})


# ---------- Bottom checklist ----------
def bottom(B):
    c, n = B.c, B.n; mv, og, fg = B.on('CapMVRVCur'), rd('originals'), rd('fng')
    heat, fear, rs = B.al(og['start'], og['heat']), B.al(fg['start'], fg['v']), month_rsi(c, B.t0)
    ath, m = [], 0
    for x in c: m = max(m, x); ath.append(m)
    def low(a, i, w):
        q = [x for x in a[max(0, i - w + 1):i + 1] if x is not None]; return min(q) if q else None
    def since_low(i): k = min(range(max(0, i - 364), i + 1), key=lambda j: c[j]); return i - k, k
    def gates(i):
        f, a, b, e, h, (s, k) = c[i] / ath[i] - 1, low(mv, i, 30), low(rs, i, 90), low(fear, i, 30), low(heat, i, 30), since_low(i)
        return [f <= -.5, None if a is None else a <= 1, None if b is None else b < 45, None if e is None else e <= 15, None if h is None else h <= 20, f <= -.5 and s >= 30], [f, a, b, e, h, s]
    st = B.ix('2012-01-01'); hist, tot = [], []
    for i in range(st, n):
        g, _ = gates(i); hist.append(sum(1 for x in g if x)); tot.append(sum(1 for x in g if x is not None))
    # each separate stretch with every gate open (a new one starts after 60 days without)
    full, last = [], -999
    for k, i in enumerate(range(st, n)):
        if hist[k] == tot[k]:
            if i - last > 60:
                w = c[i + 1:i + 366]
                full.append({'d': B.d(i), 'p': r(c[i], 0), 'n': tot[k], 'worst': r((min(w) / c[i] - 1) * 100, 0) if w else None, 'yr': r((c[i + 365] / c[i] - 1) * 100, 0) if i + 365 < n else None})
            last = i
    g, v = gates(n - 1); s, k0 = since_low(n - 1)
    LOWS = [('2011', '2011-10-20'), ('2015', '2015-01-14'), ('2018', '2018-12-15'), ('2022', '2022-11-21')]
    FALSE = [('June 2022', '2022-06-18'), ('September 2022', '2022-09-21')]
    path = lambda i: [r((c[j] / c[i] - 1) * 100, 1) for j in range(i - 30, min(n, i + 201))]
    top = max(range(n), key=lambda i: c[i])
    cur = min(range(top, n), key=lambda i: c[i])
    at = lambda q, k: r((c[q + k] / c[q] - 1) * 100, 0) if q + k < n else None
    def out(q):   # first close 30% above the low that never fell back under it in the next 60 days
        for k in range(1, 600):
            if q + k < n and min(c[q + k:q + k + 60]) >= 1.3 * c[q]: return k
    lines = [{'n': a, 'd': b, 'p': r(c[B.ix(b)], 2 if c[B.ix(b)] < 100 else 0), 'y': path(B.ix(b)), 'out': out(B.ix(b)), 'at': [at(B.ix(b), k) for k in (30, 60, 90, 180, 365)]} for a, b in LOWS]
    fl = []
    for a, b in FALSE:
        i = B.ix(b); q = next(j for j in range(i + 1, n) if c[j] < c[i]); fl.append({'n': a, 'd': b, 'p': r(c[i], 0), 'y': path(i)[:30 + q - i + 12], 'held': q - i, 'peak': r((max(c[i:q]) / c[i] - 1) * 100, 0), 'more': r((min(c[q:B.ix('2022-12-31')]) / c[i] - 1) * 100, 0)})
    wr('bottom', {'asof': B.d(n - 1), 'price': r(c[-1], 0), 'gates': g, 'vals': [r(v[0] * 100, 1), r(v[1], 3), r(v[2], 1), v[3], r(v[4], 0), v[5]], 'low': {'d': B.d(k0), 'p': r(c[k0], 0)}, 'open': c[-1] < ath[-1],
                  'start': B.d(st), 'c': [r(x, 2 if x < 100 else 0) for x in c[st:]], 'hist': hist, 'tot': tot, 'full': full, 'lines': lines, 'false': fl,
                  'now': {'d': B.d(cur), 'p': r(c[cur], 0), 'day': n - 1 - cur, 'y': path(cur)}})


# ---------- Supply clock ----------
def supply_clock(B):
    bc = B.oc['BlkCnt']; h, H = -1, []; t = day(bc['start'])
    for x in bc['v']: h += x or 0; H.append(h)
    def clock(ht):
        cb, sup, sub, left = 0.0, 0.0, 50.0, ht + 1
        while left > 0:
            k = min(left, 210000); cb += sup * k + sub * k * (k + 1) / 2; sup += sub * k; left -= k; sub /= 2
        return cb / (21e6 * 210000)
    at = lambda d: H[(day(d) - t).days]
    g = day('2009-01-03'); X = [math.log10((B.t0 + D.timedelta(i) - g).days) for i in range(B.n)]; Y = [math.log10(x) for x in B.c]
    mx, my = sum(X) / B.n, sum(Y) / B.n; b = sum((x - mx) * (y - my) for x, y in zip(X, Y)) / sum((x - mx) ** 2 for x in X); a = my - b * mx
    T = []
    for d in ('2011-06-08', '2013-12-04', '2017-12-16', '2021-04-13', '2025-10-06'):
        i = B.ix(d); q = clock(at(d)); T.append({'d': d, 'h': at(d), 'q': r(q, 3), 'p': r(B.c[i], 2 if B.c[i] < 100 else 0), 'x': r(10 ** (Y[i] - a - b * X[i]), 2), 'z': (Y[i] - a - b * X[i]) * math.log(10)})
    def speed(P):
        u, w = [p['q'] for p in P], [math.log(p['z']) for p in P]; m1, m2 = sum(u) / len(u), sum(w) / len(w)
        return r(-sum((x - m1) * (y - m2) for x, y in zip(u, w)) / sum((x - m1) ** 2 for x in u), 2)
    s = {'all': speed(T), 'four': speed(T[:4])}
    for p in T: p['z'] = r(p['z'], 3)
    wr('supply-clock', {'asof': (t + D.timedelta(len(H) - 1)).isoformat(), 'start': bc['start'], 'h': H[::14] + [H[-1]], 'height': H[-1], 'clock': r(clock(H[-1]), 4), 'tops': T, 'speed': s})


# ---------- Analyst desk ----------
def desk(B):
    n, c = B.n, B.c; b = B.b; mac = B.mac
    yr = range(n - 365, n); lr = [None] + [math.log(c[i] / c[i - 1]) for i in range(1, n)]
    og, va, fg, tr, wh, cs = rd('originals'), rd('valuation'), rd('fng'), rd('treasuries'), rd('ownership'), rd('consensus')
    mv = B.on('CapMVRVCur'); real = [None if v is None else c[i] / v for i, v in enumerate(mv)]
    O = {}
    O['candles'] = [[r(c[i - 1], 0), r(b['h'][i], 0), r(b['l'][i], 0), r(c[i], 0)] for i in range(n - 30, n)]
    pick = lambda a, k, st: [r(a[i], k) for i in range(n - 1 - (len(range(n - 365, n)) // st) * st, n, st)]
    O['price'] = pick(c, 0, 5); O['real'] = pick(real, 0, 5); O['mvrv'] = r(mv[-1], 2)
    O['fear'] = pick(B.al(fg['start'], fg['v']), 0, 4)
    O['gauge'] = pick(B.al(og['start'], og['gauge']), 0, 5)
    O['signals'] = [[1 if x.get('on') else 0 for x in cs['bottomRows']], [1 if x.get('on') else 0 for x in cs['topRows']]]
    y2, y10, ff = B.fred('DGS2'), B.fred('DGS10'), B.fred('DFF'); mt = B.fred('MORTGAGE30US')
    O['curve'] = [[r(a[i], 2) for a in (ff, y2, y10)] for i in (n - 1, n - 366)]
    O['spread'] = [r(y10[i] - y2[i], 2) for i in range(n - 365, n, 5)] + [r(y10[-1] - y2[-1], 2)]
    try:
        O['mnav'] = [[x.get('name') or x.get('n'), r(x.get('mnav'), 2)] for x in tr['companies'] if x.get('mnav')][:5]
    except Exception: O['mnav'] = []
    fe = B.on('FeeTotNtv'); O['fees'] = [r(sum(x or 0 for x in fe[i - 6:i + 1]) / 7, 2) for i in range(n - 1 - 7 * 23, n, 7)]
    mo, ends = [], [i for i in range(n) if i == n - 1 or B.d(i)[:7] != B.d(i + 1)[:7]]
    for a, z in zip(ends[-25:-1], ends[-24:]): mo.append([B.d(z)[:7], r((c[z] / c[a] - 1) * 100, 1)])
    O['months'] = mo
    # $100 a week for four years against the same dollars held as cash
    co, val, k = 0.0, [], 0
    for j, i in enumerate(range(n - 1 - 7 * 208, n, 7)): co += 100 / c[i]; k += 100; val.append([r(co * c[i], 0), k])
    O['dca'] = val[::4] + [val[-1]]
    sp, gd = B.fred('SP500'), rd('gold'); au = B.dated(gd['d'], gd['v'])
    O['bench'] = [[r(a[i] / a[n - 366] * 100, 1) for i in range(n - 366, n, 5)] + [r(a[-1] / a[n - 366] * 100, 1)] for a in (c, sp, au)]
    dr = [(math.exp(x) - 1) * 100 for x in lr[-365:]]; O['hist'] = [sum(1 for x in dr if lo <= x < lo + 1) for lo in range(-10, 10)]
    O['sd'] = r((sum((x - sum(dr) / 365) ** 2 for x in dr) / 365) ** .5, 2)
    pk, dd = 0, []
    for i in range(n): pk = max(pk, c[i]); dd.append((c[i] / pk - 1) * 100)
    O['dd'] = [r(dd[i], 1) for i in range(n - 1460, n, 14)] + [r(dd[-1], 1)]
    def vol(i, w=30): x = lr[i - w + 1:i + 1]; m = sum(x) / w; return (sum((q - m) ** 2 for q in x) / (w - 1)) ** .5 * 365 ** .5 * 100
    O['vol'] = [r(vol(i), 0) for i in range(n - 365, n, 5)] + [r(vol(n - 1), 0)]
    hr = B.on('HashRate'); O['hash'] = [r(sum(x for x in hr[i - 6:i + 1] if x) / 7 / 1e6 if hr[-1] > 1e5 else hr[i], 0) for i in range(n - 365, n, 7) if any(hr[i - 6:i + 1])]
    ht = B.al(og['start'], og['heat']); O['heat'] = [r(ht[i], 0) for i in range(n - 365, n, 7)] + [r(ht[-1], 0)]
    # correlation of daily moves on days every market traded
    A = [('Bitcoin', None), ('S&P 500', 'SP500'), ('Nasdaq', 'NASDAQCOM'), ('Gold', 'gold'), ('Dollar', 'DXY'), ('Oil', 'DCOILWTICO'), ('Stock fear', 'VIXCLS'), ('10-yr yield', 'DGS10')]
    raw = [c if k is None else B.dated(gd['d'], gd['v'], False) if k == 'gold' else B.fred(k, False) for _, k in A]
    days = [i for i in range(n) if all(x[i] is not None for x in raw)]
    ret = [[(x[q] - x[p]) if A[j][1] == 'DGS10' else math.log(x[q] / x[p]) if x[q] > 0 and x[p] > 0 else 0 for p, q in zip(days, days[1:])] for j, x in enumerate(raw)]
    def cor(x, y):
        m1, m2 = sum(x) / len(x), sum(y) / len(y); u = sum((a - m1) * (b - m2) for a, b in zip(x, y))
        return u / math.sqrt(sum((a - m1) ** 2 for a in x) * sum((b - m2) ** 2 for b in y))
    O['cor'] = {'n': [a for a, _ in A], 'w': {k: [[r(cor(x[-w:], y[-w:]), 2) for y in ret] for x in ret] for k, w in (('3 months', 63), ('1 year', 250), ('4 years', 1000))}, 'to': B.d(days[-1])}
    pub = sum(x.get('btc', 0) for x in wh['publicCompanies']) if isinstance(wh['publicCompanies'], list) else (wh['publicCompanies'].get('btc') or 0)
    gov = sum(x.get('btc', 0) for x in wh['governments'])
    O['own'] = {'pub': pub, 'gov': gov, 'sat': wh['satoshi'].get('btc') if isinstance(wh['satoshi'], dict) else None}
    wr('desk', {'asof': B.d(n - 1), 'now': r(c[-1], 0), 'ath': r(max(c), 0), **O})


def race(B):
    """Dollar-cost averaging race: weekly closes of bitcoin, gold, the S&P 500 and the Nasdaq for as long as FRED's S&P history goes back."""
    gd = rd('gold'); S = {'btc': B.c, 'gold': B.dated(gd['d'], gd['v']), 'sp': B.fred('SP500'), 'nq': B.fred('NASDAQCOM')}
    ix = [i for i in range(B.n - 1, -1, -7) if all(v[i] is not None for v in S.values())][::-1]
    wr('dca-race', {'start': B.d(ix[0]), 'end': B.d(ix[-1]), 'step': 7, 's': {k: [r(v[i], 2) for i in ix] for k, v in S.items()}})


def planet(B):
    """Network electricity and mining power, for the planet page."""
    e = rd('energy'); gw = B.al(e['start'], e['gw']); hr = B.on('HashRate'); i0 = B.ix(e['start'])
    def m(a, i, w=30): x = [v for v in a[max(0, i - w + 1):i + 1] if v is not None]; return sum(x) / len(x) if x else None
    ix = list(range(B.n - 1, i0 + 30, -14))[::-1]; h0 = m(hr, ix[0])
    wr('planet', {'start': B.d(ix[0]), 'end': B.d(ix[-1]), 'step': 14, 'twh': [r(m(gw, i) * 8.766, 1) for i in ix], 'hash': [r(m(hr, i) / h0, 2) for i in ix]})


def objections(B):
    """Live readings quoted in "But what about...?"."""
    c, n = B.c, B.n; lr = [math.log(c[i] / c[i - 1]) for i in range(n - 365, n)]; m = sum(lr) / 365
    hr, tx = B.on('HashRate'), B.on('TxCnt'); avg = lambda a, x, w=15: sum(v for v in a[B.ix(x) - w:B.ix(x) + w] if v) / (2 * w)
    held = [c[i + 1461] / c[i] for i in range(n - 1461)]
    wr('objections', {'asof': B.d(n - 1), 'price': r(c[-1], 0), 'dd': r((c[-1] / max(c) - 1) * 100, 0), 'vol': r((sum((x - m) ** 2 for x in lr) / 364) ** .5 * 365 ** .5 * 100, 0),
        'tx': r(sum(v for v in tx[-30:] if v) / len([v for v in tx[-30:] if v]), 0), 'china': [r(avg(hr, d) / avg(hr, '2021-05-05') * 100, 0) for d in ('2021-05-05', '2021-07-08', '2021-12-10')],
        'four': [r(100 * sum(1 for x in held if x > 1) / len(held), 1), r(min(held), 2), r(c[-1] / c[-1462], 2)], 'sat': rd('ownership')['satoshi'].get('btc')})


def build():
    B = Base()
    for f in (year, bottom, supply_clock, desk, race, planet, objections):
        try: f(B)
        except Exception as e: print('build_features:', f.__name__, 'not updated,', repr(e))
        else: print('build_features:', f.__name__, 'ok')


if __name__ == '__main__':
    build()
