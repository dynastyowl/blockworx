"""Bitcoin headlines for news.html -> data/news.json. Runs hourly (.github/workflows/news.yml).

Reads the public feeds of a few outlets, keeps only bitcoin stories, sorts them into topics, joins the same story
from several outlets into one entry and records the bitcoin price at the minute each came out (Coinbase).
Only the headline, link, time and outlet are stored: no article text and no photos.
A feed that fails is skipped for that run. The file is only rewritten when the stories change.
Run: python scripts/update_news.py          Check the rules: python scripts/update_news.py --test
"""
import datetime as dt, email.utils, html, json, os, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'news.json')
KEEP_DAYS, KEEP_MAX = 45, 160
FEEDS = [  # outlet, feed, host its links must be on
    ('Bitcoin Magazine', 'https://bitcoinmagazine.com/feed', 'bitcoinmagazine.com'),
    ('Bitcoin Magazine', 'https://bitcoinmagazine.com/news/feed', 'bitcoinmagazine.com'),
    ('Cointelegraph', 'https://cointelegraph.com/rss', 'cointelegraph.com'),
    ('Cointelegraph', 'https://cointelegraph.com/rss/tag/bitcoin', 'cointelegraph.com'),
    ('The Block', 'https://www.theblock.co/rss.xml', 'theblock.co'),
    ('Bitcoin Optech', 'https://bitcoinops.org/feed.xml', 'bitcoinops.org'),
]
R = lambda p: re.compile(p, re.I)

# --- what counts as a bitcoin story (judged on the headline) ---
IN = R(r"\bbitcoin|\bbtc\b|\bsatoshi|\bsats\b|\bhalving\b|\bhash ?rate\b|\blightning network\b|\bmt\.? ?gox\b|\bsaylor\b|\bmicrostrategy\b|\bstrc\b|\bmstr\b|\bmining difficulty\b|\bcrypto min(?:ing|er|ers)\b|\btaproot\b|\bbip[- ]?\d+")
OUT_ = R(r"\bether(?:eum)?\b|\beth\b|\bsolana\b|\bsol\b|\bxrp\b|\bripple\b|\bzcash\b|\bzec\b|\bdoge(?:coin)?\b|\bcardano\b|\bada\b|\bbnb\b|\blitecoin\b|\bltc\b|\bavalanche\b|\bpolygon\b|\btron\b|\btrx\b|\bbittensor\b|\bhyperliquid\b|\bhype\b|\bmonero\b|\bsui\b|\bton\b|\bstablecoins?\b|\busdt\b|\busdc\b|\baltcoins?\b|\baltseason\b|\bmeme ?coins?\b|\bnfts?\b|\bpresales?\b|\bairdrops?\b|\bdefi\b|\bbitcoin cash\b|\bbch\b|\bprice predictions?\b|\bpredicts?\b|\bwhat happened in crypto\b|\bhere.s what happened\b|\bsponsored\b|\bpromo|\bbonus\b|\bcasinos?\b|\bbest (?:bitcoin|crypto)\b|\bpodcast\b|\brecap\b|\bdigest\b")
PAID = R(r'sponsor|press release|partner|promoted|advertis|salt lending|paid')

# --- topics: first match wins ---
TOPICS = [
    ('culture', R(r'\bsatoshi\b|zombie|documentary|\bfilm\b|\bbook\b|\bart\b|museum|big questions')),
    ('protocol', R(r'optech|developers?\b|bitcoin core|\bbips?\b|soft fork|hard fork|taproot|covenant|lightning|post-quantum (?:upgrade|signature)|\bnodes?\b|mempool|testnet|op_return|\bark\b')),
    ('security', R(r'hack|exploit|stol[e|en]|theft|steal|scam|fraud|phish|malware|vulnerab|quantum|\bnsa\b|breach|drain|ransom|kidnap|wrench')),
    ('policy', R(r'\blaws?\b|\bsec\b|\bcftc\b|judge|court|congress|senat|regulat|\btax|\bbill\b|\bban(?:s|ned)?\b|clearinghouse|prison|lawmaker|white house|president|minist|parliament|licen[sc]e|sanction|central bank|legislat|governor|lawsuit|sues?\b')),
    ('mining', R(r'\bmin(?:ing|er|ers|e)\b|hash ?rate|difficulty|halving|\basic')),
    ('companies', R(r'\bstrategy\b|saylor|strive|metaplanet|holdings?\b|treasur(?:y|ies) (?:compan|firm|stock)|blackrock|fidelity|coinbase|gox|galaxy|\bblock inc|tesla|gamestop|acqui|merger|\bipo\b|shares?\b|\bstrc\b|\bmstr\b|reserve|adds [\d,]+ btc|buys [\d,]+|sells [\d,]+')),
    ('markets', R(r'.')),
]
MOVE = R(r'^bitcoin(?: price)? (?:briefly |now )?(?:tops|taps|nears|slips|pares|holds|trades|tests|falls|drops|rises|jumps|climbs|surges|roars|slides|dips|hits|reclaims|sinks|gains|rallies)\b.*\$')
ETF = R(r'\betfs?\b')
PRICE = R(r'\$\d+(?:\.\d+)?k\b|\bprice\b|rally|breakout|traders?\b|\bbulls?\b|\bbears?\b|\byields?\b|\bfed\b|downside|upside|support\b|resistance')
LINKS = [  # the Keys and Bones page with the data behind the story
    (R(r'\betfs?\b'), 'etfs.html', 'See ETF holdings and flows'),
    (R(r'\bsatoshi\b'), 'satoshi.html', 'See the evidence on Satoshi'),
    (R(r'\bstrategy\b|saylor|strive|metaplanet|\bstrc\b|\bmstr\b|treasur(?:y|ies) (?:compan|firm)'), 'treasuries.html', 'See company holdings'),
    (R(r'gox|reserve|government'), 'who-owns.html', 'See who owns bitcoin'),
    (R(r'halving'), 'halving.html', 'See the halving countdown'),
    (R(r'\bmin(?:ing|er|ers)\b|hash ?rate|difficulty'), 'energy.html', 'See what it costs to mine'),
    (R(r'\bfees?\b|mempool'), 'fees.html', 'See fees right now'),
    (R(r'hack|scam|phish|stolen|theft'), 'custody.html', 'How to hold your own keys'),
]
STOP = set('a an the of to in on for and or as at by with from after before over into up down its it is are be was says say said new more than that this will may could why how what bitcoin btc crypto amid six'.split())


def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()


def words(h):
    h = re.sub(r'\$?([\d.,]+)\s*(billion|million|trillion)', lambda m: m[1] + m[2][0], h.lower().replace('’', "'"))
    return {w for w in (re.sub(r"'s$|s$|ing$", '', x) for x in re.findall(r"[a-z0-9][a-z0-9.,']*[a-z0-9]|[a-z0-9]", h)) if w and w not in STOP and len(w) > 1}


def same(a, b):
    x, y = words(a), words(b)
    n = len(x & y)
    return n >= 3 and n / max(1, min(len(x), len(y))) >= .36


def topic(h):
    if ETF.search(h) or MOVE.search(h): return 'markets'
    for k, r in TOPICS:
        if r.search(h):
            return 'markets' if k == 'companies' and PRICE.search(h) and not re.search(r'\bstrategy\b|saylor|gox|holdings', h, re.I) else k


def link(h, k):
    for r, u, t in LINKS:
        if r.search(h): return [u, t]
    return ['market.html', 'See the live market'] if k == 'markets' else None


def wanted(outlet, h, tags, url):
    if outlet == 'Bitcoin Optech': return bool(re.search(r'^Bitcoin Optech Newsletter #\d+', h)) and 'Recap' not in h
    return bool(IN.search(h)) and not OUT_.search(h) and not PAID.search(' '.join(tags)) and not re.search(r'/(press-releases?|sponsored|podcasts?)/', url)


def get(url, tries=2):
    for k in range(tries):
        try:
            q = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; Keys and BonesNews/1.0; +https://keysandbones.com/news.html)', 'Accept': 'application/rss+xml, application/atom+xml, application/xml, application/json, */*'})
            with urllib.request.urlopen(q, timeout=40) as r: return r.read()
        except Exception as e:
            last = e; time.sleep(3 * (k + 1))
    raise last


def when(s):
    try: d = email.utils.parsedate_to_datetime(s)
    except Exception: d = dt.datetime.fromisoformat(s.strip().replace('Z', '+00:00'))
    return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).astimezone(dt.timezone.utc)


def parse(raw, outlet, host):
    A = '{http://www.w3.org/2005/Atom}'
    root, out = ET.fromstring(raw), []
    for it in list(root.iter('item')) + list(root.iter(A + 'entry')):
        f = lambda n: it.findtext(n) or it.findtext(A + n) or ''
        lk = f('link').strip() or next((x.get('href', '') for x in it.findall(A + 'link') if x.get('rel', 'alternate') == 'alternate'), '')
        u = urllib.parse.urlsplit(lk); hn = (u.hostname or '')
        if u.scheme != 'https' or not (hn == host or hn.endswith('.' + host)): continue
        h, d = clean(f('title')), f('pubDate') or f('published') or f('updated')
        tags = [clean(x.text or x.get('term', '')) for x in list(it.findall('category')) + list(it.findall(A + 'category'))]
        if not h or not d or len(h) > 220: continue
        try: t = when(d)
        except Exception: continue
        out.append({'h': h, 'u': f'https://{u.netloc}{u.path}', 'd': t.strftime('%Y-%m-%dT%H:%MZ'), 'tags': tags})
    return out


def price_at(iso):
    """Bitcoin price at that minute; None if Coinbase can't be reached."""
    t = dt.datetime.strptime(iso, '%Y-%m-%dT%H:%MZ').replace(tzinfo=dt.timezone.utc)
    z = lambda x: x.strftime('%Y-%m-%dT%H:%M:%SZ')
    j = json.loads(get(f'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start={z(t - dt.timedelta(minutes=5))}&end={z(t)}'))
    j = [c for c in j if c[0] <= t.timestamp()]
    return round(max(j)[4]) if j else None


def merge(stories, items):
    """items: (outlet, dict). Adds new stories; joins one already covered by another outlet."""
    seen = {o[1] for s in stories for o in s['o']}
    for outlet, x in sorted(items, key=lambda q: q[1]['d']):
        if x['u'] in seen: continue
        seen.add(x['u'])
        T = lambda s: dt.datetime.strptime(s, '%Y-%m-%dT%H:%MZ')
        hit = next((s for s in stories if outlet not in [o[0] for o in s['o']] and abs((T(s['d']) - T(x['d'])).total_seconds()) < 48 * 3600 and same(s['h'], x['h'])), None)
        if hit:
            hit['o'].append([outlet, x['u']])
            if x['d'] < hit['d']: hit['d'] = x['d']; hit.pop('p', None)
            continue
        if any(outlet == s['o'][0][0] and s['h'] == x['h'] for s in stories): continue
        k = topic(x['h']); s = {'h': x['h'], 'k': k, 'd': x['d'], 'o': [[outlet, x['u']]]}
        l = link(x['h'], k)
        if l: s['l'] = l
        stories.append(s)
    return stories


def main():
    try: old = json.load(open(OUT, encoding='utf-8'))
    except Exception: old = {'stories': []}
    before = json.dumps(old['stories'], sort_keys=True)
    items, ok, now = [], 0, dt.datetime.now(dt.timezone.utc)
    lo, hi = (now - dt.timedelta(days=KEEP_DAYS)).strftime('%Y-%m-%dT%H:%MZ'), (now + dt.timedelta(minutes=10)).strftime('%Y-%m-%dT%H:%MZ')
    for outlet, url, host in FEEDS:
        try: got = parse(get(url), outlet, host)
        except Exception as e: print(f'::warning::{outlet} feed failed ({url}): {e!r}'[:300]); continue
        ok += 1
        kept = [x for x in got if lo < x['d'] <= hi and wanted(outlet, x['h'], x['tags'], x['u'])]
        print(f'{outlet}: {len(got)} items, {len(kept)} kept')
        for x in got:
            if x not in kept and lo < x['d'] and '-v' in sys.argv: print('   left out:', x['h'])
        items += [(outlet, x) for x in kept]
    if not ok: print('every feed failed'); sys.exit(1)
    st = [s for s in merge(old['stories'], items) if s['d'] > lo and wanted(s['o'][0][0], s['h'], [], s['o'][0][1])]
    for s in st:  # re-sort older stories too, so a change to the rules reaches all of them
        s['k'] = topic(s['h']); l = link(s['h'], s['k']); s.pop('l', None)
        if l: s['l'] = l
    st = sorted(st, key=lambda s: s['d'], reverse=True)[:KEEP_MAX]
    for s in st:
        if 'p' not in s:
            try:
                p = price_at(s['d'])
                if p: s['p'] = p
                time.sleep(.15)
            except Exception as e: print(f'::warning::no price for {s["d"]}: {e!r}'[:200])
    if json.dumps(st, sort_keys=True) == before: print('no new stories'); return
    json.dump({'updated': now.strftime('%Y-%m-%dT%H:%MZ'), 'note': 'Headlines belong to the outlets named in "o". p = bitcoin price in dollars when the story came out (Coinbase).', 'stories': st}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(f'{len(st)} stories saved, newest {st[0]["d"]}')


def test():
    B, C, T, O = 'Bitcoin Magazine', 'Cointelegraph', 'The Block', 'Bitcoin Optech'
    keep = {'Waystone Compromise Brings Bitcoin Developers Closer to Post-Quantum Upgrade': 'protocol', 'NSA Issues Updated Post-Quantum Warning Covering Elliptic Curves Like Bitcoin’s': 'security',
            'Why Coinbase may need a new clearinghouse for Bitcoin perpetuals': 'policy', 'Bitcoin price tests $49K as markets brace for Fed minutes': 'markets', 'Would Bitcoin survive a zombie apocalypse? Big Questions': 'culture',
            'Coinbase exec links another $1B in Bitcoin to Satoshi Nakamoto': 'culture', 'Bitcoin buyers on Coinbase, Binance in focus as $50K breakout stays play': 'markets', 'Strategy adds 2,500 BTC, but Bitcoin holdings per share fall 5%': 'companies',
            'Crypto exchange Brasil Bitcoin halts operations after suspected $6.7M hack': 'security', 'Bitcoin faces $45K downside risk as US Treasury yields climb': 'markets', 'Putin signs law imposing up to five years in prison for illegal crypto mining': 'policy',
            'Bitcoin Mining Difficulty Falls 5.94% to 126.67 Trillion, Locking In Its First Annual Decline on Record': 'mining', 'Mt. Gox moves $1.66 billion worth of bitcoin to fresh wallets after six-month pause': 'companies',
            'Kazakhstan Launches First Strategic Bitcoin Mining Project to Feed $700 Million State Crypto Reserve': 'mining', 'Bitcoin ETFs see $282 million Christmas Eve rebound': 'markets'}
    for h, k in keep.items(): assert wanted(C, h, [], 'x') and topic(h) == k, (h, wanted(C, h, [], 'x'), topic(h), k)
    for h in ('Zcash nears $1K, heads for back-to-back annual gains despite crypto downturn', 'New York overhauls stablecoin rules ahead of GENIUS Act rollout', "Here's what happened in crypto today", 'Crypto’s 2027 outlook: Bitcoin’s recovery, quantum security and a $600 billion stablecoin market',
              'Price predictions 12/30: BTC, ETH, XRP', 'Trump signs law banning war, death bets on US prediction markets: Report', 'Ethereum to pause attester slashing amid AI security concerns', 'Bitcoin ETFs see $282 million rebound while Zcash’s fund takes the crown'): assert not wanted(C, h, [], 'x'), h
    assert not wanted(B, 'How Bitcoin-Backed Loans and SBA Loans Offer Small Businesses Different Trade-Offs', ['BUSINESS', 'SALT Lending'], 'x')
    assert wanted(O, 'Bitcoin Optech Newsletter #436: 2026 Year-in-Review Special', [], 'x') and not wanted(O, 'Bitcoin Optech Newsletter #436 Recap Podcast', [], 'x')
    assert same('Coinbase exec links another $1B in Bitcoin to Satoshi Nakamoto', 'Satoshi’s estimated Bitcoin fortune exceeds public trackers by $1 billion, Coinbase director says')
    assert same('Putin Signs Law Making Illegal Crypto Mining in Russia a Crime, With Prison Terms of Up to Five Years', 'Putin signs law imposing up to five years in prison for illegal crypto mining')
    ks = list(keep)
    for i, a in enumerate(ks):
        for b in ks[i + 1:]: assert not same(a, b), (a, b)
    assert not same('Strategy adds 2,500 BTC, but Bitcoin holdings per share fall 5%', 'Strategy skips bitcoin purchases, spends $243 million on STRC buyback as Strive adds 94 BTC')
    x = parse(b'<rss><channel><item><title><![CDATA[A &amp; <b>B</b> bitcoin]]></title><link>https://www.theblock.co/a?utm=1</link><pubDate>Wed, 30 Dec 2026 22:31:02 +0000</pubDate></item><item><title>Bad bitcoin</title><link>https://evil.example/a</link><pubDate>Wed, 30 Dec 2026 22:31:02 +0000</pubDate></item></channel></rss>', T, 'theblock.co')
    assert len(x) == 1 and x[0]['h'] == 'A & B bitcoin' and x[0]['u'] == 'https://www.theblock.co/a', x
    assert topic('Bitcoin pares gains after rallying to $49K on Anthropic quantum review') == 'markets'
    print('rules OK')


if __name__ == '__main__':
    test() if '--test' in sys.argv else main()
