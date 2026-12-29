"""Gather the site's headline readings into data/today.json.

One small file feeds the homepage verdict, the Research menu, the research hub and the
"Quick take" tab on every research page, so they always agree. Every number comes from a
data file the other scripts already build; nothing here is fetched.
Run after the page-data scripts: python scripts/build_today.py
"""
import json, os
from collections import Counter
from datetime import date, datetime

D = 'data'


def load(name):
    try:
        with open(os.path.join(D, name), encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        print('today: missing', name, e)
        return None


def usd(x, dec=0):
    return '$' + f'{x:,.{dec}f}'


def short_usd(x):
    if x >= 1e12: return f'${x / 1e12:.1f}T'
    if x >= 1e9: return f'${x / 1e9:.1f}B'
    if x >= 1e3: return f'${x / 1e3:.0f}k'
    return usd(x)


def mult(x):
    return f'{x:.2f}×'


def nice_date(s):
    d = datetime.strptime(s[:10], '%Y-%m-%d')
    return d.strftime('%b ') + str(d.day) + d.strftime(', %Y')


def temp(g):
    if g < 15: return 'Very cold', 'cold'
    if g < 35: return 'Cold', 'cold'
    if g < 65: return 'Neutral', 'neutral'
    if g < 85: return 'Warm', 'hot'
    return 'Hot', 'hot'


def build():
    o = load('originals-latest.json') or {}
    rg = load('regime-latest.json') or {}
    en = load('energy-latest.json') or {}
    va = (load('valuation.json') or {}).get('now', {})
    mo = load('money.json') or {}
    tr = load('treasuries.json') or {}
    wk = load('weekly/latest.json') or {}
    ig = load('indicator-grades.json') or {}
    cg = load('calls-graded.json') or {}
    daily = load('btc-daily.json') or {}
    bo = load('boredom.json') or {}

    price = va.get('price') or o.get('price')
    asof = va.get('d') or o.get('asof')
    closes = daily.get('c') or []
    ath = max(closes) if closes else None
    off_ath = (1 - price / ath) * 100 if ath else None

    g = o.get('gauge', {})
    gnow = g.get('now', 50)
    gi = int(gnow + 0.5)   # round half up, the same as Math.round in the browser (Python's round() goes to even: 10.5 -> 10)
    tword, ttone = temp(gnow)
    mvrv = va.get('mvrv', {}).get('v')
    realized = va.get('realized', {}).get('v')
    cost5 = va.get('cost5', {}).get('v')
    pcm = en.get('pcm')
    gold = va.get('goldShare', {}).get('v')
    vol = va.get('vol', {})
    t = va.get('treasury', {})
    pay = o.get('paycheck', {})
    hours = o.get('hours', {})
    mnow = mo.get('now', {})
    fed_hi = mnow.get('fed')
    last_fed = (mo.get('fedEvents') or [{}])[-1]
    fed_sum = {s['dir']: s for s in mo.get('fedSum', [])}

    # ---- the one-sentence verdict -------------------------------------------------------
    clauses = []
    if pcm is not None:
        if pcm < 0.95: clauses.append('below what it costs to mine')
        elif pcm < 1.1: clauses.append('near what it costs to mine')
        elif pcm > 2: clauses.append('far above what it costs to mine')
    if mvrv is not None:
        if mvrv < 1: clauses.append('below what the average holder paid')
        elif mvrv > 2.5: clauses.append('far above what the average holder paid')
    if clauses:
        headline = f'{tword}. Bitcoin is trading ' + ' and '.join(clauses) + '.'
    else:
        headline = f'{tword}. Bitcoin is trading in the middle of its usual range.'
    stats = rg.get('stats', {})
    sub = ''
    if stats.get('up365') is not None:
        sub = (f'After past {rg.get("regime", "").lower()} days, bitcoin was higher a year later '
               f'{stats["up365"]:.0f}% of the time.')

    def tone_of(x, cheap, rich):
        if x is None: return 'neutral'
        return 'cheap' if x < cheap else 'rich' if x > rich else 'neutral'

    word = {'cheap': 'Cheap', 'rich': 'Expensive', 'neutral': 'Neutral'}
    readings = [
        {'id': 'gauge', 'label': 'Cycle Gauge', 'value': f'{gi}/100', 'note': f'Colder than {g.get("colderThan", 0)}% of days since 2012',
         'tone': ttone, 'word': tword, 'href': 'originals.html#gauge', 'bar': round(gnow, 1)},
        {'id': 'realized', 'label': 'Price vs book value', 'value': mult(mvrv) if mvrv else '—',
         'note': f'What the average holder paid: {usd(realized)}' if realized else '', 'tone': tone_of(mvrv, 1, 2.4),
         'word': word[tone_of(mvrv, 1, 2.4)], 'href': 'valuation.html#book'},
        {'id': 'cost', 'label': 'Price vs cost to mine', 'value': mult(pcm) if pcm else '—',
         'note': f'Electricity cost at 5¢/kWh: {usd(cost5)}' if cost5 else '', 'tone': tone_of(pcm, 1.05, 2),
         'word': word[tone_of(pcm, 1.05, 2)], 'href': 'energy.html'},
        {'id': 'regime', 'label': 'Regime', 'value': rg.get('regime', '—'),
         'note': f'Since {nice_date(rg["since"])}' if rg.get('since') else '', 'tone': 'neutral', 'word': '',
         'href': 'regime.html'},
        {'id': 'paycheck', 'label': 'Paycheck Multiple', 'value': f'{pay.get("now", 0):.1f} mo',
         'note': 'Months of E-4 basic pay for one bitcoin', 'tone': 'neutral', 'word': '', 'href': 'originals.html#paycheck'},
        {'id': 'treasury', 'label': 'Treasury companies', 'value': mult(t['mnav']) if t.get('mnav') else '—',
         'note': f'Combined mNAV; {t.get("below")} of {t.get("n")} below 1×' if t.get('n') else '',
         'tone': 'cheap' if t.get('mnav', 2) < 1 else 'neutral' if t.get('mnav', 2) < 1.5 else 'rich',
         'word': 'No premium' if t.get('mnav', 2) < 1.2 else 'Premium', 'href': 'treasuries.html'},
    ]
    if bo.get('now') is not None:
        readings.append({'id': 'boredom', 'label': 'Boredom Meter', 'value': f'{int(bo["now"] + 0.5)}/100',
                         'note': f'How quiet it is. Busier than {bo["wilderThan"]}% of days since 2012',
                         'tone': 'neutral', 'word': bo['zone'], 'href': 'boredom-meter.html'})

    # ---- per-page quick takes -----------------------------------------------------------
    pages = {}

    vtone = tone_of(mvrv, 1, 2.4)
    pages['valuation'] = {
        'tone': vtone,
        'answer': ('Most models put bitcoin at or below fair value. It trades under what the average holder paid.' if vtone == 'cheap'
                   else 'Most models put bitcoin well above fair value. It trades far above what the average holder paid.' if vtone == 'rich'
                   else 'Most models put bitcoin inside its usual range: above what holders paid, below past peaks.'),
        'metrics': [
            {'l': 'Price vs book value', 'v': mult(mvrv) if mvrv else '—', 's': word[vtone], 't': vtone},
            {'l': 'Price vs cost to mine', 'v': mult(pcm) if pcm else '—', 's': word[tone_of(pcm, 1.05, 2)], 't': tone_of(pcm, 1.05, 2)},
            {'l': 'Share of gold’s value', 'v': f'{gold * 100:.1f}%' if gold else '—', 's': 'Bitcoin cap vs gold', 't': 'neutral'},
            {'l': 'Options’ 1-year range', 'v': f'{short_usd(vol["lo68"])}–{short_usd(vol["hi68"])}' if vol.get('lo68') else '—', 's': 'Two in three odds', 't': 'neutral'},
        ],
        'more': 'The full analysis runs ten approaches, from an adoption DCF to the quantity theory of money, each with its chart and how well it has worked.',
    }
    etone = tone_of(pcm, 1.05, 2)
    pages['energy'] = {
        'tone': etone,
        'answer': (f'Bitcoin trades at {mult(pcm)} the electricity cost of mining one, about as cheap as it gets by this measure.' if etone == 'cheap'
                   else f'Bitcoin trades at {mult(pcm)} the electricity cost of mining one, well above the floor miners need.' if pcm else 'No reading today.'),
        'metrics': [
            {'l': 'Cost to mine at 5¢/kWh', 'v': usd(cost5) if cost5 else '—', 's': 'Electricity only', 't': 'neutral'},
            {'l': 'Price vs cost', 'v': mult(pcm) if pcm else '—', 's': word[etone], 't': etone},
            {'l': 'Network power draw', 'v': f'{en["gw"]:.1f} GW' if en.get('gw') else '—', 's': f'{en.get("twh", 0):.0f} TWh a year', 't': 'neutral'},
            {'l': 'Energy per new coin', 'v': f'{en["kwhPerBtc"] / 1000:,.0f} MWh' if en.get('kwhPerBtc') else '—', 's': 'At today’s fleet efficiency', 't': 'neutral'},
        ],
        'more': 'The full analysis shows the cost band at 3¢, 5¢ and 7¢, when each machine generation shuts off, and how price behaved near the floor before.',
    }
    hike = fed_sum.get('hike', {})
    fed_txt = ''
    if last_fed.get('date'):
        verb = 'raised' if last_fed.get('dir') == 'hike' else 'cut' if last_fed.get('dir') == 'cut' else 'held'
        fed_txt = f'The Fed {verb} its target to {fed_hi - 0.25:.2f}–{fed_hi:.2f}% on {nice_date(last_fed["date"])}.'
    pages['money'] = {
        'tone': 'neutral',
        'answer': (fed_txt + (f' After past hikes, bitcoin was higher a year later {hike["up12"]}% of the time.' if hike.get('up12') is not None and last_fed.get('dir') == 'hike' else '')).strip() or 'How money supply and the Fed line up with bitcoin.',
        'metrics': [
            {'l': 'Fed target', 'v': f'{fed_hi - 0.25:.2f}–{fed_hi:.2f}%' if fed_hi else '—', 's': (f'Last move {nice_date(last_fed["date"])}' if last_fed.get('date') else ''), 't': 'neutral'},
            {'l': 'Global M2', 'v': f'${mnow["gm2"] / 1000:.1f}T' if mnow.get('gm2') else '—', 's': 'US, euro area, Japan, UK', 't': 'neutral'},
            {'l': 'Fed net liquidity', 'v': f'${mnow["netliq"] / 1000:.2f}T' if mnow.get('netliq') else '—', 's': 'Balance sheet less TGA and RRP', 't': 'neutral'},
            {'l': 'Bitcoin as % of US M2', 'v': f'{mnow["pctM2"]:.1f}%' if mnow.get('pctM2') else '—', 's': 'Market cap vs M2', 't': 'neutral'},
        ],
        'more': 'The full analysis tests each money measure against bitcoin, with the lag and how often the link has held.',
    }
    pages['treasuries'] = {
        'tone': 'cheap' if t.get('mnav', 2) < 1 else 'neutral',
        'answer': (f'Bitcoin treasury stocks trade at about {mult(t["mnav"])} the bitcoin they hold, so you pay little or no premium today; '
                   f'{t.get("below")} of {t.get("n")} trade below their holdings.') if t.get('mnav') else 'Companies that hold bitcoin as their main reserve.',
        'metrics': [
            {'l': 'Combined mNAV', 'v': mult(t['mnav']) if t.get('mnav') else '—', 's': 'Value vs bitcoin held', 't': 'neutral'},
            {'l': 'Below 1× mNAV', 'v': f'{t.get("below")} of {t.get("n")}' if t.get('n') else '—', 's': 'Profiled companies', 't': 'neutral'},
            {'l': 'Held by public companies', 'v': f'{tr["others"]["total"]:,} BTC' if tr.get('others', {}).get('total') else '—', 's': 'All listed holders', 't': 'neutral'},
            {'l': 'STRF yield', 'v': f'{t["strf"]:.1f}%' if t.get('strf') else '—', 's': 'Strategy’s 10% preferred', 't': 'neutral'},
        ],
        'more': 'The full analysis profiles Strategy, Strive, Twenty One, Metaplanet and Nakamoto, plus their preferred stocks and 18 other holders.',
    }
    parts = ', '.join(f'{n.lower()} {v}' for n, v in g.get('parts', []))
    pages['originals'] = {
        'tone': ttone,
        'answer': f'The Cycle Gauge reads {gi} of 100: {tword.lower()}, colder than {g.get("colderThan", 0)}% of days since 2012.' + (f' Its parts: {parts}.' if parts else ''),
        'metrics': [
            {'l': 'Cycle Gauge', 'v': f'{gi}/100', 's': tword, 't': ttone},
            {'l': 'Paycheck Multiple', 'v': f'{pay.get("now", 0):.1f} mo', 's': 'Of E-4 basic pay per bitcoin', 't': 'neutral'},
            {'l': 'Work-hours per bitcoin', 'v': f'{hours.get("now", 0):,}', 's': f'About {hours.get("weeks", 0)} weeks of average pay', 't': 'neutral'},
            {'l': 'Crowd Optimism Gap', 'v': f'{o["gap"]["now"]:.1f}×' if o.get('gap', {}).get('now') else '—', 's': 'Pro targets vs price', 't': 'neutral'},
        ],
        'more': 'The full analysis shows how each indicator is built, its history and how it has done at past tops and bottoms.',
    }
    ne = rg.get('nextEvent', {})
    pages['regime'] = {
        'tone': 'neutral',
        'answer': (f'Bitcoin has been in {rg.get("regime")} since {nice_date(rg["since"])}. After past {rg.get("regime", "").lower()} days it was higher a year later '
                   f'{stats.get("up365", 0):.0f}% of the time (median {stats.get("r365", 0):+.0f}%).') if rg.get('since') else '',
        'metrics': [
            {'l': 'Regime', 'v': rg.get('regime', '—'), 's': f'Since {nice_date(rg["since"])}' if rg.get('since') else '', 't': 'neutral'},
            {'l': 'Higher a year later', 'v': f'{stats.get("up365", 0):.0f}%', 's': 'Past days in this regime', 't': 'neutral'},
            {'l': '200-day average', 'v': usd(rg['ma200']) if rg.get('ma200') else '—', 's': f'Price is {rg.get("side20", "")} the 20-week', 't': 'neutral'},
            {'l': f'Next 20-week {ne.get("kind", "cross")}', 'v': f'{ne.get("rate", 0)}%', 's': 'Of past ones were traps', 't': 'neutral'},
        ],
        'more': 'The full analysis maps every regime since 2011, flags trap breakouts and lets you test a strategy that follows the map.',
    }
    inds = ig.get('indicators', [])
    gc = Counter(i['grade'] for i in inds)
    firing = [i['name'] for i in inds if i.get('firing')]
    best = [i['name'] for i in inds if i['grade'] == 'A']
    pages['indicators'] = {
        'tone': 'neutral',
        'answer': (f'Of {len(inds)} popular cycle signals, {gc.get("A", 0) + gc.get("B", 0)} earn an A or B and {gc.get("F", 0)} fail outright. '
                   f'{len(firing)} of them are firing right now.') if inds else '',
        'metrics': [
            {'l': 'Signals graded', 'v': str(len(inds)), 's': 'Against every real top and bottom', 't': 'neutral'},
            {'l': 'Grade A or B', 'v': str(gc.get('A', 0) + gc.get('B', 0)), 's': ('Best: ' + best[0]) if best else 'Worth watching', 't': 'neutral'},
            {'l': 'Grade F', 'v': str(gc.get('F', 0)), 's': 'Missed most turns', 't': 'neutral'},
            {'l': 'Firing today', 'v': str(len(firing)), 's': 'Signals now active', 't': 'neutral'},
        ],
        'more': 'The full analysis lists every signal with its record, lead time and what bitcoin did after it fired.',
    }
    calls = cg.get('calls', [])
    cc = Counter(c['r'] for c in calls)
    graded = cc.get('hit', 0) + cc.get('miss', 0)
    pages['scorecard'] = {
        'tone': 'neutral',
        'answer': f'Of {graded} public price calls that have come due, {cc.get("hit", 0)} hit. {cc.get("open", 0)} are still open.' if calls else '',
        'metrics': [
            {'l': 'Calls tracked', 'v': str(len(calls)), 's': 'Banks, funds, executives, media', 't': 'neutral'},
            {'l': 'Hit', 'v': str(cc.get('hit', 0)), 's': f'{cc.get("hit", 0) / graded * 100:.0f}% of graded calls' if graded else '', 't': 'neutral'},
            {'l': 'Missed', 'v': str(cc.get('miss', 0)), 's': 'Past their deadline', 't': 'neutral'},
            {'l': 'Still open', 'v': str(cc.get('open', 0)), 's': 'Deadline not reached', 't': 'neutral'},
        ],
        'more': 'The full scorecard lists every call with its source, deadline and how close price came.',
    }

    se = load('seasonality.json') or {}
    if se.get('now'):
        MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
        sn, S = se['now'], se['stats']['since2015']
        pname = {p['key']: p['name'] for p in se['phases']}
        plural = lambda k: pname[k].replace('year', 'years').replace('Year', 'Years').lower()
        here = S[sn['phase']]['m'][sn['month'] - 1]
        nx = sn['next'][0]; nxs = S[nx['phase']]['m'][nx['m'] - 1]
        ranked = [(i, x) for i, x in enumerate(S[sn['phase']]['m']) if x and x['n'] >= 2]
        best = max(ranked, key=lambda t: t[1]['up'] / t[1]['n'] * 100 + t[1]['med'])
        worst = min(ranked, key=lambda t: t[1]['up'] / t[1]['n'] * 100 + t[1]['med'])
        updown = lambda x: f'up {x["up"]} of {x["n"]} times' if x['up'] * 2 >= x['n'] else f'down {x["n"] - x["up"]} of {x["n"]} times'
        sg = lambda v: ('+' if v > 0 else '−' if v < 0 else '') + f'{abs(v):.0f}%'
        pages['seasonality'] = {
            'tone': 'neutral',
            'answer': (f'{MONL[sn["month"] - 1]} {sn["year"]} falls in a {pname[sn["phase"]].lower()}. ' +
                       (f'In past {plural(sn["phase"])}, {MONL[sn["month"] - 1]} was {updown(here)} (median {sg(here["med"])}). ' if here else '') +
                       (f'Next up, {MONL[nx["m"] - 1]} {nx["y"]} opens a {pname[nx["phase"]].lower()}: in past ones it was {updown(nxs)}, median {sg(nxs["med"])}.' if nxs else '')).strip(),
            'metrics': [
                {'l': 'This month so far', 'v': sg(sn['mtd']) if sn.get('mtd') is not None else '—', 's': f'{MONL[sn["month"] - 1]} {sn["year"]}', 't': 'neutral'},
                {'l': f'{MONL[sn["month"] - 1]} in {plural(sn["phase"])}', 'v': sg(here['med']) if here else '—', 's': ('Median · ' + updown(here)) if here else '', 't': 'neutral'},
                {'l': 'Best month for longs', 'v': MONL[best[0]], 's': f'{pname[sn["phase"]]}s: {sg(best[1]["med"])}, up {best[1]["up"]} of {best[1]["n"]}', 't': 'cheap'},
                {'l': 'Best month for shorts', 'v': MONL[worst[0]], 's': f'{pname[sn["phase"]]}s: {sg(worst[1]["med"])}, down {worst[1]["n"] - worst[1]["up"]} of {worst[1]["n"]}', 't': 'rich'},
            ],
            'more': 'The full analysis splits every month and quarter by year of the halving cycle, marks the long and short windows, and lists every year behind each number.',
        }

    et = load('etfs.json') or {}
    if et.get('funds'):
        held = sum(f.get('held') or 0 for f in et['funds'])
        top = max(et['funds'], key=lambda f: f.get('held') or 0)
        sup = float(et.get('supply') or 0)
        q = et.get('quarters') or []
        flow = q[-1][1] - q[-2][1] if len(q) >= 2 else None
        qend = nice_date(q[-1][0]) if q else ''
        lv = (et.get('leveraged') or {}).get('volume') or []
        def lshare(rows):
            a = sum(r[1] for r in rows); b = sum(r[2] for r in rows)
            return a / (a + b) * 100 if a + b else None
        ls = lshare(lv[-30:]) if len(lv) >= 30 else None
        pages['etfs'] = {
            'tone': 'neutral',
            'answer': (f'The {len(et["funds"])} US spot bitcoin ETFs hold about {held / 1e6:.2f} million BTC' +
                       (f', {held / sup * 100:.1f}% of all bitcoin mined' if sup else '') + '. ' +
                       (f'In the quarter to {qend} they {"added" if flow >= 0 else "let go of"} {abs(flow):,.0f} BTC. ' if flow is not None else '') +
                       f'{top["sponsor"]}’s {top["t"]} is the largest, with {top["held"]:,.0f} BTC.'),
            'metrics': [
                {'l': 'Held by spot ETFs', 'v': f'{held / 1e6:.2f}M BTC', 's': 'From each fund’s SEC filings', 't': 'neutral'},
                {'l': 'Share of mined supply', 'v': f'{held / sup * 100:.1f}%' if sup else '—', 's': f'Of {sup / 1e6:.2f}M BTC' if sup else '', 't': 'neutral'},
                {'l': 'Last quarter’s net flow', 'v': (f'{flow:+,.0f} BTC' if flow is not None else '—'), 's': f'Quarter to {qend}' if qend else '', 't': 'cheap' if (flow or 0) > 0 else 'rich' if (flow or 0) < 0 else 'neutral'},
                {'l': 'Leveraged funds: long share', 'v': f'{ls:.0f}%' if ls is not None else '—', 's': 'Of 2x trading volume, last 30 days', 't': 'neutral'},
            ],
            'more': 'The full analysis lists every fund, its quarterly flows, daily trading volume, the old GBTC discount and the leveraged funds kept separate.',
        }

    # ---- what changed since the previous daily close (homepage strip) ----
    changes = []
    def last2(a):
        v = [x for x in (a or []) if x is not None]
        return (v[-1], v[-2]) if len(v) >= 2 else (None, None)
    def step(now, prev, dec=0):
        d = round(now - prev, dec)
        if d == 0: return 'no change', 0
        return f'{"▲" if d > 0 else "▼"} {abs(d):.{dec}f}', 1 if d > 0 else -1
    try:
        bd = load('btc-daily.json') or {}
        a, b = last2(bd.get('c'))
        if a and b:
            pc = (a / b - 1) * 100
            changes.append({'l': 'Bitcoin close', 'v': usd(a), 'd': f'{"▲" if pc >= 0 else "▼"} {abs(pc):.1f}%', 'dir': 1 if pc > 0 else -1 if pc < 0 else 0, 'href': 'charts/btc-price/'})
        oh = load('originals.json') or {}
        for key, lab, href in (('gauge', 'Cycle Gauge', 'originals.html#gauge'), ('stress', 'Miner Stress', 'originals.html#stress'), ('heat', 'Leverage Heat', 'originals.html#leverage')):
            a, b = last2(oh.get(key))
            if a is not None:
                d, di = step(a, b)
                changes.append({'l': lab, 'v': f'{a:.0f}/100', 'd': d, 'dir': di, 'href': href})
        cs = load('consensus.json') or {}
        a, b = last2(cs.get('bottom'))
        t1, t0 = last2(cs.get('top'))
        if a is not None:
            on = sum(1 for r in cs.get('bottomRows', []) + cs.get('topRows', []) if r.get('on'))
            d, di = step(a, b)
            changes.append({'l': 'Bottom signals firing', 'v': f'{a:.0f}% of weight', 'd': d + (' pts' if di else ''), 'dir': di, 'href': 'originals.html#consensus'})
        rgh = load('regime.json') or {}
        rr, names = rgh.get('r') or [], rgh.get('names') or []
        if len(rr) >= 2 and names:
            now_n, prev_n = names[rr[-1]] if isinstance(rr[-1], int) else rr[-1], names[rr[-2]] if isinstance(rr[-2], int) else rr[-2]
            now_n = now_n['name'] if isinstance(now_n, dict) else now_n
            prev_n = prev_n['name'] if isinstance(prev_n, dict) else prev_n
            changes.append({'l': 'Regime', 'v': str(now_n), 'd': 'no change' if now_n == prev_n else f'was {prev_n}', 'dir': 0, 'href': 'regime.html'})
    except Exception as e:
        print('today: changes failed', e)

    menu = {
        'valuation': f'Price {mult(mvrv)} book value' if mvrv else '',
        'energy': f'Price {mult(pcm)} cost to mine' if pcm else '',
        'originals': f'{gi} of 100: {tword.lower()}',
        'regime': f'{rg.get("regime", "")} since {nice_date(rg["since"])[:-6]}' if rg.get('since') else '',
        'money': (lambda rk: f'Recession risk {rk["now"]} of 100' if rk else (f'Fed at {fed_hi - 0.25:.2f}–{fed_hi:.2f}%' if fed_hi else ''))((load('risk-latest.json') or {}).get('rec')),
        'treasuries': f'{t.get("below")} of {t.get("n")} below 1× mNAV' if t.get('n') else '',
        'indicators': f'{len(firing)} signals firing' if inds else '',
        'scorecard': f'{cc.get("hit", 0)} of {graded} calls hit' if graded else '',
        'seasonality': (lambda p: f'{p["metrics"][2]["s"].split(":")[0][:-1]}: {p["metrics"][2]["v"]} best for longs' if p else '')(pages.get('seasonality')),
    }

    if bo.get('now') is not None:
        met = sum(1 for c in bo['checks'] if c[0])
        menu['boredom'] = f'{int(bo["now"] + 0.5)} of 100: {bo["zone"].lower()}'
        pages['boredom'] = {
            'tone': 'neutral',
            'answer': f'The Boredom Meter reads {int(bo["now"] + 0.5)} of 100: {bo["zone"].lower()}, busier than {bo["wilderThan"]}% of days since 2012.',
            'metrics': [
                {'l': 'Boredom Meter', 'v': f'{int(bo["now"] + 0.5)}/100', 's': bo['zone'], 't': 'neutral'},
                {'l': 'Buy the Quiet conditions met', 'v': f'{met} of 3', 's': 'Weak grade experiment', 't': 'neutral'},
            ],
            'more': 'The full page has the history since 2012 and the backtest.',
        }

    out = {
        'asof': asof, 'built': date.today().isoformat(), 'price': price,
        'ath': ath, 'offAth': round(off_ath, 1) if off_ath is not None else None,
        'headline': headline, 'sub': sub, 'temp': tword, 'tone': ttone, 'gauge': gnow,
        'readings': readings, 'pages': pages, 'menu': menu,
        'weekly': {'week': wk.get('week'), 'start': wk.get('start'), 'title': wk.get('title'), 'change': wk.get('change')},
        'strip': {'gauge': gi, 'regime': rg.get('regime'), 'pcm': pcm},
        'changes': changes,
    }
    with open(os.path.join(D, 'today.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('today:', headline)


if __name__ == '__main__':
    build()
