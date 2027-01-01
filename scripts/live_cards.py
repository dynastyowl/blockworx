"""Live faces for the cards on Tools, Learn and Research: one number or phrase and a small drawing, rebuilt daily
from the data files. js/live-cards.js keeps the ones marked data-lv in step with the live price, block and fee.

Every face is worked out on its own. If its data is missing, the card falls back to plain text and the build goes on.
"""
import datetime as dt, html, json, math, os, re

OR, GR, RD, GY = '#f7931a', '#3ddc84', '#ff6b6b', '#6f6f7a'
_c, UP = {}, ''   # UP: share of similar days that were higher a year later, set by build_pages


def J(f):
    if f not in _c: _c[f] = json.load(open(f'data/{f}.json', encoding='utf-8'))
    return _c[f]


def page(f): return open(f, encoding='utf-8').read()
def svg(body, box='0 0 200 84'): return f'<svg viewBox="{box}" preserveAspectRatio="none" aria-hidden="true">{body}</svg>'


def spark(v, color=OR, log=False, area=True):
    v = [x for x in v if x is not None]
    n = max(1, len(v) // 70); v = v[::n] + ([v[-1]] if (len(v) - 1) % n else [])
    if log: v = [math.log(max(x, 1e-9)) for x in v]
    lo, hi = min(v), max(v); k = 62 / ((hi - lo) or 1)
    d = 'M' + 'L'.join(f'{i * 200 / (len(v) - 1):.0f} {74 - (x - lo) * k:.0f}' for i, x in enumerate(v))
    return svg((f'<path d="{d}L200 84L0 84Z" fill="{color}" fill-opacity=".16"/>' if area else '') +
               f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>')


def bars(v, color=OR, hot=None):
    m, w = max(v) or 1, 200 / len(v)
    return svg(''.join(f'<rect x="{i * w + 1:.1f}" y="{80 - x / m * 66:.0f}" width="{w - 2:.1f}" height="{x / m * 66 + 4:.0f}" fill="{hot if hot and i == len(v) - 1 else color}" fill-opacity="{1 if hot and i == len(v) - 1 else .55}"/>' for i, x in enumerate(v)))


def icon(d, color=OR): return f'<svg class="th-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="{color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'


KEY = '<circle cx="7" cy="12" r="4"/><path d="M11 12h11M19 12v4M15.500 12v3"/>'
SHIP = '<path d="M3 15h18l-3 5H6zM12 15V3M12 4l7 8h-7M12 6l-6 6h6"/>'
SKULL = '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.500 4.500 3.500 5.500V20h9v-3.500C18.500 15.500 20 14 20 11a8 8 0 0 0-8-8zM10 20v-2M14 20v-2"/><circle cx="9" cy="11" r="1.600"/><circle cx="15" cy="11" r="1.600"/>'
LETTER = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>'
STOP = '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16.500v.1"/>'
BOOK = '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>'
CODE = '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'
STAR = '<path d="m12 3 2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300 7.600 14 3 9.600l6.300-.8z"/>'
PEOPLE = '<circle cx="8" cy="9" r="3"/><circle cx="17" cy="10" r="2.300"/><path d="M2 20c0-4 2.500-6 6-6s6 2 6 6M15 15c3.500-.5 6 1.200 6 5"/>'
LOCK = '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2.500"/>'


def px():
    b = J('btc-daily'); return b['c'], dt.date.fromisoformat(b['start'])


def on(day):
    c, s = px(); return c[(day - s).days]


def last(): c, s = px(); return c[-1], s + dt.timedelta(days=len(c) - 1)
def back(y): p, d = last(); d = d - dt.timedelta(days=round(365.25 * y)); return on(d), d
def prev(k, **kw): x = J('chart-previews')[k]; return spark(x['v'], log=x.get('log', False), **kw)
def usd(v): return f'${v:,.0f}' if v >= 100 else f'${v:,.2f}'
def metric(k, i=0): return J('today')['pages'][k]['metrics'][i]


def halving():
    h = J('last')['height']; left = 1050000 - h; done = 1 - left / 210000
    return f'{left * 10 / 1440:,.0f} days', 'to the next halving', svg(f'<rect y="70" width="200" height="14" fill="{GY}" fill-opacity=".35"/><rect y="70" width="{200 * done:.0f}" height="14" fill="{OR}"/>'), 'halv'


def what_if():
    a, d = back(10); return usd(100 * last()[0] / a), f'from $100 in {d:%B %Y}', spark(px()[0][-3652:], log=True)


def dca_10y():
    c = px()[0][-3652::7]; return usd(sum(10 * last()[0] / x for x in c)), f'from $10 a week, {usd(10 * len(c))} in, over 10 years', spark([sum(1 / x for x in c[:i + 1]) * c[i] for i in range(len(c))], GR)


def cheapest():
    fee = []
    for x in J('exchanges')['x']:
        if 'US' not in x.get('y', []) and 'US' not in x.get('r', {}): continue
        t = x['r']['US'][0] if 'US' in x.get('r', {}) else x['one']
        r = [t for t in t if t[0] is None or t[0] >= 1000][0]; fee.append(10 * (r[1] + (r[2] or 0)))
    fee.sort(); return usd(fee[0]), 'lowest cost on $1,000', bars(fee)


def world():
    p, seen, out = J('places-map')['p'], set(), []
    for i in range(0, len(p), 3):
        la, lo = p[i] / 100, p[i + 1] / 100; k = (round(la / 2.5), round(lo / 2.5))
        if k in seen or la < -56: continue
        seen.add(k); out.append(f'M{(lo + 180) / 360 * 200:.0f} {(78 - la) / 134 * 84:.0f}h1')
    return svg(f'<path d="{"".join(out)}" stroke="{OR}" stroke-width="2.600" stroke-linecap="round" stroke-opacity=".8"/>')


def rank():
    b = re.search(r'bands: (\[\[.*?\]\])', page('js/rank-data.js'), re.S)[1]
    b = json.loads(re.sub(r'(?<![\d])\.(\d)', r'0.\1', b)); t = sum(x[1] for x in b)
    return f'Top {sum(x[1] for x in b if x[0] >= 1) / t * 100:.1f}%', 'of addresses, with 1 bitcoin', bars([x[1] ** .5 for x in b])


def eggs():
    v = [x for x in J('everyday')['s']['APU0000708111']['v'] if x][-1]
    return f'{v / last()[0] * 1e8:,.0f} sats', 'a dozen eggs', prev('eggs-in-btc')


def race():
    s = J('dca-race')['s']; m = {k: sum(v[-1] / x for x in v) / len(v) for k, v in s.items()}
    k = max(m, key=m.get); o = ['btc', 'gold', 'sp', 'nq']
    return f'{m[k]:.1f}×', {'btc': 'Bitcoin', 'gold': 'Gold', 'sp': 'The S&P 500', 'nq': 'The Nasdaq'}[k] + ' leads since 2017', svg(''.join(
        f'<rect y="{14 + i * 18}" width="{m[x] / m[k] * 190:.0f}" height="11" rx="2" fill="{OR if x == k else GY}" fill-opacity="{.85 if x == k else .6}"/>' for i, x in enumerate(o)))


def dial():
    g = J('today')['gauge']
    return f'{g:.0f}/100', 'Cycle Gauge: ' + J('today')['temp'].lower(), svg(f'<defs><linearGradient id="thg"><stop offset="0" stop-color="#4da3ff"/><stop offset=".5" stop-color="#77777f"/><stop offset="1" stop-color="#ff5c5c"/></linearGradient></defs><rect y="70" width="200" height="14" fill="url(#thg)"/><rect x="{g * 2 - 1.5:.1f}" y="62" width="3" height="22" fill="#fff"/>')


def grid():
    k = ['btc-price', 'mvrv', 'hashrate', 'fear-greed', 'cycle-gauge', 'drawdown']; out = ''
    for i, n in enumerate(k):
        v = [x for x in J('chart-previews')[n]['v'] if x is not None][-40:]; lo, hi = min(v), max(v)
        out += f'<path transform="translate({i % 3 * 68 + 2} {i // 3 * 42 + 4})" d="M' + 'L'.join(f'{j * 60 / (len(v) - 1):.0f} {32 - (x - lo) / ((hi - lo) or 1) * 30:.0f}' for j, x in enumerate(v)) + f'" fill="none" stroke="{[OR, "#6fd3ff", GR, RD, "#b18cff", GY][i]}" stroke-opacity=".75" stroke-width="1.500" vector-effect="non-scaling-stroke"/>'
    return svg(out)


def wallet(f):
    s = page(f); n = re.search(r'wl-h"><b>([^<]+)', s)[1]; sc = [int(x) for x in re.findall(r'<strong>(\d+)</strong>', s)]
    return f'{sc[0]}/100', 'top score: ' + html.unescape(n), bars(sc)


def obits():
    y = {int(a): int(b) for a, b in re.findall(r'(\d{4}): (\d+)', re.search(r'BW_OBIT_YEARS = .*', page('js/obituaries-data.js'))[0])}
    return f'{sum(y.values())} deaths', 'declared since 2009', bars(list(y.values()))


def year():
    a, b = on(dt.date(2025, 12, 31)), on(dt.date(2026, 12, 31)); c, s = px(); i = (dt.date(2025, 12, 31) - s).days
    return f'{(b / a - 1) * 100:+.0f}%'.replace('-', '−'), 'bitcoin in 2026', spark(c[i:i + 366], RD if b < a else GR)


def crash():
    c = J('growing')['cycles']; return f'−{c[-1]["dd"]:.0f}%', f'this cycle’s drop, against −{c[0]["dd"]:.0f}% in 2014', bars([x['dd'] for x in c], RD)


def gates():
    g = J('bottom')['gates']; return f'{sum(g)} of {len(g)}', 'bottom conditions met today', svg(''.join(
        f'<rect x="{4 + i * 33}" y="44" width="26" height="30" rx="4" fill="{OR if x else "none"}" stroke="{OR if x else GY}" stroke-width="1.500"/>' for i, x in enumerate(g)))


def mined():
    h = J('last')['height'] + 1; s, r = 0, 50.0
    while h > 0: n = min(h, 210000); s += n * r; h -= n; r /= 2
    return s


def weekly():
    w = J('today')['weekly']; d = dt.date.fromisoformat(w['week']); c, _ = px(); i = (d - px()[1]).days
    return f'{w["change"]:+.1f}%'.replace('-', '−'), f'week to {d:%b} {d.day}', spark(c[i - 27:i + 1], GR if w['change'] >= 0 else RD)


def news():
    s = J('news')['stories']; return usd(s[0]['p']) if s[0].get('p') else f'{len(s)} stories', 'when the latest story broke', spark([x['p'] for x in s[::-1] if x.get('p')])


def whales():
    m = J('whales')['moves']; return f'{len(m)} whales', 'surfaced in the past week', bars(sorted([x['m'] ** .5 for x in m])[-24:], '#6fb7e8')


def kpi(k, art): m = metric(k); return m['v'], m['l'], art


C_, L_ = (lambda: px()[0]), (lambda: last()[0])
FACES = {
    # tools
    '/bitcoin-price.html': lambda: (usd(L_()), 'right now', spark(C_()[-31:]), 'price'),
    '/sats-to-usd.html': lambda: (f'{1e8 / L_():,.0f} sats', 'for one dollar', spark([1e8 / x for x in C_()[-365:]]), 'sats'),
    '/bitcoin-investment-calculator.html': what_if,
    '/halving.html': halving,
    '/price-history.html': lambda: (usd(back(1)[0]), 'a year ago', spark(C_()[-366:])),
    '/exchanges.html': cheapest,
    '/spend.html': lambda: (f'{J("places-map")["fresh"]:,}', 'places checked in the past year', world()),
    '/fees.html': lambda: ('Live', 'next-block fee', bars(J('desk')['fees']), 'fee'),
    '/custody.html': lambda: ('4 ways', 'to hold your bitcoin', icon(KEY)),
    '/where-do-you-rank.html': rank, '/sats-index.html': eggs, '/dca-race.html': race,
    '/hodl.html': lambda: ('You vs. holding', 'can you beat it?', spark(C_()[2700:3100], GR)),
    '/liquidations.html#lqLev': lambda: ('10× leverage', 'a drop near 10% ends it', svg(f'<path d="M0 22 60 30 100 20 140 44 170 40 200 80" fill="none" stroke="{RD}" stroke-width="2" vector-effect="non-scaling-stroke"/>')),
    '/regime.html#tester': lambda: (metric('regime')['v'], 'the regime today', prev('ma-200w')),
    '/exit-plan.html': dial,
    '/valuation.html#adoption': lambda: (metric('valuation', 3)['v'], 'what options price in, 1 year', prev('mvrv')),
    '/charts/dca-calculator/': dca_10y,
    '/charts/lump-sum-vs-dca/': lambda: ('Now or slowly?', 'tested on real history', svg(f'<path d="M0 30H200" stroke="{OR}" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M0 80H25V72H50V64H75V56H100V48H125V42H150V36H200" fill="none" stroke="{GR}" stroke-width="2" vector-effect="non-scaling-stroke"/>')),
    '/charts/retirement-calculator/': lambda: ('Your stack', 'at the growth you choose', spark([1.12 ** i for i in range(30)], GR)),
    '/charts/cagr-calculator/': lambda: (f'{((L_() / back(10)[0]) ** .1 - 1) * 100:.0f}% a year', 'over the past ten years', spark(C_()[-3652:], log=True)),
    '/charts/loan-calculator/': lambda: ('Margin call', 'know the price before you borrow', svg(f'<path d="M0 62H200" stroke="{RD}" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/><path d="M0 20 40 28 80 18 120 42 160 36 200 56" fill="none" stroke="{OR}" stroke-width="2" vector-effect="non-scaling-stroke"/>')),
    '/analyst-desk.html': lambda: ('20 charts', 'on one screen', grid()),
    '/slideshow.html': lambda: (f'{len(J("chart-previews"))}+ charts', 'on any big screen', grid()),
    '/builder.html': lambda: ('f(x)', 'write your own indicator', prev('mayer-multiple')),
    '/stack.html': lambda: ('Private', 'saved only in your browser', icon(LOCK)),
    '/tradingview.html': lambda: (f'{len([x for x in os.listdir("tradingview") if x.endswith(".pine")])} scripts', 'free to copy', icon(CODE)),
    '/embeds.html': lambda: ('1 line', 'of code to copy', icon(CODE)),
    '/data.html': lambda: (f'{len(J("catalog")["files"])} files', 'free, no key needed', icon(CODE)),
    '/military-pay.html': lambda: (metric('originals', 1)['v'].replace('mo', 'months'), 'of E-4 pay for 1 bitcoin', prev('paycheck-multiple')),
    '/tsp-vs-bitcoin.html': lambda: ('5%', 'gets you the full match', svg(f'<rect y="44" width="96" height="40" fill="{OR}" fill-opacity=".8"/><rect x="100" y="44" width="100" height="40" fill="{GR}" fill-opacity=".5"/>')),
    '/sdp.html': lambda: ('10%', 'a year while deployed', spark([1.1 ** (i / 12) for i in range(30)], GR)),
    '/career.html': lambda: ('20 years', 'of pay, month by month', icon('<path d="M3 20h4v-4h4v-4h4V8h4V4"/><path d="M15 4h4v4"/>')),
    '/pcs.html': lambda: ('2027 BAH', 'old base against new', icon('<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>')),
    '/family-kit.html': lambda: ('1 letter', 'so your family can find it', icon(LETTER)),
    # learn
    '/learn.html': lambda: ('10 minutes', 'for the whole idea', icon(BOOK)),
    '/hardware-wallets.html': lambda: wallet('hardware-wallets.html'), '/desktop-wallets.html': lambda: wallet('desktop-wallets.html'),
    '/scams.html': lambda: ('No refunds', 'why scammers like bitcoin', icon(STOP, RD)),
    '/glossary.html': lambda: (f'{len(re.findall("<dt", page("pages/glossary.html")))} terms', 'in plain English', icon(BOOK)),
    '/news.html': news, '/weekly/': weekly,
    '/history.html': lambda: (f'{dt.date.today().year - 2008} years', 'since the white paper', spark(C_(), log=True)),
    '/2026-in-bitcoin.html': year, '/bitcoin-obituaries.html': obits,
    '/satoshi.html': lambda: ('1.1M BTC', 'estimated, never spent', icon(PEOPLE)),
    '/one-piece-and-bitcoin.html': lambda: ('32 ships', 'and no flagship', icon(SHIP)),
    '/satoshi-fingerprint.html': lambda: ('55,000 blocks', 'one miner stands out', svg(''.join(f'<path d="M{i * 22 - 20} 84 {i * 22 + 18} 20" stroke="{OR}" stroke-opacity="{.35 + i * .06}" stroke-width="1.500" vector-effect="non-scaling-stroke"/>' for i in range(10)))),
    '/blocks.html': lambda: (f'{J("last")["height"]:,}', 'newest block', svg(''.join(f'<rect x="{i * 34 + 2}" y="46" width="28" height="28" rx="3" fill="{OR}" fill-opacity="{.2 + i * .14}"/>' for i in range(6))), 'height'),
    '/why-bitcoin-only.html': lambda: ('21 million', 'and no more, ever', icon(SKULL)),
    '/guess-the-key.html': lambda: ('2²⁵⁶', 'possible keys, roughly', icon(KEY)),
    '/kings-of-money.html': lambda: ('Since 1913', 'what central banks held', icon('<path d="m3 7 4.500 4L12 4l4.500 7L21 7l-2 12H5z"/>')),
    '/bank-penalties.html': lambda: ('$290 billion', 'paid since 2000', svg('<path d="' + ''.join(f'M{i % 29 * 7} {i // 29 * 7 + 14}h5' for i in range(290)) + f'" stroke="{RD}" stroke-opacity=".6" stroke-width="5"/>')),
    '/but-what-about.html': lambda: ('12 objections', 'answered fairly', icon('<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M10 9.500a2 2 0 1 1 2 2v.5M12 14v.1"/>')),
    '/is-bitcoin-bad-for-the-planet.html': lambda: (metric('energy', 2)['s'].split(' a ')[0], 'a year, estimated', spark(J('planet')['twh'])),
    '/who-bitcoin-helps.html': lambda: ('7 stories', 'each with the catch', icon(PEOPLE)),
    # research
    '/valuation.html': lambda: kpi('valuation', prev('mvrv')), '/energy.html': lambda: kpi('energy', prev('cost-to-mine')),
    '/originals.html': dial, '/bottom-checklist.html': gates,
    '/what-happened-next.html': lambda: (UP, 'higher a year later', prev('yoy-change')),
    '/growing-up.html': crash, '/boredom-meter.html': lambda: kpi('boredom', spark(J('desk')['vol'])),
    '/quiet-markets.html': lambda: ('No', 'quiet days led to smaller moves', spark(J('desk')['vol'])),
    '/regime.html': lambda: kpi('regime', prev('ma-200w')), '/seasonality.html': lambda: (metric('seasonality', 2)['v'], 'best month for longs', bars([abs(x[1]) for x in J('desk')['months'][-12:]])),
    '/market.html': lambda: (usd(L_()), 'inside its expected range?', spark(C_()[-14:]), 'price'),
    '/battle.html': lambda: ('Buyers vs sellers', 'live, in 3D', svg(''.join(f'<rect x="{i * 10}" y="{80 - h}" width="8" height="{h}" fill="{GR if i < 10 else RD}" fill-opacity=".7"/>' for i, h in enumerate([20, 34, 26, 48, 30, 40, 24, 36, 18, 10, 12, 20, 44, 26, 38, 60, 32, 28, 46, 30])))),
    '/liquidations.html': lambda: ('Live', 'forced closes as they land', svg(f'<path d="M0 22 60 30 100 20 140 44 170 40 200 80" fill="none" stroke="{RD}" stroke-width="2" vector-effect="non-scaling-stroke"/>')),
    '/whale-watch.html': whales,
    '/network.html': lambda: (f'{J("last")["height"]:,}', 'newest block', prev('hashrate'), 'height'),
    '/money.html': lambda: kpi('money', prev('global-m2')), '/treasuries.html': lambda: kpi('treasuries', bars([x[1] for x in J('desk')['mnav']])),
    '/etfs.html': lambda: kpi('etfs', prev('etf-holdings')), '/indicators.html': lambda: (metric('indicators', 3)['v'] + ' firing', f'of {metric("indicators")["v"]} signals graded', prev('signal-consensus')),
    '/alerts.html': dial, '/scorecard.html': lambda: (f'{metric("scorecard", 1)["v"]} of {metric("scorecard")["v"]}', 'price calls have hit', prev('optimism-gap')),
    '/who-owns.html': lambda: (f'{mined() / 1e6:.2f}M', 'of 21 million mined', prev('circulating-supply')),
    '/supply-clock.html': lambda: (f'{mined() / 21e6 * 100:.1f}%', 'of all bitcoin exists', prev('circulating-supply')),
    '/quantum.html': lambda: (re.search(r'pct: ([\d.]+)', page('js/quantum-data.js'))[1] + '%', 'of coins exposed, by one count', icon(LOCK)),
}


def face(href, cls=''):
    f = FACES.get(href)
    if not f: print('live card: no face for', href); return ''
    try:
        r = f(); strong, small, art = r[:3]; lv = r[3] if len(r) > 3 else ''
        if not strong: raise ValueError('empty')
    except Exception as e:
        print('live card skipped', href, repr(e)); return ''
    e = html.escape
    return f'<i class="th-v{cls}">{art}<strong{f" data-lv={chr(34)}{lv}{chr(34)}" if lv else ""}>{e(strong)}</strong><em>{e(small)}</em></i>'


ROWS = {1: [1], 2: [2], 3: [3], 4: [4], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3], 10: [4, 3, 3], 11: [4, 4, 3], 12: [4, 4, 4]}


def inject(body):
    """Add a face to every card, and size the cards so each row is full."""
    def grp(m):
        cards = re.findall(r'<a class="th-c" href="([^"]+)">(.*?)</a>', m[1], re.S)
        span = sum(([12 // n] * n for n in ROWS.get(len(cards), [4] * 9)), [])
        return '<div class="th-cards">' + ''.join(f'<a class="th-c s{s}" href="{h}">{face(h)}<b>{x[x.find("<b>") + 3:x.find("</b>")]}</b>{x[x.find("</b>") + 4:]}</a>' for (h, x), s in zip(cards, span)) + '</div>'
    body = re.sub(r'<div class="th-cards">(.*?)</div>', grp, body, flags=re.S)
    return re.sub(r'<article class="rh-c">(<div class="rh-top"><h3><a href="([^"]+)">)', lambda m: f'<article class="rh-c">{face(m[2], " rh-v")}{m[1]}', body)
