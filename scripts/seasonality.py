"""Seasonality for traders: bitcoin's return by month and quarter, split by year of the halving cycle.

Reads data/btc-daily.json (daily closes) and writes data/seasonality.json.
A month's return is its last close against the previous month's last close. The month in progress
is reported separately and never counted in the history. Run daily: python scripts/seasonality.py
"""
import json
from datetime import date, timedelta
from statistics import median

HALVINGS = [2008, 2012, 2016, 2020, 2024, 2028, 2032]
PHASES = [  # years after the halving year -> key, name, short description
    ('halving', 'Halving year', 'The year of the halving: 2016, 2020, 2024'),
    ('peak', 'Year after the halving', 'Historically the blow-off year: 2017, 2021, 2025'),
    ('bear', 'Bear year', 'Two years after the halving: 2018, 2022, 2026'),
    ('recovery', 'Recovery year', 'Three years after: 2015, 2019, 2023'),
]
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
FIRST = {'since2015': 2015, 'since2011': 2011}


def phase_of(y):
    h = max(x for x in HALVINGS if x <= y)
    return PHASES[y - h][0]


def stats(vals):
    vals = [v for v in vals if v is not None]
    if not vals:
        return None
    up = sum(1 for v in vals if v > 0)
    med = median(vals)
    tag = ''
    if len(vals) >= 3 and up / len(vals) >= 0.75 and med >= 5: tag = 'long'
    if len(vals) >= 3 and (len(vals) - up) / len(vals) >= 0.75 and med <= -5: tag = 'short'
    return {'n': len(vals), 'up': up, 'med': round(med, 1), 'avg': round(sum(vals) / len(vals), 1),
            'best': round(max(vals), 1), 'worst': round(min(vals), 1), 'tag': tag}


def main():
    d = json.load(open('data/btc-daily.json'))
    start = date.fromisoformat(d['start'])
    closes = {start + timedelta(days=i): c for i, c in enumerate(d['c']) if c}
    last_day = max(closes)

    month_end = {}  # (y, m) -> last close in that month
    for day in sorted(closes):
        month_end[(day.year, day.month)] = closes[day]
    keys = sorted(month_end)
    cur = (last_day.year, last_day.month)
    month_done = (last_day + timedelta(days=1)).month != last_day.month

    monthly = {}  # year -> [12 returns or None]
    for i in range(1, len(keys)):
        (y, m), prev = keys[i], keys[i - 1]
        if keys[i] == cur and not month_done:
            continue
        monthly.setdefault(y, [None] * 12)[m - 1] = round((month_end[keys[i]] / month_end[prev] - 1) * 100, 2)
    mtd = round((closes[last_day] / month_end[keys[keys.index(cur) - 1]] - 1) * 100, 1) if not month_done else None

    def q_end(y, q):
        return month_end.get((y, q * 3))
    quarterly = {}
    for y in sorted({k[0] for k in keys}):
        for q in range(1, 5):
            a = q_end(y, q - 1) if q > 1 else month_end.get((y - 1, 12))
            b = q_end(y, q)
            if a and b and (y, q * 3) <= cur and not ((y, q * 3) == cur and not month_done):
                quarterly.setdefault(y, [None] * 4)[q - 1] = round((b / a - 1) * 100, 2)

    out = {'asof': last_day.isoformat(), 'months': MON, 'phases': [{'key': k, 'name': n, 'desc': s} for k, n, s in PHASES],
           'years': {str(y): {'phase': phase_of(y), 'm': monthly.get(y, [None] * 12), 'q': quarterly.get(y, [None] * 4)}
                     for y in sorted(set(monthly) | set(quarterly)) if y >= 2011},
           'stats': {}}
    for base, y0 in FIRST.items():
        groups = {'all': None}
        groups.update({k: k for k, _, _ in PHASES})
        out['stats'][base] = {}
        for g, ph in groups.items():
            ys = [y for y in monthly if y >= y0 and (ph is None or phase_of(y) == ph)]
            out['stats'][base][g] = {
                'years': sorted(ys),
                'm': [stats([monthly[y][i] for y in ys]) for i in range(12)],
                'q': [stats([quarterly.get(y, [None] * 4)[i] for y in ys]) for i in range(4)],
            }

    ph_now = phase_of(last_day.year)
    nxt = []
    for k in range(1, 4):  # the next three months and the phase each falls in
        y, m = last_day.year + (last_day.month - 1 + k) // 12, (last_day.month - 1 + k) % 12 + 1
        nxt.append({'y': y, 'm': m, 'phase': phase_of(y)})
    out['now'] = {'year': last_day.year, 'month': last_day.month, 'phase': ph_now, 'mtd': mtd, 'next': nxt,
                  'monthDone': month_done}
    with open('data/seasonality.json', 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    s = out['stats']['since2015'][ph_now]['m'][last_day.month - 1]
    print(f'seasonality: {MON[last_day.month - 1]} in a {ph_now} year since 2015: {s}')


if __name__ == '__main__':
    main()
