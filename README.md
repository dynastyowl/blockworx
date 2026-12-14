# Blockworx

Bitcoin-only website for blockworx.org. Plain HTML, CSS and JavaScript on GitHub Pages: no server, no tracking cookies, no API keys in the browser. A daily GitHub Actions job refreshes the data files.

## Pages
- Hand-written: `index.html` (home), `charts.html`, `service-members.html`
- Built from `pages/*.html` fragments by `python scripts/build_pages.py`: about, legal (disclaimer and privacy), sources, learn (Bitcoin 101), glossary, custody, scams, fees, sdp, tsp-vs-bitcoin

`build_pages.py` also re-syncs the shared nav and footer into the three hand-written pages and regenerates `sitemap.xml`. To add a page: write `pages/<name>.html` (a `key: value` header, `---`, then the body) and run the script.

## Main files
- `css/site.css` (shared), `css/page.css` (guide pages and calculators), plus one CSS file per big component
- `js/live.js` live price (Coinbase) and blocks/fees (mempool.space); `js/ticker.js` header ticker
- Components: `paycalc.js` + `pay-data.js` (pay calculator), `deploy-plan.js`, `sats-index.js`, `hodl-sim.js` (includes the share-image card), `calls.js` + `calls-data.js` (scorecard), `tsp-btc.js`, `sdp.js`, `fees.js`, `charts-page.js` + `chart-defs.js`
- Heavy data loads only when its section scrolls near the screen.

## Daily data job (`.github/workflows/update-data.yml`, 00:17 UTC)
1. `update_data.py` BTC daily prices · `update_onchain.py` on-chain metrics · `update_macro.py` FRED series (needs the `FRED_API_KEY` secret) and the slim `everyday.json` · `update_prices.py` gold and Big Mac · `update_tsp.py` TSP share prices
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
CSS and JS links end in `?v=<version>` (currently `p3`; `V` in `build_pages.py`). Bump it whenever a .css or .js file changes so visitors get the new file.

## Images
`python scripts/make_og.py` makes the 1200×630 social preview images in `assets/`. Fonts for the Actions-drawn images live in `scripts/fonts/` (SIL Open Font License).
