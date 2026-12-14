// Batch 1 chart definitions. Each build(D) returns a spec for BWChart, or {table}/{catbars} for non-time charts.
// D: {T: ms per day, c: close, h: high, l: low, n}
window.BW_SECTIONS = ['Moving Averages', 'Price', 'Indicators', 'Price Models', 'Cycles & Halvings'];
(() => {
const DAY = 864e5, GENESIS = Date.UTC(2009, 0, 3);
const ORANGE = '#f7931a', WHITE = '#e9e9ee', BLUE = '#4da3ff', GREEN = '#3ddc84', RED = '#ff5c5c', PURPLE = '#b18cff', YELLOW = '#ffd23f', GREY = '#8a8a94';
const MONEY = {money: true}, PCT = {pct: true};
const HALVINGS = [['2012-11-28', '1st halving'], ['2016-07-09', '2nd halving'], ['2020-05-11', '3rd halving'], ['2024-04-20', '4th halving']].map(([d, l]) => ({x: Date.parse(d), label: l}));

// ---------- math helpers ----------
const sma = (a, n) => { const o = new Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++){ s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const ema = (a, n) => { const o = new Array(a.length).fill(null), k = 2 / (n + 1); let e = null; for (let i = 0; i < a.length; i++){ e = e == null ? a[i] : a[i] * k + e * (1 - k); if (i >= n - 1) o[i] = e; } return o; };
const rstd = (a, n) => { const o = new Array(a.length).fill(null); let s = 0, q = 0; for (let i = 0; i < a.length; i++){ s += a[i]; q += a[i] * a[i]; if (i >= n){ s -= a[i - n]; q -= a[i - n] * a[i - n]; } if (i >= n - 1){ const m = s / n; o[i] = Math.sqrt(Math.max(0, q / n - m * m)); } } return o; };
const map2 = (a, b, f) => a.map((v, i) => v == null || b[i] == null ? null : f(v, b[i], i));
const mul = (a, k) => a.map(v => v == null ? null : v * k);
const lag = (a, n) => a.map((_, i) => i >= n ? a[i - n] : null);
const rmax = (a, n) => { const o = []; for (let i = 0; i < a.length; i++){ let m = -Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) if (a[j] > m) m = a[j]; o.push(i >= n - 1 ? m : null); } return o; };
const rmin = (a, n) => { const o = []; for (let i = 0; i < a.length; i++){ let m = Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) if (a[j] < m) m = a[j]; o.push(i >= n - 1 ? m : null); } return o; };
function rsi(a, n){ const o = new Array(a.length).fill(null); let g = 0, l = 0; for (let i = 1; i < a.length; i++){ const d = a[i] - a[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0); if (i <= n){ g += up / n; l += dn / n; if (i === n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } return o; }
const cross = (T, a, b, y, upLabel, dnLabel) => { const ev = []; for (let i = 1; i < a.length; i++){ if ([a[i], b[i], a[i - 1], b[i - 1]].some(v => v == null)) continue; if (a[i - 1] <= b[i - 1] && a[i] > b[i] && upLabel) ev.push({x: T[i], y: y[i], up: true, color: GREEN}); if (a[i - 1] >= b[i - 1] && a[i] < b[i] && dnLabel) ev.push({x: T[i], y: y[i], up: false, color: RED}); } return ev; };
const memo = {};
const once = (k, f) => memo[k] || (memo[k] = f());
// power-law fit of log10(price) on log10(days since genesis)
function powerLaw(D){ return once('pl', () => {
  const xs = D.T.map(t => Math.log10((t - GENESIS) / DAY)), ys = D.c.map(Math.log10), n = xs.length;
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0; for (let i = 0; i < n; i++){ sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const b = sxy / sxx, a = my - b * mx, res = ys.map((y, i) => y - (a + b * xs[i])), sorted = [...res].sort((p, q) => p - q);
  const q = p => sorted[Math.floor(p * (n - 1))];
  return {a, b, res, lo: q(0.005), hi: q(0.995), fit: k => D.T.map(t => Math.pow(10, a + b * Math.log10((t - GENESIS) / DAY) + k))};
}); }
const priceLine = (D, extra = {}) => ({type: 'line', name: 'BTC price', y: D.c, color: WHITE, width: 1.4, fmt: MONEY, ...extra});
const priceRight = (D, colorBy, name = 'BTC price') => ({type: 'dots', axis: 'right', name, y: D.c, colorBy, fmt: MONEY});
const PRICE_AX = {log: true, label: 'Price (USD)', fmt: MONEY};

// ---------- chart list ----------
const C = [];
const add = (section, id, title, desc, about, build, opts = {}) => C.push({section, id, title, desc, about, build, ...opts});

// ===== Moving Averages =====
add('Moving Averages', 'mayer-multiple', 'Mayer Multiple', 'Price divided by its 200-day moving average.',
  'The Mayer Multiple shows how stretched price is from its 200-day average. Readings below 1 mean price is under the average; historically, readings above 2.4 have marked overheated markets. Price dots on the right axis are colored by where that day’s multiple ranks against all of history.',
  D => { const m = map2(D.c, sma(D.c, 200), (p, s) => p / s); return {left: {label: 'Mayer Multiple', log: true, fmt: {dec: 1}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'Mayer Multiple', y: m, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, m)],
    refs: [{v: 2.4, label: '2.4 overheated', color: RED}, {v: 1, label: '1.0', color: WHITE}, {v: 0.8, label: '0.8', color: GREEN}]}; });
add('Moving Averages', 'mayer-bands', 'Mayer Bands', 'Price with bands at multiples of the 200-day average.',
  'Each band is the 200-day moving average times a fixed multiple (0.6×, 0.8×, 1×, 1.6×, 2.4×). Price touching the 2.4× band has historically lined up with cycle tops, and the 0.6–0.8× zone with deep bear-market lows.',
  D => { const s = sma(D.c, 200), ks = [[0.6, BLUE], [0.8, GREEN], [1, WHITE], [1.6, YELLOW], [2.4, RED]]; return {left: PRICE_AX,
    series: [priceLine(D, {color: ORANGE, width: 1.8}), ...ks.map(([k, c]) => ({type: 'line', name: `${k}× 200D MA`, y: mul(s, k), color: c, width: 1.1, fmt: MONEY}))]}; });
add('Moving Averages', 'pi-cycle-top', 'Pi Cycle Top', 'The 111-day average crossing above 2× the 350-day average.',
  'When the 111-day moving average crosses above twice the 350-day moving average, the indicator flags a likely cycle top (red markers). It caught the 2013, 2017 and 2021 peaks within days.',
  D => { const a = sma(D.c, 111), b = mul(sma(D.c, 350), 2); return {left: PRICE_AX,
    series: [priceLine(D), {type: 'line', name: '111D MA', y: a, color: ORANGE, fmt: MONEY}, {type: 'line', name: '350D MA × 2', y: b, color: GREEN, fmt: MONEY}, {type: 'events', events: cross(D.T, a, b, D.c, true, false).map(e => ({...e, up: false, color: RED, y: e.y}))}]}; });
add('Moving Averages', 'pi-cycle-bottom', 'Pi Cycle Bottom', 'The 150-day EMA dropping below 0.745× the 471-day average.',
  'The bottom version compares the 471-day simple average times 0.745 with the 150-day exponential average. When the 150-day EMA falls below it (green markers), Bitcoin has historically been near a cycle low.',
  D => { const a = mul(sma(D.c, 471), 0.745), b = ema(D.c, 150); return {left: PRICE_AX,
    series: [priceLine(D), {type: 'line', name: '471D MA × 0.745', y: a, color: GREEN, fmt: MONEY}, {type: 'line', name: '150D EMA', y: b, color: ORANGE, fmt: MONEY}, {type: 'events', events: cross(D.T, a, b, D.c, true, false).map(e => ({...e, up: true, color: GREEN}))}]}; });
add('Moving Averages', 'golden-ratio-multiplier', 'Golden Ratio Multiplier', 'The 350-day average times Fibonacci multiples.',
  'Bands are the 350-day moving average times 1.6 (the golden ratio), 2, 3, 5, 8, 13 and 21. Each cycle top has reached a lower multiple than the one before, a sign of diminishing returns as Bitcoin grows.',
  D => { const s = sma(D.c, 350), ks = [[1, WHITE], [1.6, GREEN], [2, YELLOW], [3, ORANGE], [5, RED], [8, PURPLE], [13, BLUE], [21, GREY]]; return {left: PRICE_AX,
    series: [priceLine(D, {color: ORANGE, width: 1.8}), ...ks.map(([k, c]) => ({type: 'line', name: k === 1 ? '350D MA' : `350D MA × ${k}`, y: mul(s, k), color: c, width: 1, fmt: MONEY}))]}; });
add('Moving Averages', 'ma-50-200', '50 / 200 Day MA', 'Golden and death crosses of the 50-day and 200-day averages.',
  'A golden cross (green marker) is when the 50-day average crosses above the 200-day; a death cross (red) is the reverse. They are trend-following signals and usually confirm a move after it has started.',
  D => { const a = sma(D.c, 50), b = sma(D.c, 200); return {left: PRICE_AX, defaultRange: '4y',
    series: [priceLine(D), {type: 'line', name: '50D MA', y: a, color: ORANGE, fmt: MONEY}, {type: 'line', name: '200D MA', y: b, color: BLUE, fmt: MONEY}, {type: 'events', events: cross(D.T, a, b, b, true, true)}]}; });
[[50, '50 Week MA', 'A medium-term trend line. In bull markets price tends to hold above it; losing it has often marked the start of bear markets.'],
 [200, '200 Week MA', 'The 200-week (about four-year) average has acted as the floor of nearly every bear market. Dots are colored by the monthly % change of the average itself.'],
 [300, '300 Week MA', 'An even slower average. Bitcoin dipped to it only in the deepest capitulations of 2015 and 2022.']].forEach(([w, t, about]) => add('Moving Averages', `ma-${w}w`, t, `Price with its ${w}-week (${w * 7}-day) moving average.`, about,
  D => { const s = sma(D.c, w * 7); const chg = w === 200 ? map2(s, lag(s, 30), (a, b) => a / b - 1) : null;
    return {left: PRICE_AX, colorbar: !!chg, series: [chg ? {type: 'dots', name: 'BTC price', y: D.c, colorBy: chg, fmt: MONEY} : priceLine(D), {type: 'line', name: `${w}W MA`, y: s, color: w === 200 ? ORANGE : BLUE, width: 2, fmt: MONEY}]}; }));
add('Moving Averages', 'ma-1458-heatmap', '1458 Day MA Heatmap', 'Price colored by how fast the 4-year average is rising.',
  'The 1,458-day (four-year) average smooths out a full halving cycle. Each price dot is colored by the 30-day % change of that average: red when it is rising fastest, blue when it is flat.',
  D => { const s = sma(D.c, 1458), chg = map2(s, lag(s, 30), (a, b) => (a / b - 1) * 100); return {left: PRICE_AX, colorbar: true,
    series: [{type: 'dots', name: 'BTC price', y: D.c, colorBy: chg, fmt: MONEY}, {type: 'line', name: '1458D MA', y: s, color: WHITE, width: 2, fmt: MONEY}, {type: 'line', name: 'MA 30D change', y: chg, color: GREY, noScale: true, axis: 'none', fmt: PCT}]}; });
add('Moving Averages', 'sma-1458-multiple', '1458 Day MA Multiple', 'Price divided by its four-year moving average.',
  'How far price sits above its four-year average. Cycle tops have printed progressively lower multiples, while readings near 1 have lined up with generational lows.',
  D => { const m = map2(D.c, sma(D.c, 1458), (p, s) => p / s); return {left: {label: 'Multiple', log: true, fmt: {dec: 1}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: '1458D multiple', y: m, color: ORANGE, fmt: {dec: 2}}, priceRight(D, m)], refs: [{v: 1, label: '1.0', color: WHITE}]}; });
add('Moving Averages', 'ninety-day-multiple', '90-Day Multiple', 'Price divided by its 90-day moving average.',
  'A faster version of the Mayer Multiple that reacts to short-term overextension. Spikes above about 1.5 have marked blow-off rallies.',
  D => { const m = map2(D.c, sma(D.c, 90), (p, s) => p / s); return {left: {label: '90D multiple', log: true, fmt: {dec: 1}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: '90D multiple', y: m, color: ORANGE, width: 1.2, fmt: {dec: 2}}, priceRight(D, m)], refs: [{v: 1, label: '1.0', color: WHITE}]}; });
add('Moving Averages', 'bollinger-bands', 'Bollinger Bands', '20-day average with bands two standard deviations away.',
  'The bands widen when volatility rises and squeeze when it falls. Long squeezes have often come before big moves in either direction.',
  D => { const m = sma(D.c, 20), s = rstd(D.c, 20), up = map2(m, s, (a, b) => a + 2 * b), dn = map2(m, s, (a, b) => Math.max(a - 2 * b, a * 0.05)); return {left: PRICE_AX, defaultRange: '1y',
    series: [{type: 'band', y0: up, y1: dn, fill: 'rgba(77,163,255,.12)'}, {type: 'line', name: 'Upper band', y: up, color: BLUE, width: 1, fmt: MONEY}, {type: 'line', name: '20D MA', y: m, color: YELLOW, width: 1, fmt: MONEY}, {type: 'line', name: 'Lower band', y: dn, color: BLUE, width: 1, fmt: MONEY}, priceLine(D, {color: ORANGE, width: 1.6})]}; });
add('Moving Averages', 'ichimoku', 'Ichimoku Cloud', 'Conversion and base lines with the leading cloud.',
  'The cloud is drawn between Leading Span A and B, shifted 26 days forward. Price above a green cloud is a bullish trend; below a red cloud is bearish. Best read on shorter ranges.',
  D => { const ten = map2(rmax(D.h, 9), rmin(D.l, 9), (a, b) => (a + b) / 2), kij = map2(rmax(D.h, 26), rmin(D.l, 26), (a, b) => (a + b) / 2);
    const A = lag(map2(ten, kij, (a, b) => (a + b) / 2), 26), B = lag(map2(rmax(D.h, 52), rmin(D.l, 52), (a, b) => (a + b) / 2), 26);
    return {left: PRICE_AX, defaultRange: '1y', series: [{type: 'band', y0: A, y1: B, fill: 'rgba(61,220,132,.18)', neg: 'rgba(255,92,92,.18)'}, {type: 'line', name: 'Span A', y: A, color: GREEN, width: 1, fmt: MONEY}, {type: 'line', name: 'Span B', y: B, color: RED, width: 1, fmt: MONEY}, {type: 'line', name: 'Conversion (9)', y: ten, color: BLUE, width: 1, fmt: MONEY}, {type: 'line', name: 'Base (26)', y: kij, color: PURPLE, width: 1, fmt: MONEY}, priceLine(D, {color: ORANGE, width: 1.6})]}; });

// ===== Price =====
add('Price', 'btc-price', 'Bitcoin Price', 'Daily closing price since July 2010 on a log scale.',
  'The full daily price history. A log scale shows equal percentage moves as equal heights, which is the only fair way to view an asset that has risen this much. Dashed lines mark halvings.',
  D => ({left: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'BTC price', y: D.c, color: ORANGE, width: 1.6, fmt: MONEY}]}));
add('Price', 'sats-per-dollar', 'Satoshis per Dollar', 'How many sats one US dollar buys.',
  'The inverse of the price: 100,000,000 divided by the BTC price. When this line falls, the dollar buys fewer sats.',
  D => ({left: {log: true, label: 'Sats per $1', fmt: {}}, series: [{type: 'line', name: 'Sats per $1', y: D.c.map(p => 1e8 / p), color: ORANGE, width: 1.6, fmt: {dec: 0}}]}));
add('Price', 'all-time-high', 'All-Time High', 'Price against its running all-time high.',
  'The white line steps up each time Bitcoin closes at a new record. The gap between the two lines is the current drawdown.',
  D => { let m = 0; const ath = D.c.map(p => (m = Math.max(m, p))); return {left: PRICE_AX, series: [{type: 'line', name: 'All-time high', y: ath, color: WHITE, width: 1.4, fmt: MONEY}, priceLine(D, {color: ORANGE, width: 1.6})]}; });
add('Price', 'drawdown', 'Drawdown From High', 'How far price is below its all-time high.',
  'Each bear market shows up as a dive toward −80% or deeper, and each cycle has bottomed a little shallower than the last.',
  D => { let m = 0; const dd = D.c.map(p => { m = Math.max(m, p); return (p / m - 1) * 100; }); return {left: {label: 'Drawdown', fmt: PCT, max: 0}, right: PRICE_AX, colorbar: true,
    series: [{type: 'band', y0: dd, y1: dd.map(() => 0), fill: 'rgba(255,92,92,.18)'}, {type: 'line', name: 'Drawdown', y: dd, color: RED, width: 1.3, fmt: PCT}, priceRight(D, dd)], refs: [{v: -80, label: '−80%', color: GREY}]}; });
add('Price', 'days-since-high', 'Days Since All-Time High', 'Days since the last record close.',
  'Counts the days since Bitcoin last set a new all-time high. The longest stretches mark the depths of bear markets.',
  D => { let m = 0, last = 0; const d = D.c.map((p, i) => { if (p >= m){ m = p; last = i; } return i - last; }); return {left: {label: 'Days', fmt: {}}, right: PRICE_AX,
    series: [{type: 'bars', name: 'Days since ATH', y: d, color: PURPLE, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.4, fmt: MONEY}]}; });
add('Price', 'days-higher', 'Days Higher Than Current', 'How many past days closed above each day’s price.',
  'For every day, the number of earlier days that closed higher. Zero means a new all-time high. Large numbers mean most of Bitcoin’s history traded above that price.',
  D => { const {higher} = ranks(D); return {left: {label: 'Days', fmt: {}}, right: PRICE_AX, colorbar: true, series: [{type: 'bars', name: 'Days higher', y: higher, colorBy: higher, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1.3, fmt: MONEY}]}; });
add('Price', 'profitable-days', 'Profitable Days', 'Share of all past days when buying would be in profit.',
  'For each day, the percentage of all earlier days that closed below that day’s price. It answers: if you had bought on a random day before this one, how likely were you to be in profit?',
  D => { const {prof} = ranks(D); return {left: {label: 'Profitable days', fmt: PCT, min: 0, max: 100}, right: PRICE_AX, colorbar: true, series: [{type: 'line', name: 'Profitable days', y: prof, color: GREEN, width: 1.3, fmt: PCT}, priceRight(D, prof)]}; });
add('Price', 'never-look-back', 'Never Look Back Price', 'The lowest price Bitcoin has traded at since each day.',
  'For each day, the lowest price that came after it. Once the line flattens to the current year, the earlier price has never been seen again: the "never look back" price.',
  D => { const f = new Array(D.n); let m = Infinity; for (let i = D.n - 1; i >= 0; i--){ m = Math.min(m, D.l[i]); f[i] = m; } return {left: PRICE_AX, series: [priceLine(D, {color: ORANGE, width: 1.6}), {type: 'line', name: 'Lowest price since', y: f, color: GREEN, width: 1.4, fmt: MONEY}]}; });
add('Price', 'four-year-multiple', '4 Year Multiple', 'Price divided by the price four years earlier.',
  'Shows how many times your money multiplied over every four-year holding period. It has never been below 1 for a full four-year hold since the data begins, though the multiples shrink each cycle.',
  D => { const m = map2(D.c, lag(D.c, 1461), (a, b) => a / b); return {left: {log: true, label: '4Y multiple', fmt: {}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: '4Y multiple', y: m, color: ORANGE, width: 1.3, fmt: {dec: 2, suffix: '×'}}, priceRight(D, m)], refs: [{v: 1, label: '1× (break even)', color: WHITE}]}; });
add('Price', 'yoy-change', 'Year-over-Year Change', 'Percentage change versus the same day a year earlier.',
  'Positive readings mean price is higher than a year ago. The swings shrink over time as Bitcoin matures.',
  D => { const y = map2(D.c, lag(D.c, 365), (a, b) => (a / b - 1) * 100); return {left: {label: 'YoY change', fmt: PCT}, right: PRICE_AX, colorbar: true,
    series: [{type: 'bars', name: 'YoY change', y, base: 0, up: 'rgba(61,220,132,.8)', down: 'rgba(255,92,92,.85)', fmt: PCT}, priceRight(D, y)], refs: [{v: 0, color: WHITE}]}; });
add('Price', 'daily-returns', 'Daily Price Performance', 'Each day’s percentage move.',
  'Green bars are up days, red bars are down days. Clusters of tall bars show volatile periods.',
  D => { const r = D.c.map((p, i) => i ? (p / D.c[i - 1] - 1) * 100 : null); return {left: {label: 'Daily change', fmt: PCT}, right: PRICE_AX, defaultRange: '1y',
    series: [{type: 'bars', name: 'Daily change', y: r, base: 0, up: GREEN, down: RED, fmt: PCT}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1.2, fmt: MONEY}], refs: [{v: 0, color: GREY}]}; });
add('Price', 'sharpe-ratio', 'Sharpe Ratio (1 Year)', 'Return per unit of risk over the past 365 days.',
  'Annualized average daily return divided by annualized volatility over a rolling year (risk-free rate set to zero). Above 1 is a strong risk-adjusted year; below 0 means a losing year.',
  D => { const r = D.c.map((p, i) => i ? Math.log(p / D.c[i - 1]) : 0), m = sma(r, 365), s = rstd(r, 365), sh = map2(m, s, (a, b) => b ? a * 365 / (b * Math.sqrt(365)) : null);
    return {left: {label: 'Sharpe ratio', fmt: {dec: 1}}, right: PRICE_AX, colorbar: true, series: [{type: 'line', name: 'Sharpe ratio', y: sh, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, sh)], refs: [{v: 0, color: WHITE}, {v: 1, label: '1.0', color: GREEN}]}; });
add('Price', 'yearly-candles', 'Yearly Candles', 'One candle per calendar year.',
  'Each candle shows the year’s open, high, low and close. Green years closed higher than they opened. The current year updates live.',
  D => { const ys = {}; D.T.forEach((t, i) => { const y = new Date(t).getUTCFullYear(); const r = ys[y] || (ys[y] = {o: D.c[i], h: -Infinity, l: Infinity}); r.h = Math.max(r.h, D.h[i]); r.l = Math.min(r.l, D.l[i]); r.c = D.c[i]; });
    const keys = Object.keys(ys).map(Number); const X = keys.map(y => Date.UTC(y, 6, 1));
    return {X, xFmt: d => String(d.getUTCFullYear()), left: PRICE_AX, series: [{type: 'candles', name: 'Close', x: X, o: keys.map(k => ys[k].o), h: keys.map(k => ys[k].h), l: keys.map(k => ys[k].l), c: keys.map(k => ys[k].c), fmt: MONEY}],
      tipExtra: i => `<div>Year change<b>${((ys[keys[i]].c / ys[keys[i]].o - 1) * 100).toFixed(1)}%</b></div>`, noRange: true}; });
add('Price', 'monthly-returns', 'Monthly Returns', 'Return for every month since 2010.',
  'Each cell is that month’s percentage change from the previous month’s close. Green is up, red is down; the bottom rows show the average and median for each calendar month.',
  D => ({table: periodTable(D, 'm')}));
add('Price', 'quarterly-returns', 'Quarterly Returns', 'Return for every quarter since 2010.',
  'Each cell is the quarter’s percentage change. Q4 has historically been the strongest quarter, but with wide variation.',
  D => ({table: periodTable(D, 'q')}));
add('Price', 'yearly-roi', 'Yearly Returns', 'Percentage change for each calendar year.',
  'Each bar is one calendar year’s return, from the last close of the prior year to the last close of that year (the current year is year to date).',
  D => { const out = []; let prev = null, py = null; D.T.forEach((t, i) => { const y = new Date(t).getUTCFullYear(); if (y !== py && py != null){ out.push([py, prev]); } py = y; prev = D.c[i]; }); out.push([py, D.c[D.n - 1]]);
    const rows = []; for (let k = 1; k < out.length; k++) rows.push([String(out[k][0]) + (k === out.length - 1 ? ' (YTD)' : ''), (out[k][1] / out[k - 1][1] - 1) * 100]);
    return {catbars: rows.reverse(), unit: '%'}; });
add('Price', 'price-on-this-date', 'Price On This Date', 'Bitcoin’s price on today’s date in every year.',
  'A simple way to see the long-term trend: the closing price on this calendar day in each year since 2010.',
  D => { const now = new Date(D.T[D.n - 1]), m = now.getUTCMonth(), d = now.getUTCDate(), rows = [];
    D.T.forEach((t, i) => { const x = new Date(t); if (x.getUTCMonth() === m && x.getUTCDate() === d) rows.push([String(x.getUTCFullYear()), D.c[i]]); });
    return {catbars: rows.reverse(), unit: '$', log: true}; });
add('Price', 'weekday-returns', 'Average Return by Weekday', 'Average daily move on each day of the week.',
  'The average and median percentage change for each weekday since 2010 (UTC days). Differences are small, which is itself the finding: there is no reliable "best day".',
  D => { const nm = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], b = nm.map(() => []);
    D.c.forEach((p, i) => { if (i) b[new Date(D.T[i]).getUTCDay()].push((p / D.c[i - 1] - 1) * 100); });
    return {catbars: [1, 2, 3, 4, 5, 6, 0].map(k => [nm[k], b[k].reduce((a, v) => a + v, 0) / b[k].length]), unit: '%', dec: 2}; });

// ===== Indicators =====
add('Indicators', 'rsi-daily', 'Daily RSI (14)', 'Relative Strength Index on daily closes.',
  'RSI measures the speed of recent moves on a 0–100 scale. Above 70 is traditionally overbought and below 30 oversold. Price dots are colored by RSI.',
  D => { const r = rsi(D.c, 14); return {left: {label: 'RSI', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, defaultRange: '4y',
    zones: [{from: 70, to: 100, color: 'rgba(255,92,92,.08)'}, {from: 0, to: 30, color: 'rgba(61,220,132,.08)'}],
    series: [{type: 'line', name: 'RSI 14', y: r, color: PURPLE, width: 1.1, fmt: {dec: 1}}, priceRight(D, r)], refs: [{v: 70, label: '70', color: RED}, {v: 30, label: '30', color: GREEN}]}; });
add('Indicators', 'rsi-weekly', 'Weekly RSI (14)', 'Relative Strength Index on weekly closes.',
  'The same 14-period RSI calculated on weekly closes, which filters out daily noise. Weekly readings above 90 have only appeared near cycle tops; below 30 near cycle bottoms.',
  D => { const idx = []; for (let i = D.n - 1; i >= 0; i -= 7) idx.unshift(i); const w = rsi(idx.map(i => D.c[i]), 14), out = new Array(D.n).fill(null); let k = 0; for (let i = 0; i < D.n; i++){ while (k + 1 < idx.length && idx[k + 1] <= i) k++; if (idx[k] <= i) out[i] = w[k]; }
    return {left: {label: 'RSI', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, zones: [{from: 70, to: 100, color: 'rgba(255,92,92,.08)'}, {from: 0, to: 30, color: 'rgba(61,220,132,.08)'}],
      series: [{type: 'line', name: 'Weekly RSI', y: out, color: PURPLE, width: 1.3, fmt: {dec: 1}}, priceRight(D, out)], refs: [{v: 70, label: '70', color: RED}, {v: 30, label: '30', color: GREEN}]}; });
add('Indicators', 'macd', 'MACD', 'Trend momentum from the 12- and 26-day EMAs.',
  'The MACD line is the 12-day EMA minus the 26-day EMA, shown as a percentage of price so it is comparable across years. The signal line is its 9-day EMA; bars show the gap between them.',
  D => { const m = map2(ema(D.c, 12), ema(D.c, 26), (a, b, i) => (a - b) / D.c[i] * 100), s = ema(m.map(v => v || 0), 9), h = map2(m, s, (a, b) => a - b);
    return {left: {label: 'MACD (% of price)', fmt: {dec: 1}}, right: PRICE_AX, defaultRange: '1y', series: [{type: 'bars', name: 'Histogram', y: h, base: 0, up: 'rgba(61,220,132,.7)', down: 'rgba(255,92,92,.7)', fmt: {dec: 2}}, {type: 'line', name: 'MACD', y: m, color: BLUE, width: 1.3, fmt: {dec: 2}}, {type: 'line', name: 'Signal', y: s, color: ORANGE, width: 1.1, fmt: {dec: 2}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1, fmt: MONEY}], refs: [{v: 0, color: GREY}]}; });
add('Indicators', 'power-law-oscillator', 'Power Law Oscillator', 'Where price sits between its long-term power-law floor and ceiling.',
  'Scaled from 0 (on the power-law floor) to 1 (on the ceiling), using a power-law fit to all of Bitcoin’s daily prices. Readings near 1 have marked cycle tops; near 0, cycle bottoms.',
  D => { const p = powerLaw(D), o = p.res.map(r => (r - p.lo) / (p.hi - p.lo)); return {left: {label: 'Oscillator', fmt: {dec: 1}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'Oscillator', y: o, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, o)], refs: [{v: 1, label: 'Ceiling', color: RED}, {v: 0, label: 'Floor', color: GREEN}]}; });

// ===== Price Models =====
add('Price Models', 'power-law', 'Power Law', 'Bitcoin’s long-term power-law trend with floor and ceiling.',
  'A straight-line fit of log price against log time since the genesis block, recalculated from all daily data. The floor and ceiling bands contain 99% of all daily closes. It is a description of the past, not a promise about the future.',
  D => { const p = powerLaw(D); return {left: PRICE_AX, vmarks: HALVINGS, series: [{type: 'band', y0: p.fit(p.hi), y1: p.fit(p.lo), fill: 'rgba(247,147,26,.07)'}, {type: 'line', name: 'Ceiling', y: p.fit(p.hi), color: RED, width: 1.2, fmt: MONEY}, {type: 'line', name: 'Fair value', y: p.fit(0), color: WHITE, width: 1.2, dash: true, fmt: MONEY}, {type: 'line', name: 'Floor', y: p.fit(p.lo), color: GREEN, width: 1.2, fmt: MONEY}, priceLine(D, {color: ORANGE, width: 1.6})]}; });
add('Price Models', 'power-law-rainbow', 'Power Law Rainbow', 'Price inside rainbow bands built from the power-law fit.',
  'Nine bands evenly spaced (in log terms) between the power-law floor and ceiling. Blue bands have been the cheapest zones historically; red the most expensive.',
  D => { const p = powerLaw(D), cols = ['#3b4cc0', '#2f7fd6', '#2bb3c0', '#3ddc84', '#b8e04a', '#ffd23f', '#ff9f1c', '#ff5c3a', '#d7263d']; const k = i => p.lo + (p.hi - p.lo) * i / 9;
    return {left: PRICE_AX, series: [...cols.map((c, i) => ({type: 'band', y0: p.fit(k(i + 1)), y1: p.fit(k(i)), fill: c + '55'})), priceLine(D, {color: WHITE, width: 1.5}), {type: 'line', name: 'Band position', y: p.res.map(r => Math.min(9, Math.max(1, Math.ceil((r - p.lo) / (p.hi - p.lo) * 9)))), axis: 'none', color: GREY, fmt: {dec: 0, suffix: ' of 9'}}]}; });
add('Price Models', 'power-law-4y-ma', 'Power Law & 4 Year MA', 'The power-law fair value against the four-year moving average.',
  'Two long-term trend measures that rarely disagree by much. Price far above both has meant overheating; price near the four-year average has meant value.',
  D => { const p = powerLaw(D); return {left: PRICE_AX, series: [priceLine(D, {color: ORANGE, width: 1.5}), {type: 'line', name: 'Power-law fair value', y: p.fit(0), color: WHITE, width: 1.3, dash: true, fmt: MONEY}, {type: 'line', name: '1458D MA', y: sma(D.c, 1458), color: BLUE, width: 1.6, fmt: MONEY}]}; });

// ===== Cycles & Halvings =====
const cycleChart = (D, anchors, mode) => {
  const cols = [BLUE, GREEN, PURPLE, YELLOW, '#ff7ab6'], series = [], maxD = 1500;
  anchors.forEach(([label, from, to], k) => {
    let a = D.T.findIndex(t => t >= Date.parse(from)), b = D.T.findIndex(t => t >= Date.parse(to)); if (a < 0) return; if (b < 0) b = D.n - 1;
    let i0 = a; if (mode !== 'halving'){ for (let i = a; i <= b; i++) if (mode === 'peak' ? D.c[i] > D.c[i0] : D.c[i] < D.c[i0]) i0 = i; }
    const xs = [], ys = []; for (let i = i0; i < D.n && i - i0 <= maxD; i++){ const v = mode === 'peak' ? (D.c[i] / D.c[i0] - 1) * 100 : D.c[i] / D.c[i0]; xs.push(i - i0); ys.push(v); if (mode === 'peak' && i - i0 > 30 && v >= 0) break; }
    const last = k === anchors.length - 1;
    series.push({type: 'line', name: `${label} (${new Date(D.T[i0]).toISOString().slice(0, 10)})`, x: xs, y: ys, color: last ? ORANGE : cols[k % 5], width: last ? 2.4 : 1.4, fmt: mode === 'peak' ? PCT : {dec: 2, suffix: '×'}});
  });
  return series;
};
add('Cycles & Halvings', 'price-after-halving', 'Price After Halving', 'Each cycle’s price multiple, starting from its halving day.',
  'Every line starts at 1× on a halving day and tracks the price multiple in the days that followed. The current cycle is orange.',
  D => { const s = cycleChart(D, [['2012 halving', '2012-11-28'], ['2016 halving', '2016-07-09'], ['2020 halving', '2020-05-11'], ['2024 halving', '2024-04-20']], 'halving'); return {xType: 'num', xName: 'Day', xLabel: 'Days since halving', X: longest(s), left: {log: true, label: 'Multiple of halving-day price', fmt: {suffix: '×'}}, series: s, refs: [{v: 1, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'compare-bull-markets', 'Compare Bull Markets', 'Each cycle measured from its bear-market low.',
  'Lines start at each cycle’s lowest close (1×) and track the multiple from there. Each bull market has been smaller in multiple terms than the last.',
  D => { const s = cycleChart(D, [['2011 cycle', '2011-08-01', '2012-06-01'], ['2015 cycle', '2014-10-01', '2015-12-31'], ['2018 cycle', '2018-09-01', '2019-03-01'], ['2022 cycle', '2022-09-01', '2023-03-01']], 'low'); return {xType: 'num', xName: 'Day', xLabel: 'Days since cycle low', X: longest(s), left: {log: true, label: 'Multiple of cycle low', fmt: {suffix: '×'}}, series: s, refs: [{v: 1, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'bear-markets', 'Bear Markets', 'Each cycle’s drawdown from its peak, lined up.',
  'Lines start at each cycle’s all-time-high close and show the percentage drop that followed. The current cycle is orange, so you can compare where it is against past bear markets.',
  D => { const s = cycleChart(D, [['2011 peak', '2011-05-01', '2011-08-01'], ['2013 peak', '2013-10-01', '2014-03-01'], ['2017 peak', '2017-10-01', '2018-03-01'], ['2021 peak', '2021-03-01', '2022-01-01'], ['2025 peak', '2025-01-01', '2026-01-01']], 'peak'); return {xType: 'num', xName: 'Day', xLabel: 'Days since cycle peak', X: longest(s), left: {label: 'Change from peak', fmt: PCT, max: 5}, series: s, refs: [{v: 0, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'halving-cycles', 'Halving Cycles', 'Price with halving dates and the 500 days around them.',
  'Shaded areas cover the 500 days before and after each halving, the stretch that has contained most of each cycle’s rally. Dashed lines mark the halvings.',
  D => ({left: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'BTC price', y: D.c, color: ORANGE, width: 1.6, fmt: MONEY}], shadeX: HALVINGS.map(h => [h.x - 500 * DAY, h.x + 500 * DAY])}));

const longest = s => s.reduce((a, b) => b.x.length > a.length ? b.x : a, []);
// shared expensive calc: days higher / profitable share
function ranks(D){ return once('ranks', () => {
  const higher = new Array(D.n), prof = new Array(D.n);
  for (let i = 0; i < D.n; i++){ let hi = 0, lo = 0; const p = D.c[i]; for (let j = 0; j < i; j++){ if (D.c[j] > p) hi++; else if (D.c[j] < p) lo++; } higher[i] = hi; prof[i] = i ? lo / i * 100 : null; }
  return {higher, prof};
}); }
function periodTable(D, kind){
  const closes = {}; D.T.forEach((t, i) => { const d = new Date(t), y = d.getUTCFullYear(), p = kind === 'm' ? d.getUTCMonth() : Math.floor(d.getUTCMonth() / 3); closes[y] = closes[y] || {}; closes[y][p] = D.c[i]; });
  const years = Object.keys(closes).map(Number).sort(), cols = kind === 'm' ? 12 : 4, rows = [];
  let prev = null;
  years.forEach(y => { const r = []; for (let p = 0; p < cols; p++){ const c = closes[y][p]; r.push(c != null && prev != null ? (c / prev - 1) * 100 : null); if (c != null) prev = c; } rows.push([y, r]); });
  return {cols: kind === 'm' ? D.MON || ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] : ['Q1', 'Q2', 'Q3', 'Q4'], rows: rows.reverse()};
}
window.BW_CHARTS = C;
})();
