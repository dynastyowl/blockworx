# Blockworx

Bitcoin-only website for blockworx.org. Plain HTML, CSS and JavaScript: no build step, no server, no API keys.

## Files
- `index.html`: the page
- `css/site.css`: styles
- `js/data.js`: historical prices, sats index items, notable blocks, prediction calls, checklist (edit this to update content)
- `js/live.js`: live BTC price (Coinbase public WebSocket) and blocks/fees (mempool.space)
- `js/app.js`: all section logic
- `assets/`: logos, icons, social share image
- `_headers`: security and caching headers (Cloudflare Pages)

## Deploy on Cloudflare Pages (free)
1. Create a new GitHub repo (e.g. `blockworx`) and upload these files to it.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > pick the repo.
3. Build settings: Framework preset "None", build command empty, output directory `/`.
4. After the first deploy: Custom domains > add `blockworx.org` (and `www.blockworx.org`).
   If the domain is registered outside Cloudflare, follow the prompts to point its nameservers or CNAME at Cloudflare.

Every push to the main branch redeploys automatically.

## Updating content
- New prediction: add a row to `calls` in `js/data.js` with a source URL.
- New year of data: add the year to `yearAvg`, `itemYears` and each item, and add four quarter closes to `quarters`.

## Cache busting
CSS and JS links in the HTML end in `?v=<version>`. Bump that value on every change to a .css or .js file so visitors load the new file immediately instead of a cached copy.

## Military pay calculator data (update once a year)

- `js/pay-data.js`: basic pay tables, BAS, federal tax brackets, state rules and the CONUS COLA list. Update each January from DFAS, DoD, IRS and DTMO.
- `data/bah-YYYY.json`: built from DTMO's official BAH ASCII zip. DTMO blocks automated downloads, so download "BAH rates for all locations, all pay grades (ASCII)" in a browser from https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/ and run `python scripts/build_bah.py BAH-ASCII-YYYY.zip YYYY`.
