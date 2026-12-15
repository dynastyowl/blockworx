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
  'CES0500000003': 'Average hourly earnings, private workers', 'MEHOINUSA646N': 'Median household income (annual)'}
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
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'blockworx-data/1.1'}), timeout=60) as r:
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
  'MABMM301USM189S': 'Broad money, United States (OECD, USD)', 'MABMM301EZM189S': 'Broad money, euro area (OECD, EUR)',
  'MABMM301JPM189S': 'Broad money, Japan (OECD, JPY)', 'MABMM301GBM189S': 'Broad money, United Kingdom (OECD, GBP)',
  'MABMM301CNM189S': 'Broad money, China (OECD, CNY)',
  'DEXUSEU': 'USD per euro', 'DEXJPUS': 'Yen per USD', 'DEXUSUK': 'USD per pound', 'DEXCHUS': 'Yuan per USD'}
liq = {}
for sid, label in LIQ.items():
    if not KEY: break
    url = f'https://api.stlouisfed.org/fred/series/observations?series_id={sid}&api_key={KEY}&file_type=json&observation_start=2009-01-01'
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'blockworx-data/1.1'}), timeout=60) as r:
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
    with urllib.request.urlopen(urllib.request.Request('https://stablecoins.llama.fi/stablecoincharts/all', headers={'User-Agent': 'blockworx-data/1.1'}), timeout=60) as r:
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
