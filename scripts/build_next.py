"""Data for "What happened next" (what-happened-next.html): daily price, MVRV and Cycle Gauge in one small file,
plus today's headline odds so the page and the homepage show them before any script runs.
Called by build_pages.py. The page itself (js/next.js) does the matching in the browser with the same rules."""
import datetime as dt, json


def build():
    load = lambda f: json.load(open('data/' + f, encoding='utf-8'))
    b, mv, o = load('btc-daily.json'), load('onchain.json')['m']['CapMVRVCur'], load('originals.json')
    s0, p = dt.date.fromisoformat(b['start']), b['c']
    n = len(p)

    def align(start, vals, nd):
        off, out = (dt.date.fromisoformat(start) - s0).days, [None] * n
        for i, x in enumerate(vals):
            if 0 <= i + off < n and x is not None:
                out[i + off] = round(x, nd)
        last, gap = None, 9
        for i in range(n):  # carry the last reading over gaps of up to a week
            if out[i] is None:
                if last is not None and gap < 7:
                    out[i], gap = last, gap + 1
            else:
                last, gap = out[i], 0
        return out
    m, g = align(mv['start'], mv['v'], 4), align(o['start'], o['gauge'], 1)
    json.dump({'start': b['start'], 'p': [float(f'{x:.5g}') for x in p], 'm': m, 'g': g}, open('data/next.json', 'w'), separators=(',', ':'))

    y0 = (dt.date(2013, 1, 1) - s0).days

    def zone(i):  # quarter of the past four years, using nothing later than day i
        v, w = m[i], [x for x in m[max(0, i - 1460):i + 1] if x is not None]
        if v is None or len(w) < 730:
            return None
        r = (sum(x < v for x in w) + (w.count(v) + 1) / 2) / len(w) * 100
        return 0 if r <= 25 else 1 if r <= 50 else 2 if r <= 75 else 3
    z = {i: zone(i) for i in range(y0 - 90, n)}
    today = z[n - 1]
    won = lambda i: p[i + 365] > p[i]
    hit = [won(i) for i in range(y0, n - 365) if z[i] == today]
    every = [won(i) for i in range(y0, n - 365)]
    first, last = [], -999
    for i in range(y0 - 90, n):
        if z[i] == today:
            if i >= y0 and i - last > 90 and i + 365 < n:
                first.append(won(i))
            last = i
    return {'up': f'{100 * sum(hit) / len(hit):.0f}%', 'any': f'{100 * sum(every) / len(every):.0f}%', 'won': sum(first), 'of': len(first)}


if __name__ == '__main__':
    print(build())
