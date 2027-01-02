"""Seasonality for traders: bitcoin's return by month and quarter, split by year of the halving cycle.

Reads data/btc-daily.json (daily closes) and writes data/seasonality.json, plus data/seasonality-weekly.json:
every month since 2015 split into four calendar weeks (1st-7th, 8th-14th, 15th-21st, 22nd-end), grouped by cycle year,
with a check of how often a week repeats by chance.
A month's return is its last close against the previous month's last close. The month in progress
is reported separately and never counted in the history. Run daily: python scripts/seasonality.py
"""
import json
import random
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
WEEKS = [(1, 7), (8, 14), (15, 21), (22, 31)]
WEEK_NAMES = ['1st–7th', '8th–14th', '15th–21st', '22nd–end']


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
                     # the current year is always listed: every January it has no finished month yet
                     for y in sorted(set(monthly) | set(quarterly) | {last_day.year}) if y >= 2011},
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
    weekly(closes, last_day, out)
    s = out['stats']['since2015'][ph_now]['m'][last_day.month - 1]
    print(f'seasonality: {MON[last_day.month - 1]} in a {ph_now} year since 2015: {s}')


def weekly(closes, last_day, out):
    """Each month split into four calendar weeks. A week runs from the close of the day before it starts
    to its last close; a week still in progress is left out."""
    def week_ret(y, m, k):
        s, e = WEEKS[k]
        nxt = date(y, m, 28) + timedelta(days=4)
        end = date(y, m, min(e, (nxt - timedelta(days=nxt.day)).day))
        a = date(y, m, s) - timedelta(days=1)
        if end > last_day or a not in closes or end not in closes:
            return None
        return round((closes[end] / closes[a] - 1) * 100, 1)

    years = [y for y in range(2015, last_day.year + 1)]
    W = {y: [[week_ret(y, m, k) for k in range(4)] for m in range(1, 13)] for y in years}
    ph = {y: phase_of(y) for y in range(2011, last_day.year + 1)}
    res = {'asof': last_day.isoformat(), 'weeks': WEEK_NAMES, 'p': {}}
    for key, _, _ in PHASES:
        ys = [y for y in years if ph[y] == key]
        st = out['stats']['since2015'][key]['m']
        res['p'][key] = {'years': ys, 'm': [{'tag': (st[i] or {}).get('tag', ''),
                                            'mo': [out['years'][str(y)]['m'][i] for y in ys],
                                            'w': [[W[y][i][k] for y in ys] for k in range(4)]} for i in range(12)]}

    # Day of the week: average daily return and share of up days, by cycle year
    dow = {}
    day = date(2015, 1, 1)
    while day <= last_day:
        prev = day - timedelta(days=1)
        if day in closes and prev in closes:
            dow.setdefault((ph[day.year], day.weekday()), []).append((closes[day] / closes[prev] - 1) * 100)
        day += timedelta(days=1)
    res['dow'] = {k: [[round(sum(v) / len(v), 2), round(sum(1 for x in v if x > 0) / len(v) * 100), len(v)]
                      for v in (dow.get((k, w), [0]) for w in range(7))] for k, _, _ in PHASES}

    # Chance check 1: weeks where every year moved the same way by a median of 3% or more,
    # with the real cycle labels against the same years randomly relabeled.
    def unanimous(labels):
        n = 0
        for key, _, _ in PHASES:
            ys = [y for y in years if labels[y] == key]
            for i in range(12):
                for k in range(4):
                    v = [W[y][i][k] for y in ys if W[y][i][k] is not None]
                    if len(v) >= 3 and (all(x > 0 for x in v) or all(x < 0 for x in v)) and abs(median(v)) >= 3:
                        n += 1
        return n
    rng = random.Random(1)
    sims = []
    for _ in range(300):
        lab = [ph[y] for y in years]
        rng.shuffle(lab)
        sims.append(unanimous(dict(zip(years, lab))))
    sims.sort()
    # Chance check 2: the strongest week in earlier years of the same cycle year (since 2011), did it repeat next cycle?
    def wr_any(y, i, k):
        return W[y][i][k] if y in W else week_ret(y, i + 1, k)
    hit = tot = 0
    for y in range(2019, last_day.year + 1):
        for i in range(12):
            prior = [k for k in range(2011, y) if ph[k] == ph[y]]
            if len(prior) < 2:
                continue
            meds = []
            for k in range(4):
                v = [wr_any(p, i, k) for p in prior]
                meds.append(median(v) if None not in v else 0)
            b = max(range(4), key=lambda k: abs(meds[k]))
            act = wr_any(y, i, b)
            if abs(meds[b]) < 3 or act is None:
                continue
            tot += 1
            hit += (act > 0) == (meds[b] > 0)
    res['chance'] = {'real': unanimous(ph), 'cells': 4 * 12 * 4, 'shuffled': round(sum(sims) / len(sims), 1),
                     'p95': sims[int(len(sims) * 0.95)], 'walk': [hit, tot]}
    with open('data/seasonality-weekly.json', 'w') as f:
        json.dump(res, f, separators=(',', ':'))
    print('seasonality weekly:', res['chance'])


if __name__ == '__main__':
    main()
