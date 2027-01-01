"""Treasury Froth: how far bitcoin treasury stocks trade above the bitcoin they hold (mNAV).

Two lines, written to data/froth.json aligned to btc-daily.json:
  mstr      Strategy's mNAV the way Strategy and the treasury page define it: enterprise value (market value of its
            shares + debt + preferred stock - cash) ÷ the value of its bitcoin, daily since December 2020.
            Share price: Yahoo Finance daily closes (split-adjusted). Shares: SEC XBRL quarterly averages, drawn as a
            line between quarters. Bitcoin held: the "aggregate holdings" Strategy reports in its 8-K filings (weekly
            since late 2024), plus 10-Q/10-K quarter ends, each held until the next report. Debt, preferred stock and
            cash: SEC XBRL quarter ends, held until the next one; the newest values come from the treasury page.
  combined  the five companies on the treasury page, enterprise value ÷ bitcoin value (as data/valuation.json
            computes it), recorded each day the job runs. Its history starts when recording started.
Raw SEC values are cached in data/froth-src.json so a failed fetch keeps the last good copy.
Run daily after update_treasuries.py and valuation.js: python scripts/update_froth.py
"""
import html, json, os, re, time, urllib.request
from datetime import date, datetime, timedelta, timezone

UA = {'User-Agent': 'Keys and Bones data job admin@keysandbones.com', 'Accept': 'application/json'}
CIK = '0001050446'          # Strategy Inc (formerly MicroStrategy)
SPLIT = ('2024-08-08', 10)  # 10-for-1 stock split; SEC share counts before this date are pre-split
SRC = 'data/froth-src.json'


def get(url, headers=UA):
    last = None
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            last = e; time.sleep(2 * (k + 1))
    raise RuntimeError(f'{url[:100]}: {last!r}')


def load(path, default=None):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


# Bitcoin held at each quarter end, from Strategy's 10-Q and 10-K filings ("approximate number of bitcoins held"),
# plus its 2020 purchase dates from 8-K filings.
# SEC's XBRL data carries this only from 2022 (year ends) and 2026 (quarters); those override these where they overlap.
HELD_FILINGS = {'2020-08-11': 21454, '2020-09-14': 38250, '2020-09-30': 38250, '2020-12-03': 38250, '2020-12-04': 40824, '2020-12-20': 40824, '2020-12-21': 70470, '2020-12-31': 70470, '2021-03-31': 91326, '2021-06-30': 105085, '2021-09-30': 114042, '2021-12-31': 124391,
                '2022-03-31': 129218, '2022-06-30': 129699, '2022-09-30': 130000, '2022-12-31': 132500, '2023-03-31': 140000, '2023-06-30': 152333,
                '2023-09-30': 158245, '2023-12-31': 189150, '2024-03-31': 214246, '2024-06-30': 226331, '2024-09-30': 252220, '2024-12-31': 447470,
                '2025-03-31': 528185, '2025-06-30': 597325, '2025-09-30': 640031, '2025-12-31': 672500}


def sec_series(facts):
    """Shares (basic weighted average for each quarter, dated mid-quarter, split-adjusted) and bitcoin held, by date."""
    g = facts.get('us-gaap', {})
    rows = g.get('WeightedAverageNumberOfSharesOutstandingBasic', {}).get('units', {}).get('shares', [])
    best = {}
    for r in rows:
        if 'start' not in r: continue
        d0, d1 = date.fromisoformat(r['start']), date.fromisoformat(r['end'])
        if not 80 < (d1 - d0).days < 100: continue
        if r['end'] not in best or r['filed'] > best[r['end']]['filed']: best[r['end']] = r
    shares = {}
    for end, r in best.items():
        mid = (date.fromisoformat(r['start']) + timedelta(days=45)).isoformat()
        shares[mid] = r['val'] * (SPLIT[1] if r['filed'] < SPLIT[0] else 1)
    held = dict(HELD_FILINGS)
    for r in g.get('CryptoAssetNumberOfUnits', {}).get('units', {}).get('Bitcoin', []):
        held[r['end']] = r['val']
    return shares, held


NUM = r'(\d{1,3}(?:,\d{3})+|\d{4,7})'


def k8_text(raw):
    s = re.sub(r'(?is)<(script|style).*?</\1>', '', raw); s = re.sub(r'<[^>]+>', ' ', s); s = html.unescape(s)
    return re.sub(r'\s+', ' ', s)


def k8_holdings(raw, filed):
    """(as-of date, bitcoin held) from one Strategy 8-K, or None if it reports no total."""
    t = k8_text(raw)
    fmt = lambda d: datetime.strptime(d, '%B %d, %Y').date().isoformat()
    m = re.search(r'Aggregate BTC Holdings.{0,400}?' + NUM + r'\s+\$\s*[\d.,]+\s+\$\s*[\d,]+\s+' + NUM, t)
    if m:   # weekly table, late 2024 onward: "As of <date>" sits just before the table
        d = re.findall(r'As of ([A-Z][a-z]+ \d{1,2}, \d{4})', t[max(0, m.start() - 600): m.start()])
        return (fmt(d[-1]) if d else filed, int(m.group(2).replace(',', '')))
    best = None   # older press-release wording: "... holds an aggregate of approximately 124,391 bitcoins"
    for m in re.finditer(r'(?:hold|holds|held|holding)\s+(?:an\s+aggregate\s+of\s+)?(?:approximately\s+)?' + NUM + r'\s+(?:bitcoins?|BTC)\b', t, re.I):
        v = int(m.group(1).replace(',', ''))
        d = re.findall(r'[Aa]s of ([A-Z][a-z]+ \d{1,2}, \d{4})', t[max(0, m.start() - 160): m.start()])
        if best is None or v > best[1]: best = (fmt(d[-1]) if d else filed, v)
    return best


def k8_update(src):
    """Read any Strategy 8-K (items 7.01/8.01, since Aug 2020) not already in the cache."""
    cache = src.setdefault('k8', {})
    sub = get(f'https://data.sec.gov/submissions/CIK{CIK}.json')
    blocks = [sub['filings']['recent']] + [get('https://data.sec.gov/submissions/' + f['name']) for f in sub['filings'].get('files', []) if not cache]
    new = 0
    for r in blocks:
        for i, form in enumerate(r['form']):
            acc, filed, items = r['accessionNumber'][i], r['filingDate'][i], r.get('items', [''] * len(r['form']))[i]
            if form != '8-K' or filed < '2020-08-01' or acc in cache or not ('8.01' in items or '7.01' in items): continue
            url = f'https://www.sec.gov/Archives/edgar/data/{int(CIK)}/{acc.replace("-", "")}/{r["primaryDocument"][i]}'
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as resp:
                    cache[acc] = k8_holdings(resp.read().decode('utf-8', 'ignore'), filed)
                new += 1
            except Exception as e:
                print('froth: 8-K', acc, 'FAILED', str(e)[:120])
            time.sleep(0.15)
    print('froth: 8-K filings read', new, 'new,', sum(1 for v in cache.values() if v), 'with holdings')


def balance(facts):
    """Debt, preferred stock and cash at each quarter end (latest filed value wins)."""
    g = facts.get('us-gaap', {})
    def inst(name):
        best = {}
        for r in g.get(name, {}).get('units', {}).get('USD', []):
            if 'start' in r: continue
            if r['end'] not in best or r['filed'] > best[r['end']]['filed']: best[r['end']] = r
        return {e: r['val'] for e, r in best.items()}
    pref = inst('TemporaryEquityCarryingAmountAttributableToParent'); pref.update(inst('TemporaryEquityLiquidationPreference'))
    debt = {**DEBT_2020_21, **inst('LongTermDebt')}
    return debt, pref, inst('CashAndCashEquivalentsAtCarryingValue')


# Convertible notes issued before SEC data starts (principal, from the 8-Ks announcing them)
DEBT_2020_21 = {'2020-12-11': 650_000_000, '2021-02-19': 1_700_000_000, '2021-06-14': 2_150_000_000}


def main():
    btc = json.load(open('data/btc-daily.json'))
    start = date.fromisoformat(btc['start'])
    days = [start + timedelta(days=i) for i in range(len(btc['c']))]
    src = load(SRC, {})
    try:
        facts = get(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{CIK}.json')['facts']
        shares, held = sec_series(facts)
        if len(shares) > 20:
            src['shares'], src['held'] = shares, held
        debt, pref, cash = balance(facts)
        if debt: src['debt'], src['pref'], src['cash'] = debt, pref, cash
        src['secFetched'] = date.today().isoformat()
        print('froth: SEC shares', len(shares), 'quarters, newest', max(shares) if shares else None, '| bitcoin held', len(held), 'dates, newest', max(held))
    except Exception as e:
        print('froth: SEC FAILED, using cached copy', str(e)[:200])
    try:
        k8_update(src)
    except Exception as e:
        print('froth: 8-K list FAILED, using cached copy', str(e)[:200])
    # Strategy's own weekly 8-K totals beat quarterly filings for recent months: the treasury page keeps the latest
    tr = load('data/treasuries.json', {})
    m = next((c for c in tr.get('companies', []) if c.get('ticker') == 'MSTR'), None)
    if m and m.get('btc') and m.get('btcAsOf'):
        src.setdefault('heldLatest', {})[m['btcAsOf']] = m['btc']
        if m.get('shares') and m.get('sharesAsOf'):
            src.setdefault('sharesLatest', {})[m['sharesAsOf']] = round(m['shares'] * 1e6)   # the treasury page keeps millions
        if m.get('balAsOf'):   # notional debt and preferred, cash: the treasury page's latest, in millions
            src.setdefault('balLatest', {})[m['balAsOf']] = [m.get('debtUSD', 0) * 1e6, m.get('prefUSD', 0) * 1e6, m.get('cashUSD', 0) * 1e6]
    try:
        p1 = int(datetime(2020, 8, 1, tzinfo=timezone.utc).timestamp())
        y = get(f'https://query1.finance.yahoo.com/v8/finance/chart/MSTR?period1={p1}&period2={int(time.time())}&interval=1d',
                {'User-Agent': 'Mozilla/5.0 (keysandbones.com data job)'})['chart']['result'][0]
        px = {datetime.fromtimestamp(t, timezone.utc).date().isoformat(): c for t, c in zip(y['timestamp'], y['indicators']['quote'][0]['close']) if c}
        src['mstrPx'] = px
        print('froth: MSTR prices', len(px), 'newest', max(px))
    except Exception as e:
        print('froth: Yahoo FAILED, using cached prices', str(e)[:200])
    # combined mNAV of the five profiled companies, one point per day the job runs
    va = load('data/valuation.json', {}).get('now', {})
    if va.get('treasury', {}).get('mnav') and va.get('d'):
        src.setdefault('combined', {})[va['d']] = round(va['treasury']['mnav'], 4)
    with open(SRC, 'w') as f:
        json.dump(src, f, separators=(',', ':'))

    def stepper(d):
        keys = sorted(d); vals = [d[k] for k in keys]; j, out = -1, []
        for day in days:
            s = day.isoformat()
            while j + 1 < len(keys) and keys[j + 1] <= s: j += 1
            out.append(vals[j] if j >= 0 else None)
        return out
    def interp(d):
        # straight line between known dates (purchases and share sales are spread through each quarter), flat after the last
        keys = sorted(d); out, j = [], 0
        for day in days:
            s = day.isoformat()
            while j + 1 < len(keys) and keys[j + 1] <= s: j += 1
            if not keys or s < keys[0]: out.append(None); continue
            if j + 1 < len(keys):
                a, b = date.fromisoformat(keys[j]), date.fromisoformat(keys[j + 1])
                f = (day - a).days / (b - a).days
                out.append(d[keys[j]] + f * (d[keys[j + 1]] - d[keys[j]]))
            else:
                out.append(d[keys[j]])
        return out
    shares = interp({**src.get('shares', {}), **src.get('sharesLatest', {})})
    pts = {**src.get('held', {})}
    for v in src.get('k8', {}).values():
        if v: pts[v[0]] = v[1]
    pts.update(src.get('heldLatest', {}))
    held = stepper(pts)   # holdings change on purchase days, so each report holds until the next one
    bl = src.get('balLatest', {})
    debt = stepper({**src.get('debt', {}), **{d: v[0] for d, v in bl.items()}})
    pref = stepper({**src.get('pref', {}), **{d: v[1] for d, v in bl.items()}})
    cash = stepper({**src.get('cash', {}), **{d: v[2] for d, v in bl.items()}})
    px = src.get('mstrPx', {})
    last_px, last_day, mstr = None, None, []
    for i, day in enumerate(days):
        s = day.isoformat()
        if s in px: last_px, last_day = px[s], day
        ok = s >= '2020-12-21'   # before this, the software business was most of the company's value and last_px and shares[i] and held[i] and btc['c'][i] and (day - last_day).days <= 5
        ev = last_px * shares[i] + (debt[i] or 0) + (pref[i] or 0) - (cash[i] or 0) if ok else None
        mstr.append(round(ev / (held[i] * btc['c'][i]), 3) if ok else None)
    comb = src.get('combined', {})
    combined = [comb.get(day.isoformat()) for day in days]
    with open('data/froth.json', 'w') as f:
        json.dump({'start': btc['start'], 'updated': days[-1].isoformat(), 'mstr': mstr, 'combined': combined}, f, separators=(',', ':'))
    now = next((v for v in reversed(mstr) if v is not None), None)
    print('froth: MSTR mNAV latest', now, '| combined points', sum(1 for v in combined if v is not None))


if __name__ == '__main__':
    main()
