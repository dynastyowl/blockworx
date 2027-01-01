"""Builds data/search.json for the site search: every page, guide section, chart, tool and glossary term.
Run after build_pages.py and build_chart_pages.js (the daily job does this)."""
import glob, html, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
strip = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
TOOLS = {'dca-race.html', 'slideshow.html', 'analyst-desk.html', 'bottom-checklist.html', 'exchanges.html', 'spend.html', 'market.html', 'battle.html', 'valuation.html', 'treasuries.html', 'energy.html', 'money.html', 'regime.html', 'originals.html', 'tsp-vs-bitcoin.html', 'sdp.html', 'fees.html', 'indicators.html', 'hodl.html', 'sats-index.html', 'scorecard.html'}
FEAT = {'but-what-about.html', 'dca-race.html', 'bottom-checklist.html', 'analyst-desk.html', '2026-in-bitcoin.html', 'exchanges.html', 'hardware-wallets.html', 'desktop-wallets.html', 'guides.html', 'spend.html', 'news.html', 'market.html', 'battle.html', 'valuation.html', 'treasuries.html', 'satoshi.html', 'history.html', 'energy.html', 'money.html', 'regime.html', 'originals.html', '/weekly/', 'indicators.html', '/calls/', 'charts.html', '/military-pay.html', 'tsp-vs-bitcoin.html', 'fees.html', 'learn.html', 'hodl.html', 'sats-index.html', 'scorecard.html', 'seasonality.html', 'research.html', 'tools.html', '/charts/mayer-multiple/', '/charts/power-law-rainbow/', 'custody.html', 'scams.html'}
# Other words people type for a page. A search for exactly one of these puts the page first.
ALIAS = {'/one-piece-and-bitcoin.html': 'one piece|luffy|anime|manga|pirate|pirates|jolly roger|straw hat|freedom', '/is-bitcoin-bad-for-the-planet.html': 'environment|climate|carbon|emissions|energy use|pollution|green', '/but-what-about.html': 'objections|myths|criticism|fud|ponzi|criminals|ban', '/who-bitcoin-helps.html': 'africa|remittances|humanitarian|human rights|gridless|virunga', '/satoshi-fingerprint.html': 'patoshi|extranonce|satoshi coins|fingerprint', '/dca-race.html': 'dca|dollar cost averaging|dollar-cost averaging|race|dca vs gold', '/slideshow.html': 'slideshow|full screen|kiosk|tv|favorites',
         '/bottom-checklist.html': 'bottom|is the bottom in|low|capitulation|accumulation', '/supply-clock.html': 'supply clock|coinblocks|cointime|plan c', '/analyst-desk.html': 'monte carlo|simulator|correlation|dashboard', '/2026-in-bitcoin.html': '2026|year in review|recap', '/guess-the-key.html': 'private key|hack|elliptic curve|secp256k1|256', '/kings-of-money.html': 'reserve currency|central banks|reserves|gold standard', '/bank-penalties.html': 'banks|fines|penalties',
         '/battle.html#air': 'air force|blue vs red|dogfight|jets|jet|fighter jets|air battle|flight simulator', '/battle.html#army': 'army|tanks|soldiers|infantry', '/battle.html#navy': 'navy|ships|battleship|fleet', '/battle.html#marines': 'marines|beachhead|landing', '/battle.html#space': 'space force|satellites|orbit|orbits', '/battle.html#coast': 'coast guard|cutters|smugglers', '/battle.html': 'battle|order book', '/satoshi.html': 'satoshi|satoshi nakamoto|nakamoto|who is satoshi|creator', '/bitcoin-obituaries.html': 'is it dead|dead|is bitcoin dead|died|obituary|obituaries',
         '/charts/node-count/': 'nodes|node count', '/scorecard.html': 'price prediction|price predictions|predictions|forecast',
         '/exchanges.html': 'how to buy|how to buy bitcoin|buy|buy bitcoin|buying|exchange|exchanges|where to buy|coinbase|kraken|cash app|strike|river|swan|gemini|robinhood|no kyc|dex',
         '/hardware-wallets.html': 'hardware wallet|hardware wallets|cold wallet|cold storage|ledger|trezor|coldcard|bitbox|jade|blockstream jade|passport|foundation|seedsigner|keystone|tangem',
         '/desktop-wallets.html': 'desktop wallet|desktop wallets|software wallet|hot wallet|sparrow|electrum|bitcoin core',
         '/news.html': 'news|headlines|bitcoin news', '/bitcoin-price.html': 'price|bitcoin price|btc price|btc', '/fees.html': 'fee|fees',
         '/halving.html': 'halving|next halving|countdown', '/etfs.html': 'etf|etfs|spot etf|ibit|fbtc|gbtc', '/network.html': 'network|mempool|blocks',
         '/whale-watch.html': 'whale|whales|dormant', '/bitcoin-defense.html': 'softwar|hashcash|second amendment|billy mitchell|cost of attack|lowery|jason lowery|defense|national defense|national security|cyber|power projection|proof of work|space force', '/quantum.html': 'quantum|post-quantum|bip-360|bip-363', '/liquidations.html': 'liquidation|liquidations|leverage',
         '/spend.html': 'spending|where to spend|pay with bitcoin|spend|spend bitcoin|shops|merchants', '/custody.html': 'custody|self custody|self-custody|seed phrase', '/service-members.html': 'military|service members|army|navy|air force',
         '/bitcoin-investment-calculator.html': 'calculator|what if', '/where-do-you-rank.html': 'rank|percentile|rich list', '/learn.html': 'learn|bitcoin 101|beginner|what is bitcoin', '/about.html#flag': 'jolly roger|flag|skull|logo|keys and bones', '/charts/dca-calculator/': 'dca|dollar cost averaging|calculator', '/charts/loan-calculator/': 'loan|borrow|borrow against bitcoin|collateral|calculator', '/charts/retirement-calculator/': 'retire|retirement|calculator', '/charts/cagr-calculator/': 'cagr|growth rate|calculator', '/charts/lump-sum-vs-dca/': 'lump sum|calculator'}
items, seen = [], set()
def add(t, u, k, d='', s=''):
    if not t or u in seen: return
    seen.add(u); items.append({'t': t, 'u': u, 'k': k, 'd': d[:150], 's': s, **({'a': ALIAS[u]} if u in ALIAS else {}), **({'feat': 1} if u.lstrip('/') in FEAT or u in FEAT else {})})
for f in sorted(glob.glob('*.html')):
    if f in ('404.html',): continue
    s = open(f, encoding='utf-8').read()
    title = strip(re.search(r'<title>(.*?)</title>', s, re.S).group(1)).split(' | ')[0]
    desc = (re.search(r'<meta name="description" content="([^"]*)"', s) or [None, ''])[1]
    url = '/' if f == 'index.html' else '/' + f
    add('Keys and Bones home' if f == 'index.html' else title, url, 'Tool' if f in TOOLS else 'Page', html.unescape(desc))
    body = s.split('</header>', 1)[-1].split('<footer>', 1)[0]
    # homepage and long guides: sections and headings that carry an id
    for m in re.finditer(r'<section id="([\w-]+)"[^>]*>(.*?)</section>', body, re.S):
        h = re.search(r'<h2[^>]*>(.*?)</h2>', m.group(2), re.S)
        p = re.search(r'<p[^>]*>(.*?)</p>', m.group(2), re.S)
        if h: add(strip(h.group(1)), (url if url != '/' else '/') + '#' + m.group(1), 'Tool' if m.group(1) in ('pay', 'hodl', 'index', 'calls', 'deploy-plan') else ('Section' if f == 'index.html' else 'Guide'), strip(p.group(1)) if p else '', title)
    for m in re.finditer(r'<h[23][^>]*\bid="([\w-]+)"[^>]*>(.*?)</h[23]>', body, re.S):
        add(strip(m.group(2)), url + '#' + m.group(1), 'Guide', '', title)
    if f == 'glossary.html':
        for m in re.finditer(r'<div id="([\w-]+)"><dt>(.*?)</dt><dd>(.*?)</dd></div>', s, re.S):
            add(strip(m.group(2)), '/glossary.html#' + m.group(1), 'Glossary', strip(m.group(3)))
add('Where to buy bitcoin: compare exchanges', '/exchanges.html#xcRace', 'Tool', ', '.join(x['n'] for k in ('x', 'dec', 'noid') for x in json.load(open('data/exchanges.json', encoding='utf-8'))[k] if x['n'] not in ('Kraken app', 'Bitpanda Fusion', 'Bybit')), 'Best places to buy bitcoin')
add('Air Force battlefield: Blue vs Red', '/battle.html#air', 'Tool', 'Buyers and sellers as blue and red jets, fighting over the live price in 3D.', 'Battle of the Blocks')
add('Army battlefield', '/battle.html#army', 'Tool', 'Squads, vehicles, tanks and helicopters fighting over the live price in 3D.', 'Battle of the Blocks')
add('Navy battlefield', '/battle.html#navy', 'Tool', 'Two fleets in formation, trading fire over the live price in 3D.', 'Battle of the Blocks')
add('Marines battlefield', '/battle.html#marines', 'Tool', 'A beach landing where the beachhead is the live price.', 'Battle of the Blocks')
add('Space Force battlefield', '/battle.html#space', 'Tool', 'Satellites on real orbits, from LEO to the Moon, over the live price.', 'Battle of the Blocks')
add('Coast Guard battlefield', '/battle.html#coast', 'Tool', 'Cutters and boarding boats against smugglers over the live price in 3D.', 'Battle of the Blocks')
add('Pre-deployment custody plan', '/service-members.html#plan', 'Tool', 'A 28-step checklist for self-custody and custodial holdings before you deploy.', 'Bitcoin for Service Members')
add('Clearance money questions', '/service-members.html#clearance-money', 'Guide', 'What adjudicators look at, foreign-hosted crypto reporting, good habits and what to avoid.', 'Bitcoin for Service Members')
for f in ['weekly/index.html'] + sorted(glob.glob('calls/*/index.html')) + ['calls/index.html']:
    s = open(f, encoding='utf-8').read(); t = strip(re.search(r'<title>(.*?)</title>', s, re.S).group(1)).split(' | ')[0]
    d = (re.search(r'<meta name="description" content="([^"]*)"', s) or [None, ''])[1]
    add(t, '/' + f.replace('index.html', ''), 'Page', html.unescape(d), 'Prediction track records')
meta = json.load(open('data/chart-meta.json'))['charts']
for cid, m in meta.items():
    lat = m['latest'][0] if m['latest'] else None
    add(m['title'], f'/charts/{cid}/', 'Tool' if m['section'] == 'Calculators' else 'Chart', m['desc'] + (f" Latest: {lat['text']}." if lat else ''), m['section'])
json.dump({'items': items}, open('data/search.json', 'w'), separators=(',', ':'))
print(len(items), 'search entries', os.path.getsize('data/search.json') // 1024, 'KB')
