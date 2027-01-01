"""Generate 1200x630 social preview images in assets/ (run locally: python scripts/make_og.py)."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
def font(name, size):
    return ImageFont.truetype('scripts/fonts/' + {'Archivo Black': 'ArchivoBlack-Regular.ttf', 'Inter:weight=500': 'Inter-Medium.otf', 'Inter:weight=600': 'Inter-SemiBold.otf'}[name], size)
CARDS = {
 'og-planet.png': ('Is bitcoin bad for the planet?', 'Half a percent of the world’s power. Both sides, sourced.'),
 'og-objections.png': ('But what about…?', 'Twelve objections to bitcoin, answered fairly.'),
 'og-helps.png': ('Who bitcoin helps', 'Seven true stories, and the catch in each.'),
 'og-fingerprint.png': ('The Satoshi fingerprint', 'One early miner, hiding in plain sight.'),
 'og-race.png': ('The weekly buy race', 'Bitcoin, gold, the S&P 500 and the Nasdaq. Same money, every week.'),
 'og-slideshow.png': ('Chart slideshow', 'Your favorite bitcoin charts on the big screen.'),
 'og-2026.png': ('2026 in Bitcoin', 'What spiked, when, and every day of the year.'),
 'og-bottom.png': ('Is the bottom in?', 'Six conditions past bitcoin bottoms shared, checked daily.'),
 'og-key.png': ('Guess the key', 'Pick one number, take the bitcoin. Go on, try.'),
 'og-supply-clock.png': ('The supply clock', 'A clock that ticks with every coin at every block.'),
 'og-penalties.png': ('The price of trusting banks', '$290 billion in penalties since 2000, block by block.'),
 'og-desk.png': ('Analyst desk', 'Twenty bitcoin charts and a simulator for your stack.'),
 'og-kings.png': ('Kings of money', 'What central banks have held since 1913, and what comes next.'),
 'og-exchanges.png': ('Best places to buy bitcoin', 'Ranked by what they really cost, markup included.'),
 'og-price.png': ('Bitcoin price', 'Live, from the last hour to the first trade.'),
 'og-whales.png': ('Whale watch', 'The biggest bitcoin moves, and coins waking up after years.'),
 'og-liquidations.png': ('Bitcoin liquidations', 'Longs and shorts being wiped out, as it happens.'),
 'og-rank.png': ('Where do you rank?', 'Your bitcoin against every address that holds some.'),
 'og-quantum.png': ('Is bitcoin quantum-ready?', 'Seven steps, every proposal, and a check of your own address.'),
 'og-embeds.png': ('Bitcoin widgets for your site', 'Live price, Cycle Gauge, halving countdown and charts. Free.'),
 'og-guides.png': ('Learn about bitcoin', 'Guides, news and the stories behind it.'),
 'og-hardware-wallets.png': ('Hardware wallets, ranked', 'Ten bitcoin devices and how they held up in 2026.'),
 'og-desktop-wallets.png': ('Desktop wallets, ranked', 'Free bitcoin apps where you hold the keys.'),
 'og-spend.png': ('Where to spend bitcoin', 'Real shops near you, and the big names that still take it.'),
 'og-news.png': ('Bitcoin news', 'Only bitcoin, with the price when each story came out.'),
 'og-market.png': ('Live bitcoin market', 'Where the price could go next, and the walls in its way.'),
 'og-battle.png': ('Battle of the Blocks', 'Bitcoin buyers vs sellers, live in 3D.'),
 'og-about.png': ('About Keys and Bones', 'Free, independent, bitcoin-only. Sourced data, no ads.'),
 'og-why.png': ('Why Bitcoin only', 'Give me hard money, or give me death.'),
 'og-alerts.png': ('Signal alerts', 'Hear when the bitcoin cycle turns. About ten a year.'),
 'og-growing.png': ('Bitcoin is growing up', 'Every cycle has crashed less than the one before.'),
 'og-boredom.png': ('Boredom Meter', 'How quiet is bitcoin today? Scored from 0 (wild) to 100 (bored).'),
 'og-quiet.png': ('Do quiet markets lead to big moves?', 'We checked 5,267 days of bitcoin.'),
 'og-next.png': ('What happened next', 'What bitcoin did after every past day that looked like today.'),
 'og-charts.png': ('100+ bitcoin charts', 'Price, valuation, mining, on-chain and macro. Updated daily.'),
 'og-service.png': ('Bitcoin for service members', 'Pay calculator, deployment plan, TSP, clearances and taxes.'),
 'og-tsp.png': ('TSP vs. bitcoin', 'Your TSP contributions against the same dollars in bitcoin.'),
 'og-sdp.png': ('Savings Deposit Program', '10% on up to $10,000 while deployed, compared with bitcoin.'),
 'og-learn.png': ('Bitcoin 101', 'What bitcoin is, how it works and how to start safely.'),
 'og-glossary.png': ('Bitcoin glossary', 'Plain-English definitions, from sats to the mempool.'),
 'og-custody.png': ('Self-custody guide', 'Hold your own keys without losing them.'),
 'og-scams.png': ('Bitcoin scam alerts', 'The scams that target service members, and how to spot them.'),
 'og-indicators.png': ('Indicator report cards', 'Which bitcoin cycle signals actually worked? We graded them.'),
 'og-calls.png': ('Who gets bitcoin right?', 'Every public price call, graded against what really happened.'),
 'og-career.png': ('Career stack projector', 'Your pay, the TSP match, a sats stack and your pension, career-long.'),
 'og-family.png': ('Family emergency kit', 'A letter that tells your family how to recover your bitcoin.'),
 'og-pcs.png': ('PCS move planner', 'BAH, state taxes and a moving checklist for bitcoin holders.'),
 'og-weekly.png': ('This week in bitcoin', 'Price, indicators, signals and graded predictions. Every Monday.'),
 'og-originals.png': ('Keys and Bones Originals', 'The Cycle Gauge, Paycheck Multiple, work-hours and Optimism Gap.'),
 'og-regime.png': ('Regime map', 'Where bitcoin is in its cycle, the trap detector and a strategy tester.'),
 'og-valuation.png': ('What is bitcoin worth?', 'DCF, monetary and network valuation models, run daily.'),
 'og-treasuries.png': ('Bitcoin treasury companies', 'Holdings, mNAV, dilution and debt for every bitcoin bank.'),
 'og-satoshi.png': ('Who is Satoshi Nakamoto?', 'Every serious suspect, the evidence and our odds.'),
 'og-history.png': ('Bitcoin history, block by block', 'Every major event since the white paper, from block 0 to today.'),
 'og-obituaries.png': ('Bitcoin is dead. Again.', 'Every year it was buried, and what the price did next.'),
 'og-energy.png': ('Energy and the cost to mine', 'What a bitcoin costs in electricity, and which miners still pay.'),
 'og-money.png': ('Money vs bitcoin', 'M2, liquidity, stablecoins and the Fed, tested against bitcoin.'),
 'og-fees.png': ('Bitcoin fee estimator', 'What it costs to send right now, and when it is cheaper.'),
 'og-network.png': ('The network right now', 'Live blocks, fees and every transaction waiting for the next block.'),
 'og-etfs.png': ('US spot bitcoin ETFs', 'Holdings, flows and volume, from the funds’ SEC filings.'),
 'og-who-owns.png': ('Who owns bitcoin?', 'All 21 million: ETFs, companies, governments, Satoshi and you.'),
 'og-builder.png': ('Bitcoin chart builder', 'Overlay any series from 140+ charts. Save and share.'),
 'og-stack.png': ('Bitcoin stack tracker', 'Your cost basis and profit, kept privately in your browser.'),
 'og-data.png': ('Free bitcoin data', 'The JSON files behind every chart. No key, updated daily.'),
 'og-tradingview.png': ('TradingView scripts', 'Keys and Bones indicators as free Pine Script.'),
 'og-blocks.png': ('Block archaeology', 'The blocks that changed bitcoin, and what is inside them.'),
 'og-hodl.png': ('Can you beat just holding?', 'Trade real bitcoin history blind. Most people lose to the holder.'),
 'og-exit.png': ('Exit plan tester', 'Take profit in steps as the Cycle Gauge heats up, tested on every cycle.'),
 'og-research.png': ('Bitcoin research', 'Valuation, cycles, macro and track records, tested on real data.'),
 'og-sats-index.png': ('The sats index', 'What everyday things cost in bitcoin, then and now.'),
 'og-seasonality.png': ('Bitcoin seasonality', 'The best and worst months, by year of the halving cycle.'),
 'og-tools.png': ('Bitcoin tools and calculators', 'Converters, calculators, simulators and planners. All free.'),
 'og-convert.png': ('Sats to dollars converter', 'Sats, bitcoin, dollars, euros and more at the live price.'),
 'og-invest.png': ('If you had bought bitcoin', 'What any amount on any date since 2010 is worth today.'),
 'og-halving.png': ('Bitcoin halving countdown', 'Live block countdown, estimated date and every past halving.'),
 'og-price-history.png': ('Bitcoin price on any date', 'Daily open, high, low and close back to July 2010.'),
}
W, H = 1200, 630
mark = Image.open('assets/wordmark.png').convert('RGBA')
mark = mark.resize((int(mark.width * 96 / mark.height), 96))
import sys
ONLY = set(sys.argv[1:])   # python scripts/make_og.py og-hodl.png ...  remakes just those cards
for fn, (title, sub) in CARDS.items():
    if ONLY and fn not in ONLY: continue
    im = Image.new('RGB', (W, H), (14, 14, 16))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse((W - 560, -320, W + 260, 420), fill=(247, 147, 26, 70)); glow = glow.filter(ImageFilter.GaussianBlur(120))
    im.paste(glow, (0, 0), glow)
    d = ImageDraw.Draw(im)
    d.rectangle((0, H - 10, W, H), fill=(247, 147, 26))
    im.paste(mark, (72, 64), mark)
    tf = font('Archivo Black', 76)
    words, lines, cur = title.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=tf) > W - 150: lines.append(cur); cur = w
        else: cur = t
    lines.append(cur)
    y = H - 150 - len(lines) * 88
    for l in lines: d.text((72, y), l, font=tf, fill=(255, 255, 255)); y += 88
    size = 34
    while d.textlength(sub, font=font('Inter:weight=500', size)) > W - 148: size -= 1   # long lines shrink instead of running off the edge
    d.text((74, y + 14), sub, font=font('Inter:weight=500', size), fill=(201, 201, 209))
    d.text((W - 72, 92), 'keysandbones.com', font=font('Inter:weight=600', 28), fill=(247, 147, 26), anchor='ra')
    im.save('assets/' + fn)
print('ok', len(CARDS))
