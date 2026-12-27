"""Data for "Bitcoin is growing up" (growing-up.html): daily prices, the last four cycles and yearly volatility.
Called by build_pages.py. Cycle turns come from the report cards (data/indicator-grades.json); 2013 counts as one cycle."""
import datetime as dt, json, math


def build():
    load = lambda f: json.load(open('data/' + f, encoding='utf-8'))
    day = dt.date.fromisoformat
    b, on, g = load('btc-daily.json'), load('onchain.json')['m'], load('indicator-grades.json')
    s0, p = day(b['start']), b['c']
    at = lambda d: (day(d) - s0).days

    def metric(k):
        o = on[k]
        return lambda i: (lambda j: o['v'][j] if 0 <= j < len(o['v']) else None)(i + (s0 - day(o['start'])).days)
    mv, cap = metric('CapMVRVCur'), metric('CapMrktCurUSD')
    tops = [t['date'] for t in g['tops'] if t['date'][:7] != '2013-04']
    lows = [t['date'] for t in g['bottoms'] if t['date'][:7] != '2013-07']
    is_open = bool(g.get('openCycle'))
    if is_open:
        lows.append(g['openCycle']['lowSoFar'])
    cycles = []
    for n in range(max(1, len(tops) - 4), len(tops)):   # each cycle: previous low -> top -> low
        a, t, e = at(lows[n - 1]), at(tops[n]), at(lows[n])
        cycles.append({'y': tops[n][:4], 'top': tops[n], 'low0': lows[n - 1], 'low1': lows[n], 'dd': round((1 - p[e] / p[t]) * 100, 1),
                       'mv': round(max(x for x in map(mv, range(a, e + 1)) if x is not None), 2), 'cap': round(cap(t) / 1e9, 1), 'up': round(p[t] / p[a], 2)})

    def yearly(days, vals, per):
        out, prev = {}, None
        for d, v in zip(days, vals):
            if v and prev:
                out.setdefault(d.year, []).append(math.log(v / prev))
            prev = v or prev
        r = {}
        for y, x in out.items():
            if len(x) > 150:
                m = sum(x) / len(x)
                r[y] = round(math.sqrt(sum((q - m) ** 2 for q in x) / (len(x) - 1) * per) * 100)
        return r
    btc = yearly([s0 + dt.timedelta(i) for i in range(len(p))], p, 365)
    nq, au = load('macro.json')['s']['NASDAQCOM'], load('gold.json')
    wk = [(day(d), v) for d, v in zip(au['d'], au['v']) if v and day(d).weekday() < 5]
    nas, gold = yearly([day(d) for d in nq['d']], nq['v'], 252), yearly([d for d, _ in wk], [v for _, v in wk], 252)
    k = (dt.date(2011, 1, 1) - s0).days
    json.dump({'start': '2011-01-01', 'p': [float(f'{x:.5g}') for x in p[k:]], 'open': is_open, 'cycles': cycles,
               'vol': [{'y': y, 'b': btc[y], 'n': nas.get(y), 'g': gold.get(y)} for y in sorted(btc) if y >= 2011]},
              open('data/growing.json', 'w'), separators=(',', ':'))
    return cycles


if __name__ == '__main__':
    print(build()); print(json.load(open('data/growing.json'))['vol'])
