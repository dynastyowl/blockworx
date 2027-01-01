// TradingView (Pine Script v6) versions of Keys and Bones indicators that only need price -> tradingview/*.pine.
// The power-law fit is refitted to all daily closes each time this runs, so the constants match the site.
// Run after the data update: node scripts/build_pine.js
const fs = require('fs'), path = require('path');
const {base, ROOT} = require('./lib_charts');
const OUT = path.join(ROOT, 'tradingview'); fs.mkdirSync(OUT, {recursive: true});
const D = base(), DAY = 864e5, GENESIS = Date.UTC(2009, 0, 3);
const today = new Date(D.T[D.n - 1]).toISOString().slice(0, 10);

// the same least-squares fit as powerLaw() in js/chart-defs.js
const xs = D.T.map(t => Math.log10((t - GENESIS) / DAY)), ys = D.c.map(Math.log10), n = xs.length;
const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
let sxy = 0, sxx = 0; for (let i = 0; i < n; i++){ sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
const B = sxy / sxx, A = my - B * mx, res = ys.map((y, i) => y - (A + B * xs[i])).sort((p, q) => p - q);
const LO = res[Math.floor(0.005 * (n - 1))], HI = res[Math.floor(0.995 * (n - 1))];
const f = v => v.toFixed(6);

const HEAD = (title, what) => `// ${title}
// From Keys and Bones (https://keysandbones.com). ${what}
// Free to use and share. Best on a long-history bitcoin chart such as INDEX:BTCUSD or BITSTAMP:BTCUSD, daily timeframe.
//@version=6
`;
const FIT = `// Power-law fit by Keys and Bones: log10(price) = A + B * log10(days since Jan 3, 2009), least squares on every
// daily close since July 17, 2010. Floor and ceiling are the 0.5% and 99.5% percentiles of the distance from the fit.
// Refitted ${today}; the live version is at keysandbones.com/charts/power-law/
A = ${f(A)}
B = ${f(B)}
LO = ${f(LO)}
HI = ${f(HI)}
genesis = timestamp("UTC", 2009, 1, 3, 0, 0)
days = (time - genesis) / 86400000.0
fitLog = A + B * math.log10(days)
`;

const files = {
  'keys-and-bones-mayer-multiple.pine': HEAD('Keys and Bones Mayer Multiple', 'Price divided by its 200-day average, with the 0.8, 1.0 and 2.4 levels used on keysandbones.com/charts/mayer-multiple/') + `indicator("Keys and Bones Mayer Multiple", shorttitle="BW Mayer", overlay=false)
dClose = request.security(syminfo.tickerid, "D", close)
dAvg = request.security(syminfo.tickerid, "D", ta.sma(close, 200))
mm = dClose / dAvg
plot(mm, "Mayer Multiple", color=color.orange, linewidth=2)
hline(2.4, "Overheated (2.4)", color=color.red, linestyle=hline.style_dashed)
hline(1.0, "At the 200-day average", color=color.gray, linestyle=hline.style_dotted)
hline(0.8, "Cheap (0.8)", color=color.green, linestyle=hline.style_dashed)
bgcolor(mm > 2.4 ? color.new(color.red, 85) : mm < 0.8 ? color.new(color.green, 85) : na)
`,
  'keys-and-bones-mayer-bands.pine': HEAD('Keys and Bones Mayer Bands', 'The 200-day average times 0.6, 0.8, 1, 1.6 and 2.4, as on keysandbones.com/charts/mayer-bands/') + `indicator("Keys and Bones Mayer Bands", shorttitle="BW Mayer Bands", overlay=true)
avg = request.security(syminfo.tickerid, "D", ta.sma(close, 200))
plot(avg * 2.4, "2.4x (tops)", color=color.red)
plot(avg * 1.6, "1.6x", color=color.yellow)
plot(avg, "200-day average", color=color.white)
plot(avg * 0.8, "0.8x", color=color.green)
plot(avg * 0.6, "0.6x (deep lows)", color=color.blue)
`,
  'keys-and-bones-four-year-multiple.pine': HEAD('Keys and Bones 1458 Day MA Multiple', 'Price divided by its four-year (1458-day) average, as on keysandbones.com/charts/sma-1458-multiple/. Needs at least 1458 daily bars.') + `indicator("Keys and Bones 4-Year MA Multiple", shorttitle="BW 4Y Multiple", overlay=false)
dClose = request.security(syminfo.tickerid, "D", close)
dAvg = request.security(syminfo.tickerid, "D", ta.sma(close, 1458))
m = dClose / dAvg
plot(m, "Price / 1458-day average", color=color.orange, linewidth=2)
hline(1.0, "At the four-year average", color=color.gray, linestyle=hline.style_dotted)
bgcolor(m < 1.0 ? color.new(color.green, 85) : na)
`,
  'keys-and-bones-power-law-bands.pine': HEAD('Keys and Bones Power Law Bands', 'The long-run power-law trend of bitcoin with its historical floor and ceiling.') + `indicator("Keys and Bones Power Law Bands", shorttitle="BW Power Law", overlay=true)
${FIT}plot(math.pow(10, fitLog + HI), "Ceiling", color=color.red)
plot(math.pow(10, fitLog), "Power-law trend", color=color.orange, linewidth=2)
plot(math.pow(10, fitLog + LO), "Floor", color=color.green)
`,
  'keys-and-bones-power-law-oscillator.pine': HEAD('Keys and Bones Power Law Oscillator', 'Where price sits between the power-law floor (0) and ceiling (1), as on keysandbones.com/charts/power-law-oscillator/') + `indicator("Keys and Bones Power Law Oscillator", shorttitle="BW PL Osc", overlay=false)
${FIT}osc = (math.log10(close) - fitLog - LO) / (HI - LO)
plot(osc, "Oscillator", color=color.orange, linewidth=2)
hline(1.0, "Ceiling", color=color.red, linestyle=hline.style_dashed)
hline(0.0, "Floor", color=color.green, linestyle=hline.style_dashed)
bgcolor(osc > 0.9 ? color.new(color.red, 85) : osc < 0.1 ? color.new(color.green, 85) : na)
`,
};
for (const [name, txt] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), txt);
fs.writeFileSync(path.join(ROOT, 'data', 'pine.json'), JSON.stringify({built: today, files: Object.keys(files)}));
console.log(`wrote ${Object.keys(files).length} Pine scripts (power law A=${f(A)} B=${f(B)})`);
