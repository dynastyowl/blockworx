"""Build data/macro.json from FRED (St. Louis Fed). Needs the FRED_API_KEY secret.
Series are stored sparse (their own release dates); the site forward-fills them to daily. Logs to data/macro-log.txt."""
import json, os, time, datetime as dt, urllib.request
os.makedirs('data', exist_ok=True)
KEY = os.environ.get('FRED_API_KEY', '').strip()
UTC = dt.timezone.utc
SERIES = {
  'CPIAUCSL': 'CPI, all items (index)', 'M2SL': 'M2 money supply (billions)', 'M1SL': 'M1 money supply (billions)',
  'WALCL': 'Fed total assets (millions)', 'DFF': 'Effective fed funds rate (%)', 'DGS10': '10-year Treasury yield (%)',
  'DGS2': '2-year Treasury yield (%)', 'MORTGAGE30US': '30-year mortgage rate (%)', 'VIXCLS': 'VIX', 'GDP': 'US GDP (billions, SAAR)',
  'DTWEXBGS': 'Broad US dollar index', 'SP500': 'S&P 500', 'NASDAQCOM': 'NASDAQ Composite',
  'APU0000708111': 'Eggs, grade A large, per dozen', 'GASREGW': 'Regular gasoline, per gallon', 'MSPUS': 'Median US home sale price',
  'APU0000703112': 'Ground beef, per lb',
  'DCOILWTICO': 'WTI crude oil, per barrel', 'APU0000709112': 'Whole milk, per gallon', 'APU0000702111': 'White bread, per lb',
  'APU0000717311': 'Ground coffee, per lb', 'APU0000706111': 'Whole chicken, per lb', 'APU000072610': 'Electricity, per kWh',
  'CES0500000003': 'Average hourly earnings, private workers', 'MEHOINUSA646N': 'Median household income (annual)',
  'UNRATE': 'Unemployment rate (%)', 'ICSA': 'Initial jobless claims (weekly)'}
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.append(s)
out = {}
if not KEY:
    log('FRED_API_KEY is missing; nothing fetched')
for sid, label in SERIES.items():
    if not KEY: break
    url = f'https://api.stlouisfed.org/fred/series/observations?series_id={sid}&api_key={KEY}&file_type=json&observation_start=2009-01-01'
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'keysandbones-data/1.1'}), timeout=60) as r:
                obs = json.load(r)['observations']
            d, v = [], []
            for o in obs:
                if o['value'] in ('.', ''): continue
                d.append(o['date']); x = float(o['value']); v.append(float(f'{x:.6g}'))
            out[sid] = {'label': label, 'd': d, 'v': v}
            log(sid, len(d), d[-1] if d else None); break
        except Exception as e:
            log(sid, 'retry', attempt + 1, repr(e).replace(KEY, '***')[:200]); time.sleep(3)
    time.sleep(0.6)
# ---- US Dollar Index (DXY) rebuilt from ICE's published formula and the Fed's daily noon rates ----
# DXY = 50.14348112 x EURUSD^-0.576 x USDJPY^0.136 x GBPUSD^-0.119 x USDCAD^0.091 x USDSEK^0.042 x USDCHF^0.036
# FRED: DEXUSEU = USD per euro, DEXJPUS = yen per USD, DEXUSUK = USD per pound, DEXCAUS = CAD per USD,
# DEXSDUS = SEK per USD, DEXSZUS = CHF per USD. Only days with all six rates are kept. Close to ICE's DXY,
# not identical: ICE uses live market quotes, the Fed's rates are noon New York buying rates.
DXY_W = {'DEXUSEU': -0.576, 'DEXJPUS': 0.136, 'DEXUSUK': -0.119, 'DEXCAUS': 0.091, 'DEXSDUS': 0.042, 'DEXSZUS': 0.036}
fx6 = {}
for sid in DXY_W:
    if not KEY: break
    url = f'https://api.stlouisfed.org/fred/series/observations?series_id={sid}&api_key={KEY}&file_type=json&observation_start=2009-01-01'
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'keysandbones-data/1.1'}), timeout=60) as r:
                fx6[sid] = {o['date']: float(o['value']) for o in json.load(r)['observations'] if o['value'] not in ('.', '')}
            log('dxy input', sid, len(fx6[sid])); break
        except Exception as e:
            log('dxy input', sid, 'retry', attempt + 1, repr(e).replace(KEY, '***')[:200]); time.sleep(3)
    time.sleep(0.6)
if len(fx6) == len(DXY_W):
    days = sorted(set.intersection(*(set(x) for x in fx6.values())))
    vals = []
    for day in days:
        v = 50.14348112
        for sid, w in DXY_W.items(): v *= fx6[sid][day] ** w
        vals.append(round(v, 3))
    if days:
        out['DXY'] = {'label': 'US Dollar Index (DXY formula, Fed noon rates)', 'd': days, 'v': vals}
        log('DXY', len(days), days[-1], vals[-1])
elif KEY:
    log('DXY skipped: only', len(fx6), 'of 6 exchange rates fetched')
if out:
    with open('data/macro.json', 'w') as f:
        json.dump({'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'), 'source': 'FRED, Federal Reserve Bank of St. Louis', 's': out}, f, separators=(',', ':'))
    log('wrote macro.json with', len(out), 'series')
    # slim monthly file for the homepage sats index
    keep = ['GASREGW','DCOILWTICO','APU000072610','APU0000708111','APU0000709112','APU0000702111','APU0000703112','APU0000706111','APU0000717311','MSPUS','CES0500000003','MEHOINUSA646N']
    slim = {}
    for sid in keep:
        if sid not in out: continue
        acc = {}
        for d, v in zip(out[sid]['d'], out[sid]['v']): acc.setdefault(d[:7], []).append(v)
        ks = sorted(acc); slim[sid] = {'d': [k + '-01' for k in ks], 'v': [round(sum(acc[k]) / len(acc[k]), 4) for k in ks]}
    with open('data/everyday.json', 'w') as f: json.dump({'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'), 's': slim}, f, separators=(',', ':'))
    log('wrote everyday.json')
with open('data/macro-log.txt', 'w') as f: f.write(dt.datetime.now(UTC).isoformat() + '\n' + '\n'.join(LOG) + '\n')

# ---- liquidity and global money (separate file so the macro charts stay light) -> data/liquidity.json ----
LIQ = {
  'WTREGEN': 'Treasury General Account (billions, weekly)', 'RRPONTSYD': 'Overnight reverse repo (billions, daily)',
  'DFII10': '10-year real yield, TIPS (%)', 'NFCI': 'Chicago Fed National Financial Conditions Index (weekly)',
  'DFEDTARU': 'Fed funds target, upper bound (%)', 'DFEDTARL': 'Fed funds target, lower bound (%)',
  'DEXUSEU': 'USD per euro', 'DEXJPUS': 'Yen per USD', 'DEXUSUK': 'USD per pound', 'DEXCHUS': 'Yuan per USD'}
liq = {}
for sid, label in LIQ.items():
    if not KEY: break
    url = f'https://api.stlouisfed.org/fred/series/observations?series_id={sid}&api_key={KEY}&file_type=json&observation_start=2009-01-01'
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'keysandbones-data/1.1'}), timeout=60) as r:
                obs = json.load(r)['observations']
            d, v = [], []
            for o in obs:
                if o['value'] in ('.', ''): continue
                d.append(o['date']); v.append(float(f"{float(o['value']):.6g}"))
            # daily exchange rates and repo: keep weekly (Friday or last day of week) to keep the file small
            if sid.startswith('DEX') or sid in ('RRPONTSYD', 'DFII10'):
                wk = {}
                for a, b in zip(d, v): wk[dt.date.fromisoformat(a).isocalendar()[:2]] = (a, b)
                d, v = [x[0] for x in wk.values()], [x[1] for x in wk.values()]
            liq[sid] = {'label': label, 'd': d, 'v': v}
            log('liquidity', sid, len(d), d[-1] if d else None); break
        except Exception as e:
            log('liquidity', sid, 'retry', attempt + 1, repr(e).replace(KEY, '***')[:200]); time.sleep(3)
    time.sleep(0.6)
# total stablecoin supply (USD-pegged), DefiLlama, free and keyless
try:
    with urllib.request.urlopen(urllib.request.Request('https://stablecoins.llama.fi/stablecoincharts/all', headers={'User-Agent': 'keysandbones-data/1.1'}), timeout=60) as r:
        rows = json.load(r)
    wk = {}
    for x in rows:
        day = dt.datetime.fromtimestamp(int(x['date']), UTC).date(); usd = (x.get('totalCirculatingUSD') or x.get('totalCirculating') or {}).get('peggedUSD')
        if usd: wk[day.isocalendar()[:2]] = (day.isoformat(), round(usd / 1e9, 3))
    liq['STABLES'] = {'label': 'Stablecoin supply, USD-pegged (billions, DefiLlama)', 'd': [x[0] for x in wk.values()], 'v': [x[1] for x in wk.values()]}
    log('liquidity STABLES', len(wk), liq['STABLES']['d'][-1])
except Exception as e: log('liquidity STABLES failed', repr(e)[:160])
if liq:
    with open('data/liquidity.json', 'w') as f:
        json.dump({'updated': dt.datetime.now(UTC).isoformat(timespec='seconds'), 'source': 'FRED (St. Louis Fed, OECD), DefiLlama', 's': liq}, f, separators=(',', ':'))
    log('wrote liquidity.json with', len(liq), 'series')
    with open('data/macro-log.txt', 'w') as f: f.write(dt.datetime.now(UTC).isoformat() + '\n' + '\n'.join(LOG) + '\n')

# ---- global money straight from central banks (FRED's OECD copies stopped in 2023) ----
import csv as _csv, io as _io
def _get(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; keysandbones-data/1.1)', **(headers or {})}), timeout=60) as r: return r.read().decode('utf-8', 'replace')
GM = {}
try:   # ECB: euro area M2, outstanding amounts, EUR millions, monthly
    rows = list(_csv.DictReader(_io.StringIO(_get('https://data-api.ecb.europa.eu/service/data/BSI/M.U2.Y.V.M20.X.1.U2.2300.Z01.E?format=csvdata&startPeriod=2009-01'))))
    GM['EZ_M2'] = {'label': 'Euro area M2 (EUR millions, ECB)', 'd': [r['TIME_PERIOD'] + '-01' for r in rows], 'v': [float(r['OBS_VALUE']) for r in rows]}
    log('global EZ_M2', len(rows), rows[-1]['TIME_PERIOD'])
except Exception as e: log('global EZ_M2 failed', repr(e)[:160])
try:   # Bank of Japan: M2, average outstanding (100 million yen), monthly
    j = json.loads(_get('https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=MD02&code=MAM1NAM2M2MO&startDate=200901'))
    ser = j['RESULTSET'][0]['VALUES']; d = [f"{str(x)[:4]}-{str(x)[4:6]}-01" for x in ser['SURVEY_DATES']]; v = ser['VALUES']
    keep = [(a, b) for a, b in zip(d, v) if b is not None]
    GM['JP_M2'] = {'label': 'Japan M2 (100 million yen, BOJ)', 'd': [a for a, _ in keep], 'v': [float(b) for _, b in keep]}
    log('global JP_M2', len(keep), keep[-1][0] if keep else None)
except Exception as e: log('global JP_M2 failed', repr(e)[:160])
try:   # Bank of England: M4 amounts outstanding, GBP millions, seasonally adjusted, monthly (series LPMAUYN)
    txt = _get('https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&SeriesCodes=LPMAUYN&UsingCodes=Y&CSVF=TN&Datefrom=01/Jan/2009&Dateto=now', {'Accept': 'text/csv'})
    rows = [r for r in _csv.reader(_io.StringIO(txt)) if len(r) >= 2 and r[1].strip().replace('.', '', 1).isdigit()]
    d = [dt.datetime.strptime(r[0].strip(), '%d %b %Y').date().replace(day=1).isoformat() for r in rows]
    GM['UK_M4'] = {'label': 'UK M4 (GBP millions, Bank of England)', 'd': d, 'v': [float(r[1]) for r in rows]}
    log('global UK_M4', len(rows), d[-1] if d else None)
except Exception as e: log('global UK_M4 failed', repr(e)[:160])
if GM:
    try:
        L = json.load(open('data/liquidity.json')); L['s'].update(GM); json.dump(L, open('data/liquidity.json', 'w'), separators=(',', ':'))
        log('added', len(GM), 'central-bank money series to liquidity.json')
    except Exception as e: log('could not add global money', repr(e)[:120])
with open('data/macro-log.txt', 'w') as f: f.write(dt.datetime.now(UTC).isoformat() + '\n' + '\n'.join(LOG) + '\n')
