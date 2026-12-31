# Bitcoin obituaries: weekly run

The list in `js/obituaries-data.js` is our own. Every entry is found and checked by us.

## What counts
A named person or a publication says bitcoin is dead, dying, finished, doomed, has failed, will fail, or will go to zero or become worthless.
Not included: ordinary price-drop forecasts, "bitcoin is a bubble" with no claim that it ends, criticism of other coins only, anonymous posts, jokes, and articles that ask the question to say no.
One entry per statement. A repeat by the same person counts only if it is a new article, interview or speech, at most one a month per person.

## Sourcing
- Search the open web and news. Open the page itself and confirm the date, who said it, and the exact headline.
- Link to the original. If it can't be opened, link to a news report about it and name that outlet in the link label.
- Do not collect from other obituary archives (99bitcoins.com, bitcoindeaths.com, newhedge.io, bitcoinsdead.com) or copies of their lists. They reserve them.
- Never guess a date, quote or link. If something can't be confirmed, leave it out.
- Use the headline as written (`quoted` = 1), or our own description (`quoted` = 0). Write the note ourselves in one or two short sentences, dry and factual, with no long quotations. No insults, and nothing about a person's private life.

## Each week
1. Search for new statements since `BW_OBIT_CHECKED`.
2. Then fill in one past year from the list below, the first one not done.
3. Add entries in date order. Set `BW_OBIT_CHECKED` to today. Move the year to "done" when two different searches turn up nothing new for it.
4. `node scripts/check_obituaries.js`, then `python3 scripts/build_pages.py && python3 scripts/mobile_layer.py`.
5. Commit only `js/obituaries-data.js`, `bitcoin-obituaries.html` and this file (`git checkout -- .` the rest) and push to `main`. If the push is rejected, fetch, rebase and rebuild.

Every quarter, refresh `BW_OBIT_YEARS` from https://bitcoindeaths.com/bitcoin-obituaries-stats.json (CC BY 4.0, keep the credit on the page). It is the only thing taken from that site.

## The outside totals
Timothy's decision (2026-12-30): keep the "times declared dead" figure and the yearly chart from bitcoindeaths.com, with credit, until our own list fills up. When every past year below is done, tell him in the weekly report that the page is ready to switch to our own counts, and ask before changing it. Don't switch it unasked.

## Past years
Order: 2017, 2018, 2026, 2021, 2019, 2025, 2014, 2013, 2022, 2015, 2016, 2020, 2011, 2023, 2024, 2012, 2010
Done: none yet
