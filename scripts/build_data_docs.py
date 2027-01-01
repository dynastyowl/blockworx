"""Open data: data/catalog.json (every public data file, what it holds, its size, newest date and source license)
and llms.txt (a plain-text map of the site for AI tools). Run after the other builders:
python scripts/build_data_docs.py"""
import json, os, re
from datetime import datetime, timezone

# file: (title, what it holds, source and terms)
OWN = 'Keys and Bones. Free to use with a link to keysandbones.com.'
CM = 'Built on Coin Metrics community data (CC BY-NC 4.0: non-commercial use, with attribution).'
FILES = {
    'btc-daily.json': ('Bitcoin daily price', 'Daily close, high and low in USD since July 17, 2010. Arrays start at "start", one value per day.', 'Bitstamp, Coinbase. ' + OWN),
    'last.json': ('Latest close', 'Newest daily close, its date, and the block height at the end of the last full day.', OWN),
    'today.json': ('Today’s readings', 'The homepage verdict, readings, quick takes and menu numbers.', OWN),
    'originals.json': ('Keys and Bones originals, history', 'Cycle Gauge (and its six parts), Signal Consensus, Cycle Rhyme Score, Miner Stress, Leverage Heat and more, one value per day.', OWN),
    'originals-latest.json': ('Keys and Bones originals, today', 'Today’s value of every original indicator.', OWN),
    'indicator-grades.json': ('Indicator report cards', 'Every graded top and bottom signal, the dates it fired, whether each was right, and the grade.', OWN),
    'boredom.json': ('Boredom Meter', 'Daily market quietness score from 0 (wild) to 100 (bored) since July 2012, with price, daily range and today’s readings.', CM),
    'boredom-backtest.json': ('Boredom Meter backtest', 'Frozen test through December 27, 2026: what followed each zone, and every Buy the Quiet signal.', CM),
    'consensus.json': ('Signal Consensus', 'How many graded signals agree, by day.', OWN),
    'regime.json': ('Market regime', 'Daily regime (accumulation, uptrend, distribution, downtrend) and the inputs behind it.', OWN),
    'seasonality.json': ('Seasonality', 'Returns by month and quarter, split by year of the halving cycle.', OWN),
    'seasonality-weekly.json': ('Seasonality by week', 'Every month since 2015 split into four calendar weeks, by cycle year, with day-of-week averages.', OWN),
    'etfs.json': ('US spot ETFs', 'Holdings per fund at each SEC share count, quarterly totals, daily trading volume, GBTC premium history, and (kept separate) leveraged and inverse funds’ closes and volume.', 'SEC EDGAR, Yahoo Finance. ' + OWN),
    'derivs.json': ('Derivatives', 'Daily funding rate since 2016, open interest, futures basis, options open interest and put/call history.', 'BitMEX, Deribit, OKX, Kraken, Hyperliquid public APIs. ' + OWN),
    'onchain.json': ('On-chain metrics', 'Market cap, MVRV, supply, hashrate, blocks, transactions, addresses, fees, exchange balances and flows, daily.', CM + ' Blockchain.com for some series.'),
    'valuation.json': ('Valuation models', 'Inputs and outputs of the ten valuation models.', OWN),
    'energy.json': ('Energy and cost to mine', 'Electricity cost to mine one bitcoin at 3, 5 and 7 cents, miner efficiency, network power.', OWN),
    'macro.json': ('Macro series', 'CPI, M1, M2, Fed balance sheet, rates, VIX, dollar index, prices of everyday goods.', 'FRED (St. Louis Fed). Public domain US government data where applicable.'),
    'liquidity.json': ('Liquidity', 'Global M2, Fed net liquidity, stablecoin supply, real yields, financial conditions.', 'FRED, ECB, BoJ, BoE, DefiLlama. ' + OWN),
    'money.json': ('Money vs bitcoin', 'The tested relationships between money measures and bitcoin.', OWN),
    'treasuries.json': ('Treasury companies', 'Bitcoin held, shares, debt, preferred stock and cash for the tracked treasury companies.', 'Company filings. ' + OWN),
    'froth.json': ('Treasury Froth', 'Strategy’s mNAV since 2020 and the combined treasury premium.', 'SEC EDGAR, Yahoo Finance. ' + OWN),
    'ownership.json': ('Who owns bitcoin', 'Government holdings, public company total, Satoshi and lost-coin estimates, each with its source and date.', 'Sources listed in the file.'),
    'fx.json': ('Exchange rates, history', 'Units of EUR, GBP, JPY, CAD, CHF and AUD per US dollar, daily since 2010.', 'Yahoo Finance.'),
    'fx-latest.json': ('Exchange rates, today', 'Today’s rates per US dollar.', 'Yahoo Finance.'),
    'gold.json': ('Gold price', 'Daily gold price in USD per ounce.', 'Public gold price sources listed in the file.'),
    'fng.json': ('Fear & Greed Index', 'Daily Crypto Fear & Greed readings.', 'alternative.me (attribution required).'),
    'calls-graded.json': ('Prediction scorecard', 'Public bitcoin price calls with their targets, deadlines and results.', OWN),
    'chart-meta.json': ('Chart catalog', 'Every chart’s id, title, section and description.', OWN),
}


def newest(j):
    """Best guess at the newest date a file covers."""
    for k in ('updated', 'asof', 'asOf', 'date', 'end', 'reviewed', 'built'):
        if isinstance(j, dict) and isinstance(j.get(k), str) and re.match(r'\d{4}-\d{2}-\d{2}', j[k]): return j[k][:10]
    return None


cat = []
for f, (title, what, terms) in FILES.items():
    p = os.path.join('data', f)
    if not os.path.exists(p): continue
    try: j = json.load(open(p))
    except Exception: j = None
    cat.append({'file': f, 'url': f'https://keysandbones.com/data/{f}', 'title': title, 'holds': what, 'terms': terms,
                'kb': round(os.path.getsize(p) / 1024), 'newest': newest(j)})
json.dump({'built': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
           'note': 'Free JSON files behind every Keys and Bones chart and page. No key, CORS enabled, refreshed daily. Please cache: they change once a day.',
           'files': cat}, open('data/catalog.json', 'w'), indent=1)

# llms.txt: what the site is and where things are
meta = json.load(open('data/chart-meta.json'))['charts']
secs = {}
for cid, m in meta.items(): secs.setdefault(m['section'], []).append((cid, m))
lines = ['# Keys and Bones', '',
         '> Bitcoin-only research, charts and tools, free and without ads. Every indicator is graded against bitcoin’s real history, '
         'and the data behind each page is published as plain JSON.', '',
         '## Key pages',
         '- [Today](https://keysandbones.com/): where bitcoin stands today, Cycle Gauge, regime and readings',
         '- [Research](https://keysandbones.com/research.html): every study, grouped by question',
         '- [Indicator report cards](https://keysandbones.com/indicators.html): popular cycle indicators graded A to F against every cycle top and bottom',
         '- [Cycle Gauge and originals](https://keysandbones.com/originals.html): indicators built at Keys and Bones',
         '- [Valuation models](https://keysandbones.com/valuation.html), [Energy and cost to mine](https://keysandbones.com/energy.html), [Money vs bitcoin](https://keysandbones.com/money.html)',
         '- [US spot ETFs](https://keysandbones.com/etfs.html): holdings and flows from SEC filings',
         '- [Who owns bitcoin](https://keysandbones.com/who-owns.html): ETFs, companies, governments, exchanges, Satoshi, lost coins',
         '- [Treasury companies](https://keysandbones.com/treasuries.html), [Prediction scorecard](https://keysandbones.com/scorecard.html)',
         '- [Chart builder](https://keysandbones.com/builder.html), [Stack tracker](https://keysandbones.com/stack.html), [Tools](https://keysandbones.com/tools.html)',
         '- [Bitcoin for service members](https://keysandbones.com/service-members.html)',
         '- [Best places to buy bitcoin](https://keysandbones.com/exchanges.html): well-known exchanges ranked by real cost, filtered by US state or country',
         '- [Bitcoin news](https://keysandbones.com/news.html): bitcoin-only headlines, with the price when each story came out',
         '- [This week in bitcoin](https://keysandbones.com/weekly/): weekly summary written from the data',
         '', '## Open data',
         '- [Data catalog](https://keysandbones.com/data/catalog.json): every JSON file, what it holds, its terms',
         '- [Open data page](https://keysandbones.com/data.html): how to use the files',
         '', '## Charts']
for sec in sorted(secs):
    lines.append(f'### {sec}')
    for cid, m in sorted(secs[sec], key=lambda x: x[1]['title']):
        lines.append(f"- [{m['title']}](https://keysandbones.com/charts/{cid}/): {m.get('desc', '')}")
open('llms.txt', 'w').write('\n'.join(lines) + '\n')
print(f'catalog: {len(cat)} files; llms.txt: {sum(len(v) for v in secs.values())} charts')
