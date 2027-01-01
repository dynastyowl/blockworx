"""Pundit profile pages, a callers leaderboard and embeddable record badges.
Reads data/calls-graded.json (node scripts/grade_calls.js) and data/indicator-grades.json.
Writes calls/index.html, calls/<slug>/index.html, badges/<slug>.svg and badges/indicator-<id>.svg.
Run: python scripts/build_pundits.py (before build_pages.py so the sitemap picks the pages up)."""
import html, json, math, os, re, shutil, sys, datetime as dt
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT); sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from build_pages import page
e = html.escape
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
nice = lambda s: f"{MON[int(s[5:7]) - 1]} {int(s[8:10])}, {s[:4]}"
def money(n):
    return '$' + (f"{n / 1e6:,.2f}".rstrip('0').rstrip('.') + 'M' if n >= 1e6 else f"{round(n):,}")
COLORS = {'bank': '#8fa8ff', 'fund': '#3ddc84', 'exec': '#f7931a', 'media': '#ff7eb6', 'analyst': '#5ac8fa'}
RC = {'hit': '#1f9d55', 'miss': '#d64545', 'open': '#8a8a94'}
SUBMIT = 'https://github.com/dynastyowl/blockworx/issues/new?template=submit-a-call.yml'
absl = lambda s: re.sub(r'(href|src)="(?!https?:|/|#|mailto:)([^"]+)"', r'\1="/\2"', s)

G = json.load(open('data/calls-graded.json'))
calls, price, upd = G['calls'], G['price'], G['updated']
P = json.load(open('data/btc-daily.json')); T0 = dt.date.fromisoformat(P['start'])
dayi = lambda s: (dt.date.fromisoformat(s) - T0).days

def note(c):
    up = c['dir'] != 'below'
    if c['r'] == 'hit': return f"{'Hit' if up else 'Fell to'} {money(c['target'])} on {nice(c['hitDate'])}."
    if c['r'] == 'miss':
        if up: return f"Peaked at {money(c['best'])} on {nice(c['bestDate'])}, {round((1 - c['reach']) * 100)}% short of the target."
        return f"Bottomed at {money(c['best'])} on {nice(c['bestDate'])}, {round((c['best'] / c['target'] - 1) * 100)}% above the target."
    need = c['target'] / price - 1 if up else 1 - c['target'] / price
    return f"Bitcoin was at {money(price)} on {nice(upd)}; it needs {'+' if up else '−'}{abs(need) * 100:,.0f}% by {nice(c['deadline'])}."

def record(cs):
    done = [c for c in cs if c['r'] != 'open']; h = sum(c['r'] == 'hit' for c in done)
    return {'h': h, 't': len(done), 'open': len(cs) - len(done), 'reach': round(sum(c['reach'] for c in done) / len(done) * 100) if done else None}

def badge(left, right, color):
    w = lambda s: round(len(s) * 6.6 + 16)
    lw, rw = w(left), w(right)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{lw + rw}" height="20" role="img" aria-label="{e(left)}: {e(right)}"><title>{e(left)}: {e(right)}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="r"><rect width="{lw + rw}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="{lw}" height="20" fill="#1b1b20"/><rect x="{lw}" width="{rw}" height="20" fill="{color}"/><rect width="{lw + rw}" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="{lw / 2}" y="14" fill="#f7931a">{e(left)}</text><text x="{lw + rw / 2}" y="14">{e(right)}</text></g></svg>'''

def chart(cs):
    """Static SVG: BTC price (weekly) across the caller's calls, with each target drawn from call date to deadline."""
    a = max(0, min(dayi(c['made']) for c in cs) - 120); last = len(P['c']) - 1
    b = min(last, max(dayi(c['deadline']) for c in cs) + 30)
    if b - a < 60: a = max(0, b - 365)
    pts = [(i, P['c'][i]) for i in range(a, b + 1, 4)] + [(b, P['c'][b])]
    vals = [v for _, v in pts] + [c['target'] for c in cs]
    lo, hi = math.log10(min(vals) * 0.8), math.log10(max(vals) * 1.15)
    W, H, pl, pr, pt, pb = 900, 320, 64, 14, 14, 26
    x2 = max(b, max(dayi(c['deadline']) for c in cs))
    X = lambda i: pl + (i - a) / max(1, x2 - a) * (W - pl - pr)
    Y = lambda v: pt + (1 - (math.log10(v) - lo) / (hi - lo)) * (H - pt - pb)
    ticks = [m * 10 ** k for k in range(int(lo), int(hi) + 2) for m in (1, 2, 5) if lo <= math.log10(m * 10 ** k) <= hi]
    if len(ticks) > 7: ticks = ticks[::2]
    fmt = lambda v: f"${v / 1e6:g}M" if v >= 1e6 else f"${v / 1e3:g}K" if v >= 1e3 else f"${v:g}"
    y0, y1 = (T0 + dt.timedelta(days=a)).year, (T0 + dt.timedelta(days=x2)).year
    yrs = [y for y in range(y0 + 1, y1 + 1)]
    s = [f'<svg viewBox="0 0 {W} {H}" class="pd-svg" role="img" aria-label="Bitcoin price with each call\'s target and deadline">']
    s += [f'<line x1="{pl}" x2="{W - pr}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" class="gl"/><text x="{pl - 8}" y="{Y(v) + 4:.1f}" text-anchor="end" class="ax">{fmt(v)}</text>' for v in ticks]
    s += [f'<text x="{X((dt.date(y, 1, 1) - T0).days):.1f}" y="{H - 7}" text-anchor="middle" class="ax">{y}</text>' for y in yrs if a <= (dt.date(y, 1, 1) - T0).days <= x2]
    s.append(f'<line x1="{X(last):.1f}" x2="{X(last):.1f}" y1="{pt}" y2="{H - pb}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 4"/>')
    s.append('<polyline fill="none" stroke="currentColor" stroke-opacity=".75" stroke-width="1.6" points="' + ' '.join(f'{X(i):.1f},{Y(v):.1f}' for i, v in pts) + '"/>')
    for c in cs:
        i0, i1, col = dayi(c['made']), dayi(c['deadline']), RC[c['r']]
        s.append(f'<g><title>{e(c["claim"])} ({c["r"]})</title><line x1="{X(i0):.1f}" x2="{X(i1):.1f}" y1="{Y(c["target"]):.1f}" y2="{Y(c["target"]):.1f}" stroke="{col}" stroke-width="3" stroke-linecap="round"/><circle cx="{X(i0):.1f}" cy="{Y(c["target"]):.1f}" r="4.5" fill="{col}"/></g>')
    s.append('</svg>')
    return ''.join(s)

def card(c):
    lab = {'hit': 'Hit', 'miss': 'Miss', 'open': 'Open'}[c['r']]
    made = c.get('madeLabel') or nice(c['made'])
    return f'''<article class="pd-call pd-{c['r']}"><div class="pd-top"><em>{lab}</em><span>{'Bullish' if c['dir'] != 'below' else 'Bearish'} · target {money(c['target'])}</span></div>
<h3>“{e(c['claim'])}”</h3><p class="pd-meta">{e(c['who'])} · made {made} · deadline {nice(c['deadline'])}</p>
<p>{e(note(c))}</p><a href="{e(c['src'])}" rel="noopener nofollow">Source: {e(c['srcName'])} ↗</a></article>'''

for d in ('calls', 'badges'):
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
by = {}
for c in calls: by.setdefault(c['slug'], []).append(c)
board = sorted(by.items(), key=lambda kv: (-(record(kv[1])['h'] / record(kv[1])['t'] if record(kv[1])['t'] else -1), -record(kv[1])['t'], kv[1][0]['by']))
for sl, cs in by.items():
    cs.sort(key=lambda c: c['made'], reverse=True)
    name, cat, R = cs[0]['by'], cs[0]['cat'], record(cs)
    rate = f"{R['h']} of {R['t']}" if R['t'] else 'No calls graded yet'
    open(f'badges/{sl}.svg', 'w').write(badge('Keys and Bones record', f"{R['h']}/{R['t']} calls hit" if R['t'] else f"{R['open']} open", '#1f9d55' if R['t'] and R['h'] / R['t'] >= 0.5 else '#d64545' if R['t'] else '#8a8a94'))
    others = [f'<a href="/calls/{s2}/">{e(c2[0]["by"])}</a>' for s2, c2 in board if s2 != sl][:12]
    body = f'''<section class="pg"><div class="wrap">
<div class="pd-stats"><div><span>Record</span><b>{rate}</b><small>{'graded calls hit their target' if R['t'] else ''}</small></div><div><span>Open calls</span><b>{R['open']}</b><small>deadline still ahead</small></div><div><span>Average reach</span><b>{str(R['reach']) + '%' if R['reach'] is not None else '—'}</b><small>of the target, on graded calls</small></div><div><span>Type</span><b>{e(G['cats'][cat])}</b><small><a href="/calls/">See all callers</a></small></div></div>
<figure class="chartbox pd-chart"><figcaption>Bitcoin price and every target <small>log scale · line runs from the call to its deadline</small></figcaption>{chart(cs)}<div class="leg"><span><i style="background:{RC['hit']}"></i>Hit</span><span><i style="background:{RC['miss']}"></i>Miss</span><span><i style="background:{RC['open']}"></i>Open</span></div></figure>
<h2 class="pd-h">All {len(cs)} call{'s' if len(cs) != 1 else ''}</h2>
<div class="pd-calls">{''.join(card(c) for c in cs)}</div>
<div class="pd-embed"><div><h2>Embed this record</h2><p>Add this badge to an article or post. It updates itself as calls are graded.</p><img src="/badges/{sl}.svg" alt="Keys and Bones record for {e(name)}" height="20"></div>
<label><span>HTML</span><input readonly value='&lt;a href="https://keysandbones.com/calls/{sl}/"&gt;&lt;img src="https://keysandbones.com/badges/{sl}.svg" alt="Keys and Bones record: {e(name)}"&gt;&lt;/a&gt;' onclick="this.select()"></label>
<label><span>Markdown</span><input readonly value="[![Keys and Bones record](https://keysandbones.com/badges/{sl}.svg)](https://keysandbones.com/calls/{sl}/)" onclick="this.select()"></label></div>
<div class="prose"><p>Every call links to where it was made. A bullish call is a <b>hit</b> if bitcoin traded at or above the target on any day from the call to the deadline; a bearish call needs bitcoin at or below the target. Graded automatically every day against Bitstamp daily highs and lows, as of {nice(upd)}. Know of a call that's missing? <a href="{SUBMIT}" rel="noopener">Submit it</a> (needs a free GitHub account).</p>
<p class="src">More callers: {' · '.join(others)}</p></div>
</div></section>'''
    meta = {'title': f"{name}'s bitcoin price predictions, graded | Keys and Bones", 'description': f"Every public bitcoin price call from {name} on record, with sources, graded automatically against actual prices: {rate} hit{', ' + str(R['open']) + ' still open' if R['open'] else ''}.",
            'h1': f"{e(name)}'s bitcoin calls", 'lede': f"Every public bitcoin price prediction from {e(name)} that we've found, graded against what bitcoin actually did.",
            'crumb': '<a href="/scorecard.html">Scorecard</a> / <a href="/calls/">Callers</a> / ' + e(name), 'og': 'og-calls.png', 'css': 'pundits.css', 'current': ''}
    os.makedirs(f'calls/{sl}'); open(f'calls/{sl}/index.html', 'w').write(absl(page(meta, body, f'calls/{sl}/')))
# leaderboard
MIN_RANK = 3   # callers need this many graded calls before a hit rate means much
def row(sl, cs, n=None):
    r = record(cs)
    num = f'<td class="pd-n">{n}</td>' if n else ''
    rate = str(round(r['h'] / r['t'] * 100)) + '%' if r['t'] else '—'
    reach = str(r['reach']) + '%' if r['reach'] is not None else '—'
    return (f'<tr>{num}<td><a href="/calls/{sl}/"><b>{e(cs[0]["by"])}</b></a><br><span class="src">{e(G["cats"][cs[0]["cat"]])}</span></td>'
            f'<td>{r["h"]} of {r["t"]}</td><td>{rate}</td><td>{reach}</td><td>{r["open"]}</td></tr>')
ranked = sorted([kv for kv in by.items() if record(kv[1])['t'] >= MIN_RANK], key=lambda kv: (-record(kv[1])['h'] / record(kv[1])['t'], -(record(kv[1])['reach'] or 0), -record(kv[1])['t'], kv[1][0]['by']))
unranked = sorted([kv for kv in by.items() if record(kv[1])['t'] < MIN_RANK], key=lambda kv: (-record(kv[1])['t'], -(record(kv[1])['reach'] or 0), kv[1][0]['by']))
rows = ''.join(row(sl, cs, k + 1) for k, (sl, cs) in enumerate(ranked))
rows2 = ''.join(row(sl, cs) for sl, cs in unranked)
tot = record(calls)
body = f'''<section class="pg"><div class="wrap">
<div class="pd-stats"><div><span>Calls tracked</span><b>{len(calls)}</b><small>from {len(by)} callers</small></div><div><span>Hit their target</span><b>{tot['h']} of {tot['t']}</b><small>{round(tot['h'] / tot['t'] * 100)}% of graded calls</small></div><div><span>Average reach</span><b>{tot['reach']}%</b><small>of the target</small></div><div><span>Still open</span><b>{tot['open']}</b><small>deadline ahead</small></div></div>
<h2 class="pd-h">Ranked: {MIN_RANK} or more graded calls</h2>
<table class="tbl pd-board"><thead><tr><th>#</th><th>Caller</th><th>Hits</th><th>Hit rate</th><th>Avg reach</th><th>Open</th></tr></thead><tbody>{rows}</tbody></table>
<h2 class="pd-h">Not ranked yet: fewer than {MIN_RANK} graded calls</h2>
<p class="pd-sub">One or two calls can’t tell skill from luck, so these callers are listed by how much of a record they have.</p>
<table class="tbl pd-board"><thead><tr><th>Caller</th><th>Hits</th><th>Hit rate</th><th>Avg reach</th><th>Open</th></tr></thead><tbody>{rows2}</tbody></table>
<div class="prose"><p>Callers with at least {MIN_RANK} graded calls are ranked by hit rate, then by average reach. "Reach" is how close the best price got to the target. All calls are graded automatically every day; see the full list with filters on the <a href="/scorecard.html">scorecard</a>. Missing someone? <a href="{SUBMIT}" rel="noopener">Submit a call</a>.</p>
<p>Want a badge? Every caller's page has an embeddable record badge, and every indicator on the <a href="/indicators.html">report cards</a> has one too.</p></div>
</div></section>'''
meta = {'title': 'Bitcoin price prediction track records: every caller, graded | Keys and Bones', 'description': f"Track records for {len(by)} banks, funds, executives and media personalities who made public bitcoin price calls. {tot['h']} of {tot['t']} graded calls hit their target.",
        'h1': 'Who gets bitcoin right?', 'lede': 'Every caller in our prediction archive, ranked by how often their public bitcoin price targets actually hit.', 'crumb': '<a href="/scorecard.html">Scorecard</a> / Callers', 'og': 'og-calls.png', 'css': 'pundits.css', 'current': ''}
open('calls/index.html', 'w').write(absl(page(meta, body, 'calls/')))
# indicator badges
try:
    I = json.load(open('data/indicator-grades.json'))
    GC = {'A': '#1f9d55', 'B': '#3fa86b', 'C': '#c99700', 'D': '#e07b24', 'F': '#d64545', 'N/A': '#8a8a94'}
    for x in I['indicators']: open(f"badges/indicator-{x['id']}.svg", 'w').write(badge(x['name'], f"Keys and Bones grade {x['grade']}", GC[x['grade']]))
except FileNotFoundError: pass
print(len(by), 'caller pages + leaderboard +', len(os.listdir('badges')), 'badges')
