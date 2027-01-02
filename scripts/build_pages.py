"""Build standalone pages from pages/*.html fragments and keep the nav and footer identical on every page.

Fragment format: a first block of `key: value` lines (title, description, h1, lede, og, css, js, current),
then a line with `---`, then the page body HTML. Run: python scripts/build_pages.py
"""
import glob, os, re, html, json

V = 'p115'  # cache-busting version for shared assets on built pages

# Six sections. Each dropdown lists (group, [(href, title, blurb, live-number key)]).
MENU = {
    'research': ('Research', '/research.html', 'All research', [
        ('Is bitcoin cheap?', [('/valuation.html', 'Valuation models', 'Ten ways to value it, run daily', 'valuation'),
                               ('/energy.html', 'Energy and cost to mine', 'What a coin costs in electricity', 'energy')]),
        ('Where in the cycle?', [('/originals.html', 'Cycle Gauge and Originals', 'Our own indicators, tested', 'originals'),
                                 ('/bottom-checklist.html', 'Bottom checklist', 'Is the low in? Six gates, daily', ''),
                                 ('/what-happened-next.html', 'What happened next', 'The odds from days like today', ''),
                                 ('/growing-up.html', 'Bitcoin is growing up', 'Smaller crashes, calmer swings', ''),
                                 ('/boredom-meter.html', 'Boredom Meter', 'How quiet the market is today', 'boredom'),
                                 ('/regime.html', 'Regime map', 'Trend, traps and a strategy tester', 'regime'),
                                 ('/seasonality.html', 'Seasonality for traders', 'Best months for longs and shorts', 'seasonality')]),
        ('Live right now', [('/market.html', 'Live market', 'Expected range, walls and price odds', ''),
                             ('/battle.html', 'Battle of the Blocks', 'Buyers vs sellers, live in 3D', ''),
                             ('/liquidations.html', 'Liquidations', 'Leveraged trades wiped out, live', ''),
                             ('/whale-watch.html', 'Whale watch', 'Big moves and coins waking up', ''),
                             ('/network.html', 'The network right now', 'Live blocks, fees and the mempool', '')]),
        ('What moves it?', [('/money.html', 'Money vs bitcoin', 'M2, liquidity and the Fed, tested', 'money'),
                             ('/treasuries.html', 'Treasury companies', 'Strategy, Strive, Metaplanet and more', 'treasuries'),
                             ('/etfs.html', 'Spot ETFs', 'Holdings and flows from SEC filings', '')]),
        ('Who got it right?', [('/indicators.html', 'Indicator report cards', 'Every signal graded A to F', 'indicators'),
                               ('/alerts.html', 'Signal alerts', 'Hear when the cycle turns, free', ''),
                               ('/scorecard.html', 'Prediction scorecard', 'Public price calls, checked', 'scorecard'),
                               ('/calls/', 'Pundit track records', 'Each caller’s full record', '')]),
        ('Big questions', [('/who-owns.html', 'Who owns bitcoin?', 'All 21 million, by holder', ''),
                            ('/supply-clock.html', 'Supply clock', 'Does the schedule shrink the bubbles?', ''),
                            ('/quantum.html', 'Quantum readiness', 'How far bitcoin’s upgrade has come', '')]),
        ('Chart library', [('/charts.html', 'All charts', 'Every chart, searchable', ''),
                           ('/charts.html#keys-and-bones-originals', 'Our original indicators', 'Gauge, Consensus, Rhyme and more', ''),
                           ('/charts.html#on-chain', 'On-chain and mining', 'Addresses, fees, hashrate, miners', ''),
                           ('/charts.html#macro', 'Macro and money', 'M2, rates, the dollar, gold', '')]),
    ]),
    'tools': ('Tools', '/tools.html', 'All tools', [
        ('Quick answers', [('/bitcoin-price.html', 'Bitcoin price', 'Live, from one hour to all time', ''),
                           ('/sats-to-usd.html', 'Sats converter', 'Sats, bitcoin and dollars, live', ''),
                           ('/bitcoin-investment-calculator.html', 'If you had bought…', 'Any amount, any date since 2010', ''),
                           ('/halving.html', 'Halving countdown', 'Blocks and days to the next one', ''),
                           ('/price-history.html', 'Price on any date', 'Daily history back to 2010', '')]),
        ('Use bitcoin', [('/exchanges.html', 'Where to buy bitcoin', 'Exchanges ranked by real cost', ''),
                          ('/spend.html', 'Where to spend bitcoin', 'Shops near you and online', ''),
                          ('/fees.html', 'Fee estimator', 'What a payment costs right now', ''),
                          ('/custody.html', 'Self-custody guide', 'Pick a setup that fits', '')]),
        ('Try it with your numbers', [('/where-do-you-rank.html', 'Where do you rank?', 'Your bitcoin against every address', ''),
                                       ('/sats-index.html', 'Sats index', 'Everything gets cheaper in sats', ''),
                                       ('/dca-race.html', 'Weekly buy race', 'Bitcoin vs gold, stocks and tech', ''),
                                       ('/hodl.html', 'HODL simulator', 'Can you beat just holding?', '')]),
        ('Plan and test', [('/regime.html#tester', 'Strategy and DCA tester', 'Back-test a plan on real history', ''),
                            ('/exit-plan.html', 'Exit plan tester', 'Take profit in steps, tested', ''),
                            ('/valuation.html#adoption', 'Valuation calculators', 'Your own adoption DCF', '')]),
        ('Calculators', [('/charts/dca-calculator/', 'DCA calculator', 'A fixed amount, on a schedule', ''),
                         ('/charts/lump-sum-vs-dca/', 'Lump sum vs. DCA', 'All at once, or spread out', ''),
                         ('/charts/retirement-calculator/', 'Retirement calculator', 'Your stack, years from now', ''),
                         ('/charts/cagr-calculator/', 'CAGR calculator', 'Yearly growth between two dates', ''),
                         ('/charts/loan-calculator/', 'Bitcoin-backed loan calculator', 'Margin call and liquidation prices', '')]),
        ('Build your own', [('/analyst-desk.html', 'Analyst desk', 'Twenty charts and a stack simulator', ''),
                            ('/slideshow.html', 'Chart slideshow', 'Your favorites, full screen', ''),
                            ('/builder.html', 'Chart builder', 'Overlay series or write a formula', ''),
                            ('/stack.html', 'Stack tracker', 'Your buys, privately', ''),
                            ('/tradingview.html', 'TradingView scripts', 'Our indicators, free', ''),
                            ('/embeds.html', 'Widgets for your site', 'Price, gauge, halving or any chart', ''),
                            ('/data.html', 'Open data', 'Free JSON files', '')]),
    ]),
    'military': ('Service Members', '/service-members.html', 'Service member hub', [
        ('Pay and savings', [('/military-pay.html', 'Military pay calculator', 'Take-home pay, in dollars and sats', ''),
                             ('/tsp-vs-bitcoin.html', 'TSP vs. bitcoin', 'C Fund against a small allocation', ''),
                             ('/sdp.html', 'Savings Deposit Program', 'The 10% deployment account', '')]),
        ('Career and family', [('/career.html', 'Career stack projector', 'Twenty years of pay, stacked', ''),
                               ('/family-kit.html', 'Family emergency kit', 'Access for your spouse and heirs', ''),
                               ('/pcs.html', 'PCS move planner', 'Moving with your keys', '')]),
        ('Printable briefs', [('/brief-clearance.html', 'Bitcoin and your clearance', 'One page to print or send', ''),
                              ('/brief-tsp.html', 'Bitcoin and the TSP', 'Why the match comes first', '')]),
        ('Big picture', [('/bitcoin-defense.html', 'Bitcoin and national defense', 'Turning electricity into a shield', ''),
                         ('/service-members.html#battlefields', 'Battlefields by branch', 'The live price as six 3D battles', '')]),
    ]),
    'learn': ('Learn', '/guides.html', 'All of Learn', [
        ('Start here', [('/learn.html', 'Bitcoin 101', 'The whole idea in ten minutes', ''),
                        ('/exchanges.html', 'Where to buy bitcoin', 'Exchanges ranked by real cost', ''),
                        ('/custody.html', 'Self-custody guide', 'Moving coins off an exchange', ''),
                        ('/hardware-wallets.html', 'Hardware wallets, ranked', 'Ten devices and their 2026 record', ''),
                        ('/desktop-wallets.html', 'Desktop wallets, ranked', 'Free apps where you hold the keys', ''),
                        ('/scams.html', 'Scam alerts', 'The patterns that cost people most', ''),
                        ('/glossary.html', 'Glossary', 'Every term on the site', '')]),
        ('Why bitcoin', [('/why-bitcoin-only.html', 'Why Bitcoin only', 'One coin, and no others', ''),
                         ('/who-bitcoin-helps.html', 'Who bitcoin helps', 'Seven true stories, and the catch', ''),
                         ('/kings-of-money.html', 'Kings of money', 'What central banks held since 1913', ''),
                         ('/bank-penalties.html', 'Bank penalties', '$290 billion, block by block', '')]),
        ('Hard questions', [('/but-what-about.html', 'But what about…?', 'Twelve objections, answered fairly', ''),
                            ('/is-bitcoin-bad-for-the-planet.html', 'Is it bad for the planet?', 'The energy case, both sides', '')]),
        ('Stories', [('/history.html', 'Bitcoin history', 'Every big moment, block by block', ''),
                     ('/satoshi.html', 'Who is Satoshi?', 'The suspects and our odds', ''),
                     ('/satoshi-fingerprint.html', 'The Satoshi fingerprint', 'One early miner, hiding in plain sight', ''),
                     ('/blocks.html', 'Block archaeology', 'Famous blocks and today’s newest', ''),
                     ('/guess-the-key.html', 'Guess the key', 'Pick one number, take the coins', ''),
                     ('/bitcoin-obituaries.html', 'Bitcoin obituaries', 'Declared dead, year after year', ''),
                     ('/one-piece-and-bitcoin.html', 'One Piece and bitcoin', 'Would Luffy back the freest money?', '')]),
        ('News', [('/news.html', 'Bitcoin news', 'Headlines, with the price at the time', ''),
                  ('/weekly/', 'This week in bitcoin', 'The weekly issue and archive', ''),
                  ('/2026-in-bitcoin.html', '2026 in Bitcoin', 'What spiked, and when', '')]),
    ]),
}
ORDER = [('today', 'Today', '/'), ('research', None, None),
         ('tools', None, None), ('charts', 'Charts', '/charts.html'), ('news', 'News', '/news.html'), ('learn', None, None), ('military', None, None)]

# Where each built page sits, for the menu highlight and the breadcrumb.
SEC = {
    'is-bitcoin-bad-for-the-planet.html': ('learn', 'Is bitcoin bad for the planet?'), 'but-what-about.html': ('learn', 'But what about…?'), 'who-bitcoin-helps.html': ('learn', 'Who bitcoin helps'), 'one-piece-and-bitcoin.html': ('learn', 'One Piece and bitcoin'), 'satoshi-fingerprint.html': ('learn', 'The Satoshi fingerprint'),
    'dca-race.html': ('tools', 'Weekly buy race'), 'slideshow.html': ('tools', 'Chart slideshow'),
    'bottom-checklist.html': ('research', 'Bottom checklist'), 'supply-clock.html': ('research', 'Supply clock'), 'analyst-desk.html': ('tools', 'Analyst desk'),
    '2026-in-bitcoin.html': ('learn', '2026 in Bitcoin'), 'guess-the-key.html': ('learn', 'Guess the key'), 'kings-of-money.html': ('learn', 'Kings of money'), 'bank-penalties.html': ('learn', 'Bank penalties'),
    'valuation.html': ('research', 'Valuation models'), 'energy.html': ('research', 'Energy and cost to mine'),
    'originals.html': ('research', 'Cycle Gauge and Originals'), 'regime.html': ('research', 'Regime map'), 'what-happened-next.html': ('research', 'What happened next'), 'growing-up.html': ('research', 'Bitcoin is growing up'), 'boredom-meter.html': ('research', 'Boredom Meter'), 'quiet-markets.html': ('research', 'Do quiet markets lead to big moves?'), 'seasonality.html': ('research', 'Seasonality for traders'),
    'money.html': ('research', 'Money vs bitcoin'), 'treasuries.html': ('research', 'Treasury companies'),
    'indicators.html': ('research', 'Indicator report cards'), 'alerts.html': ('research', 'Signal alerts'), 'scorecard.html': ('research', 'Prediction scorecard'),
    'research.html': ('research', ''), 'calls/': ('research', 'Pundit track records'),
    'tools.html': ('tools', ''), 'sats-to-usd.html': ('tools', 'Sats converter'), 'bitcoin-investment-calculator.html': ('tools', 'Investment calculator'),
    'halving.html': ('tools', 'Halving countdown'), 'price-history.html': ('tools', 'Price on any date'), 'sats-index.html': ('tools', 'Sats index'), 'hodl.html': ('tools', 'HODL simulator'),
    'fees.html': ('tools', 'Fee estimator'), 'spend.html': ('tools', 'Where to spend bitcoin'), 'exit-plan.html': ('tools', 'Exit plan tester'), 'builder.html': ('tools', 'Chart builder'), 'stack.html': ('tools', 'Stack tracker'),
    'tradingview.html': ('tools', 'TradingView scripts'), 'data.html': ('tools', 'Open data'),
    'bitcoin-price.html': ('tools', 'Bitcoin price'), 'where-do-you-rank.html': ('tools', 'Where do you rank?'), 'embeds.html': ('tools', 'Widgets for your site'),
    'liquidations.html': ('research', 'Liquidations'), 'whale-watch.html': ('research', 'Whale watch'), 'quantum.html': ('research', 'Quantum readiness'),
    'market.html': ('research', 'Live market'), 'battle.html': ('research', 'Battle of the Blocks'), 'etfs.html': ('research', 'Spot ETFs'), 'who-owns.html': ('research', 'Who owns bitcoin?'),
    'service-members.html': ('military', ''), 'military-pay.html': ('military', 'Military pay calculator'), 'bitcoin-defense.html': ('military', 'Bitcoin and national defense'), 'tsp-vs-bitcoin.html': ('military', 'TSP vs. bitcoin'), 'sdp.html': ('military', 'Savings Deposit Program'),
    'career.html': ('military', 'Career stack projector'), 'family-kit.html': ('military', 'Family emergency kit'), 'pcs.html': ('military', 'PCS move planner'), 'brief-clearance.html': ('military', 'Clearance brief'), 'brief-tsp.html': ('military', 'TSP brief'),
    'guides.html': ('learn', ''), 'why-bitcoin-only.html': ('learn', 'Why Bitcoin only'), 'exchanges.html': ('learn', 'Where to buy bitcoin'), 'learn.html': ('learn', 'Bitcoin 101'), 'history.html': ('learn', 'Bitcoin history'), 'satoshi.html': ('learn', 'Who is Satoshi?'), 'bitcoin-obituaries.html': ('learn', 'Bitcoin obituaries'),
    'glossary.html': ('learn', 'Glossary'), 'custody.html': ('learn', 'Self-custody'), 'hardware-wallets.html': ('learn', 'Hardware wallets'), 'desktop-wallets.html': ('learn', 'Desktop wallets'), 'scams.html': ('learn', 'Scam alerts'),
    'blocks.html': ('learn', 'Block archaeology'), 'network.html': ('research', 'The network right now'), 'weekly/': ('learn', 'This week in bitcoin'),
    'news.html': ('news', ''), 'charts.html': ('charts', ''), 'index.html': ('today', ''),
}

CHEV = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'


# Groups shown as a compact link row in the dropdown's footer instead of a column (still listed in the site footer).
FOOT_GROUPS = {'Chart library'}
# Dropdown columns, left to right. Groups listed together share a column, so no dropdown is taller than a small laptop screen.
STACK = {'research': [['Is bitcoin cheap?', 'What moves it?'], ['Where in the cycle?'], ['Live right now'], ['Who got it right?', 'Big questions']],
         'military': [['Pay and savings'], ['Career and family'], ['Printable briefs', 'Big picture']],
         'tools': [['Quick answers', 'Plan and test'], ['Use bitcoin', 'Try it with your numbers'], ['Calculators'], ['Build your own']],
         'learn': [['Start here'], ['Why bitcoin', 'Hard questions'], ['Stories'], ['News']]}


def panel(key):
    title, hub, hub_lbl, groups = MENU[key]
    by = {g: (f'<div class="mn-g"><p class="mn-gh">{g}</p>' + ''.join(
        f'<a href="{h}"><b>{t}</b><span>{b}</span>' + (f'<em data-m="{m}"></em>' if m else '') + '</a>' for h, t, b, m in links) + '</div>')
          for g, links in groups if g not in FOOT_GROUPS}
    lay = STACK.get(key)
    if lay and sorted(sum(lay, [])) != sorted(by): raise SystemExit(f'STACK[{key!r}] and MENU list different groups')
    cols = ''.join('<div class="mn-col">' + ''.join(by[g] for g in c) + '</div>' for c in lay) if lay else ''.join(by.values())
    extra = ''.join(
        f'<p class="mn-row"><span>{g}</span>' + ''.join(f'<a href="{h}">{t}</a>' for h, t, _, _ in links) + '</p>'
        for g, links in groups if g in FOOT_GROUPS)
    return (f'<div class="mn-p mn-{key}" id="mn-{key}" hidden><div class="mn-cols">{cols}</div>'
            f'<div class="mn-foot"><a class="mn-hub" href="{hub}">{hub_lbl} &rarr;</a>{extra}</div></div>')


def nav(current):
    cur = SEC.get(current, (current, ''))[0] if current else ''
    items = ''
    for key, label, href in ORDER:
        c = ' aria-current="page"' if key == cur else ''
        if key in MENU:
            items += (f'<div class="mn-i"><button type="button" class="mn-b" aria-expanded="false" aria-controls="mn-{key}"'
                      f'{" data-cur" if key == cur else ""}>{MENU[key][0]}{CHEV}</button>{panel(key)}</div>')
        else:
            items += f'<a class="mn-a" href="{href}"{c}>{label}</a>'
    burger = ('<button type="button" class="mn-burger" aria-expanded="false" aria-controls="mnLinks" aria-label="Menu">'
              '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>')
    return f'<nav aria-label="Sections" class="mn"><div class="mn-links" id="mnLinks">{items}</div>{SEARCH_BTN}{burger}</nav>'


def crumb(slug):
    sec, name = SEC.get(slug, ('', ''))
    if not sec or not name or sec == 'today':
        return ''
    if sec == 'charts':
        return ''
    title, hub = MENU[sec][0], MENU[sec][1]
    return f'<a href="{hub}">{title}</a> / {name}'


TICKER = '''<div class="ticker" aria-live="off"><div class="wrap">
<div class="tk tk-main"><span class="dot" id="tDot"></span><span class="tk-coin">BTC</span><span class="tk-ccy-w" id="tCcyW"></span><b id="tPrice">…</b><span class="chg" id="tChg"></span></div>
<div class="tk"><a class="tk-link" href="/originals.html#gauge"><span>Cycle Gauge</span><b id="tGauge">…</b></a></div>
<div class="tk tk-reg"><a class="tk-link" href="/regime.html"><span>Regime</span><b id="tRegime">…</b></a></div>
<div class="tk tk-sats"><span id="tSatsLbl">Sats per $1</span><b id="tSats">…</b></div>
<div class="tk"><span>Block</span><b id="tHeight">…</b></div>
<div class="tk tk-fee"><a class="tk-link" href="/fees.html"><span>Fast fee</span><b id="tFee">…</b></a></div>
<div class="tk tk-halv"><span>Next halving</span><b id="tHalving">…</b></div>
<div class="tk tk-state"><span id="tState">Connecting</span></div>
</div></div>'''


# Footer: a few picks per section, so every column is six lines. The rest is one click away on the section's own page.
# Titles come from MENU; the build stops if a pick no longer exists there.
FT_PICKS = {
    'research': ['/charts.html', '/market.html', '/originals.html', '/valuation.html', '/scorecard.html'],
    'tools': ['/bitcoin-price.html', '/sats-to-usd.html', '/bitcoin-investment-calculator.html', '/hodl.html', '/halving.html'],
    'learn': ['/learn.html', '/exchanges.html', '/custody.html', '/news.html', '/weekly/'],
    'military': ['/military-pay.html', '/tsp-vs-bitcoin.html', '/career.html', '/family-kit.html', '/pcs.html'],
}
CH_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5.5-6 4 4L21 6"/></svg>'


def _ft_col(key):
    title, hub, hub_lbl, groups = MENU[key]
    names = {h: t for _, ls in groups for h, t, _, _ in ls}
    links = ''.join(f'<a class="ft-ch" href="{h}">{CH_ICON}{names[h]}</a>' if h == '/charts.html' else f'<a href="{h}">{names[h]}</a>' for h in FT_PICKS[key])
    return f'<div><h2 class="ft-h">{title}</h2>{links}<a class="ft-all" href="{hub}">{hub_lbl} &rarr;</a></div>'


X_URL = 'https://x.com/timothyjdavis'  # the owner's X account: footer, About, homepage, News and the weekly issue
X_BTN = f'<a class="x-btn" href="{X_URL}" target="_blank" rel="me noopener">Follow @timothyjdavis on X</a>'
def x_line(text): return f'<p class="x-line"><span>{text}</span>{X_BTN}</p>'
FLAG_MARK = ''  # the logo carries the skull, so the footer has no separate emblem
FOOTER = '''<footer><div class="wrap">
<div class="ft-top"><a href="/" aria-label="Keys and Bones home"><img src="/assets/wordmark.webp" alt="Keys and Bones" width="168" height="30"></a><p>Bitcoin only. Free, independent and ad-free.</p><a class="ft-ch ft-chm" href="/charts.html">''' + CH_ICON + '''All charts</a>''' + X_BTN + FLAG_MARK + '''</div>
<div class="ft-cols ft-cols5">''' + _ft_col('research') + _ft_col('tools') + _ft_col('learn') + _ft_col('military') + '''
<div><h2 class="ft-h">About</h2><a href="/about.html">About Keys and Bones</a><a href="/why-bitcoin-only.html">Why Bitcoin only</a><a href="/sources.html">Data sources</a><a href="/legal.html">Disclaimer and privacy</a><a href="/status.html">Data status</a><a href="https://github.com/dynastyowl/blockworx/issues/new" rel="noopener">Report a problem</a></div>
</div>
<div class="ft-end"><p class="ft-note">Educational information only. Nothing on this site is financial, legal or tax advice. Keys and Bones is not affiliated with the Department of Defense or any branch of the armed forces.</p>
<p class="ft-note ft-fresh"><a href="/status.html" id="ftFresh"><i></i>Data status</a></p>
<p class="ft-note">© <span id="year">2027</span> Keys and Bones</p></div>
</div></footer>'''

SEARCH_BTN = '<button type="button" class="srch-btn" data-search aria-label="Search Keys and Bones"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Search</span></button>'
SITE_JS = '<script src="js/site.js?v={V}"></script>'

def topbar(current):
    return f'''<div class="topbar">
<header><div class="wrap">
<a class="logo" href="/" aria-label="Keys and Bones home"><img src="/assets/wordmark.webp" alt="Keys and Bones" width="213" height="38"></a>
{nav(current)}
</div></header>
{TICKER}
</div>'''


def foot(slug):
    return FOOTER.replace(FLAG_MARK, '') if SEC.get(slug, ('',))[0] == 'military' else FOOTER

# ---- shared research-page parts: freshness line, "on this page" links, related research ----
RESEARCH = {'valuation.html', 'energy.html', 'money.html', 'treasuries.html', 'originals.html', 'regime.html',
            'indicators.html', 'scorecard.html', 'seasonality.html', 'etfs.html', 'who-owns.html', 'network.html'}
RELATED = {
    'is-bitcoin-bad-for-the-planet.html': ['/energy.html', '/but-what-about.html', '/who-bitcoin-helps.html', '/network.html'],
    'but-what-about.html': ['/is-bitcoin-bad-for-the-planet.html', '/who-bitcoin-helps.html', '/bitcoin-obituaries.html', '/learn.html'],
    'who-bitcoin-helps.html': ['/but-what-about.html', '/is-bitcoin-bad-for-the-planet.html', '/spend.html', '/custody.html'],
    'one-piece-and-bitcoin.html': ['/who-bitcoin-helps.html', '/custody.html', '/network.html', '/satoshi.html'],
    'satoshi-fingerprint.html': ['/satoshi.html', '/blocks.html', '/who-owns.html', '/quantum.html'],
    'dca-race.html': ['/regime.html', '/hodl.html', '/bitcoin-investment-calculator.html', '/exit-plan.html'],
    'slideshow.html': ['/analyst-desk.html', '/charts.html', '/embeds.html', '/builder.html'],
    'bottom-checklist.html': ['/originals.html', '/what-happened-next.html', '/indicators.html', '/alerts.html'],
    'supply-clock.html': ['/growing-up.html', '/bottom-checklist.html', '/halving.html', '/valuation.html'],
    'analyst-desk.html': ['/builder.html', '/regime.html', '/stack.html', '/data.html'],
    '2026-in-bitcoin.html': ['/history.html', '/weekly/', '/bottom-checklist.html', '/bitcoin-obituaries.html'],
    'guess-the-key.html': ['/custody.html', '/quantum.html', '/hardware-wallets.html', '/learn.html'],
    'kings-of-money.html': ['/who-owns.html', '/money.html', '/bank-penalties.html', '/history.html'],
    'bank-penalties.html': ['/kings-of-money.html', '/custody.html', '/scams.html', '/exchanges.html'],
    'originals.html': ['/regime.html', '/indicators.html', '/valuation.html', '/seasonality.html'],
    'valuation.html': ['/energy.html', '/originals.html', '/money.html', '/indicators.html'],
    'energy.html': ['/valuation.html', '/originals.html', '/network.html', '/charts.html#mining'],
    'money.html': ['/valuation.html', '/regime.html', '/treasuries.html', '/charts.html#macro'],
    'treasuries.html': ['/etfs.html', '/who-owns.html', '/money.html', '/originals.html'],
    'boredom-meter.html': ['/quiet-markets.html', '/originals.html', '/indicators.html', '/what-happened-next.html'],
    'quiet-markets.html': ['/boredom-meter.html', '/regime.html', '/growing-up.html', '/indicators.html'],
    'growing-up.html': ['/what-happened-next.html', '/originals.html', '/valuation.html', '/who-owns.html'],
    'what-happened-next.html': ['/growing-up.html', '/originals.html', '/regime.html', '/exit-plan.html'],
    'regime.html': ['/what-happened-next.html', '/originals.html', '/seasonality.html', '/indicators.html'],
    'alerts.html': ['/indicators.html', '/originals.html', '/what-happened-next.html', '/exit-plan.html'],
    'indicators.html': ['/alerts.html', '/originals.html', '/regime.html', '/calls/'],
    'scorecard.html': ['/calls/', '/indicators.html', '/valuation.html', '/originals.html'],
    'seasonality.html': ['/regime.html', '/originals.html', '/indicators.html', '/charts.html#cycles-halvings'],
    'etfs.html': ['/who-owns.html', '/treasuries.html', '/money.html', '/charts.html#etfs'],
    'who-owns.html': ['/etfs.html', '/treasuries.html', '/satoshi.html', '/quantum.html'],
    'bitcoin-obituaries.html': ['/history.html', '/scorecard.html', '/growing-up.html', '/what-happened-next.html'],
    'satoshi.html': ['/quantum.html', '/whale-watch.html', '/history.html', '/blocks.html'],
    'custody.html': ['/exchanges.html', '/hardware-wallets.html', '/desktop-wallets.html', '/quantum.html'],
    'exchanges.html': ['/custody.html', '/hardware-wallets.html', '/desktop-wallets.html', '/scams.html'],
    'bitcoin-price.html': ['/market.html', '/what-happened-next.html', '/valuation.html', '/news.html'],
    'liquidations.html': ['/battle.html', '/market.html', '/regime.html', '/whale-watch.html'],
    'whale-watch.html': ['/who-owns.html', '/where-do-you-rank.html', '/blocks.html', '/network.html'],
    'where-do-you-rank.html': ['/who-owns.html', '/whale-watch.html', '/stack.html', '/sats-to-usd.html'],
    'bitcoin-defense.html': ['/service-members.html', '/energy.html', '/quantum.html', '/network.html'],
    'military-pay.html': ['/career.html', '/tsp-vs-bitcoin.html', '/pcs.html', '/sdp.html'],
    'quantum.html': ['/custody.html', '/satoshi.html', '/history.html', '/bitcoin-obituaries.html'],
    'news.html': ['/weekly/', '/market.html', '/scorecard.html', '/history.html'],
    'market.html': ['/battle.html', '/what-happened-next.html', '/regime.html', '/boredom-meter.html'],
    'battle.html': ['/market.html', '/regime.html', '/money.html', '/charts.html#on-chain'],
    'network.html': ['/fees.html', '/blocks.html', '/energy.html', '/charts.html#mining'],
}
EXTRA_LINKS = {'/quiet-markets.html': ('Do quiet markets lead to big moves?', 'We checked 5,267 days'),
               '/charts.html#mining': ('Mining charts', 'Hashrate, difficulty, miner revenue'),
               '/charts.html#macro': ('Macro charts', 'M2, rates, credit and the dollar'),
               '/charts.html#etfs': ('ETF charts', 'Holdings, flows and volume over time'),
               '/charts.html#on-chain': ('On-chain charts', 'Addresses, supply and activity'),
               '/charts.html#cycles-halvings': ('Cycle charts', 'Every cycle lined up by halving and peak')}


def _link_info(href):
    if href in EXTRA_LINKS:
        return EXTRA_LINKS[href]
    for _, _, _, groups in MENU.values():
        for _, ls in groups:
            for h, t, b, _ in ls:
                if h == href:
                    return t, b
    return href.strip('/').replace('.html', '').replace('-', ' ').capitalize(), ''


def related(slug):
    hs = RELATED.get(slug)
    if not hs:
        return ''
    cards = ''.join(f'<a href="{h}"><b>{_link_info(h)[0]}</b><span>{_link_info(h)[1]}</span></a>' for h in hs)
    return f'<section class="rp-rel"><div class="wrap"><h2>Keep going</h2><div class="rp-cards">{cards}</div></div></section>\n'


def _asof(slug):
    """Date the page's numbers are as of, and how they refresh."""
    import datetime as _dt
    try:
        if slug == 'network.html':
            return None, 'Live from mempool.space'
        d = json.load(open('data/today.json', encoding='utf-8'))['asof']
        x = _dt.date.fromisoformat(d)
        return d, f'Data through {x.strftime("%b")} {x.day}, {x.year} · refreshed daily'
    except Exception:
        return None, ''


def meta_line(slug):
    if slug not in RESEARCH:
        return ''
    d, txt = _asof(slug)
    if not txt or slug == 'network.html':
        return ''
    extra = ' · hand-kept figures reviewed monthly' if slug == 'who-owns.html' else ''
    return (f'<p class="rp-meta"><span class="dl day">Daily close</span><i class="rp-dot" data-asof="{d or ""}" aria-hidden="true"></i>'
            f'<span class="rp-txt">{txt}{extra}</span> · <a href="/status.html">Data status</a></p>')


def _slug(t):
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r'<[^>]+>', '', t).lower()).strip('-')[:40]


METHOD_RE = re.compile(r'^(How (it|the|we|this)|What this can|Sources and caveats|Reading it)', re.I)


def jump_links(body):
    """Give every h2 an id and return (body, nav) with an 'On this page' row when there are 3+ sections."""
    seen, links = set(), []
    def fix(m):
        attrs, inner = m.group(1), m.group(2)
        text = re.sub(r'<[^>]+>', '', inner).strip()
        ex = re.search(r'id="([^"]+)"', attrs)
        hid = ex.group(1) if ex else _slug(text)
        while hid in seen:
            hid += '-2'
        seen.add(hid)
        if not METHOD_RE.match(text):
            links.append((hid, re.sub(r'\s+Experimental$', '', text)))
        return m.group(0) if ex else f'<h2{attrs} id="{hid}">{inner}</h2>'
    body = re.sub(r'<h2([^>]*)>(.*?)</h2>', fix, body, flags=re.S)
    if len(links) < 3:
        return body, ''
    nav = ('<nav class="rp-jump" aria-label="On this page"><div class="wrap"><span>On this page</span><div class="rp-jl">' +
           ''.join(f'<a href="#{h}">{html.escape(t)}</a>' for h, t in links) + '</div></div></nav>\n')
    return body, nav


def ld(slug, meta):
    """Structured data for search engines: breadcrumbs on section pages, a Dataset on the open data page."""
    items = []
    sec, name = SEC.get(slug, ('', ''))
    if sec and name and sec in MENU:
        title, hub = MENU[sec][0], MENU[sec][1]
        items.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Keys and Bones', 'item': 'https://keysandbones.com/'},
            {'@type': 'ListItem', 'position': 2, 'name': title, 'item': 'https://keysandbones.com' + hub},
            {'@type': 'ListItem', 'position': 3, 'name': name}]})
    qs = json.load(open('pages/faq.json', encoding='utf-8')).get(slug)
    if qs:
        items.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in qs]})
    if slug == 'data.html':
        try:
            cat = json.load(open('data/catalog.json', encoding='utf-8'))
            items.append({'@context': 'https://schema.org', '@type': 'Dataset', 'name': 'Keys and Bones open bitcoin data',
                          'description': cat.get('note', meta.get('description', '')), 'url': 'https://keysandbones.com/data.html',
                          'isAccessibleForFree': True, 'license': 'https://keysandbones.com/sources.html',
                          'creator': {'@type': 'Organization', 'name': 'Keys and Bones', 'url': 'https://keysandbones.com/'},
                          'keywords': ['bitcoin', 'on-chain', 'valuation', 'mining', 'ETF'],
                          'dateModified': cat.get('built', '')[:10],
                          'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'name': f.get('title', ''), 'contentUrl': f['url']}
                                           for f in cat.get('files', [])[:40] if f.get('url')]})
        except Exception:
            pass
    return ''.join('\n<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in items)


# Terms the research pages explain on tap, and the words that trigger each (first use per page only).
GLOSS_MATCH = {
    'mvrv': ['MVRV'], 'nupl': ['NUPL'], 'mayer-multiple': ['Mayer Multiple'], 'puell-multiple': ['Puell Multiple'],
    'hash-price': ['hash price', 'Hash price'], 'hashrate': ['hashrate', 'Hashrate'], 'difficulty': ['difficulty adjustment'],
    'realized-price': ['realized price', 'Realized price'], 'realized-cap': ['realized cap', 'Realized cap'], 'mnav': ['mNAV'],
    'funding-rate': ['funding rate', 'Funding rate', 'funding rates'], 'open-interest': ['open interest', 'Open interest'],
    'basis': ['futures basis', 'Futures basis'], 'put-call': ['put/call ratio', 'Put/call ratio'], 'drawdown': ['drawdown'],
    'ma-200w': ['200-week moving average', '200-week average'], 'power-law': ['power law', 'Power law'], 'm2': ['M2'],
    'halving': ['halving'], 'mempool': ['mempool'], 'utxo': ['UTXO'], 'stock-to-flow': ['stock-to-flow', 'Stock-to-flow'],
    'etf': ['spot ETF', 'spot ETFs'], 'dca': ['dollar-cost averaging', 'DCA'], 'self-custody': ['self-custody'],
    'fee-rate': ['sat/vB'], 'lightning': ['Lightning Network'], 'seed-phrase': ['seed phrase'], 'multisig': ['multisig'],
}


def write_glossary():
    try:
        s = open('pages/glossary.html', encoding='utf-8').read()
    except Exception:
        return
    out = []
    for gid, term, d in re.findall(r'<div id="([^"]+)"><dt>(.*?)</dt><dd>(.*?)</dd></div>', s, re.S):
        if gid in GLOSS_MATCH:
            out.append({'id': gid, 't': html.unescape(re.sub(r'<[^>]+>', '', term)), 'd': html.unescape(re.sub(r'<[^>]+>', '', d)).strip(), 'm': GLOSS_MATCH[gid]})
    json.dump({'terms': out}, open('data/glossary.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def faq(slug):
    """Questions and answers from pages/faq.json, shown at the end of the page."""
    qs = json.load(open('pages/faq.json', encoding='utf-8')).get(slug)
    if not qs:
        return ''
    return ('<section class="faq" id="faq"><div class="wrap"><h2>Common questions</h2>' +
            ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a, quote=False)}</p></details>' for q, a in qs) + '</div></section>\n')


def data_v(name):
    """Files that change without a version bump (the weekly obituaries list) are versioned by their content."""
    if name != 'obituaries-data.js':
        return V
    import hashlib
    return hashlib.md5(open(f'js/{name}', 'rb').read()).hexdigest()[:8]


# GitHub serves 404.html at whatever address was missing, so its links must resolve from the site root.
NOT_FOUND = '\n<base href="/">\n<meta name="robots" content="noindex">'


STORY = {'history.html', 'bitcoin-obituaries.html', 'satoshi.html', 'satoshi-fingerprint.html', 'one-piece-and-bitcoin.html', '2026-in-bitcoin.html', 'kings-of-money.html',
         'bank-penalties.html', 'who-bitcoin-helps.html', 'why-bitcoin-only.html', 'guess-the-key.html', 'blocks.html'}


def seo_title(t):
    """Google cuts titles near 65 characters, so the site name is dropped from the long ones."""
    return t if len(t) <= 65 else re.sub(r' \| Keys and Bones$', '', t)


def page(meta, body, slug):
    t, d = meta['title'], meta['description']
    og = meta.get('og', 'og.png')
    extra_css, extra_js = ('depth.css,', 'depth.js,') if meta.get('depth') else ('', '')
    css = ''.join(f'\n<link rel="stylesheet" href="css/{c.strip()}?v={V}">' for c in (extra_css + meta.get('css', '')).split(',') if c.strip())
    gl = ',gloss.js' if slug in RESEARCH or slug in ('learn.html', 'custody.html', 'fees.html') else ''
    js = ''.join(f'\n<script src="js/{j.strip()}?v={data_v(j.strip())}"></script>' for j in (meta.get('js', '') + ',' + extra_js + gl).split(',') if j.strip())
    sec_slug = 'weekly/' if slug.startswith('weekly/') else 'calls/' if slug.startswith('calls/') else slug
    cr = crumb(slug) if slug in SEC else meta.get('crumb', '')
    if faq(slug) and 'daily.css' not in css:
        css += f'\n<link rel="stylesheet" href="css/daily.css?v={V}">'
    hero = ''
    jnav = ''
    body, _, after = body.partition('<!--after-->')  # shown under every depth tab
    if slug in RESEARCH:
        body, jnav = jump_links(body)
    if meta.get('h1'):
        hero = f'''<section class="ghero"><div class="wrap">
{('<p class="crumb">' + cr + '</p>') if cr else ''}
<h1>{meta['h1']}</h1>
<p>{meta.get('lede', '')}</p>
{meta_line(slug)}
</div></section>
'''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">{NOT_FOUND if slug == '404.html' else ''}
<title>{html.escape(seo_title(t))}</title>
<meta name="description" content="{html.escape(d)}">
<link rel="canonical" href="https://keysandbones.com/{slug}">
<meta property="og:title" content="{html.escape(t)}">
<meta property="og:description" content="{html.escape(d)}">
<meta property="og:image" content="https://keysandbones.com/assets/{og}">
<meta property="og:url" content="https://keysandbones.com/{slug}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@timothyjdavis">
<meta name="twitter:creator" content="@timothyjdavis">
<meta name="theme-color" content="#0e0e10">
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="This week in bitcoin" href="https://keysandbones.com/weekly/feed.xml">
<link rel="alternate" type="application/rss+xml" title="Keys and Bones signal alerts" href="https://keysandbones.com/data/alerts.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/site.css?v={V}">
<link rel="stylesheet" href="css/page.css?v={V}">{css}{ld(slug, meta)}
</head>
<body{' class="story"' if slug in STORY else ''}>

{topbar(sec_slug)}

{hero}{depth(meta.get('depth', ''), jnav + body)}{after}
{faq(slug)}{related(slug)}
{foot(slug)}

<script src="js/data.js?v={V}"></script>
<script src="js/live.js?v={V}"></script>
<script src="js/ticker.js?v={V}"></script>
{SITE_JS.format(V=V)}{js}
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "f1077d8e9fcc4559ac3fb16e750d7ddc"}}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
'''

DEPTH_TABS = [('quick', 'Quick take', '1 min'), ('full', 'Full analysis', 'Everything'), ('data', 'Data<span class="lv-x"> and method</span>', 'Reference')]


def depth(key, body):
    """Research pages get three depth tabs. Without JavaScript the full page shows as before."""
    if not key:
        return body
    tabs = ''.join(f'<button type="button" role="tab" id="dpt-{k}" aria-controls="lv-{k}" aria-selected="false" data-t="{k}"><span>{l}</span><small>{m}</small></button>'
                   for k, l, m in DEPTH_TABS)
    return (f'<div class="lv" data-depth="{key}"><div class="wrap"><div class="lv-tabs" role="tablist" aria-label="How deep to go" hidden>{tabs}</div></div></div>\n'
            f'<section class="lv-quick" id="lv-quick" role="tabpanel" aria-labelledby="dpt-quick" hidden><div class="wrap" id="dpQuick"></div></section>\n'
            f'<div class="lv-full" id="lv-full" role="tabpanel" aria-labelledby="dpt-full">\n{body}\n</div>\n'
            f'<section class="lv-data" id="lv-data" role="tabpanel" aria-labelledby="dpt-data" hidden><div class="wrap" id="dpData"></div></section>')


def home_inject(s):
    """Write today's verdict and readings into the homepage so they show before any script runs."""
    try:
        t = json.load(open('data/today.json', encoding='utf-8'))
    except Exception:
        return s
    e = html.escape
    def put(key, val):
        nonlocal s
        s = re.sub(rf'<!--today:{key}-->.*?<!--/today:{key}-->', lambda m: f'<!--today:{key}-->{val}<!--/today:{key}-->', s, count=1, flags=re.S)
    import datetime as _dt
    d = _dt.date.fromisoformat(t['asof'])
    put('date', f'Bitcoin today &middot; {d.strftime("%b")} {d.day}, {d.year}' + (f' &middot; {t["offAth"]:.0f}% below the high' if t.get('offAth') else ''))
    put('head', e(t['headline']))
    put('asof', f'{d.strftime("%b")} {d.day}')
    put('asof2', f'{d.strftime("%b")} {d.day}')
    put('sub', e(t.get('sub', '')))
    cards = ''
    for r in t['readings']:
        if r.get('id') == 'gauge':
            continue  # shown in the originals row below
        bar = f'<i class="hm-bar"><i style="left:{r["bar"]}%"></i></i>' if r.get('bar') is not None else ''
        cards += (f'<a class="hm-r hm-{e(r["tone"])}" href="/{r["href"]}"><span>{e(r["label"])}</span><b{' class="hm-long"' if len(r["value"]) > 8 else ''}>{e(r["value"])}</b>'
                  f'{bar}<small>{e(r["note"])}</small>' + (f'<em>{e(r["word"])}</em>' if r.get('word') else '') + '</a>')
    put('read', cards)
    put('orig', originals_cards(t))
    put('chg', ''.join(f'<a class="hm-c hm-c{"up" if c["dir"] > 0 else "dn" if c["dir"] < 0 else "eq"}" href="/{c["href"]}"><span>{e(c["l"])}</span><b>{e(c["v"])}</b><em>{e(c["d"])}</em></a>'
                       for c in t.get('changes', [])))
    try:  # the newest alert; it lights up for a week after a live one
        import datetime as _dt
        j = json.load(open('data/alerts.json', encoding='utf-8'))
        a = (j['live'] or j['replay'])[-1]
        d = _dt.date.fromisoformat(a['d'])
        new = bool(j['live']) and (_dt.date.fromisoformat(j['updated']) - d).days <= 7
        put('alert', f'<a class="wk-strip hm-al{" on" if new else ""}" href="/alerts.html"><i><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9M10 20.5a2.2 2.2 0 0 0 4 0"/></svg></i><b><small>{"New alert" if new else "Latest signal change"} · {d.strftime("%b")} {d.day}</small>{e("; ".join(i["t"] for i in a["items"]))}</b><span>Get alerts &rarr;</span></a>')
    except Exception:
        pass
    w = t.get('weekly') or {}
    if w.get('week'):
        put('wktitle', e(w['title']))
        try:
            m = re.search(r'<meta name="description" content="([^"]*)"', open(f'weekly/{w["week"]}/index.html', encoding='utf-8').read())
            sents = [x for x in re.split(r'(?<=\.)\s+(?=[A-Z])', html.unescape(m.group(1)).rstrip('…').strip()) if x.endswith('.')]
            if sents:
                put('wksum', e(' '.join(x.strip() for x in sents[:2])))
        except Exception:
            pass
        a, b = _dt.date.fromisoformat(w['start']), _dt.date.fromisoformat(w['week'])
        span = f'{a.strftime("%b")} {a.day}–{b.day}' if a.month == b.month else f'{a.strftime("%b")} {a.day} – {b.strftime("%b")} {b.day}'
        put('wkdate', f'This week in bitcoin &middot; {span}')
        s = re.sub(r'(id="wkCard" href=")[^"]*"', rf'\g<1>/weekly/{w["week"]}/"', s)
        s = re.sub(r'(id="wkLink" href=")[^"]*"', rf'\g<1>/weekly/{w["week"]}/"', s)
    n, _ = chart_counts()
    if n: put('charts', str(n))
    # record close, for the hero stat (the price itself is already in the ticker and the chart)
    try:
        b = json.load(open('data/btc-daily.json'))
        i = max(range(len(b['c'])), key=lambda k: b['c'][k] or 0)
        d = _dt.date.fromisoformat(b['start']) + _dt.timedelta(days=i)
        put('ath', f"${b['c'][i]:,.0f}")
        put('athd', f'Record close, {d.strftime("%b")} {d.day}, {d.year}')
    except Exception:
        pass
    return s


def originals_cards(t):
    """Homepage row of our own indicators, from the same files the Originals page reads."""
    import datetime as _dt
    e = html.escape
    try:
        o = json.load(open('data/originals-latest.json', encoding='utf-8'))
    except Exception:
        return ''
    try:
        cs = json.load(open('data/consensus.json', encoding='utf-8'))
    except Exception:
        cs = None
    d = _dt.date.fromisoformat(o['asof'])
    upd = f'Daily close, {d.strftime("%b")} {d.day}'
    out = []
    def dial(v):
        # compact Cycle Gauge dial: zones cold to hot, needle at v (site.js sweeps it up from 0 on first view)
        import math
        cx, cy, R = 60, 60, 48
        def pt(a): t = math.pi * (1 - a / 100); return cx + R * math.cos(t), cy - R * math.sin(t)
        def arc(a, b, c, extra=''):
            (x0, y0), (x1, y1) = pt(a), pt(b)
            return f'<path d="M{x0:.1f} {y0:.1f} A{R} {R} 0 0 1 {x1:.1f} {y1:.1f}" stroke="{c}" stroke-width="10" fill="none"{extra}/>'
        Z = [(0, 15, '#4da3ff'), (15.8, 35, '#8cc4ff'), (35.8, 65, '#55555f'), (65.8, 85, '#f7a64a'), (85.8, 100, '#ff5c5c')]
        glow = ''.join(f'<g class="hd-glow" filter="url(#hdGl)">{arc(a, b, c)}</g>' for a, b, c in Z if a - .8 <= v < b + .8)
        return (f'<svg class="hm-dial mo-dial" viewBox="0 0 120 68" data-deg="{v * 1.8:.1f}" aria-hidden="true">'
                f'<defs><filter id="hdGl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>'
                f'{glow}{"".join(arc(a, b, c) for a, b, c in Z)}'
                f'<g class="hd-ndl" style="transform-origin:{cx}px {cy}px;transform:rotate({v * 1.8:.1f}deg)"><path d="M{cx} {cy - 3} L{cx - R + 14} {cy} L{cx} {cy + 3} Z" fill="currentColor"/></g>'
                f'<circle cx="{cx}" cy="{cy}" r="5" fill="currentColor"/></svg>')
    def card(href, label, value, note, word, tone='neutral', bar=None, dial_v=None):
        b = f'<i class="hm-bar"><i style="left:{bar:.0f}%"></i></i>' if bar is not None and dial_v is None else ''
        head = (f'<div class="hm-gd"><div><span>{e(label)}</span><b>{e(value)}</b></div>{dial(dial_v)}</div>' if dial_v is not None
                else f'<span>{e(label)}</span><b>{e(value)}</b>')
        out.append(f'<a class="hm-r hm-{tone}" href="/{href}">{head}{b}'
                   f'<small>{e(note)}</small><em>{e(word)}</em><i class="hm-upd">{upd}</i></a>')
    g = o.get('gauge')
    if g:
        rd = next((r for r in t.get('readings', []) if r.get('id') == 'gauge'), {})
        wk = g.get('weekAgo')
        card('originals.html#gauge', 'Cycle Gauge', f'{g["now"]:.0f}/100',
             f'Six measures in one temperature. Colder than {g["colderThan"]}% of days since 2012' + (f'; {wk:.0f} a week ago.' if wk is not None else '.'),
             rd.get('word') or '', rd.get('tone') or 'neutral', g['now'], dial_v=g['now'])
    if cs and cs.get('bottom') and cs.get('top'):
        bot, top = cs['bottom'][-1] or 0, cs['top'][-1] or 0
        br, tr = cs.get('bottomRows', []), cs.get('topRows', [])
        on = [r['name'] for r in cs.get('bottomRows', []) + cs.get('topRows', []) if r.get('on')]
        word = 'Bottom signals lead' if bot > top and bot >= 25 else 'Top signals lead' if top > bot and top >= 25 else 'Mostly quiet'
        card('originals.html#consensus', 'Signal Consensus', f'{sum(1 for r in br if r.get("on"))} of {len(br)}',
             f'bottom signals on, and {sum(1 for r in tr if r.get("on"))} of {len(tr)} top signals' + (f'. On: {on[0]}' + (f' and {len(on) - 1} more' if len(on) > 1 else '') + '.' if on else '.'),
             word, 'cheap' if word.startswith('Bottom') else 'hot' if word.startswith('Top') else 'neutral')
    r = (o.get('rhyme') or {}).get('peak')
    if r and r.get('best'):
        yr = r['best'].replace(' top', '')
        card('originals.html#rhyme', 'Cycle Rhyme', f'{r["bestScore"]}/100',
             f'How closely this cycle tracks past ones. Day {r["day"]:,} since the high; closest match: the {yr} cycle.',
             f'Rhymes most with {yr}')
    st = o.get('stress')
    if st:
        v = st['now']
        word = 'Heavy stress' if v >= 80 else 'Strained' if v >= 60 else 'Normal' if v >= 40 else 'Comfortable'
        card('originals.html#stress', 'Miner Stress', f'{v:.0f}/100',
             f'Hash price, margins and difficulty, combined. {st["weekAgo"]:.0f} a week ago.',
             f'Miners: {word.lower()}', 'hot' if v >= 80 else 'neutral', v)
    return ''.join(out)


def chart_counts():
    """(charts, calculators) from the built chart pages; calculators are the same set the chart library counts as tools."""
    if not os.path.isdir('charts'): return 0, 0
    ids = [x for x in os.listdir('charts') if os.path.isfile(f'charts/{x}/index.html')]
    tools = sum(1 for x in ids if x == 'stocks-vs-btc' or 'charts.html#calculators"' in open(f'charts/{x}/index.html', encoding='utf-8').read())
    return len(ids) - tools, tools


_NEXT = None


def next_odds():
    """Headline odds for What happened next (also writes data/next.json, once per build)."""
    global _NEXT
    if _NEXT is None:
        try:
            import build_next
            _NEXT = build_next.build()
        except Exception as e:
            print('what happened next: not updated,', e)
            _NEXT = {}
        try:
            import build_growing
            build_growing.build()
        except Exception as e:
            print('bitcoin is growing up: not updated,', e)
    return _NEXT


def fill_prices(s):
    """Today's money supply and beef price for the slogan sections and the manifesto."""
    def put(k, v):
        nonlocal s
        s = re.sub(rf'<!--n:{k}-->.*?<!--/n:{k}-->', f'<!--n:{k}-->{v}<!--/n:{k}-->', s)
    x = next_odds()
    if x:
        put('nxup', x['up']); put('nxany', x['any']); put('nxday', f"{x['won']} of {x['of']}")
    try:
        b = json.load(open('data/boredom.json'))
        put('bored', f"{int(b['now'] + 0.5)} of 100, {b['zone'].lower()}")
    except Exception:
        pass
    try:
        put('m2', f"${json.load(open('data/money-latest.json'))['now']['usM2'] / 1000:.1f}T")
        put('beef', f"${[v for v in json.load(open('data/everyday.json'))['s']['APU0000703112']['v'] if v][-1]:.2f}")
    except Exception:
        pass
    return s


def news_list(s):
    """Latest headlines written into news.html so the page has them before (or without) its script."""
    if '<!--news-->' not in s: return s
    try:
        st = json.load(open('data/news.json', encoding='utf-8'))['stories'][:30]
    except Exception:
        return s
    e = html.escape
    return s.replace('<!--news-->', '<ul class="nw-plain">' + ''.join(f'<li><a href="{e(x["o"][0][1])}" rel="noopener">{e(x["h"])}</a> <span>{e(x["o"][0][0])}, {e(x["d"][:10])}</span></li>' for x in st) + '</ul>')


def exchange_list(s):
    """Fees and check date from data/exchanges.json written into exchanges.html, so the page works without its script."""
    if '<!--exchanges-->' not in s: return s
    import datetime as _dt
    d, e = json.load(open('data/exchanges.json', encoding='utf-8')), html.escape
    def fee(x):
        us = x.get('r', {}).get('US')
        r = [t for t in (us[0] if us else x['one']) if t[0] is None or t[0] >= 1000][0]
        return f'{r[1]:g}% fee' + (f', about {r[2]:g}% markup' if r[2] else ', plus a markup' if x.get('q') else '') + (' in the US' if us else '' if 'US' in x.get('y', []) else ' outside the US')
    li = ''.join(f'<li><a href="{e(x["u"])}" rel="noopener">{e(x["n"])}</a>: {fee(x)} on a $1,000 buy. {e(x["w"])}</li>' for x in d['x'])
    c = _dt.date.fromisoformat(d['checked'])
    return s.replace('<!--exchanges-->', f'<ul class="xc-plain">{li}</ul>').replace('<!--exchecked-->', f'Fees and places last checked {c:%B} {c.day}, {c.year}. They vary by state and country.')


def fill_counts(s):
    s = news_list(s)
    s = exchange_list(s)
    s = fill_prices(s)
    n, k = chart_counts()
    if not n: return s
    s = re.sub(r'<!--n:charts-->.*?<!--/n:charts-->', f'<!--n:charts-->{n}<!--/n:charts-->', s)
    return re.sub(r'<!--n:calcs-->.*?<!--/n:calcs-->', f'<!--n:calcs-->{k}<!--/n:calcs-->', s)


NO_MENU = {'about.html', 'legal.html', 'sources.html', 'status.html',      # footer
           'quiet-markets.html',      # on the Research page
           'embed.html', 'widget.html', '404.html', 'index.html'}


def check_directory():
    """Stop the build when a page can't be found: every page belongs in a dropdown, and every dropdown link on that section's own page."""
    bad, listed = [], {h.split('#')[0] for _, _, _, gs in MENU.values() for _, ls in gs for h, _, _, _ in ls} | {m[1] for m in MENU.values()} | {o[2] for o in ORDER if o[2]}
    main = lambda f: re.sub(r'<nav aria-label="Sections".*?</nav>|<footer>.*?</footer>', '', open(f, encoding='utf-8').read(), flags=re.S)
    for title, hub, _, groups in MENU.values():
        body = main(hub.lstrip('/'))
        for g, ls in groups:
            if g in FOOT_GROUPS: continue
            bad += [f'{h} ("{t}") is in the {title} menu but not on {hub}' for h, t, _, _ in ls if not re.search('href="/?' + re.escape(h.lstrip('/')) + '["#]', body) and not (h.startswith(hub + '#') and f'id="{h.split("#")[1]}"' in body)]
    bad += [f'/{f} is not in any menu (add it to MENU, or to NO_MENU if that is on purpose)' for f in sorted(glob.glob('*.html')) if '/' + f not in listed and f not in NO_MENU]
    if bad: raise SystemExit('Directory check failed:\n  ' + '\n  '.join(bad))
    print('directory check: every page is in its menu and on its section page')


def build():
    write_glossary()
    try:
        import build_features
        build_features.build()
    except Exception as e:
        print('build_features: not updated,', e)
    built = []
    for f in sorted(glob.glob('pages/*.html')):
        raw = open(f, encoding='utf-8').read()
        head, body = raw.split('\n---\n', 1)
        meta = dict(l.split(':', 1) for l in head.strip().splitlines() if ':' in l)
        meta = {k.strip(): v.strip() for k, v in meta.items()}
        slug = os.path.basename(f)
        if slug in ('tools.html', 'guides.html', 'research.html'):
            import live_cards
            live_cards.UP = next_odds().get('up', '')
            body = live_cards.inject(body)
        open(slug, 'w', encoding='utf-8').write(fill_counts(page(meta, body.strip(), slug)))
        built.append(slug)
    # keep nav + footer in sync on hand-written pages
    for f in ['index.html', 'charts.html', 'service-members.html', 'embed.html']:
        s = open(f, encoding='utf-8').read()
        s = re.sub(r'<nav aria-label="Sections"[^>]*>.*?</nav>', lambda m: nav(f), s, count=1, flags=re.S)
        s = re.sub(r'<div class="ticker" aria-live="off">.*?<span id="tState">Connecting</span></div>\s*</div></div>', lambda m: TICKER, s, count=1, flags=re.S)
        s = s.replace('<a class="logo" href="#top"', '<a class="logo" href="/"').replace('<img src="assets/wordmark.webp" alt="Keys and Bones" width="213"', '<img src="/assets/wordmark.webp" alt="Keys and Bones" width="213"')
        s = re.sub(r'<footer>.*?</footer>', lambda m: foot(f), s, count=1, flags=re.S)
        s = re.sub(r'\?v=p\d+', f'?v={V}', s)
        if f == 'index.html': s = fill_prices(home_inject(s))
        if 'application/rss+xml' not in s: s = s.replace('<link rel="manifest" href="site.webmanifest">', '<link rel="manifest" href="site.webmanifest">\n<link rel="alternate" type="application/rss+xml" title="This week in bitcoin" href="https://keysandbones.com/weekly/feed.xml">', 1)
        if 'js/site.js' not in s: s = s.replace('<script src="js/ticker.js', SITE_JS.format(V=V) + '\n<script src="js/ticker.js', 1)
        open(f, 'w', encoding='utf-8').write(s)
    # chart names for the embed builder
    if os.path.isfile('data/chart-meta.json'):
        cl = sorted(([k, x['title']] for k, x in json.load(open('data/chart-meta.json', encoding='utf-8'))['charts'].items() if not k.endswith('calculator')), key=lambda r: r[1])
        open('js/chart-list.js', 'w', encoding='utf-8').write('// Written by scripts/build_pages.py for the embed builder.\nwindow.BW_CHART_LIST = ' + json.dumps(cl, ensure_ascii=False) + ';\n')
    # sitemap
    charts = sorted(f'charts/{d}/' for d in os.listdir('charts') if os.path.isfile(f'charts/{d}/index.html')) if os.path.isdir('charts') else []
    callers = (['calls/'] + sorted(f'calls/{d}/' for d in os.listdir('calls') if os.path.isfile(f'calls/{d}/index.html'))) if os.path.isdir('calls') else []
    weeks = (['weekly/'] + sorted(f'weekly/{d}/' for d in os.listdir('weekly') if os.path.isfile(f'weekly/{d}/index.html'))) if os.path.isdir('weekly') else []
    urls = ['', 'charts.html', 'service-members.html'] + [b for b in built if b not in ('index.html', '404.html')] + charts + callers + weeks
    open('sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        ''.join(f'<url><loc>https://keysandbones.com/{u}</loc></url>' for u in urls) + '</urlset>\n')
    print('built', built)
    check_directory()

if __name__ == '__main__':
    build()
