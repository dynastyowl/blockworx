"""Builds "This week in bitcoin" pages and the RSS feed from data/weekly/*.json (node scripts/weekly_facts.js).
Writes weekly/index.html (latest issue + archive), weekly/<date>/index.html and weekly/feed.xml.
Run: python scripts/build_weekly.py (before build_pages.py so the sitemap includes the issues)."""
from datetime import timedelta
import html, json, os, re, shutil, sys, datetime as dt
from email.utils import format_datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT); sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from build_pages import page, x_line
e = html.escape
absl = lambda s: re.sub(r'(href|src)="(?!https?:|/|#|mailto:)([^"]+)"', r'\1="/\2"', s)
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
D = lambda s: dt.date.fromisoformat(s)
def span(a, b):
    a, b = D(a), D(b)
    return f"{MON[a.month - 1]} {a.day}–{b.day}, {b.year}" if a.month == b.month else f"{MON[a.month - 1]} {a.day} – {MON[b.month - 1]} {b.day}, {b.year}"
files = sorted([f for f in os.listdir('data/weekly') if re.match(r'\d{4}-\d{2}-\d{2}\.json$', f)], reverse=True)
issues = [json.load(open('data/weekly/' + f)) for f in files]
shutil.rmtree('weekly', ignore_errors=True); os.makedirs('weekly')
RSS_LINK = '<a class="wk-rss" href="/weekly/feed.xml"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="5" cy="19" r="2.2" fill="currentColor"/><path d="M3 11a10 10 0 0 1 10 10M3 4a17 17 0 0 1 17 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>RSS feed</a>'

def link(it):
    t = e(it['t'])
    if it.get('chart'): return f'{t} <a href="/charts/{it["chart"]}/">Chart →</a>'
    if it.get('slug'): return f'{t} <a href="/calls/{it["slug"]}/">Record →</a>'
    return t
def short_desc(t, n=158):
    """Search results cut descriptions near 160 characters: end on a whole sentence or word."""
    if len(t) <= n: return t
    cut = t[:n]
    k = cut.rfind('. ')
    return cut[:k + 1] if k > 80 else cut[:cut.rfind(' ')].rstrip(',;:') + '…'
def block(title, items, note=''):
    if not items: return ''
    return f'<div class="wk-sec"><h2>{title}</h2><ul>{"".join(f"<li>{link(i)}</li>" for i in items)}</ul>{note}</div>'
def body_of(j, k):
    prev = issues[k + 1] if k + 1 < len(issues) else None
    nxt = issues[k - 1] if k > 0 else None
    rd = ''.join(f'<tr><td><a href="/charts/{r["chart"]}/">{e(r["name"].replace("The ", ""))}</a></td><td><b>{e(r["now"])}</b></td><td>{e(r["prev"] or "—")}</td></tr>' for r in j['readings'])
    return f'''<div class="wk-price"><div><span>Close, {MON[D(j['week']).month - 1]} {D(j['week']).day}, {D(j['week']).year}</span><b>${j['price']:,.0f}</b></div><div><span>This week</span><b class="{'pos' if j['change'] >= 0 else 'neg'}">{'+' if j['change'] >= 0 else '−'}{abs(j['change']):.1f}%</b></div></div>
<p class="wk-snap">A snapshot: every figure in this issue is as it stood when it was published on {MON[(D(j['week']) + timedelta(days=1)).month - 1]} {(D(j['week']) + timedelta(days=1)).day}, {(D(j['week']) + timedelta(days=1)).year}. Grades, regimes and readings update daily, so the latest are on the <a href="/indicators.html">report cards</a>, <a href="/research.html">research pages</a> and <a href="/charts.html">charts</a>.</p>
{block('The price', j['facts'])}
{block('Regime, Fed and miners', [dict(x, chart=None) for x in j.get('regime', [])], '<p class="src">See the <a href="/regime.html">regime map</a>, <a href="/money.html">money vs bitcoin</a> and <a href="/energy.html">energy and the cost to mine</a>.</p>')}
{block('Indicators that crossed a line', j['cross'])}
{block('Report card signals', j['signals'], '<p class="src">How often each signal has been right is on the <a href="/indicators.html">indicator report cards</a>. A record of the past, not a forecast.</p>')}
{block('Predictions graded this week', j['calls'])}
{block('Coming due', j['openSoon'])}
<div class="wk-sec"><h2>Readings</h2><table class="tbl"><thead><tr><th>Indicator</th><th>This week</th><th>Last week</th></tr></thead><tbody>{rd}</tbody></table></div>
<nav class="wk-nav">{f'<a href="/weekly/{prev["week"]}/"><small>← Previous week</small><b>{e(prev["title"])}</b></a>' if prev else '<span></span>'}{f'<a class="nx" href="/weekly/{nxt["week"]}/"><small>Next week →</small><b>{e(nxt["title"])}</b></a>' if nxt else ''}</nav>
{x_line("More bitcoin between issues.")}
<p class="src">Written automatically from the data every Monday. Prices are daily closes (UTC) from Bitstamp; indicators match the charts. Educational only, not financial advice. {RSS_LINK}</p>'''
for k, j in enumerate(issues):
    meta = {'title': (j['title'] if len(j['title']) <= 65 else j['title'].split(', ')[0]) + (f" | {span(j['start'], j['week'])}" if len(j['title']) <= 42 else ''), 'description': short_desc(' '.join(f['t'] for f in j['facts'][:2])),
            'h1': e(j['title']), 'lede': f"This week in bitcoin: {span(j['start'], j['week'])}.", 'crumb': '<a href="/weekly/">This week in bitcoin</a> / ' + span(j['start'], j['week']),
            'og': 'og-weekly.png', 'css': 'weekly.css', 'current': ''}
    os.makedirs(f"weekly/{j['week']}")
    pub = (dt.datetime.combine(D(j['week']) + dt.timedelta(days=1), dt.time(6), dt.timezone.utc)).isoformat()
    url = f"https://keysandbones.com/weekly/{j['week']}/"
    org = {'@type': 'Organization', 'name': 'Keys and Bones', 'url': 'https://keysandbones.com/', 'logo': {'@type': 'ImageObject', 'url': 'https://keysandbones.com/assets/icon-512.png'}}
    art = {'@context': 'https://schema.org', '@type': 'Article', 'headline': j['title'][:110], 'description': meta['description'], 'url': url, 'mainEntityOfPage': url,
           'datePublished': pub, 'dateModified': pub, 'image': ['https://keysandbones.com/assets/og-weekly.png'], 'author': org, 'publisher': org,
           'isPartOf': {'@type': 'CreativeWorkSeries', 'name': 'This week in bitcoin', 'url': 'https://keysandbones.com/weekly/'}, 'about': {'@type': 'Thing', 'name': 'Bitcoin'}}
    html_out = absl(page(meta, f'<section class="pg"><div class="wrap wk">{body_of(j, k)}</div></section>', f"weekly/{j['week']}/"))
    html_out = html_out.replace('</head>', f'<script type="application/ld+json">{json.dumps(art, ensure_ascii=False)}</script>\n<meta property="article:published_time" content="{pub}">\n</head>', 1)
    open(f"weekly/{j['week']}/index.html", 'w').write(html_out)
if issues:
    j = issues[0]
    arch = ''.join(f'<li><a href="/weekly/{x["week"]}/"><span>{span(x["start"], x["week"])}</span><b>{e(x["title"])}</b></a></li>' for x in issues[1:])
    body = f'''<section class="pg"><div class="wrap wk"><p class="wk-sub">Latest: <b>{span(j['start'], j['week'])}</b> · <a href="/weekly/{j['week']}/">Permalink</a> · {RSS_LINK}</p>
<h2 class="wk-h">{e(j['title'])}</h2>{body_of(j, 0)}
{f'<div class="wk-sec"><h2>Earlier weeks</h2><ul class="wk-arch">{arch}</ul></div>' if arch else ''}</div></section>'''
    meta = {'title': 'This week in bitcoin: price, indicators and predictions | Keys and Bones', 'description': 'A weekly summary written from the data: how bitcoin moved, which indicators crossed key levels, new report card signals and which predictions hit.',
            'h1': 'This week in bitcoin', 'lede': 'What changed this week, written straight from the data every Monday: the price, indicators that crossed key levels, new signals and graded predictions. No opinions.', 'og': 'og-weekly.png', 'css': 'weekly.css', 'current': ''}
    open('weekly/index.html', 'w').write(absl(page(meta, body, 'weekly/')))
    items = ''.join(f'''<item><title>{e(x['title'])}</title><link>https://keysandbones.com/weekly/{x['week']}/</link><guid isPermaLink="true">https://keysandbones.com/weekly/{x['week']}/</guid><pubDate>{format_datetime(dt.datetime.combine(D(x['week']) + dt.timedelta(days=1), dt.time(6), dt.timezone.utc))}</pubDate><description>{e(' '.join(f['t'] for f in x['facts'] + x.get('regime', []) + x['cross'] + x['signals'] + x['calls']))}</description></item>''' for x in issues[:30])
    open('weekly/feed.xml', 'w').write(f'''<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>This week in bitcoin | Keys and Bones</title><link>https://keysandbones.com/weekly/</link><atom:link href="https://keysandbones.com/weekly/feed.xml" rel="self" type="application/rss+xml"/><description>A weekly bitcoin summary written from the data: price, indicators, signals and graded predictions.</description><language>en-us</language><lastBuildDate>{format_datetime(dt.datetime.now(dt.timezone.utc))}</lastBuildDate>{items}</channel></rss>
''')
    json.dump({'week': j['week'], 'start': j['start'], 'title': j['title'], 'change': j['change'], 'price': j['price']}, open('data/weekly/latest.json', 'w'))
print(len(issues), 'weekly issues built')
