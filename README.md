# Keys and Bones

Bitcoin-only website for keysandbones.com. Plain HTML, CSS and JavaScript on GitHub Pages: no server, no tracking cookies, no API keys in the browser. A daily GitHub Actions job refreshes the data files.

## Generated pages (rebuilt by the daily job)
- `charts/<id>/`: a static page per chart with today's values, a year-end table and its own preview image (`scripts/build_chart_pages.js`, images by `scripts/make_chart_og.py`). Old `charts.html?c=<id>` links redirect here.
- `indicators.html`: indicator report cards from `scripts/grade_indicators.js` → `data/indicator-grades.json`
- `calls/` and `calls/<caller>/`: prediction track records from `scripts/grade_calls.js` → `scripts/build_pundits.py`; badges in `badges/`
- `weekly/`, `weekly/<sunday>/`, `weekly/feed.xml`: "This week in bitcoin" from `scripts/weekly_facts.js` → `scripts/build_weekly.py`. One issue per week, written the first run after each Sunday close. `scripts/check_stale.py` fails the daily run if the homepage still links to the previous issue on Monday (UTC).
- `originals.html` and the Keys and Bones Originals charts (`cycle-gauge`, `cycle-gauge-parts`, `paycheck-multiple`, `work-hours`, `optimism-gap`): computed by `scripts/originals.js` → `data/originals.json` (daily series) and `data/originals-latest.json` (today's readings). E-4 pay history lives in that script; add each year's raise every January.
- Chart headlines, big numbers, callouts and image sources: `js/chart-read.js`, one rule per chart, always worked out from the chart’s own data. A new chart needs a line in `H` there, or it shows no headline. Used in the browser and by `scripts/build_chart_pages.js`.
- Signal alerts: `scripts/alerts.js` (called by `grade_indicators.js`) writes `data/alerts.json` and the feed `data/alerts.xml`. `live` is append-only and the rules were fixed on 2026-12-27. `scripts/send_alerts.py` posts new alerts to Telegram once the repository secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHANNEL` (like `@name`) exist.
- Second panel under a chart: a chart definition can return `below` (see `linkBelow` in `js/chart-defs.js`, drawn by `linkPanel` in `js/charts-page.js`). The DXY chart uses it for its rolling correlation with bitcoin: weekly moves over 63, 126 or 250 trading days. The `chance` values are the 95% range from shuffled DXY and bitcoin history; work them out again for any other series. Zoom and range stay in step through `spec.onZoom`.
- Track records for the in-house charts: `scripts/track_record.js` (called by `build_chart_pages.js`) writes `data/track-record.json`. The rules and labels were fixed on 2026-12-27; do not retune them to improve a label.
- Pages added 2026-12-31 share `js/features.js` (`BWF`: line chart, canvas, animation helpers) and `css/features.css` on top of `growing.css`. Their data comes from `scripts/build_features.py`, which `build_pages.py` calls:
  - `2026-in-bitcoin.html` → `data/year-2026.json`, frozen after January 5, 2027. The "What people looked up" section appears once `scripts/update_wiki.py` (daily job) has written `data/wiki.json`.
  - `bottom-checklist.html` → `data/bottom.json`. The six gate rules were fixed on 2026-12-31; do not retune them.
  - `supply-clock.html` → `data/supply-clock.json`. `analyst-desk.html` → `data/desk.json` (its simulator reads `btc-daily.json` in the browser).
  - `guess-the-key.html` derives a real address in the browser (`BWKeyTest(1n)` must return bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4) and looks up its balance on mempool.space.
  - `bank-penalties.html` and `kings-of-money.html` are hand-kept: figures sit at the top of `js/penalties.js` and `js/kings.js`.
- Also added 2026-12-31, on the same base:
  - `is-bitcoin-bad-for-the-planet.html`: energy mix is hand-kept at the top of `js/planet.js` (Cambridge survey; update with the page text when a new one is published); network use from `data/planet.json`.
  - `but-what-about.html`: answers live in the page; live figures from `data/objections.json`. `who-bitcoin-helps.html`: stories live in the page (`data-at` places the dot).
  - `satoshi-fingerprint.html`: `data/early-blocks.json`, collected once by `.github/workflows/early-blocks.yml` (`scripts/early_blocks.py`). These blocks never change, so it doesn't need to run again.
  - `dca-race.html`: `data/dca-race.json`, weekly closes. `slideshow.html`: plays charts from the library; `?set=start|fav|desk|<section>&s=<seconds>&play=1`. Favorites are in localStorage `bw-fav-charts`, set by the star on chart pages.
  - Node Count chart: `scripts/update_nodes.py` (daily job) → `data/nodes.json`. The feed keeps a limited window; our file keeps everything it has seen.
- Extra panels under a chart: a chart definition can return `panels: () => [...]` (built by the `...Panel` functions in `js/chart-defs.js`, drawn by `infoPanels` in `js/charts-page.js`). Used by Cycle Gauge, Bollinger Bands, Fed Balance Sheet (ribbon and golden cross), Fed Net Liquidity, Monthly RSI and BTC vs S&P 500 RSI.
- `bitcoin-defense.html`: the scorecard “What he asked for in 2023” is hand-kept in `pages/bitcoin-defense.html`; recheck it when the reserve or mining bills move. `js/defense-math.js` runs the gain-against-cost sliders.
- Zoom and image saving live in `js/chart-engine.js`, so every chart drawn with `BWChart` has them.
- `growing-up.html`: shrinking crashes, peaks and volatility. `scripts/build_growing.py` (called by `build_pages.py`) writes `data/growing.json`; the page changes its own wording if the pattern breaks.
- `what-happened-next.html`: past days that match today and what followed. `scripts/build_next.py` (called by `build_pages.py`) writes `data/next.json` and the headline odds; `js/next.js` does the matching in the browser.
- Confirmed Top and Confirmed Bottom (`gauge-conf-*` on the report cards): built in `scripts/originals.js` (`confTop`, `confBottom`, `gauge3`), graded in `grade_indicators.js`. Signals before 2026-12-27 are a backtest. Do not retune the rules; the live record starts there.
- `regime.html`: regime map, trap detector, funding test and the in-browser strategy and DCA testers, from `scripts/regime.js` → `data/regime.json` and `data/regime-latest.json`.
- Funding rates and open interest come from a separate daily workflow (`.github/workflows/derivs.yml`, 01:37 UTC) running `scripts/update_derivs.py` → `data/derivs.json`. Live sources: Kraken Futures, OKX, Hyperliquid (BitMEX, Deribit and Binance block U.S. servers). 2020–2023 base: `data/funding-seed.json` from an open MIT-licensed dataset.
- `money.html` (Money vs bitcoin) and the Macro charts global M2, net liquidity, stablecoin supply, real yield, financial conditions and bitcoin as a share of M2: `scripts/money.js` → `data/money.json`. Inputs in `data/liquidity.json`, written by `update_macro.py` from FRED, the ECB, the Bank of Japan, the Bank of England and DefiLlama.
- `energy.html` (Energy and the cost to mine) and the Mining charts cost to mine, Production Cost Multiple, shutdown prices, network power and energy per bitcoin: `scripts/energy.js` → `data/energy.json`, `energy-page.json`, `energy-latest.json`. Built from difficulty, fees and price already collected, plus the Antminer list `FRONT` in the script (add each new generation with its shipping month).
- `history.html` (Bitcoin history, block by block): events live in `js/history-data.js` as `[date, exact height or null, category, title, story]`; add new ones there in date order.
- `bitcoin-obituaries.html` (Bitcoin obituaries): entries live in `js/obituaries-data.js`. A weekly scheduled Claude task adds new ones and fills in past years; its rules and progress are in `scripts/OBITUARIES.md`. Check edits with `node scripts/check_obituaries.js`.
- `treasuries.html` (Bitcoin treasury companies): hand-maintained figures in `data/treasuries-src.json` (holdings, shares, debt, preferred, cash, with as-of dates and sources); `scripts/update_treasuries.py` adds daily Yahoo prices and computes mNAV etc. into `data/treasuries.json`. Update the source file when companies publish new numbers.
- `valuation.html` (What is bitcoin worth?): `scripts/valuation.js` → `data/valuation.json` (realized price, network-value fit, velocity, gold share, miner margins, treasury mNAV); `scripts/update_options.py` → `data/options.json` (OKX implied volatility). Calculators run in the browser.
- Footer: `FT_PICKS` in `scripts/build_pages.py` holds five picks per section, so every column is six lines; everything else is reached from the section pages (`research.html`, `tools.html`, `guides.html`, `service-members.html`). A new Learn page needs a card on `guides.html`.
- `exchanges.html` (Where to buy bitcoin): everything comes from `data/exchanges.json`, edited by hand. `one`/`auto` are [amount up to, fee %, markup %] steps; `r` holds other prices by country; `y`/`nl`/`c` list places that are open / closed / unconfirmed (`EEA`, `US-NY`), and `d` is the answer everywhere else. After checking each fee link, update the numbers and `checked`. `reminders.yml` opens an issue on the 1st of each month.
- `news.html` (Bitcoin news): `scripts/update_news.py` runs hourly (`.github/workflows/news.yml`), reads the feeds of Bitcoin Magazine, Cointelegraph, The Block and Bitcoin Optech, keeps bitcoin-only headlines and writes `data/news.json`. The filter, topic and duplicate rules are at the top of the script; `--test` checks them and `-v` lists what was left out. Only headline, link, time and outlet are stored, never article text or photos. `js/news.js` draws the artwork and gets prices since from Coinbase in the browser.
- `market.html` (Live market): `js/market.js` reads Coinbase (candles, trades, order book) and Kraken (order book, trades) in the browser; nothing is stored. The expected range and touch odds are in `js/range-model.js` with frozen coefficients in `data/market-model.json` (backtest included). `scripts/market_live.js` grades every range since 2026-12-31 into `data/market-live.json` each day. Do not retune the model; the live record depends on it. If a better version is built, start a new record.
- `battle.html` (Battle of the Blocks): the live order book in 3D. `js/battle.js` reads Coinbase (`matches`, `ticker`, and `level2_batch` on its own socket), Kraken (`book` and `trade`; the walls add both books and either alone is enough), Kraken Futures and OKX (liquidations) and mempool.space blocks (via `js/live.js`) in the browser; nothing is stored. Drawn with three.js r160 in `js/vendor/`. The price step and the bitcoin per block are chosen at the start of each round: the bitcoin per block from the live book, the step from the last 24 hours of one-minute candles (a goal the price tends to reach in about ten minutes). The same candles are replayed into the 24-hour score. Walls (4x the usual size and $300K+) are judged smashed or pulled by comparing book changes with trades from the same two exchanges; see `judge()`. A visitor's calls save in the browser (`bw-battle`). `flat2` is the 2D view, used when WebGL is missing.
  - **Blocks look** (`js/battle-look.js`, also on the homepage): `battle.js` loads it whenever the 3D view runs and hands over its scene; it only adds the mining hall, metal blocks, floor reflection, effects and color grading, each a switch in `fx`. It times real frames and drops the costly parts on slow devices (`TIERS`, remembered per visit as `bw-battle-look`); the last tier is the plain scene, which is also what shows if the file doesn't load. "Lights down" is saved as `bw-battle-dim`. Phones on the homepage use the 2D battle and never download it.
  - **Battlefields** (`battle.html#army`, `#navy`, `#marines`, `#air`, `#space`, `#coast`; `#jets` still opens `#air`): the same live battle drawn for each service branch. `setField()` in `js/battle.js` loads each one the first time it's picked; the choice is saved in the browser (`bw-battle-view`). `html[data-jets]` holds the view's name: `v-j` elements show on every battlefield, `v-a` only on the Air Force's, `v-f` only on the other five.
  - **Army, Navy, Marines, Space Force and Coast Guard**: `js/battle-forces.js` (what each side fields, movement and drawing; `S` sets the mix per side, `KIND` each unit's speed, station depth and `tier`, the trade size that takes it out), `js/battle-models.js` (every vehicle, in code), `js/battle-cine.js` (materials, sky lighting, haze, bloom, grading) and `js/battle-branches.js` (the words). Ships hold station (`keep()`, `station()`). On the Marines' field the waterline follows the price (`tide()`). Satellites follow Kepler orbits (`ride()`): periods are true to each other, distances are squeezed. Earth images in `assets/earth/` are from NASA. `pace()` steps quality down on slow devices.
  - **How they fight**: trades go into `queue` and `volley()` lets one unit per side fire at a time (`PACE`), biggest first; small ones are dropped when it's busy. In `battle-forces.js`, `POST` holds each branch's formation, `post()` finds a clear place in it and `ground()` moves and digs in land units. In `battle-jets.js`, `FOUR` is the flight's shape and `lead()` flies each flight's oval.
  - **Time of day and weather** (`js/battle-sky.js`): `BWSky.light()` follows the visitor's clock (`bw-battle-time` saves a manual pick). `BWSky.read()` turns one-minute Coinbase candles into clear, fog, rain or storm; the thresholds are repeated in `pages/battle.html` and `js/battle-branches.js`. `forecast()` in `js/battle.js` refreshes it once a minute while a battlefield is on.
  - **Supporting cast** (`js/battle-extras.js`): drones, medevac, submarines and night lights; the tankers are in `battle-jets.js`. None of them are units, so they can't be hit or counted.
  - **Air Force: Blue vs Red** (`battle.html#air`): an air battle by `js/battle-jets.js`. `battle.js` still owns the feeds, rounds, walls and calls; the jets file only draws. What a missile, block and patrol jet stand for is set by `SHOT`, `KILL`, `BLOCK` and `PATROL` at the top of that file and repeated in the legend in `pages/battle.html`. Elements with `v-j` show only in this view, `v-b` only in the Blocks view. The homepage battle doesn't use it. All models, textures and terrain are drawn in code. `avoid()` and `spread()` keep jets apart (`CLEAR`, `NEAR`): recheck "Follow a jet" after changing speeds, heights or jet counts. Phones get fewer trees, smoke puffs and terrain points (`lite`). The look is a set of switches in `fx` (lighting, reflections, textures, grading, particles, scenery, night), applied by `light()` and drawn by `render()`. `pace()` times real frames and steps down through `TIERS` on slow devices; the last tier is the plain look. The Time button is shared by every battlefield (`js/battle.js`).
- `bitcoin-defense.html` animations: `js/defense.js` runs the page (slider, numbers, attacks, buttons) and draws a plain version; `js/defense-look.js` then loads and dresses it: modeled base, vehicles and hangar, lighting, effects and grading for the two 3D scenes, and rendered blocks, ships and missiles for the 2D ones. Models are built in code in `MOD`. It times real frames and drops the costly parts on slow devices (`TIERS`, per visit as `bw-defense-look` and `bw-defense-look2`); the last tier, or the file failing to load, leaves the plain version. The Night button is saved as `bw-defense-night`.
- Homepage "The market right now" (`js/home-live.js`, `css/home-live.css`): a small Battle of the Blocks beside the current hour's expected range. It reuses `js/battle.js` (the stage has `data-mini`; parts the homepage leaves out get stand-ins) and `js/range-model.js` (`BWRangeModel`, so it can share a page with the `BWRange` picker). Nothing loads until the section is near the screen; at 760px and under it skips three.js and Coinbase's full order book and draws the 2D view. A pick made here carries to `battle.html` through `sessionStorage` (`bw-battle-round`).
- `boredom-meter.html` and `quiet-markets.html`: `scripts/boredom.js` (called by `grade_indicators.js`) → `data/boredom.json`. Four ranks over the past 365 days, averaged. The Buy the Quiet rules were fixed on 2026-12-28; do not retune them. The backtest through 2026-12-27 is frozen in `data/boredom-backtest.json`, and its numbers are written into both page fragments. The signal is labelled a weak grade experiment and is kept out of the report cards, Signal Consensus and alerts.
- `data/search.json`: the site search index (`scripts/build_search.py`)
- Recession risk and short-term bubble risk: `scripts/risk.js` → `data/risk.json` (daily series) and `data/risk-latest.json` (today's readings). Recession risk averages up to eight 0–100 scores (yield curve, Fed cuts, NFCI, VIX, Nasdaq drawdown, real yield, Sahm rule from `UNRATE`, jobless claims from `ICSA`), each used only from its publication date. Bubble risk is price vs its 140-day average, ranked against the previous four years (top 10% frothy, bottom 10% washed out). Shown on `money.html#recession` and `regime.html#bubble` by `js/risk-ui.js`, as the `recession-risk` and `bubble-risk` charts, and as the Money vs bitcoin reading in the Research menu.
- `exit-plan.html` (Exit plan tester, `js/exit-plan.js`): sells part of a stack when the Cycle Gauge first reaches each chosen level, in four fixed cycles (bear low to bear low). Reads `data/regime.json`. Plans save in the browser (`bw-exit-plan`).
- The DCA tester on `regime.html#dca` takes a multiplier per Cycle Gauge zone (very cold under 15, cold, neutral, warm, hot 85+), weekly or monthly, with presets; settings save in the browser (`bw-dca`).
- Formula mode in the Chart builder (`js/formula.js`, `builder.html#fml`): a small expression parser over named series (`VARS`) and functions (`FNS`); data files load only when a formula uses them. Formulas save in the browser (`bw-formulas`) and share as `#f=` links.
- `status.html` reads `data/health.json`; the footer shows the same freshness line on every page.

Build order (what the workflow runs): `grade_calls.js`, `originals.js`, `regime.js`, `money.js`, `energy.js`, `risk.js`, `grade_indicators.js`, `weekly_facts.js`, `build_weekly.py`, `build_pundits.py`, `build_today.py`, `build_pages.py`, `build_chart_pages.js`, `make_chart_og.py`, `build_chart_pages.js`, `build_search.py`.

New calls submitted through the "Submit a call" form arrive as GitHub issues labeled **new call**. Add the good ones to `js/calls-data.js`.

## Live pages and widgets (December 2026)
- `js/feeds.js` (`BWFeed`) is the shared data layer: Coinbase candles, mempool.space, reconnecting sockets, number formats. `css/daily.css` styles everything below.
- `bitcoin-price.html` (`js/price.js`), `whale-watch.html` (`js/whales.js`, `css/whales.css`; newest blocks live from mempool.space, the past week from `data/whales.json`, which `scripts/update_whales.py` fills hourly through `whales.yml`; coin age is the age of the largest input), `liquidations.html` (`js/liq.js`, Kraken Futures and OKX sockets, a day kept in the visitor's browser; the calculator tests daily highs and lows).
- `where-do-you-rank.html`: counts in `js/rank-data.js`, from ChainQuery's Sunday report. Refresh monthly.
- The flag (skull and crossed keys): `js/flag.js` draws it on `why-bitcoin-only.html` (planted in the block field by `js/slogans.js`) and `404.html`; `about.html` (`css/about.css`) explains it and the name; a one-colour emblem sits in `pages/custody.html`. The site logo carries the same skull, so it shows in the header everywhere. The two printable briefs use the name in words only (`.br-name`): keep the skull and the flag off those, and the waving flag off every Service Members page.
- `one-piece-and-bitcoin.html` (`js/voyage.js`, `css/voyage.css`, scoped to `.vy`): the parallels and their grades are `P` at the top of the script. Keep all art original: no characters, straw hat or official logos. `assets/og-voyage.png` is a picture of the page’s own hero, not made by `make_og.py`.
- `bitcoin-defense.html` (`js/defense.js`, `css/defense.css`, scoped to `.df`): our take on *Softwar*. Hand-kept: network power (`NET`, December 30, 2026), ship and dam figures (`F`) and mining shares by country (`OB`, Hashrate Index, Q4 2026) sit at the top of their sections in the script; the grades and critics are in `pages/bitcoin-defense.html`.
- `quantum.html` (`js/quantum.js`, `css/quantum.css`): hand-kept in `js/quantum-data.js`. The first two `props` are the rival designs shown large, `sig` holds bytes per signature; update `asof`, step states and proposals with a source each time. Exposure figures are CC BY 4.0 from bitcoinyears.com.
- "Why did bitcoin move today?" (`js/move.js`) fills any `[data-bw-move]`, using hourly Coinbase prices and `data/news.json`.
- `embeds.html` builds iframe code for `embed.html` (charts; `t=light|auto`) and `widget.html` (`w=price|gauge|halving|fees`). `js/chart-list.js` is written by `build_pages.py`.
- FAQs live in `pages/faq.json`; `build_pages.py` adds them to the page and to its structured data.

## Pages
- Hand-written: `index.html` (home), `charts.html`, `service-members.html`
- Built from `pages/*.html` fragments by `python scripts/build_pages.py`: every other top-level page (research, tools, valuation, energy, money, treasuries, originals, regime, indicators, scorecard, sats-index, hodl, blocks, history, satoshi, learn, glossary, custody, scams, fees, sdp, tsp-vs-bitcoin, career, family-kit, pcs, about, legal, sources, status)

`build_pages.py` also re-syncs the shared nav and footer into the three hand-written pages and regenerates `sitemap.xml`. To add a page: write `pages/<name>.html` (a `key: value` header, `---`, then the body) and run the script.

### Site layout: six sections
The menu has seven entries: **Today** (home), **Research**, **Tools**, **Charts**, **News**, **Learn** and **Service Members**. Dropdown contents live in `MENU` in `build_pages.py`; `SEC` says which section each page belongs to (menu highlight and breadcrumb), and `STACK` sets which groups share a dropdown column.

**Adding a page:** put it in `MENU` and `SEC`, and add a card to that section's own page (`pages/research.html`, `pages/tools.html`, `pages/guides.html` or `service-members.html`). The footer only shows a few picks per section (`FT_PICKS`) and sends people to those section pages for the rest, so `check_directory()` stops the build if a page is missing from the menu or from its section page. Add search words people might use for it to `ALIAS` in `build_search.py`.

- **Hubs:** `research.html` (every study grouped by the question it answers) and `tools.html`. The military hub is `service-members.html`; the learn hub is `guides.html`.
- **Tools that used to live on the homepage** now have their own pages: `sats-index.html`, `hodl.html`, `scorecard.html`, `blocks.html`. Old links like `/#hodl` redirect from the homepage.
- **Today's readings:** `scripts/build_today.py` gathers the headline numbers from the other data files into `data/today.json`. That one file feeds the homepage verdict and readings (written into `index.html` at build time between `<!--today:…-->` markers), the live numbers in the Research menu, the ticker's Cycle Gauge and Regime cells, the research hub cards and every Quick take. Change verdict wording there.
- **Depth tabs:** a page fragment with `depth: <key>` in its header gets the Quick take / Full analysis / Data and method tabs (`js/depth.js`, `css/depth.css`). The full page is always in the document; without JavaScript it shows as before. The Data tab takes the page's own method section (`id="method"`, or the heading that starts "How it…", "How the…", "How we…" or "What this can…") and adds the download list from `FILES` in `depth.js`. Links to an anchor inside the full analysis open that tab.
- **Seasonality for traders** (`seasonality.html`): `scripts/seasonality.py` turns the daily closes into month and quarter returns, labels each year by its place in the halving cycle (halving year, year after, bear year, recovery year) and writes `data/seasonality.json`. `js/seasonality.js` renders it on the page and, in a shorter form, under the Monthly and Quarterly Returns charts (`SEASON` in `build_chart_pages.js`; blocks marked `ckeep` survive the chart page's redraw). A month is a long window when it rose in at least three of four years with a median gain of 5% or more, and a short window for the mirror case. The same script writes `data/seasonality-weekly.json` (each month since 2015 split into four calendar weeks by cycle year, day-of-week averages, and a chance check), drawn by `js/seasonality-weekly.js` in the "week by week" section.
- **Keys and Bones Originals, version 2 of the Cycle Gauge and five new indicators** (`scripts/originals.js` unless noted):
  - *Cycle Gauge v2*: six parts (valuation, trend, miners, sentiment, leverage, liquidity), each ranked within the last four years; `gauge1`/`parts1` keep version 1 for the chart and the report cards (`gauge1-hot`, `gauge1-cold`). Thresholds 80/20 are unchanged from version 1.
  - *Signal Consensus*: written by `grade_indicators.js` to `data/consensus.json` (share of grade-weighted signals firing each day).
  - *Cycle Rhyme Score*: computed in the chart definitions (`rhyme()` in `chart-defs.js`); today's scores go into `originals-latest.json`.
  - *Miner Stress Index* and *Leverage Heat*: in `originals.json` (`stress`, `heat`).
  - *Treasury Froth*: `scripts/update_froth.py` builds Strategy's enterprise-value mNAV from Yahoo prices, SEC XBRL share counts, debt, preferred and cash, and the bitcoin totals parsed from its 8-K filings (new filings are read each day; `HELD_FILINGS` covers quarter ends and 2020). It also records the five-company combined mNAV daily; the chart shows that line once it has 14 readings. Raw inputs are cached in `data/froth-src.json`.
- **Time ranges:** every dated chart uses the shared picker `BWRange` in `js/site.js` (1M, 3M, 6M, 1Y, 4Y, All, since a year, since a date). `BWRange.mount(el, {first, last, value, onChange})` draws it; `BWRange.from(key, first, last)` turns a choice into a start time; `BWRange.ticks(t0, t1, small)` gives day, month or year axis labels for short spans. Charts counted in days from an event (halving, cycle high) and calculators with their own start control don't use it.
- **New on Keys and Bones** (homepage, `#hmNew` in `index.html`): hand-kept cards, four shown a day. Put new pages first, keep a multiple of four, and leave service-member pages off the homepage.
- **Homepage paths:** the "What brings you here?" picker is plain HTML in `index.html`; it remembers the visitor's pick in their browser.

## Main files
- `css/site.css` (shared), `css/page.css` (guide pages and calculators), plus one CSS file per big component
- `js/live.js` live price (Coinbase) and blocks/fees (mempool.space); `js/ticker.js` header ticker
- Components: `paycalc.js` + `pay-data.js` (pay calculator), `deploy-plan.js`, `sats-index.js`, `hodl-sim.js` (includes the share-image card), `calls.js` + `calls-data.js` (scorecard), `tsp-btc.js`, `sdp.js`, `fees.js`, `charts-page.js` + `chart-defs.js`
- Heavy data loads only when its section scrolls near the screen.

## Daily data job (`.github/workflows/update-data.yml`, 00:17 UTC)
1. `update_data.py` BTC daily prices · `update_onchain.py` on-chain metrics · `update_macro.py` FRED series (needs the `FRED_API_KEY` secret) and the slim `everyday.json` · `update_prices.py` gold and Big Mac · `update_tsp.py` TSP share prices · `update_gold.py` daily gold (Yahoo Finance GC=F, freegoldapi.com and monthly World Bank as fallbacks)
2. `make_snapshot.py` redraws `assets/sats-weekly.png` on Mondays
3. `check_stale.py` checks the newest data point in every feed and writes `data/health.json`. If anything stopped updating, the run fails (GitHub emails you) and an issue titled "Data feed stopped updating" opens. It closes itself when feeds recover.

## Upkeep reminders (`.github/workflows/reminders.yml`)
Opens a GitHub issue with a checklist:
- **January 3:** new basic pay, BAS, BAH, COLA, tax brackets and limits
- **Every other month:** add new prediction calls to `js/calls-data.js`

Run either one by hand from the Actions tab ("Run workflow").

## Yearly pay data
- `js/pay-data.js`: basic pay, BAS, tax brackets, state rules, CONUS COLA
- `data/bah-YYYY.json`: DTMO blocks automated downloads, so get "BAH rates for all locations, all pay grades (ASCII)" in a browser from https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/ and run `python scripts/build_bah.py BAH-ASCII-YYYY.zip YYYY`

## Cache busting
CSS and JS links end in `?v=<version>` (currently `p111`; `V` in `build_pages.py`, which also rewrites the version in the three hand-written pages). Bump it whenever a .css or .js file changes so visitors get the new file.

## Images
`python scripts/make_og.py` makes the 1200×630 social preview images in `assets/`. Fonts for the Actions-drawn images live in `scripts/fonts/` (SIL Open Font License).

## Phone version

Phones get their own layer on top of the desktop site, so phone changes never touch the desktop look.

- `css/mobile.css` is linked with `media="(max-width: 760px)"`. Desktop browsers never apply it.
- `js/mobile.js` loads on every page but only runs when that same media query matches. It adds the folding ticker, footer sections, "Show all" on long chart lists, the HODL game dock and the pay calculator's result pill.
- `scripts/mobile_layer.py` adds both files to every built page. It runs last in the daily workflow; run it after any local rebuild.

Make phone-only edits in those two files. Leave the other stylesheets for the desktop design.

## Data added in December 2026

- `scripts/update_etfs.py` → `data/etfs.json`: US spot ETF holdings from SEC share counts, with bitcoin per share from price ratios calibrated to each fund's reported NAV; quarterly flows, daily volume and the GBTC premium. Raw SEC values are cached in `data/etfs-src.json`.
- The chart on `bitcoin-price.html` (`js/price.js`, `css/price.css`) is drawn on a canvas, with the live dot, price tag, numbered hours and tooltip as HTML on top. `js/move.js` sends the biggest hours in a `bw:moves` event so the chart can number them.
- `scripts/build_wallets.py` → `pages/hardware-wallets.html` and `pages/desktop-wallets.html`. Scores, prices, versions and owner advice live in this script: edit there, change `CHECKED`, run it, then `build_pages.py`.
- `scripts/update_places.py` → `data/places-map.json` (dots) and `data/places.json` (details) for `spend.html`: every spendable place on BTC Map (OpenStreetMap data, ODbL, credit required), without ATMs and exchanges. The daily job calls it, but it only refreshes once a week to keep the repo small. `data/cities.json` (GeoNames) and `data/map-shapes.json` are static. The company cards and the "Off the list" section in `pages/spend.html` are checked by hand: last on 2026-12-30, recheck every few months and change the date on the page.
- `scripts/update_fx.py` → `data/fx.json` and `data/fx-latest.json`: exchange rates for the currency picker (ticker and chart pages).
- `scripts/update_derivs.py` now also records the Deribit futures basis and options open interest, and OKX's open-interest and put/call history.
- `scripts/update_onchain.py` adds exchange balances, exchange flows and addresses with a balance on top of `data/onchain-seed.json` (Coin Metrics' public files, through May 2026).
- `data/ownership.json` is hand-kept: review the government, company, Satoshi and lost-coin figures and their dates now and then.
- `scripts/build_pine.js` writes the TradingView scripts in `tradingview/`; `scripts/build_data_docs.py` writes `data/catalog.json` and `llms.txt`.
- New pages: `etfs.html`, `who-owns.html`, `builder.html`, `stack.html`, `data.html`, `tradingview.html`.

## Motion

The last block of `js/site.js` (styles at the end of `css/site.css`, classes prefixed `mo-`) adds: a drifting field of orange blocks behind the homepage hero that moves away from the cursor, magnetic hero buttons, scroll reveal (selector list `RV`), count-up numbers (`CT`, waits for numbers filled in by other scripts and stops if a live value changes mid-count), a left-to-right sweep the first time each chart appears (`.bwc-plot`, `.hc-plot`), a cursor glow on hub, reading and menu cards (`GL`) and a tilt on the homepage "What brings you here?" cards. Nothing runs when the device asks for reduced motion; the glow, tilt, magnetic buttons and cursor push only run with a mouse. Elements already on screen at load are never hidden.


Motion, part 2 (end of `js/site.js` and `css/site.css` unless noted):
- Page transitions: `@view-transition {navigation: auto}` cross-fades between pages; the header and ticker (`.topbar`) stay put. Browsers without support change pages as before.
- Rolling price: `BWRoll(el, text)` rolls each digit and flashes green or red on a move; the ticker price uses it.
- New-block moment: on each live `bw:block` after page load, the cube in the ticker's block item drops in and a "Block N mined" note shows for four seconds.
- Block strip (`js/blockstrip.js`): when a block is found every cube slides from its old place (the next block crosses the "now" line); mined cubes lift on hover.
- Halving flip clock (`js/halving.js`, styles in `css/tools2.css`): days, hours, minutes and seconds to the estimated halving on flip cards.
- Cycle Gauge dial (`js/originals.js`): the needle sweeps from 0 and the active zone glows the first time it is on screen.
- Chart previews: `scripts/build_chart_pages.js` writes `data/chart-previews.json` (each chart's main series, ~120 points, plus its latest value); hovering or focusing any link to `/charts/<id>/` shows a sparkline card. Mouse and keyboard only. Add `class="cp-skip"` to a link's container to turn it off there.
- Reading progress bar on pages with more than about 6,000 characters of `.prose`/`article` text.
- Shimmer: any element whose whole text is "Loading…" (or "Connecting…") shows grey shimmer lines until the page's script replaces it.
- "The story so far" scroll story on `history.html#story` (`js/story.js`, `css/story.css`), every caption priced from `data/btc-daily.json`.

## January 2027 design notes

- Live cards on Tools, Learn and Research come from `scripts/live_cards.py` (numbers and drawings, rebuilt daily by `build_pages.py`); `js/live-cards.js` keeps the price, block and fee ones live. A new page on a hub needs an entry in `FACES`.
- Light pages use the bone background (`--bg`, `--card`, `--bone` in `css/site.css`). Body text is never smaller than 12px. Orange text on light backgrounds uses `--orD`.
- The pay calculator lives on `military-pay.html`. On phones, `js/mobile.js` folds the service member guides and the history eras, and puts chart controls behind "Options".
- Chart pages that use our original indicators load only their own series from `data/originals/`.
- `cloudflare/job-timer-worker.js` starts the scheduled jobs on time (GitHub's timer runs them hours late).
