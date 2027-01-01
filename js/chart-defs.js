// Batch 1 chart definitions. Each build(D) returns a spec for BWChart, or {table}/{catbars} for non-time charts.
// D: {T: ms per day, c: close, h: high, l: low, n}
window.BW_SECTIONS = ['Keys and Bones Originals', 'Moving Averages', 'Price', 'Indicators', 'Price Models', 'Stock to Flow', 'Valuation', 'Mining', 'On-chain', 'Sentiment', 'Macro', 'Priced in BTC', 'Bitcoin vs Gold', 'Cycles & Halvings', 'ETFs', 'Derivatives', 'Calculators'];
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
window.BWMemoClear = () => { for (const k in memo) delete memo[k]; };   // the static page builder clears this between charts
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

// ===== Extra panels under a chart (built.panels, drawn by infoPanel in js/charts-page.js) =====
// Each panel: {id, h, sub, find, kpis: [[value, note]], views: [[label, from, to]], spec, table: {cols, rows}, note}. Every number is worked out here from the data.
const PN = {
  day: t => { const d = new Date(t); return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; },
  mon: t => { const d = new Date(t); return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
  usd: v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)),
  pct: v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('en-US') + '%',
  // change over the n days after day i, and the lowest close on the way (null while that window is still open)
  after: (D, i, n) => i + n < D.n ? (D.c[i + n] / D.c[i] - 1) * 100 : null,
  worst: (D, i, n) => { let m = Infinity; for (let k = i + 1; k <= Math.min(D.n - 1, i + n); k++) if (D.c[k] < m) m = D.c[k]; return m === Infinity ? null : (m / D.c[i] - 1) * 100; },
  tone: v => v == null ? '<td class="na">Not yet</td>' : Math.abs(v) < .5 ? '<td>0%</td>' : `<td class="${v >= 0 ? 'up' : 'dn'}">${PN.pct(v)}</td>`
};
// index of each month's last day, plus today for the month in progress
const monthEnds = D => { const o = []; for (let i = 0; i < D.n; i++) if (i === D.n - 1 || new Date(D.T[i]).getUTCMonth() !== new Date(D.T[i + 1]).getUTCMonth()) o.push(i); return o; };
// spread month-end values over the days that follow them, so nothing is drawn before it was known
const stepOut = (D, idx, v) => { const o = new Array(D.n).fill(null); idx.forEach((i, k) => { const to = k + 1 < idx.length ? idx[k + 1] : D.n; for (let q = i; q < to; q++) o[q] = v[k]; }); return o; };

function rsiMonthlyPanel(D, idx, r){
  const runs = []; let last = -99;
  idx.forEach((i, k) => { if (r[k] != null && r[k] < 45){ if (k - last > 6) runs.push({k, i}); last = k; } });
  const done = runs.filter(x => PN.after(D, x.i, 365) != null), up = done.filter(x => PN.after(D, x.i, 365) > 0).length, now = r[r.length - 1];
  const lows = r.filter(v => v != null), lowest = Math.min(...lows), pos = lows.filter(v => v < now).length;
  return {id: 'first-below-45', h: 'What happened after it fell this low', sub: 'The first month each cycle that monthly RSI closed below 45.',
    find: `${up} of ${done.length} were higher a year later.`,
    kpis: [[now.toFixed(1), 'Monthly RSI now'], now === lowest ? [Math.min(...lows.slice(0, -1)).toFixed(1), 'The previous record low'] : [lowest.toFixed(1), 'Lowest on record'], [pos + ' of ' + (lows.length - 1), 'Past months that read lower than now'], [String(runs.length), 'Times it has fallen below 45']],
    table: {cols: ['First month below 45', 'RSI', 'Price', 'Lowest close in the next year', 'A year later'], rows: runs.map(x => [`<th scope="row">${PN.mon(D.T[x.i])}</th>`, `<td>${r[x.k].toFixed(1)}</td>`, `<td>${PN.usd(D.c[x.i])}</td>`, PN.tone(Math.min(0, PN.worst(D, x.i, 365) ?? 0)), PN.tone(PN.after(D, x.i, 365))])},
    note: 'A new stretch counts once RSI has been back above 45 for more than six months. The month in progress uses today’s price, so its reading can still change.'};
}
function bollMonthlyPanel(D){
  const idx = monthEnds(D), p = idx.map(i => Math.log(D.c[i])), n = 20, m = sma(p, n), s = rstd(p, n);
  const mid = m.map(v => v == null ? null : Math.exp(v)), up = m.map((v, k) => v == null ? null : Math.exp(v + 2 * s[k])), dn = m.map((v, k) => v == null ? null : Math.exp(v - 2 * s[k])), bw = up.map((v, k) => v == null ? null : (v - dn[k]) / mid[k] * 100);
  const sq = []; for (let k = n + 5; k < bw.length - 3; k++){ let low = true; for (let q = Math.max(n - 1, k - 9); q <= Math.min(bw.length - 1, k + 9); q++) if (bw[q] < bw[k]){ low = false; break; } if (low) sq.push(k); }
  const L = bw.length - 1, tight = sq.reduce((a, k) => bw[k] < bw[a] ? k : a, sq[0]), lastS = sq[sq.length - 1], broke = sq.filter(k => (PN.worst(D, idx[k], 365) ?? 0) < -20).length;
  const T = idx.map(i => D.T[i]);
  return {id: 'monthly', h: 'The monthly view: how tight is the squeeze?', sub: 'The same bands on monthly closes, with their width drawn below the price. Triangles mark each squeeze, when the bands were tightest.',
    find: `The last squeeze was in ${PN.mon(T[lastS])}. Bitcoin is ${PN.pct((D.c[D.n - 1] / D.c[idx[lastS]] - 1) * 100).replace(/^[+−]/, '')} ${D.c[D.n - 1] < D.c[idx[lastS]] ? 'lower' : 'higher'} since.`,
    kpis: [[Math.round(bw[L]) + '%', 'Band width now'], [Math.round(bw[tight]) + '%', `Tightest ever, ${PN.mon(T[tight])}`], [String(sq.length), 'Squeezes since 2012'], [`${broke} of ${sq.length}`, 'Fell more than 20% in the year after']],
    spec: {X: T, height: [430, 340], left: {label: 'Band width (% of the middle line)', log: true, fmt: {dec: 0, suffix: '%'}}, right: PRICE_AX,
      series: [{type: 'band', axis: 'right', y0: up, y1: dn, fill: 'rgba(77,163,255,.13)'}, {type: 'line', axis: 'right', name: '20-month average', y: mid, color: '#ffffff66', width: 1, fmt: MONEY}, {type: 'line', axis: 'right', name: 'BTC price', y: idx.map(i => D.c[i]), color: WHITE, width: 1.6, fmt: MONEY},
        {type: 'line', name: 'Band width', y: bw, color: ORANGE, width: 2, fmt: {dec: 0, suffix: '%'}}, {type: 'events', color: ORANGE, events: sq.map(k => ({x: T[k], y: bw[k], up: true}))}]},
    table: {cols: ['Squeeze', 'Band width', 'Price', 'Lowest close in the next year', 'A year later'], rows: sq.map(k => [`<th scope="row">${PN.mon(T[k])}</th>`, `<td>${Math.round(bw[k])}%</td>`, `<td>${PN.usd(D.c[idx[k]])}</td>`, PN.tone(Math.min(0, PN.worst(D, idx[k], 365) ?? 0)), PN.tone(PN.after(D, idx[k], 365))])},
    note: 'Bands are 20 months, two standard deviations, measured on the log of price. A squeeze is the tightest month within nine months either side, so it is only certain a few months later.'};
}
function netLiqPanel(D, n){
  const y = yoy(n, D), wk = []; for (let i = 0; i < D.n; i++) if (y[i] != null && D.T[i] >= Date.UTC(2012, 0, 1) && (D.n - 1 - i) % 7 === 0) wk.push(i);
  const hit = f => { const a = wk.filter(i => f(y[i]) && i + 365 < D.n); return a.length ? Math.round(a.filter(i => D.c[i + 365] > D.c[i]).length / a.length * 100) : 0; };
  let i = D.n - 1; while (i > 0 && y[i] == null) i--; let k = i; while (k > 0 && y[k - 1] != null && (y[k - 1] >= 0) === (y[i] >= 0)) k--;
  return {id: 'change', h: 'Is liquidity growing or shrinking?', sub: 'Net liquidity against the same day a year earlier. Green means more money in the system, red means less.',
    find: `Net liquidity is ${y[i] >= 0 ? 'growing' : 'shrinking'}, and has been since ${PN.mon(D.T[k])}.`,
    kpis: [[(y[i] >= 0 ? '+' : '−') + Math.abs(y[i]).toFixed(1) + '%', 'Change over the past year'], [hit(v => v >= 0) + '%', 'Of weeks while growing: bitcoin was higher a year later'], [hit(v => v < 0) + '%', 'Of weeks while shrinking: bitcoin was higher a year later'], [hit(() => true) + '%', 'Of all weeks since 2012']],
    spec: {X: D.T, xMin: Date.UTC(2012, 0, 1), height: [380, 300], left: {label: 'Change over a year', fmt: {dec: 0, suffix: '%'}}, right: PRICE_AX,
      series: [{type: 'bars', name: 'Change over a year', y, base: 0, up: 'rgba(61,220,132,.75)', down: 'rgba(255,92,92,.8)', fmt: {dec: 1, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.6, fmt: MONEY}], refs: [{v: 0, color: WHITE}]},
    note: 'Weeks close together share most of the same year, so these percentages rest on a handful of liquidity cycles, not hundreds of separate tests.'};
}
function fedPanels(D){
  const s = D.J.macro.s.WALCL, T = s.d.map(d => Date.parse(d + 'T00:00:00Z')), v = s.v.map(x => x / 1e6), px = T.map(t => { const i = Math.round((t - D.T[0]) / DAY); return i >= 0 && i < D.n ? D.c[i] : null; });
  const L = v.length - 1, MO = [12, 16, 20, 24, 28, 32], RC = ['#22d3ee', '#3ddc84', '#ffd23f', '#f7931a', '#ff5c5c', '#b18cff'], R = MO.map(m => sma(v, Math.round(m * 52.18 / 12))), above = R.filter(a => v[L] > a[L]).length;
  const a50 = sma(v, 50), a100 = sma(v, 100), X = [];
  for (let i = 100; i <= L; i++) if (a50[i - 1] != null && a100[i - 1] != null && (a50[i] > a100[i]) !== (a50[i - 1] > a100[i - 1])) X.push({i, up: a50[i] > a100[i], d: Math.round((T[i] - D.T[0]) / DAY)});
  const C2 = X.filter(x => x.d >= 0 && x.d < D.n), g = C2.filter(x => x.up), last = C2[C2.length - 1], since = last ? (D.c[D.n - 1] / D.c[last.d] - 1) * 100 : null;
  const now = Date.UTC(2100, 0, 1);
  return [{id: 'ribbon', h: 'The balance sheet against its own averages', sub: 'Six averages, from 12 to 32 months. When the balance sheet climbs back above them all, tightening is over.',
    find: above === 6 ? 'The balance sheet is above all six averages.' : `The balance sheet is above ${above} of its 6 averages.`,
    views: [['2025 to now', Date.UTC(2024, 9, 1), now], ['2019 to 2020', Date.UTC(2018, 9, 1), Date.UTC(2020, 7, 1)], ['Everything', 0, now]],
    spec: {X: T, noEnds: true, height: [420, 340], left: {label: 'USD trillions', fmt: TRIL}, series: [...R.map((y, k) => ({type: 'line', name: MO[k] + ' months', y, color: RC[k], width: 1.5, fmt: TRIL})), {type: 'line', name: 'Fed assets', y: v, color: WHITE, width: 2.6, fmt: TRIL}]},
    note: 'Compare the two views. In late 2019 the balance sheet had already turned up when the pandemic arrived in March 2020, and that is what sent it vertical.'},
  {id: 'golden-cross', h: 'Fed golden cross', sub: 'When the 50-week average of the balance sheet rises above the 100-week average. Some traders read it as the start of a bull market.',
    find: last ? `The latest ${last.up ? 'golden' : 'death'} cross was on ${PN.day(T[last.i])}. Bitcoin is ${Math.abs(Math.round(since))}% ${since >= 0 ? 'higher' : 'lower'} since.` : '',
    kpis: [[TRIL && '$' + a50[L].toFixed(2) + 'T', '50-week average'], ['$' + a100[L].toFixed(2) + 'T', '100-week average'], [String(g.length), 'Golden crosses since bitcoin began'], [String(C2.length - g.length), 'Death crosses']],
    spec: {X: T, xMin: Date.UTC(2014, 0, 1), height: [420, 340], left: {label: 'USD trillions', fmt: TRIL}, right: PRICE_AX, vmarks: C2.map(x => ({x: T[x.i], label: x.up ? 'Golden' : 'Death', color: x.up ? '#ffd23f' : '#8a8a94'})),
      series: [{type: 'line', name: 'Fed assets', y: v, color: '#ffffff77', width: 1.3, fmt: TRIL}, {type: 'line', name: '100-week average', y: a100, color: '#ffd23f', width: 1.8, fmt: TRIL}, {type: 'line', name: '50-week average', y: a50, color: BLUE, width: 1.8, fmt: TRIL}, {type: 'line', axis: 'right', name: 'BTC price', y: px, color: ORANGE, width: 1.4, fmt: MONEY}]},
    table: {cols: ['Cross', 'Date', 'Bitcoin then', 'Lowest close in the next year', 'A year later'], rows: C2.map(x => [`<th scope="row">${x.up ? 'Golden cross' : 'Death cross'}</th>`, `<td>${PN.day(T[x.i])}</td>`, `<td>${PN.usd(D.c[x.d])}</td>`, PN.tone(Math.min(0, PN.worst(D, x.d, 365) ?? 0)), PN.tone(PN.after(D, x.d, 365))])},
    note: 'Bitcoin also rose in the year after the death crosses of 2016 and 2023, so the cross on its own hasn’t separated good years from bad ones.'}];
}
function gaugeLowsPanel(D, g){
  // lowest close after each cycle top; the last one stays open until bitcoin sets a new high
  const TOPS = ['2011-06-08', '2013-12-04', '2017-12-16', '2021-11-08', '2025-10-06'].map(d => Math.round((Date.parse(d + 'T00:00:00Z') - D.T[0]) / DAY));
  const low = (a, b) => { let k = a; for (let i = a; i < Math.min(b, D.n); i++) if (D.c[i] < D.c[k]) k = i; return k; };
  const lows = TOPS.map((t, k) => { const end = k + 1 < TOPS.length ? TOPS[k + 1] : D.n, i = low(t, end); return {i, top: t, next: k + 1 < TOPS.length ? TOPS[k + 1] : null}; }), cur = lows[lows.length - 1];
  const newHigh = D.c.slice(cur.i).some(p => p > D.c[cur.top]), gv = lows.map(x => { for (let i = x.i; i > x.i - 15; i--) if (g[i] != null) return g[i]; return null; });
  return {id: 'cycle-lows', h: 'Every cycle low, lit up', sub: 'Price colored by the gauge, from cold blue to hot red. The pillars mark each day it read 15 or lower: very cold.',
    find: `At the lowest close so far this cycle, ${PN.usd(D.c[cur.i])} on ${PN.day(D.T[cur.i])}, the gauge read ${Math.round(gv[gv.length - 1])}.`,
    spec: {X: D.T, xMin: Date.UTC(2011, 9, 1), keepRainbow: true, noEnds: true, colorbar: true, height: [480, 360], right: PRICE_AX, pillars: {axis: 'right', y: D.c, on: g.map(v => v != null && v <= 15), color: '77,163,255'}, series: [{type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => g[i] == null ? null : p), colorBy: g, fmt: MONEY}, {type: 'line', axis: 'none', noLegend: true, name: 'Cycle Gauge', y: g, color: ORANGE, fmt: {dec: 0}}],
      marks: []},
    table: {cols: ['Cycle low', 'Price', 'Gauge that day', 'Fall from the high', 'Climb to the next high'], rows: lows.map((x, k) => [`<th scope="row">${PN.day(D.T[x.i])}${x.next == null && !newHigh ? ' <small>so far</small>' : ''}</th>`, `<td>${PN.usd(D.c[x.i])}</td>`, `<td>${gv[k] == null ? '–' : Math.round(gv[k])}</td>`, PN.tone((D.c[x.i] / D.c[x.top] - 1) * 100), PN.tone(x.next == null ? null : (D.c[x.next] / D.c[x.i] - 1) * 100)])},
    note: 'The climbs shrink every cycle. A low is only certain once bitcoin has set a new record high.'};
}
function ratioRsiPanel(D, idx, r, ratio){
  const lows = idx.map((i, k) => ({i, k, v: r[k]})).filter(x => x.v != null).sort((a, b) => a.v - b.v).slice(0, 6), now = r[r.length - 1], rank = r.filter(v => v != null && v < now).length + 1;
  return {id: 'lowest', h: 'The weakest months against stocks', sub: 'The six lowest monthly readings since 2018.',
    find: rank === 1 ? 'This month is the lowest reading yet.' : `This month is the ${['', '', 'second', 'third', 'fourth', 'fifth', 'sixth'][rank] || rank + 'th'}${rank < 7 ? '-lowest' : ' lowest'} reading.`,
    table: {cols: ['Month', 'RSI', 'S&P 500 units per bitcoin', 'Bitcoin a year later'], rows: lows.map(x => [`<th scope="row">${PN.mon(D.T[x.i])}</th>`, `<td>${x.v.toFixed(1)}</td>`, `<td>${ratio[x.i].toFixed(1)}</td>`, PN.tone(PN.after(D, x.i, 365))])},
    note: 'The free S&P 500 data covers ten years, so earlier bear markets aren’t in this comparison. The month in progress uses the latest prices.'};
}

// ---------- chart list ----------
const C = [];
const add = (section, id, title, desc, about, build, opts = {}) => C.push({section, id, title, desc, about, build, ...opts});

// ===== Keys and Bones Originals (computed daily by scripts/originals.js into data/originals.json) =====
const ORIG = {needs: ['originals']};
const ORIG_NOTE = ' A Keys and Bones original: the method is public in scripts/originals.js on GitHub, and nothing in it looks at the future.';
const GAUGE_ZONES = [{from: 85, to: 100, color: 'rgba(255,92,92,.10)'}, {from: 0, to: 15, color: 'rgba(77,163,255,.12)'}];
add('Keys and Bones Originals', 'cycle-gauge', 'Keys and Bones Cycle Gauge', 'One reading from 0 to 100 for where bitcoin sits in its cycle.',
  'Version 2 of the gauge averages six kinds of evidence: valuation (NUPL), trend (Mayer Multiple and weekly RSI), miners (Puell Multiple and price against the cost to mine), sentiment (Fear & Greed), leverage (futures funding) and liquidity (global M2 growth). Each is ranked from 0 to 100 against only the last four years, one halving cycle, using only data that existed that day. Ranking within a cycle matters because each cycle’s extremes have been smaller than the last, so a gauge ranked against all history could no longer reach “hot”. The faint band runs from the lowest to the highest part: a narrow band means the parts agree. The orange sturdiness band shows the same gauge built nine other ways, with 3, 5 and 6-year windows and with each part left out in turn. While it hugs the line, the reading doesn’t hang on any one choice we made. The thin purple line is version 1 (five parts ranked against all history), kept for comparison. Both versions are graded on the indicator report cards.' + ORIG_NOTE,
  D => { const g = D.o('gauge'); return {left: {label: 'Cycle Gauge (0–100)', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2011, 9, 1), zones: GAUGE_ZONES,
    series: [{type: 'band', name: 'Range of the parts', y0: D.o('gaugeLo'), y1: D.o('gaugeHi'), fill: 'rgba(255,255,255,.045)', fmt: {dec: 0}},
      {type: 'band', name: 'Sturdiness band', y0: D.o('sturdyLo'), y1: D.o('sturdyHi'), fill: 'rgba(247,147,26,.38)', fmt: {dec: 0}},
      {type: 'line', name: 'Cycle Gauge v1', y: D.o('gauge1'), color: '#b18cff55', width: 1, fmt: {dec: 1}},
      {type: 'line', name: 'Cycle Gauge', y: g, color: ORANGE, width: 1.6, fmt: {dec: 1}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => g[i] == null ? null : p), colorBy: g, fmt: MONEY}],
    refs: [{v: 85, label: 'Hot', color: RED}, {v: 50, color: GREY}, {v: 15, label: 'Cold', color: BLUE}], panels: () => [gaugeLowsPanel(D, g)]}; }, ORIG);
add('Keys and Bones Originals', 'cycle-gauge-parts', 'Cycle Gauge: The Six Parts', 'Each piece of the gauge, ranked from 0 to 100 within the last four years.',
  'The six readings the Cycle Gauge averages, so you can see what is pushing it up or down. The gauge sits in the top strip and each part gets its own strip below it. Every strip runs from 0 (the lowest reading in the past four years) to 100 (the highest); the red band marks the top 15 and the blue band the bottom 15, and the number beside each name is the latest reading, or the reading on the day you hover. Sentiment starts in 2018 and leverage in 2020; before then the gauge averages the parts that exist.' + ORIG_NOTE,
  D => { const P = [['Cycle Gauge (average of the six)', 'gauge', GREEN, 1.6], ['Valuation (NUPL)', 'parts.Valuation', ORANGE], ['Trend (Mayer Multiple + RSI)', 'parts.Trend', '#d9d9e0'], ['Miners (Puell + cost to mine)', 'parts.Miners', YELLOW], ['Sentiment (Fear & Greed)', 'parts.Sentiment', PURPLE], ['Leverage (funding rate)', 'parts.Leverage', '#ff7eb6'], ['Liquidity (global M2 growth)', 'parts.Liquidity', BLUE]];
    return {left: {label: 'Percentile (0–100)', fmt: {dec: 0}, min: 0, max: 100}, xMin: Date.UTC(2011, 9, 1), defaultRange: '4y', zones: GAUGE_ZONES, height: [900, 700],
      lanes: P.map(([n, , , w]) => ({name: n, weight: w || 1})),
      series: P.map(([n, k, c, w], i) => ({type: 'line', lane: i, name: n.replace(/ \(.*/, ''), y: D.o(k), color: c, width: w ? 2 : 1.4, fmt: {dec: 0}}))}; }, ORIG);
add('Keys and Bones Originals', 'paycheck-multiple', 'Paycheck Multiple', 'How many months of junior enlisted basic pay one bitcoin costs.',
  'Bitcoin’s price divided by the monthly basic pay of an E-4 with over two years of service, using the pay table in effect that day. Each cycle’s top and bottom have cost more months of pay than the one before. Pay history checked against published DoD pay tables; April 2025 includes the extra 10% raise for E-1 to E-4.' + ORIG_NOTE,
  D => { const m = D.o('paycheck'); return {left: {label: 'Months of E-4 pay per BTC', log: true, fmt: {dec: 1}}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'line', name: 'Months of pay', y: m, color: ORANGE, width: 1.8, fmt: {dec: 1}}, priceRight(D, m)], refs: [{v: 12, label: '1 year of pay', color: WHITE}]}; }, ORIG);
add('Keys and Bones Originals', 'work-hours', 'Work-Hours per Bitcoin', 'Bitcoin priced in hours of the average U.S. wage.',
  'Bitcoin’s price divided by average hourly earnings of all U.S. private-sector employees (BLS series CES0500000003, monthly, via FRED). Wages rise every year, so this compares cycles without inflation getting in the way. 2,080 hours is one year of full-time work.' + ORIG_NOTE,
  D => { const h = D.o('hours'); return {left: {label: 'Hours of work per BTC', log: true, fmt: {dec: 0}}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'line', name: 'Work-hours', y: h, color: BLUE, width: 1.8, fmt: {dec: 0}}, priceRight(D, h)], refs: [{v: 2080, label: '1 year full-time', color: WHITE}, {v: 40, label: '1 week', color: GREY}]}; }, ORIG);
add('Keys and Bones Originals', 'optimism-gap', 'Crowd Optimism Gap', 'How far above the price the pros’ open targets sit. Experimental.',
  'The median target of all bullish price calls in the Keys and Bones scorecard that were still open that day, divided by the price. Shown when at least three calls were open; the breaks in the line are stretches with fewer than three. When price catches up to the targets (a narrow gap), the following year has tended to be weak; when targets sit far above price, it has tended to be strong. Experimental: it rests on a few dozen calls chosen for the archive after the fact, over about two cycles, and it will be graded once it has a full cycle of its own.' + ORIG_NOTE,
  D => { const g = D.o('gap'), n = D.o('openCalls'); return {left: {label: 'Median target ÷ price', log: true, fmt: {dec: 1}}, right: {label: 'Open calls', fmt: {dec: 0}}, xMin: Date.UTC(2018, 0, 1),
    series: [{type: 'line', name: 'Optimism Gap', y: g, color: '#ff7eb6', width: 2, fmt: {dec: 2}}, {type: 'line', axis: 'right', name: 'Open calls', y: n.map((v, i) => g[i] == null ? null : v), color: '#ffffff44', width: 1, fmt: {dec: 0}}],
    refs: [{v: 1, label: 'Targets reached', color: WHITE}]}; }, ORIG);
add('Keys and Bones Originals', 'signal-consensus', 'Signal Consensus', 'How many of the proven cycle signals agree right now, weighted by their grades.',
  'Every top and bottom signal on the indicator report cards is graded A to F on how well it has called real cycle turns. This chart counts which of them are firing each day and weights each by its grade (A = 4, B = 3, C = 2, D = 1, F = 0), so an A-grade signal counts four times a D. The green line is the share of the bottom-signal weight firing; the red line is the share of the top-signal weight. A high green line means most of the signals that have worked before are calling a bottom zone. The weights use today’s grades, which were earned on this same history, so the past readings flatter the method a little; it is graded only on turns going forward from here. The Cycle Gauge is left out because it is built from several of these signals already.' + ORIG_NOTE,
  D => { const b = D.cs('bottom'), t = D.cs('top'); return {left: {label: 'Share of signal weight firing (%)', fmt: {dec: 0, suffix: '%'}, min: 0, max: 100}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'line', name: 'Bottom signals firing', y: b, color: GREEN, width: 1.8, fmt: {dec: 0, suffix: '%'}}, {type: 'line', name: 'Top signals firing', y: t, color: RED, width: 1.8, fmt: {dec: 0, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff88', width: 1, fmt: MONEY}],
    refs: [{v: 50, label: 'Half the weight', color: GREY}]}; }, {needs: ['consensus']});
const rhyme = (D, anchors, mode) => {
  // anchors: [label, from, to]; the last one is the current cycle. mode 'peak' starts at each cycle's high, 'halving' at the halving day.
  const cols = [BLUE, GREEN, PURPLE, YELLOW], paths = anchors.map(([label, from, to]) => {
    let a = D.T.findIndex(t => t >= Date.parse(from)), b = to ? D.T.findIndex(t => t >= Date.parse(to)) : a; if (a < 0) return null; if (b < 0) b = D.n - 1;
    let i0 = a; if (mode === 'peak') for (let i = a; i <= b; i++) if (D.c[i] > D.c[i0]) i0 = i;
    const y = []; for (let i = i0; i < D.n && i - i0 <= 1460; i++) y.push(D.c[i] / D.c[i0]);
    return {label, i0, y};
  }).filter(Boolean);
  const cur = paths[paths.length - 1], dc = cur.y.length - 1, scores = [], sizes = [];
  paths.slice(0, -1).forEach(p => {
    const n = Math.min(dc, p.y.length - 1); if (n < 60){ scores.push(null); return; }
    const A = [], B = []; for (let d = 0; d <= n; d++){ A.push(Math.log10(p.y[d])); B.push(Math.log10(cur.y[d])); }
    const ma = A.reduce((x, v) => x + v, 0) / A.length, mb = B.reduce((x, v) => x + v, 0) / B.length;
    let sab = 0, saa = 0, sbb = 0, mad = 0; A.forEach((v, k) => { sab += (v - ma) * (B[k] - mb); saa += (v - ma) ** 2; sbb += (B[k] - mb) ** 2; mad += Math.abs(v - B[k]); });
    const corr = sab / Math.sqrt(saa * sbb || 1);
    scores.push(Math.round(100 * Math.max(0, corr))); sizes.push(Math.sqrt(sbb / (saa || 1)));
  });
  const best = scores.reduce((bi, v, k) => v != null && (bi < 0 || v > scores[bi]) ? k : bi, -1);
  const toY = v => mode === 'peak' ? v * 100 : v;
  const fm = mode === 'peak' ? {dec: 0, suffix: '% of high'} : {dec: 2, suffix: '×'};
  const series = paths.map((p, k) => {
    const last = k === paths.length - 1, len = last ? p.y.length : Math.min(p.y.length, dc + 366), xs = [], ys = [];
    for (let d = 0; d < len; d++){ xs.push(d); ys.push(toY(p.y[d])); }
    return {type: 'line', name: last ? `${p.label} (now)` : `${p.label} · rhyme ${scores[k] ?? '–'}`, x: xs, y: ys, color: last ? ORANGE : k === best ? cols[k % 4] : cols[k % 4] + '77', width: last ? 2.6 : k === best ? 2 : 1.1, fmt: fm};
  });
  return {series, scores, sizes, best, dc, names: paths.map(p => p.label)};
};
const RHYME_PEAKS = [['2013 top', '2013-10-01', '2014-03-01'], ['2017 top', '2017-10-01', '2018-03-01'], ['2021 top', '2021-03-01', '2022-01-01'], ['2025 top', '2025-01-01', '2026-01-01']];
const RHYME_HALVINGS = [['2012 halving', '2012-11-28'], ['2016 halving', '2016-07-09'], ['2020 halving', '2020-05-11'], ['2024 halving', '2024-04-20']];
add('Keys and Bones Originals', 'cycle-rhyme', 'Cycle Rhyme Score', 'Which past cycle today’s market most resembles, counted from the cycle high.',
  'Each line starts at a cycle’s highest close (100%) and tracks price as a share of that high. The current cycle is orange. For every past cycle, the rhyme score (0–100) measures how closely the shape of its path over the same number of days matches this one: 100 means the two rose and fell in step, 0 means no resemblance. It compares shape, not size; each cycle’s swings have been smaller than the last. The best match is drawn bold and its line continues a year past today, showing what that cycle did next. It is a comparison with history, not a forecast: no two cycles have repeated exactly.' + ORIG_NOTE,
  D => { const r = rhyme(D, RHYME_PEAKS, 'peak'); return {xType: 'num', xInt: true, xName: 'Day', xLabel: 'Days since the cycle high', X: longest(r.series), left: {log: true, label: 'Price as % of the cycle high', fmt: {dec: 0, suffix: '%'}}, series: r.series, vmarks: [{x: r.dc, label: 'Today'}], refs: [{v: 100, color: WHITE}], noRange: true, rhyme: r}; });
add('Keys and Bones Originals', 'cycle-rhyme-halving', 'Cycle Rhyme Score: From the Halving', 'The same comparison, with every cycle lined up on its halving day.',
  'Each line starts at 1× on a halving day and tracks the price multiple after it. The current cycle is orange. The rhyme score (0–100) measures how closely the shape of each past cycle’s path over the same number of days matches this one (shape, not size), and the best match is drawn bold, continuing a year past today. Read it next to the version counted from the cycle high: when both point to the same past cycle, the comparison is stronger.' + ORIG_NOTE,
  D => { const r = rhyme(D, RHYME_HALVINGS, 'halving'); return {xType: 'num', xInt: true, xName: 'Day', xLabel: 'Days since the halving', X: longest(r.series), left: {log: true, label: 'Multiple of halving-day price', fmt: {suffix: '×'}}, series: r.series, vmarks: [{x: r.dc, label: 'Today'}], refs: [{v: 1, color: WHITE}], noRange: true, rhyme: r}; });
add('Keys and Bones Originals', 'miner-stress', 'Miner Stress Index', 'How squeezed bitcoin miners are, from 0 (comfortable) to 100 (under heavy stress).',
  'The average of three readings, each ranked within the last four years: hash price (what a unit of hashrate earns, low = stress), price against the electricity cost to mine (low = stress), and difficulty rising faster than price over 60 days (high = stress). Stressed miners have to sell coins and switch off machines, which has happened at every recent cycle bottom. It has also happened at plenty of other times, so high stress alone hasn’t marked a good time to buy; the track record below shows how often it paid. Price-against-cost data starts in 2016; before then the index uses the other two.' + ORIG_NOTE,
  D => { const m = D.o('stress'); return {left: {label: 'Miner Stress (0–100)', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2012, 0, 1),
    zones: [{from: 80, to: 100, color: 'rgba(255,92,92,.10)'}],
    series: [{type: 'line', name: 'Miner Stress', y: m, color: ORANGE, width: 1.3, fmt: {dec: 0}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => m[i] == null ? null : p), colorBy: m, fmt: MONEY}],
    refs: [{v: 80, label: 'Heavy stress', color: RED}, {v: 50, color: GREY}]}; }, ORIG);
add('Keys and Bones Originals', 'treasury-froth', 'Treasury Froth', 'How much the bitcoin treasury companies trade above the bitcoin they hold.',
  'mNAV is a company’s enterprise value (its shares plus debt and preferred stock, minus cash) divided by the value of its bitcoin: 2× means investors pay $2 for every $1 of bitcoin inside. When treasury stocks trade at big premiums, buyers are paying up for bitcoin exposure, which has happened late in rallies; at or below 1×, nobody is paying extra. The orange line is Strategy (MSTR), the only company with a long history, from late 2020 when bitcoin became most of its value. It uses daily share prices, share counts from its SEC filings, its bitcoin holdings as reported in its 8-K filings (weekly since late 2024) and its debt, preferred stock and cash from its quarterly filings, so it matches the way Strategy and our treasury page measure mNAV. Between reports, holdings and balance-sheet items stay at their last reported value. The combined line for all five companies on the treasury page appears once it has two weeks of daily readings.' + ORIG_NOTE,
  D => { const m = D.fr('mstr'), c = D.fr('combined'), nC = c.filter(v => v != null).length;
    const series = [{type: 'line', name: 'Strategy (MSTR) mNAV', y: m, color: ORANGE, width: 1.8, fmt: {dec: 2, suffix: '×'}}];
    if (nC >= 14) series.push({type: 'line', name: 'Five companies combined', y: c, color: WHITE, width: 2.2, fmt: {dec: 2, suffix: '×'}});
    series.push({type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff55', width: 1, fmt: MONEY});
    return {left: {log: true, label: 'mNAV (enterprise value ÷ bitcoin held)', fmt: {dec: 2, suffix: '×'}}, right: PRICE_AX, xMin: Date.UTC(2020, 11, 21),
    zones: [{from: 2, to: 100, color: 'rgba(255,92,92,.10)'}, {from: 0.01, to: 1, color: 'rgba(77,163,255,.12)'}],
    series, refs: [{v: 1, label: 'No premium', color: WHITE}, {v: 2, label: '2× premium', color: RED}]}; }, {needs: ['froth']});
add('Keys and Bones Originals', 'leverage-heat', 'Leverage Heat', 'How crowded leveraged traders are, from 0 (shorts crowded) to 100 (longs crowded).',
  'Perpetual futures traders pay a funding rate to hold their positions: positive when longs are crowded, negative when shorts are. Leverage Heat ranks the 14-day average funding rate within the last four years. Readings near 100 mean longs are paying the most they have in a cycle, which sets up long squeezes; readings near 0 mean shorts are crowded and a short squeeze gets easier. Treat it as context for how the market is positioned, and check the track record below before trading on it. It is the Leverage part of the Cycle Gauge, shown on its own with the raw funding rate below it. Funding data starts in 2020.' + ORIG_NOTE,
  D => { const h = D.o('heat'), f = D.o('funding14'); return {left: {label: 'Leverage Heat (0–100)', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2020, 5, 1), zones: GAUGE_ZONES,
    series: [{type: 'line', name: 'Leverage Heat', y: h, color: ORANGE, width: 1.3, fmt: {dec: 0}}, {type: 'line', axis: 'none', noLegend: true, name: 'Funding, 14-day avg (% per 8h)', y: f, color: GREY, fmt: {dec: 4, suffix: '%'}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => h[i] == null ? null : p), colorBy: h, fmt: MONEY}],
    refs: [{v: 85, label: 'Longs crowded', color: RED}, {v: 15, label: 'Shorts crowded', color: BLUE}]}; }, ORIG);

// ===== Moving Averages =====
add('Moving Averages', 'mayer-multiple', 'Mayer Multiple', 'Price divided by its 200-day moving average.',
  'The Mayer Multiple shows how stretched price is from its 200-day average. Readings below 1 mean price is under the average; historically, readings above 2.4 have marked overheated markets. Press Color price to shade the price line by where that day’s multiple ranks against all of history.',
  D => { const m = map2(D.c, sma(D.c, 200), (p, s) => p / s); return {left: {label: 'Mayer Multiple', log: true, fmt: {dec: 1}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'Mayer Multiple', y: m, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, m)],
    refs: [{v: 2.4, label: '2.4 overheated', color: RED}, {v: 1, label: '1.0', color: WHITE}, {v: 0.8, label: '0.8', color: GREEN}]}; });
add('Moving Averages', 'mayer-bands', 'Mayer Bands', 'Price with bands at multiples of the 200-day average.',
  'Each band is the 200-day moving average times a fixed multiple (0.6×, 0.8×, 1×, 1.6×, 2.4×). Price touching the 2.4× band has historically lined up with cycle tops, and the 0.6–0.8× zone with deep bear-market lows.',
  D => { const s = sma(D.c, 200), ks = [[0.6, BLUE], [0.8, GREEN], [1, WHITE], [1.6, YELLOW], [2.4, RED]]; return {left: PRICE_AX,
    series: [priceLine(D, {color: ORANGE, width: 1.8}), ...ks.map(([k, c]) => ({type: 'line', name: `${k}× 200D MA`, y: mul(s, k), color: c, width: 1.1, fmt: MONEY}))]}; });
const RISK = {needs: ['risk']};
add('Moving Averages', 'bubble-risk', 'Short-Term Bubble Risk', 'How far price has run above or below its 20-week average, ranked against the last four years.',
  'Each bar is how far the daily close sits above or below its 20-week (140-day) average. Bar colors and the dashed lines come from ranking that stretch against the previous four years: above the upper line is the top 10% (frothy), below the lower line the bottom 10% (washed out). Ranking against four years rather than all history keeps the lines useful as bitcoin’s swings shrink each cycle. Froth readings have usually cooled within weeks; washouts have often marked short-term lows. Built daily by Keys and Bones from the price history.',
  D => { const e = D.rk('bub'), r = D.rk('bubRank'); return {left: {label: '% above or below the 20-week average', fmt: PCT}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'bars', name: 'Stretch vs 20-week average', y: e, base: 0, colorBy: r, fmt: PCT}, {type: 'line', name: 'Froth line (top 10%, last 4 years)', y: D.rk('bubHi'), color: RED, width: 1.2, dash: true, fmt: PCT},
      {type: 'line', name: 'Washout line (bottom 10%)', y: D.rk('bubLo'), color: BLUE, width: 1.2, dash: true, fmt: PCT}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff99', width: 1, fmt: MONEY}],
    refs: [{v: 0, color: GREY}]}; }, RISK);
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
    series: [{type: 'band', y0: up, y1: dn, fill: 'rgba(77,163,255,.12)'}, {type: 'line', name: 'Upper band', y: up, color: BLUE, width: 1, fmt: MONEY}, {type: 'line', name: '20D MA', y: m, color: YELLOW, width: 1, fmt: MONEY}, {type: 'line', name: 'Lower band', y: dn, color: BLUE, width: 1, fmt: MONEY}, priceLine(D, {color: ORANGE, width: 1.6})], panels: () => [bollMonthlyPanel(D)]}; });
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
  'Green bars mean price is higher than a year ago, red bars lower. The scale is logarithmic in the growth multiple, so a gain that doubles your money (+100%) stands as tall as a loss that halves it (−50%), and both the early thousand-percent years and today’s smaller moves stay readable. The swings shrink as bitcoin matures.',
  D => { const y = map2(D.c, lag(D.c, 365), (a, b) => (a / b - 1) * 100); return {left: {label: 'YoY change (log scale)', fmt: {pct: true, signed: true}, growth: true, ticks: [-90, -75, -50, 0, 100, 300, 1000, 3000, 10000]}, right: PRICE_AX, colorbar: true,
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
  'Each bar is one calendar year’s return, from the last close of the prior year to the last close of that year (the current year is year to date). Bar length is on a growth scale, so a year that halved your money is as long as one that doubled it.',
  D => { const out = []; let prev = null, py = null; D.T.forEach((t, i) => { const y = new Date(t).getUTCFullYear(); if (y !== py && py != null){ out.push([py, prev]); } py = y; prev = D.c[i]; }); out.push([py, D.c[D.n - 1]]);
    const rows = []; for (let k = 1; k < out.length; k++) rows.push([String(out[k][0]) + (k === out.length - 1 ? ' (YTD)' : ''), (out[k][1] / out[k - 1][1] - 1) * 100]);
    return {catbars: rows.reverse(), unit: '%', growth: true}; });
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
add('Indicators', 'rsi-monthly', 'Monthly RSI (14)', 'Relative Strength Index on monthly closes, the slowest version of the signal.',
  'The same 14-period RSI calculated on monthly closes, so each reading sums up more than a year of buying and selling. It moves slowly: past bear markets bottomed out between about 40 and 49, and every cycle’s peak has been lower than the last. The current month uses today’s price and settles when the month closes.',
  D => { const idx = monthEnds(D), w = rsi(idx.map(i => D.c[i]), 14), out = stepOut(D, idx, w);
    return {left: {label: 'RSI', fmt: {dec: 0}, min: 30, max: 100}, right: PRICE_AX, colorbar: true, zones: [{from: 70, to: 100, color: 'rgba(255,92,92,.08)'}, {from: 0, to: 45, color: 'rgba(77,163,255,.12)'}],
      series: [{type: 'line', name: 'Monthly RSI', y: out, color: PURPLE, width: 1.8, fmt: {dec: 1}}, priceRight(D, out)], refs: [{v: 70, label: '70', color: RED}, {v: 45, label: '45', color: BLUE}], panels: () => [rsiMonthlyPanel(D, idx, w)]}; });
add('Indicators', 'btc-sp500-rsi', 'BTC vs S&P 500 RSI', 'Is bitcoin strong or weak against US stocks? Monthly RSI of the two, divided.',
  'Bitcoin’s price divided by the S&P 500, then a 14-month RSI of that ratio. It leaves the dollar out and asks whether bitcoin is beating stocks. High readings mean bitcoin has been running far ahead; low readings mean stocks have been winning. FRED only provides the last ten years of the S&P 500, so readings start in 2018.' + ' Data: FRED, Federal Reserve Bank of St. Louis; refreshed daily.',
  D => { const s = D.x('SP500'), q = D.c.map((p, i) => s[i] ? p / s[i] : null), all = monthEnds(D), f = q.findIndex(v => v != null), idx = all.filter(i => i >= f), w = rsi(idx.map(i => q[i]), 14), out = stepOut(D, idx, w);
    return {left: {label: 'RSI of BTC ÷ S&P 500', fmt: {dec: 0}, min: 20, max: 100}, right: {log: true, label: 'S&P 500 units per bitcoin', fmt: {dec: 1}}, colorbar: true, xMin: D.T[f], zones: [{from: 70, to: 100, color: 'rgba(255,92,92,.08)'}, {from: 0, to: 40, color: 'rgba(77,163,255,.12)'}],
      series: [{type: 'line', name: 'Monthly RSI', y: out, color: PURPLE, width: 1.8, fmt: {dec: 1}}, {type: 'dots', axis: 'right', name: 'BTC ÷ S&P 500', y: q, colorBy: out, fmt: {dec: 2}}], refs: [{v: 70, label: '70', color: RED}, {v: 40, label: '40', color: BLUE}], panels: () => [ratioRsiPanel(D, idx, w, q)]}; }, {needs: ['macro']});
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
    return {left: PRICE_AX, series: [...cols.map((c, i) => ({type: 'band', y0: p.fit(k(i + 1)), y1: p.fit(k(i)), fill: c + '55'})), priceLine(D, {color: WHITE, width: 1.5}), {type: 'line', noLegend: true, name: 'Band position', y: p.res.map(r => Math.min(9, Math.max(1, Math.ceil((r - p.lo) / (p.hi - p.lo) * 9)))), axis: 'none', color: GREY, fmt: {dec: 0, suffix: ' of 9'}}]}; });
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
  D => { const s = cycleChart(D, [['2012 halving', '2012-11-28'], ['2016 halving', '2016-07-09'], ['2020 halving', '2020-05-11'], ['2024 halving', '2024-04-20']], 'halving'); return {xType: 'num', xInt: true, xName: 'Day', xLabel: 'Days since halving', X: longest(s), left: {log: true, label: 'Multiple of halving-day price', fmt: {suffix: '×'}}, series: s, refs: [{v: 1, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'compare-bull-markets', 'Compare Bull Markets', 'Each cycle measured from its bear-market low.',
  'Lines start at each cycle’s lowest close (1×) and track the multiple from there. Each bull market has been smaller in multiple terms than the last.',
  D => { const s = cycleChart(D, [['2011 cycle', '2011-08-01', '2012-06-01'], ['2015 cycle', '2014-10-01', '2015-12-31'], ['2018 cycle', '2018-09-01', '2019-03-01'], ['2022 cycle', '2022-09-01', '2023-03-01']], 'low'); return {xType: 'num', xInt: true, xName: 'Day', xLabel: 'Days since cycle low', X: longest(s), left: {log: true, label: 'Multiple of cycle low', fmt: {suffix: '×'}}, series: s, refs: [{v: 1, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'bear-markets', 'Bear Markets', 'Each cycle’s drawdown from its peak, lined up.',
  'Lines start at each cycle’s all-time-high close and show the percentage drop that followed. The current cycle is orange, so you can compare where it is against past bear markets.',
  D => { const s = cycleChart(D, [['2011 peak', '2011-05-01', '2011-08-01'], ['2013 peak', '2013-10-01', '2014-03-01'], ['2017 peak', '2017-10-01', '2018-03-01'], ['2021 peak', '2021-03-01', '2022-01-01'], ['2025 peak', '2025-01-01', '2026-01-01']], 'peak'); return {xType: 'num', xInt: true, xName: 'Day', xLabel: 'Days since cycle peak', X: longest(s), left: {label: 'Change from peak', fmt: PCT, max: 5}, series: s, refs: [{v: 0, color: WHITE}], noRange: true}; });
add('Cycles & Halvings', 'halving-cycles', 'Halving Cycles', 'Price with halving dates and the 500 days around them.',
  'Shaded areas cover the 500 days before and after each halving, the stretch that has contained most of each cycle’s rally. Dashed lines mark the halvings.',
  D => ({left: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'BTC price', y: D.c, color: ORANGE, width: 1.6, fmt: MONEY}], shadeX: HALVINGS.map(h => [h.x - 500 * DAY, h.x + 500 * DAY])}));


// ===== Stock to Flow =====
// Block height by date: interpolated between known block timestamps; after the last anchor, 144 blocks a day.
const HEIGHTS = [['2009-01-03', 0], ['2010-12-29', 100000], ['2011-10-20', 150000], ['2012-11-28', 210000], ['2014-05-10', 300000], ['2016-07-09', 420000], ['2017-12-18', 500000], ['2020-05-11', 630000], ['2021-09-11', 700000], ['2024-04-20', 840000], ['2026-12-13', 980076]].map(([d, h]) => [Date.parse(d), h]);
const heightAt = t => { for (let i = 1; i < HEIGHTS.length; i++) if (t <= HEIGHTS[i][0]){ const [a, ha] = HEIGHTS[i - 1], [b, hb] = HEIGHTS[i]; return ha + (hb - ha) * (t - a) / (b - a); } const [a, ha] = HEIGHTS[HEIGHTS.length - 1]; return ha + (t - a) / DAY * 144; };
const supplyAt = h => { let s = 0, e = 0; while (h > 210000 * (e + 1) && e < 33){ s += 210000 * 50 / 2 ** e; e++; } return s + (h - 210000 * e) * 50 / 2 ** e; };
function s2f(D){ return once('s2f', () => {
  const H = D.T.map(heightAt), S = H.map(supplyAt);
  const ratio = n => S.map((s, i) => { const j = i - n; if (j < 0) return null; const flow = (s - S[j]) / n * 365; return flow > 0 ? s / flow : null; });
  const r463 = ratio(463), r10 = ratio(10);
  // PlanB (2019): ln(market cap) = 3.3 ln(SF) + 14.6
  const model = r => r.map((x, i) => x == null ? null : Math.exp(14.6) * Math.pow(x, 3.3) / S[i]);
  const untilHalving = H.map(h => (Math.ceil((h + 1) / 210000) * 210000 - h) / 144);
  return {H, S, r463, r10, m463: model(r463), m10: model(r10), untilHalving};
}); }
const S2F_NOTE = ' The model is PlanB’s 2019 stock-to-flow regression (market cap = e^14.6 × S2F^3.3). Supply is calculated from block height and the halving schedule. The model has drifted far above the actual price since 2021, which is part of what the chart shows.';
add('Stock to Flow', 'stock-to-flow', 'Stock to Flow Model', 'Price against the stock-to-flow model, colored by days until the next halving.',
  'Stock-to-flow compares the existing supply (stock) with new supply per year (flow). The white line is the model price using a 463-day average flow, which smooths each halving. Price dots are colored by how many days remained until the next halving: red right after, blue just before.' + S2F_NOTE,
  D => { const f = s2f(D); return {left: PRICE_AX, colorbar: true, vmarks: HALVINGS,
    series: [{type: 'line', name: 'S2F model (463D)', y: f.m463, color: WHITE, width: 1.6, fmt: MONEY}, {type: 'dots', name: 'BTC price', y: D.c, colorBy: f.untilHalving, fmt: MONEY}, {type: 'line', axis: 'none', name: 'Days to next halving', y: f.untilHalving, color: GREY, noLegend: true, fmt: {dec: 0}}]}; });
add('Stock to Flow', 's2f-10-vs-463', 'S2F Model: 10-Day vs 463-Day', 'The model price using short and long flow windows.',
  'The 10-day version uses only the last 10 days of new supply, so it jumps at every halving and wobbles with block timing. The 463-day version averages that out.' + S2F_NOTE,
  D => { const f = s2f(D); return {left: PRICE_AX, vmarks: HALVINGS, series: [priceLine(D, {color: ORANGE, width: 1.5}), {type: 'line', name: 'S2F model (10D)', y: f.m10, color: BLUE, width: 1, fmt: MONEY}, {type: 'line', name: 'S2F model (463D)', y: f.m463, color: WHITE, width: 1.6, fmt: MONEY}]}; });
add('Stock to Flow', 's2f-ratio', 'Stock to Flow Ratio', 'Years of current production needed to produce the existing supply.',
  'The ratio doubles at every halving. Above about 60, Bitcoin is scarcer by this measure than gold. It keeps rising on a fixed schedule, block by block.',
  D => { const f = s2f(D); return {left: {log: true, label: 'S2F ratio', fmt: {}}, right: PRICE_AX, vmarks: HALVINGS,
    series: [{type: 'line', name: 'S2F ratio (463D)', y: f.r463, color: ORANGE, width: 1.8, fmt: {dec: 1}}, {type: 'line', name: 'S2F ratio (10D)', y: f.r10, color: BLUE, width: 1, fmt: {dec: 1}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1, fmt: MONEY}], refs: [{v: 62, label: 'Gold ≈ 62', color: YELLOW}]}; });
add('Stock to Flow', 's2f-multiple', 'Stock to Flow Multiple', 'Price divided by the stock-to-flow model price.',
  'Above 1, price is above the model; below 1, under it. Every cycle peak through 2021 touched or exceeded the model; since 2022 it has stayed below 1, getting closest in early 2024.' + S2F_NOTE,
  D => { const f = s2f(D), m = map2(D.c, f.m463, (p, q) => p / q); return {left: {log: true, label: 'Price ÷ model', fmt: {dec: 2}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'S2F multiple', y: m, color: ORANGE, width: 1.3, fmt: {dec: 2, suffix: '×'}}, priceRight(D, m)], refs: [{v: 1, label: '1× (on the model)', color: WHITE}]}; });
add('Stock to Flow', 's2f-bands', 'Stock to Flow Bands', 'Price inside bands at multiples of the model price.',
  'Bands at 0.25×, 0.5×, 1×, 2× and 4× the 463-day model. They show how far price has wandered from the model in each cycle.' + S2F_NOTE,
  D => { const f = s2f(D), ks = [[4, RED], [2, ORANGE], [1, WHITE], [0.5, GREEN], [0.25, BLUE]]; return {left: PRICE_AX, series: [priceLine(D, {color: YELLOW, width: 1.5}), ...ks.map(([k, c]) => ({type: 'line', name: `${k}× model`, y: mul(f.m463, k), color: c, width: 1, dash: k !== 1, fmt: MONEY}))]}; });
add('Stock to Flow', 's2f-rainbow', 'Stock to Flow Rainbow', 'Rainbow bands spread evenly (in log terms) around the model.',
  'Nine bands from one-eighth of the model price to eight times it. Price in the blue bands has been cheap relative to the model; red has been expensive.' + S2F_NOTE,
  D => { const f = s2f(D), cols = ['#3b4cc0', '#2f7fd6', '#2bb3c0', '#3ddc84', '#b8e04a', '#ffd23f', '#ff9f1c', '#ff5c3a', '#d7263d'], k = i => Math.pow(2, -3 + i * 6 / 9);
    return {left: PRICE_AX, series: [...cols.map((c, i) => ({type: 'band', y0: mul(f.m463, k(i + 1)), y1: mul(f.m463, k(i)), fill: c + '55'})), priceLine(D, {color: WHITE, width: 1.5}), {type: 'line', name: 'S2F model', y: f.m463, color: '#ffffff99', width: 1, dash: true, fmt: MONEY}]}; });
add('Stock to Flow', 's2f-power-law-average', 'S2F & Power Law Average', 'The average of the stock-to-flow and power-law model prices.',
  'Two very different long-term models averaged together (geometric mean). Where they disagree, the average sits between them, and price has tracked it more closely than either one alone.' + S2F_NOTE,
  D => { const f = s2f(D), p = powerLaw(D).fit(0), avg = map2(f.m463, p, (a, b) => Math.sqrt(a * b)); return {left: PRICE_AX,
    series: [priceLine(D, {color: ORANGE, width: 1.5}), {type: 'line', name: 'S2F model', y: f.m463, color: BLUE, width: 1, dash: true, fmt: MONEY}, {type: 'line', name: 'Power law', y: p, color: GREEN, width: 1, dash: true, fmt: MONEY}, {type: 'line', name: 'Average', y: avg, color: WHITE, width: 1.8, fmt: MONEY}]}; });

// ===== Calculators =====
const fmtUSD = v => '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const fmtBTC = v => v.toLocaleString('en-US', {maximumFractionDigits: 8}) + ' BTC';
const idxOf = (D, iso) => { const t = Date.parse(iso + 'T00:00:00Z'); let i = D.T.findIndex(x => x >= t); return i < 0 ? D.n - 1 : i; };
const isoD = t => new Date(t).toISOString().slice(0, 10);
function form(fields){ return `<form class="calc" onsubmit="return false">${fields.map(f => `<label><span>${f.label}</span>${f.options ? `<select name="${f.name}">${f.options.map(([v, l]) => `<option value="${v}"${v == f.value ? ' selected' : ''}>${l}</option>`).join('')}</select>` : `<input name="${f.name}" type="${f.type || 'number'}" value="${f.value}"${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.step ? ` step="${f.step}"` : ''} inputmode="decimal">`}</label>`).join('')}</form>`; }
const vals = box => Object.fromEntries([...box.querySelectorAll('form [name]')].map(e => [e.name, e.type === 'date' || e.tagName === 'SELECT' ? e.value : +e.value]));
const stats = list => `<div class="kpis">${list.map(([l, v, cls]) => `<div><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('')}</div>`;
function calcShell(box, fields, run){
  // inputs can come from the address (?amt=500&start=2020-01-01), so a shared link opens on the same result
  let q = null; try { q = new URLSearchParams(location.search); } catch(e){}
  if (q) fields = fields.map(f => q.has(f.name) && q.get(f.name) !== '' ? Object.assign({}, f, {value: f.type === 'date' || f.options ? q.get(f.name) : +q.get(f.name)}) : f);
  box.innerHTML = form(fields) + '<div class="calc-out"></div><div class="calc-share"></div><div class="calc-chart"></div>';
  const go = () => { try { run(vals(box), box.querySelector('.calc-out'), box.querySelector('.calc-chart')); } catch(e){ box.querySelector('.calc-out').innerHTML = '<p class="note">Check the inputs.</p>'; console.error(e); } };
  box.querySelector('form').addEventListener('input', go); go();
  if (window.BWShare){
    const link = () => location.origin + location.pathname + '?' + new URLSearchParams(Object.entries(vals(box)).map(([k, v]) => [k, String(v)])).toString();
    const line = () => { const h = document.querySelector('#main h1'), k = [...box.querySelectorAll('.calc-out .kpis > div')].slice(0, 2).map(d => d.querySelector('span').textContent + ': ' + d.querySelector('b').textContent);
      return (h ? h.textContent + '. ' : '') + k.join(' · '); };
    box.querySelector('.calc-share').appendChild(BWShare.bar({url: link, text: line}));
  }
}
add('Calculators', 'dca-calculator', 'DCA Calculator', 'What buying a fixed amount on a schedule would be worth today.',
  'Dollar-cost averaging means buying the same dollar amount on a regular schedule, regardless of price. This uses real daily closing prices; fees and taxes are not included. Past results do not predict future returns.',
  D => ({calc(box){ calcShell(box, [{label: 'Amount per buy (USD)', name: 'amt', value: 100, min: 1}, {label: 'Every', name: 'freq', value: 7, options: [[1, 'Day'], [7, 'Week'], [14, 'Two weeks'], [30, 'Month']]}, {label: 'Start date', name: 'start', type: 'date', value: isoD(D.T[D.n - 1] - 4 * 365 * DAY)}, {label: 'End date', name: 'end', type: 'date', value: isoD(D.T[D.n - 1])}],
    (v, out, ch) => { const a = idxOf(D, v.start), b = idxOf(D, v.end); let btc = 0, inv = 0; const X = [], val = [], invA = [];
      for (let i = a, k = 0; i <= b; i++, k++){ if (k % v.freq === 0){ btc += v.amt / D.c[i]; inv += v.amt; } X.push(D.T[i]); val.push(btc * D.c[i]); invA.push(inv); }
      const now = btc * D.c[b], g = (now / inv - 1) * 100;
      out.innerHTML = stats([['Total invested', fmtUSD(inv)], ['Bitcoin bought', fmtBTC(+btc.toFixed(8))], ['Value on end date', fmtUSD(now)], ['Gain / loss', (g >= 0 ? '+' : '−') + Math.abs(g).toFixed(1) + '%', g >= 0 ? 'pos' : 'neg'], ['Average cost', fmtUSD(inv / btc) + ' per BTC']]);
      BWChart.create(ch, {X, left: {label: 'USD', fmt: MONEY}, series: [{type: 'band', y0: val, y1: invA, fill: 'rgba(61,220,132,.12)', neg: 'rgba(255,92,92,.14)'}, {type: 'line', name: 'Portfolio value', y: val, color: ORANGE, width: 2, fmt: MONEY}, {type: 'line', name: 'Total invested', y: invA, color: WHITE, width: 1.3, dash: true, fmt: MONEY}]}).draw();
    }); }}));
add('Calculators', 'lump-sum-vs-dca', 'Lump Sum vs DCA Backtest', 'Invest all at once, or spread it out? See how each would have done.',
  'Compares putting a full amount in on the start date with splitting it into equal weekly buys over a chosen period, then holding both to the end date. Real daily closes, no fees.',
  D => ({calc(box){ calcShell(box, [{label: 'Total amount (USD)', name: 'amt', value: 10000, min: 1}, {label: 'Spread DCA over', name: 'weeks', value: 52, options: [[13, '3 months'], [26, '6 months'], [52, '1 year'], [104, '2 years']]}, {label: 'Start date', name: 'start', type: 'date', value: isoD(D.T[D.n - 1] - 4 * 365 * DAY)}, {label: 'End date', name: 'end', type: 'date', value: isoD(D.T[D.n - 1])}],
    (v, out, ch) => { const a = idxOf(D, v.start), b = idxOf(D, v.end), per = v.amt / v.weeks, lumpBtc = v.amt / D.c[a]; let dBtc = 0, n = 0; const X = [], L = [], Dc = [];
      for (let i = a, k = 0; i <= b; i++, k++){ if (k % 7 === 0 && n < v.weeks){ dBtc += per / D.c[i]; n++; } const cash = (v.weeks - n) * per; X.push(D.T[i]); L.push(lumpBtc * D.c[i]); Dc.push(dBtc * D.c[i] + cash); }
      const lv = L[L.length - 1], dv = Dc[Dc.length - 1], win = lv >= dv ? 'Lump sum' : 'DCA';
      out.innerHTML = stats([['Lump sum ends at', fmtUSD(lv), lv >= v.amt ? 'pos' : 'neg'], ['DCA ends at', fmtUSD(dv), dv >= v.amt ? 'pos' : 'neg'], ['Winner', `${win} by ${fmtUSD(Math.abs(lv - dv))}`]]) + (n < v.weeks ? `<p class="note">The end date came before all ${v.weeks} DCA buys; the unspent ${fmtUSD((v.weeks - n) * per)} is counted as cash.</p>` : '');
      BWChart.create(ch, {X, left: {label: 'USD', fmt: MONEY}, series: [{type: 'line', name: 'Lump sum', y: L, color: ORANGE, width: 2, fmt: MONEY}, {type: 'line', name: 'DCA', y: Dc, color: BLUE, width: 2, fmt: MONEY}], refs: [{v: v.amt, label: 'Amount invested', color: GREY}]}).draw();
    }); }}));
add('Calculators', 'cagr-calculator', 'CAGR Calculator', 'Compound annual growth rate between any two dates.',
  'CAGR is the steady yearly growth rate that would turn the starting price into the ending price over the same time. The table shows trailing CAGR over common periods ending on the end date.',
  D => ({calc(box){ calcShell(box, [{label: 'Start date', name: 'start', type: 'date', value: isoD(D.T[D.n - 1] - 5 * 365 * DAY)}, {label: 'End date', name: 'end', type: 'date', value: isoD(D.T[D.n - 1])}],
    (v, out, ch) => { const a = idxOf(D, v.start), b = idxOf(D, v.end), yrs = (D.T[b] - D.T[a]) / (365.25 * DAY), m = D.c[b] / D.c[a], cagr = (Math.pow(m, 1 / yrs) - 1) * 100;
      const trail = [1, 2, 3, 4, 5, 8, 10, 12, 15].filter(y => D.T[b] - y * 365.25 * DAY >= D.T[0]).map(y => { const i = idxOf(D, isoD(D.T[b] - y * 365.25 * DAY)), c = (Math.pow(D.c[b] / D.c[i], 1 / y) - 1) * 100; return `<tr><td>${y} year${y > 1 ? 's' : ''}</td><td>${fmtUSD(D.c[i])}</td><td class="${c >= 0 ? 'pos' : 'neg'}">${c >= 0 ? '+' : '−'}${Math.abs(c).toFixed(1)}%</td></tr>`; }).join('');
      out.innerHTML = stats([['Start price', fmtUSD(D.c[a])], ['End price', fmtUSD(D.c[b])], ['Total return', `${((m - 1) * 100).toFixed(1)}% (${m.toFixed(2)}×)`, m >= 1 ? 'pos' : 'neg'], ['CAGR', `${cagr >= 0 ? '+' : '−'}${Math.abs(cagr).toFixed(1)}% a year`, cagr >= 0 ? 'pos' : 'neg']]) + `<table class="ctable"><thead><tr><th>Trailing period</th><th>Price then</th><th>CAGR</th></tr></thead><tbody>${trail}</tbody></table>`;
      BWChart.create(ch, {X: D.T.slice(a, b + 1), left: PRICE_AX, series: [{type: 'line', name: 'BTC price', y: D.c.slice(a, b + 1), color: ORANGE, width: 1.8, fmt: MONEY}]}).draw();
    }); }}));
add('Calculators', 'retirement-calculator', 'Retirement Calculator', 'Project a Bitcoin stack under growth rates you choose.',
  'A what-if tool, not a forecast. It grows your current holdings plus monthly buys at three yearly growth rates you set, then shows the yearly income a withdrawal rate would give at retirement. Real outcomes can be far worse, including large losses.',
  D => ({calc(box){ const p = D.c[D.n - 1]; calcShell(box, [{label: 'BTC you hold now', name: 'btc', value: 0.1, step: 0.001, min: 0}, {label: 'Monthly buy (USD)', name: 'mo', value: 200, min: 0}, {label: 'Years until retirement', name: 'yrs', value: 20, min: 1, max: 50}, {label: 'Low growth % a year', name: 'g1', value: 5}, {label: 'Mid growth % a year', name: 'g2', value: 15}, {label: 'High growth % a year', name: 'g3', value: 30}, {label: 'Withdrawal rate %', name: 'wd', value: 4, step: 0.5}],
    (v, out, ch) => { const months = Math.round(v.yrs * 12), path = g => { const r = Math.pow(1 + g / 100, 1 / 12); let price = p, btc = v.btc; const ys = [btc * price]; for (let m = 1; m <= months; m++){ btc += v.mo / price; price *= r; if (m % 12 === 0) ys.push(btc * price); } return {ys, btc, price}; };
      const P = [v.g1, v.g2, v.g3].map(path), X = P[0].ys.map((_, i) => i), inv = v.btc * p + v.mo * months;
      out.innerHTML = stats([['Today’s price used', fmtUSD(p)], ['You would put in', fmtUSD(inv)], ...[v.g1, v.g2, v.g3].map((g, k) => [`At ${g}% a year`, `${fmtUSD(P[k].ys[P[k].ys.length - 1])} → ${fmtUSD(P[k].ys[P[k].ys.length - 1] * v.wd / 100)}/yr income`])]) + '<p class="note">Amounts are in future dollars and ignore inflation, fees and taxes.</p>';
      BWChart.create(ch, {X, xType: 'num', xInt: true, xName: 'Year', xLabel: 'Years from now', left: {log: true, label: 'Portfolio value (USD)', fmt: MONEY}, series: [{type: 'line', name: `${v.g3}% a year`, y: P[2].ys, color: GREEN, width: 2, fmt: MONEY}, {type: 'line', name: `${v.g2}% a year`, y: P[1].ys, color: ORANGE, width: 2, fmt: MONEY}, {type: 'line', name: `${v.g1}% a year`, y: P[0].ys, color: BLUE, width: 2, fmt: MONEY}]}).draw();
    }); }}));
add('Calculators', 'loan-calculator', 'BTC-Backed Loan Calculator', 'Liquidation price, margin call price and how often history would have hit them.',
  'Enter the BTC you would post as collateral and the loan amount. The calculator shows your loan-to-value (LTV), the prices that trigger a margin call and a liquidation, and the share of past days on which BTC fell that far within the loan term. Terms vary by lender; check yours.',
  D => ({calc(box){ const p = D.c[D.n - 1]; calcShell(box, [{label: 'BTC collateral', name: 'btc', value: 1, step: 0.01, min: 0.0001}, {label: 'Loan amount (USD)', name: 'loan', value: Math.round(p * 0.4 / 100) * 100, min: 1}, {label: 'Interest rate % a year', name: 'apr', value: 12, step: 0.1}, {label: 'Term (months)', name: 'term', value: 12, min: 1, max: 60}, {label: 'Margin call at LTV %', name: 'mc', value: 70}, {label: 'Liquidation at LTV %', name: 'liq', value: 85}],
    (v, out, ch) => { const ltv = v.loan / (v.btc * p) * 100, mcP = v.loan / (v.btc * v.mc / 100), liqP = v.loan / (v.btc * v.liq / 100), interest = v.loan * v.apr / 100 * v.term / 12;
      const days = Math.round(v.term * 30.44), dropMc = 1 - mcP / p, dropLiq = 1 - liqP / p; let hitMc = 0, hitLiq = 0, tot = 0; const start = idxOf(D, '2015-01-01');
      for (let i = start; i + days < D.n; i++){ let lo = Infinity; for (let j = i + 1; j <= i + days; j++) if (D.l[j] < lo) lo = D.l[j]; const dd = 1 - lo / D.c[i]; tot++; if (dd >= dropMc) hitMc++; if (dd >= dropLiq) hitLiq++; }
      out.innerHTML = stats([['Current LTV', ltv.toFixed(1) + '%', ltv >= v.mc ? 'neg' : ''], ['Margin call if BTC falls to', `${fmtUSD(mcP)} (${dropMc > 0 ? '−' + (dropMc * 100).toFixed(0) + '%' : 'already'})`], ['Liquidation if BTC falls to', `${fmtUSD(liqP)} (${dropLiq > 0 ? '−' + (dropLiq * 100).toFixed(0) + '%' : 'already'})`, 'neg'], ['Interest over the term', fmtUSD(interest)], ['Since 2015, share of start days that hit margin call within the term', (hitMc / tot * 100).toFixed(0) + '%'], ['…and liquidation', (hitLiq / tot * 100).toFixed(0) + '%', hitLiq / tot > 0.1 ? 'neg' : '']]);
      const a = idxOf(D, isoD(D.T[D.n - 1] - 2 * 365 * DAY)); BWChart.create(ch, {X: D.T.slice(a), left: PRICE_AX, series: [{type: 'line', name: 'BTC price', y: D.c.slice(a), color: ORANGE, width: 1.6, fmt: MONEY}], refs: [{v: mcP, label: 'Margin call ' + fmtUSD(mcP), color: YELLOW}, {v: liqP, label: 'Liquidation ' + fmtUSD(liqP), color: RED}]}).draw();
    }); }}));


// ===== Batch 2 helpers (on-chain data via D.m(name, forwardFill)) =====
const ON = {needs: ['onchain']};
const val2 = D => once('val', () => {
  const sup = D.m('SplyCur', true), mc = D.m('CapMrktCurUSD'), mv = D.m('CapMVRVCur');
  let rc = map2(mc, mv, (a, b) => b ? a / b : null), last = null; rc = rc.map(v => v == null ? last : (last = v));   // realized cap, carried forward
  const mcap = map2(D.c, sup, (p, q) => p * q), mvrv = map2(mcap, rc, (a, b) => a / b), rp = map2(rc, sup, (a, b) => a / b);
  let n = 0, s1 = 0, s2 = 0; const z = mcap.map((m, i) => { if (m == null || rc[i] == null) return null; n++; s1 += m; s2 += m * m; const sd = Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2)); return sd ? (m - rc[i]) / sd : null; });
  const iss = D.m('IssTotNtv', true), fee = D.m('FeeTotNtv', true);
  const revBTC = map2(iss, fee, (a, b) => a + b), revUSD = map2(revBTC, D.c, (a, p) => a * p), issUSD = map2(iss, D.c, (a, p) => a * p), feeUSD = map2(fee, D.c, (a, p) => a * p);
  let cum = 0; const thermo = revUSD.map(v => (cum += v || 0) || null);
  return {sup, mcap, rc, mvrv, rp, z, nupl: mvrv.map(v => v == null ? null : 1 - 1 / v), iss, fee, revBTC, revUSD, issUSD, feeUSD, thermo};
});
const avgN = (a, n) => { const o = new Array(a.length).fill(null); let s = 0, c = 0; const q = []; for (let i = 0; i < a.length; i++){ const v = a[i]; q.push(v); if (v != null){ s += v; c++; } if (q.length > n){ const x = q.shift(); if (x != null){ s -= x; c--; } } o[i] = c >= Math.min(n, 3) ? s / c : null; } return o; };
const COUNT = {}, EH = {suffix: ' EH/s'};
// Hash Ribbons buy: after a capitulation (30D < 60D) of at least 14 days, the 30D crosses back above the 60D,
// then the first day price momentum is positive (10D SMA above 20D SMA).
function ribbonBuys(D, a, b){ const s10 = sma(D.c, 10), s20 = sma(D.c, 20), ev = []; let cap = 0, armed = false;
  for (let i = 1; i < D.n; i++){ if (a[i] == null || b[i] == null) continue; if (a[i] < b[i]){ cap++; armed = false; continue; }
    if (cap >= 14){ armed = true; } cap = 0;
    if (armed && s10[i] != null && s10[i] > s20[i]){ ev.push({x: D.T[i], y: D.c[i], up: true, color: GREEN}); armed = false; } }
  return ev; }
const NUPL_ZONES = [{from: 0.75, to: 2, color: 'rgba(77,163,255,.10)'}, {from: 0.5, to: 0.75, color: 'rgba(61,220,132,.08)'}, {from: 0.25, to: 0.5, color: 'rgba(255,210,63,.08)'}, {from: 0, to: 0.25, color: 'rgba(255,159,28,.08)'}, {from: -2, to: 0, color: 'rgba(255,92,92,.10)'}];
const SRC_ON = ' Data: Coin Metrics community data and Blockchain.com, refreshed daily; values that depend on price use the live price for today.';

// ===== Valuation =====
add('Valuation', 'mvrv', 'MVRV Ratio', 'Market value divided by realized value.',
  'Realized value prices every coin at the price it last moved on-chain, a rough measure of what holders paid in total. MVRV above 3.7 has marked cycle tops; below 1 means the average coin is held at a loss, which has marked cycle bottoms. Today’s value uses the live price.' + SRC_ON,
  D => { const v = val2(D); return {left: {label: 'MVRV', fmt: {dec: 1}}, right: PRICE_AX, colorbar: true, zones: [{from: 3.7, to: 10, color: 'rgba(255,92,92,.08)'}, {from: 0, to: 1, color: 'rgba(61,220,132,.08)'}],
    series: [{type: 'line', name: 'MVRV', y: v.mvrv, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, v.mvrv)], refs: [{v: 3.7, label: '3.7', color: RED}, {v: 1, label: '1.0', color: GREEN}]}; }, ON);
add('Valuation', 'mvrv-z-score', 'MVRV Z-Score', 'How unusual the gap between market and realized value is.',
  'The difference between market cap and realized cap, divided by the standard deviation of market cap up to that day. Readings above 7 have lined up with cycle tops; below 0, with the best buying zones.' + SRC_ON,
  D => { const v = val2(D); return {left: {label: 'Z-score', fmt: {dec: 0}}, right: PRICE_AX, colorbar: true, zones: [{from: 7, to: 30, color: 'rgba(255,92,92,.08)'}, {from: -5, to: 0, color: 'rgba(61,220,132,.08)'}],
    series: [{type: 'line', name: 'MVRV Z-score', y: v.z, color: ORANGE, width: 1.3, fmt: {dec: 2}}, priceRight(D, v.z)], refs: [{v: 7, label: '7', color: RED}, {v: 0, label: '0', color: GREEN}]}; }, ON);
add('Valuation', 'nupl', 'Net Unrealized Profit/Loss (NUPL)', 'The share of market value that is unrealized profit.',
  'NUPL is 1 − 1/MVRV: the fraction of Bitcoin’s market value that holders would realize as profit if everyone sold today. Bands: capitulation (below 0), hope/fear (0–0.25), optimism (0.25–0.5), belief (0.5–0.75) and euphoria (above 0.75).' + SRC_ON,
  D => { const v = val2(D); return {left: {label: 'NUPL', fmt: {dec: 2}, min: -0.6, max: 1}, right: PRICE_AX, colorbar: true, zones: NUPL_ZONES,
    series: [{type: 'line', name: 'NUPL', y: v.nupl, color: WHITE, width: 1.2, fmt: {dec: 3}}, priceRight(D, v.nupl)], refs: [{v: 0.75, label: 'Euphoria', color: BLUE}, {v: 0.5, label: 'Belief', color: GREEN}, {v: 0.25, label: 'Optimism', color: YELLOW}, {v: 0, label: 'Hope / fear', color: ORANGE}]}; }, ON);
add('Valuation', 'realized-price', 'Realized Price', 'The average price at which every coin last moved.',
  'Realized price is realized cap divided by supply: roughly the average cost basis of all coins. Price falling below it has only happened in deep bear markets. Price dots are colored by MVRV.' + SRC_ON,
  D => { const v = val2(D); return {left: PRICE_AX, colorbar: true, series: [{type: 'dots', name: 'BTC price', y: D.c, colorBy: v.mvrv, fmt: MONEY}, {type: 'line', name: 'Realized price', y: v.rp, color: WHITE, width: 2, fmt: MONEY}]}; }, ON);
add('Valuation', 'mvrv-bands', 'MVRV Bands', 'Price with realized price times fixed MVRV levels.',
  'Each band is realized price times an MVRV level: 0.8× (deep value), 1× (realized price), 2×, 3× and 3.7× (historically overheated). It turns the MVRV ratio into price levels you can watch.' + SRC_ON,
  D => { const v = val2(D), ks = [[3.7, RED], [3, ORANGE], [2, YELLOW], [1, WHITE], [0.8, GREEN]]; return {left: PRICE_AX, series: [priceLine(D, {color: '#ff9f1c', width: 1.6}), ...ks.map(([k, c]) => ({type: 'line', name: `${k}× realized`, y: mul(v.rp, k), color: c, width: 1.1, dash: k !== 1, fmt: MONEY}))]}; }, ON);
add('Valuation', 'market-vs-realized-cap', 'Market Cap vs Realized Cap', 'Bitcoin’s market value against its realized value.',
  'The orange line is price × supply. The white line is realized cap, which moves slowly because it only changes when coins move. The gap between them is unrealized profit or loss.' + SRC_ON,
  D => { const v = val2(D); return {left: {log: true, label: 'USD', fmt: MONEY}, series: [{type: 'line', name: 'Market cap', y: v.mcap, color: ORANGE, width: 1.5, fmt: MONEY}, {type: 'line', name: 'Realized cap', y: v.rc, color: WHITE, width: 1.6, fmt: MONEY}]}; }, ON);
add('Valuation', 'thermocap-multiple', 'Thermocap Multiple', 'Market cap divided by everything ever paid to miners.',
  'Thermocap is the cumulative dollar value of all block rewards and fees paid to miners, a measure of what has been spent securing the network. Market cap at a high multiple of it has marked overheated markets.' + SRC_ON,
  D => { const v = val2(D), m = map2(v.mcap, v.thermo, (a, b) => b > 1e6 ? a / b : null); return {left: {log: true, label: 'Market cap ÷ thermocap', fmt: {}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'Thermocap multiple', y: m, color: ORANGE, width: 1.3, fmt: {dec: 1, suffix: '×'}}, priceRight(D, m)]}; }, ON);
add('Valuation', 'price-models-combo', 'S2F, Realized Price & 200 Week MA', 'Three long-term models on one chart, with price colored by RSI.',
  'Stock-to-flow (an optimistic ceiling in recent years), the 200-week moving average (a long-term floor) and realized price (average cost basis) together. Price dots are colored by the 14-day RSI.' + SRC_ON,
  D => { const v = val2(D), f = s2f(D), r = rsi(D.c, 14); return {left: PRICE_AX, colorbar: true, series: [{type: 'dots', name: 'BTC price', y: D.c, colorBy: r, fmt: MONEY}, {type: 'line', name: 'S2F model', y: f.m463, color: BLUE, width: 1.2, dash: true, fmt: MONEY}, {type: 'line', name: 'Realized price', y: v.rp, color: WHITE, width: 1.6, fmt: MONEY}, {type: 'line', name: '200W MA', y: sma(D.c, 1400), color: GREEN, width: 1.6, fmt: MONEY}]}; }, ON);

// ===== Mining =====
add('Mining', 'hashrate', 'Hashrate', 'Total computing power securing Bitcoin.',
  'Estimated network hashrate in exahashes per second, with its 30-day average. Hashrate tends to follow price with a lag as miners add or switch off machines.' + SRC_ON,
  D => { const h = D.m('HashRate').map(v => v == null ? null : v / 1e6); return {left: {log: true, label: 'Hashrate', fmt: {si: 'H/s', mult: 1e18}}, right: PRICE_AX,
    series: [{type: 'line', name: 'Hashrate', y: h, color: '#ffffff55', width: 1, fmt: EH}, {type: 'line', name: '30D average', y: avgN(h, 30), color: ORANGE, width: 1.8, fmt: EH}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1.1, fmt: MONEY}]}; }, ON);
add('Mining', 'difficulty', 'Mining Difficulty', 'How hard it is to find a block.',
  'Difficulty adjusts every 2,016 blocks (about two weeks) so that blocks keep arriving about every 10 minutes no matter how much hashrate joins or leaves.' + SRC_ON,
  D => ({left: {log: true, label: 'Difficulty', fmt: {}}, right: PRICE_AX, series: [{type: 'line', name: 'Difficulty', y: D.m('DiffMean', true), color: ORANGE, width: 1.6, fmt: {}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1.1, fmt: MONEY}]}), ON);
add('Mining', 'difficulty-adjustments', 'Difficulty Adjustments', 'Every difficulty change, plus a live estimate of the next one.',
  'Each bar is one difficulty adjustment and its percentage change. The cards above show the current epoch’s progress and mempool.space’s live estimate for the next adjustment.' + SRC_ON,
  D => { const d = D.m('DiffMean'), X = [], Y = []; let base = null, bi = -9; for (let i = 1; i < D.n; i++){ if (d[i] == null || d[i - 1] == null || !d[i - 1]) continue; const c = d[i] / d[i - 1] - 1; if (Math.abs(c) > 0.0005){ if (i - bi <= 3 && Y.length){ Y[Y.length - 1] = (d[i] / base - 1) * 100; X[X.length - 1] = D.T[i]; } else { base = d[i - 1]; X.push(D.T[i]); Y.push(c * 100); } bi = i; } }
    return {X, left: {label: 'Change per adjustment', fmt: PCT}, defaultRange: '4y', series: [{type: 'bars', name: 'Adjustment', x: X, y: Y, base: 0, up: GREEN, down: RED, widthK: 0.7, fmt: PCT}], refs: [{v: 0, color: GREY}],
      kpis: async () => { const r = await fetch('https://mempool.space/api/v1/difficulty-adjustment'); const j = await r.json(); return [['Epoch progress', j.progressPercent.toFixed(1) + '%'], ['Estimated next change', (j.difficultyChange >= 0 ? '+' : '−') + Math.abs(j.difficultyChange).toFixed(2) + '%', j.difficultyChange >= 0 ? 'pos' : 'neg'], ['Blocks remaining', j.remainingBlocks.toLocaleString('en-US')], ['Estimated date', new Date(j.estimatedRetargetDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})]]; }}; }, ON);
add('Mining', 'hash-ribbons', 'Hash Ribbons', 'Miner capitulation and recovery signals from hashrate.',
  'When the 30-day average hashrate falls below the 60-day average, miners are switching off (capitulation, shaded red). A green marker is the classic buy signal: after at least 14 days of capitulation, the 30-day crosses back above the 60-day and price momentum turns up (10-day average above 20-day). It has often come near the end of bear markets.' + SRC_ON,
  D => { const h = D.m('HashRate').map(v => v == null ? null : v / 1e6), a = avgN(h, 30), b = avgN(h, 60);
    return {left: {log: true, label: 'Hashrate', fmt: {si: 'H/s', mult: 1e18}}, right: PRICE_AX, series: [{type: 'band', y0: a, y1: b, fill: 'rgba(61,220,132,.0)', neg: 'rgba(255,92,92,.35)'}, {type: 'line', name: '30D hashrate', y: a, color: ORANGE, width: 1.4, fmt: EH}, {type: 'line', name: '60D hashrate', y: b, color: BLUE, width: 1.4, fmt: EH}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1, fmt: MONEY}, {type: 'events', axis: 'right', events: ribbonBuys(D, a, b)}]}; }, ON);
add('Mining', 'puell-multiple', 'Puell Multiple', 'Daily miner issuance value versus its yearly average.',
  'The dollar value of newly issued coins each day divided by its 365-day average. Above about 4 has marked tops, when miners earn far more than usual; below 0.5 has marked bottoms, when mining is barely profitable.' + SRC_ON,
  D => { const v = val2(D), pm = map2(v.issUSD, avgN(v.issUSD, 365), (a, b) => b ? a / b : null); return {left: {log: true, label: 'Puell Multiple', fmt: {dec: 1}}, right: PRICE_AX, colorbar: true, zones: [{from: 4, to: 100, color: 'rgba(255,92,92,.08)'}, {from: 0.01, to: 0.5, color: 'rgba(61,220,132,.08)'}],
    series: [{type: 'line', name: 'Puell Multiple', y: pm, color: ORANGE, width: 1.2, fmt: {dec: 2}}, priceRight(D, pm)], refs: [{v: 4, label: '4', color: RED}, {v: 0.5, label: '0.5', color: GREEN}]}; }, ON);
add('Mining', 'miner-revenue', 'Miner Revenue', 'Daily block rewards plus fees, in US dollars.',
  'Everything miners earn in a day: new coins plus transaction fees, valued at that day’s price, with a 30-day average.' + SRC_ON,
  D => { const v = val2(D); return {left: {log: true, label: 'USD per day', fmt: MONEY}, series: [{type: 'line', name: 'Daily revenue', y: v.revUSD, color: '#ffffff44', width: 1, fmt: MONEY}, {type: 'line', name: '30D average', y: avgN(v.revUSD, 30), color: ORANGE, width: 1.8, fmt: MONEY}]}; }, ON);
add('Mining', 'fee-share', 'Fees as % of Miner Revenue', 'How much of miners’ income comes from fees.',
  'The block subsidy halves every four years, so fees will eventually need to pay for security. This shows the share of miner revenue that already comes from fees.' + SRC_ON,
  D => { const v = val2(D), f = map2(v.fee, v.revBTC, (a, b) => b ? a / b * 100 : null); return {left: {label: 'Fee share', fmt: PCT, min: 0}, right: PRICE_AX,
    series: [{type: 'line', name: 'Daily', y: f, color: '#ffffff44', width: 1, fmt: PCT}, {type: 'line', name: '30D average', y: avgN(f, 30), color: ORANGE, width: 1.8, fmt: PCT}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}]}; }, ON);
add('Mining', 'hash-price', 'Hash Price', 'What one petahash per second earns in a day.',
  'Miner revenue in dollars per day divided by hashrate, in USD per PH/s per day. It is the best single measure of mining profitability, and it trends down as hashrate grows faster than price.' + SRC_ON,
  D => { const v = val2(D), h = D.m('HashRate', true), hp = map2(v.revUSD, h, (a, b) => b ? a / (b / 1000) : null); return {left: {log: true, label: 'USD per PH/s per day', fmt: MONEY}, defaultRange: '4y',
    series: [{type: 'line', name: 'Hash price', y: hp, color: '#ffffff55', width: 1, fmt: MONEY}, {type: 'line', name: '7D average', y: avgN(hp, 7), color: ORANGE, width: 1.8, fmt: MONEY}]}; }, ON);
// price against the price 210,000 blocks (one halving period) earlier, on real block counts
function epochs(D){ return once('epochs', () => {
  D.m('BlkCnt'); const s = ((D.J.onchain || {}).m || {}).BlkCnt, N = 210000; if (!s) return null;
  let h = 0; const at = [], t0 = Date.parse(s.start + 'T00:00:00Z'); s.v.forEach(v => { h += v || 0; at.push(h); });
  const off = Math.round((D.T[0] - t0) / DAY), H = D.T.map((_, i) => at[Math.min(at.length - 1, i + off)]), day = b => { const k = at.findIndex(v => v >= b); return k < 0 ? null : k - off; };
  let k = 0; const g = D.c.map((c, i) => { const b = H[i] - N; if (b < H[0]) return null; while (H[k + 1] <= b) k++; return c / D.c[k]; });
  return {H, g, day, now: H[H.length - 1]};
}); }
add('Cycles & Halvings', 'epoch-growth', 'Epoch Growth', 'Today’s price against the price 210,000 blocks ago.',
  'Bitcoin keeps time in blocks. Every 210,000 of them, about four years, is one halving period, or epoch. This divides each day’s price by the price exactly one epoch earlier, so 2× means bitcoin doubled over the last 210,000 blocks. Below 1× would mean someone who bought one epoch ago had lost money. The line starts in 2014, once there were two epochs of prices to compare, and the growth has shrunk with every cycle. It has never dropped under 1×, though nothing says it can’t.' + SRC_ON,
  D => { const e = epochs(D); if (!e) return {empty: 'The block counts for this chart didn’t load. Please try again shortly.'}; const {g, day, now} = e;
    return {left: {log: true, label: 'Price ÷ price one epoch ago', fmt: {suffix: '×'}}, right: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'Epoch growth', y: g, color: ORANGE, width: 2, fmt: {dec: 2, suffix: '×'}}, priceRight(D, g)], refs: [{v: 1, label: '1× (no growth)', color: RED}],
      panels: () => { const rows = [], E = Math.floor(now / 210000); for (let q = 1; q <= E; q++){ const a = Math.max(0, day(q * 210000)), end = (q + 1) * 210000 <= now, b = end ? day((q + 1) * 210000) : D.n - 1; let hi = 0; for (let i = a; i <= b; i++) hi = Math.max(hi, D.c[i]);
          rows.push([`<th scope="row">Epoch ${q + 1}, from ${isoD(D.T[a]).slice(0, 4)}</th>`, ...[fmtUSD(D.c[a]), end ? fmtUSD(D.c[b]) : fmtUSD(D.c[b]) + ' so far', (D.c[b] / D.c[a]).toFixed(1) + '×', (hi / D.c[a]).toFixed(1) + '×'].map(v => `<td>${v}</td>`)]); }
        const ok = g.filter(v => v != null), lo = Math.min(...ok), left = (E + 1) * 210000 - now;
        return [{id: 'epochs', h: 'Epoch by epoch', sub: 'From one halving to the next, on daily closes.', kpis: [[g[g.length - 1].toFixed(2) + '×', 'over the last 210,000 blocks'], [lo.toFixed(2) + '×', 'the lowest it has been'], [left.toLocaleString('en-US'), 'blocks left in this epoch']],
          table: {cols: ['Epoch', 'Price at the start', 'Price at the end', 'Growth', 'Highest close against the start'], rows}, note: 'Epoch 1, from 2009 to 2012, had no price for its first 18 months.'}]; }}; }, ON);
add('Mining', 'block-subsidy', 'Block Subsidy', 'New bitcoin per block, halving every 210,000 blocks.',
  'The reward started at 50 BTC per block in 2009 and halves every 210,000 blocks (about four years). It is 3.125 BTC since April 2024 and drops to 1.5625 at the next halving.',
  D => ({left: {log: true, label: 'BTC per block', fmt: {}}, right: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'Block subsidy', y: D.T.map(t => 50 / 2 ** Math.floor(heightAt(t) / 210000)), color: ORANGE, width: 2, fmt: {dec: 4, suffix: ' BTC'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: WHITE, width: 1, fmt: MONEY}]}));
// how fast new coins dilute the existing ones, from actual daily issuance
add('Mining', 'issuance-rate', 'Issuance Rate', 'How fast new bitcoin is added to the supply, per year.',
  'New coins mined over the past 90 days, scaled to a year and divided by all the coins that exist. It’s bitcoin’s own inflation rate, and it halves about every four years. Miners supplied less than 2% a year after the 2020 halving, and since the 2024 halving bitcoin’s supply has grown more slowly than gold’s, which miners add to by about 1.6% a year. The line wobbles because blocks don’t arrive at a perfectly even pace.' + SRC_ON,
  D => { const iss = D.m('IssTotNtv'), sup = D.m('SplyCur', true), a = avgN(iss, 90), y = map2(a, sup, (x, s) => s ? x * 365.25 / s * 100 : null);
    return {left: {log: true, label: 'New supply per year', fmt: PCT}, right: PRICE_AX, vmarks: HALVINGS, series: [{type: 'line', name: 'Issuance rate', y, color: ORANGE, width: 2.2, fmt: {dec: 2, suffix: '%'}}, priceRight(D, y)], refs: [{v: 1.6, label: 'Gold ≈ 1.6%', color: YELLOW}, {v: 2, label: 'Fed’s 2% inflation goal', color: GREY}]}; }, ON);
add('Mining', 'node-count', 'Node Count', 'Computers around the world checking every bitcoin transaction.',
  'A node is a computer that keeps its own copy of bitcoin’s rules and history, and rejects anything that breaks them. The more there are, the harder bitcoin is to change or switch off. “Reachable” nodes accept connections from strangers and can be counted directly. Most sit behind home routers and can’t be, so their number is an estimate, and the total depends heavily on it. Data: Luke Dashjr, a long-time developer who maintains the Bitcoin Knots software, refreshed daily. The sudden cliffs and jumps mostly come from how the counting is done, not from thousands of people switching off at once, so read the 30-day line and not the daily one. Other counters use other methods and get different totals.',
  D => { const j = D.J && D.J.nodes; if (!j || !j.d || !j.d.length) return {empty: 'Node counts arrive with the next daily update.'};
    const m = {}; j.d.forEach((d, i) => m[d] = i); const pick = f => D.T.map(t => { const i = m[isoD(t)]; return i == null ? null : f(i); }), tot = pick(i => j.l[i] + j.u[i]), lis = pick(i => j.l[i]);
    return {xMin: Date.parse(j.d[0]), left: {label: 'All nodes (estimate)', fmt: {}, min: 0}, right: {label: 'Reachable nodes', fmt: {}, min: 0}, series: [{type: 'line', name: 'Daily estimate', y: tot, color: '#ffffff44', width: 1, noLegend: true, fmt: {dec: 0}}, {type: 'line', name: 'All nodes (30D average)', y: avgN(tot, 30), color: ORANGE, width: 2.2, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'Reachable nodes (30D average)', y: avgN(lis, 30), color: BLUE, width: 1.8, fmt: {dec: 0}}]}; }, {needs: ['nodes']});
add('Mining', 'supply-schedule', 'Supply Schedule', 'Bitcoin’s fixed issuance schedule through 2140.',
  'Total supply by year, calculated from the halving schedule. More than 95% of all bitcoin has already been mined; the last fraction trickles out until around 2140.',
  D => { const X = [], Y = [], L = []; for (let y = 2009; y <= 2140; y++){ const s = supplyAt(Math.max(0, (y - 2009) * 52560 + 52560)); X.push(y); Y.push(Math.min(s, 21e6)); L.push(21e6 - Math.min(s, 21e6)); }
    const now = supplyAt(heightAt(Date.now()));
    return {X, xType: 'num', xInt: true, xName: 'Year', xLabel: 'Year (end of)', left: {label: 'BTC', fmt: {}, min: 0, max: 21.5e6}, series: [{type: 'line', name: 'Total supply', y: Y, color: ORANGE, width: 2.2, fmt: {dec: 0, suffix: ' BTC'}}, {type: 'line', name: 'Left to mine', y: L, color: BLUE, width: 1.4, fmt: {dec: 0, suffix: ' BTC'}}], refs: [{v: 21e6, label: '21 million cap', color: WHITE}, {v: now, label: `Today ≈ ${(now / 1e6).toFixed(2)}M (${(now / 21e6 * 100).toFixed(1)}%)`, color: GREEN}], noRange: true}; });

// ----- energy and the cost to mine (data/energy.json, built by scripts/energy.js) -----
const EN = {needs: ['energy']};
const EN_NOTE = ' An estimate: the difficulty and fees give the hashes needed per bitcoin, and a fleet model built from published Antminer specs gives the energy per hash (checked against Cambridge’s power estimates). Electricity only; machines, buildings and staff are extra. Method and caveats on the Energy page.';
const ENX = Date.UTC(2016, 0, 1);
const SHUT_COL = {'Antminer S9': GREY, 'Antminer S19 Pro': RED, 'Antminer S19 XP': YELLOW, 'Antminer S21': GREEN, 'Antminer S21 XP': BLUE, 'Antminer S23': PURPLE};
add('Mining', 'cost-to-mine', 'Cost to Mine One Bitcoin', 'The network’s electricity bill per bitcoin, at 3, 5 and 7 cents per kWh.',
  'What the average miner pays in electricity for each bitcoin it earns, at three power prices. Industrial miners mostly pay between 3 and 7 cents per kWh; the orange line is 5 cents. When price falls to the line, the average miner is working for nothing.' + EN_NOTE,
  D => ({left: {log: true, label: 'USD per bitcoin', fmt: MONEY}, xMin: ENX,
    series: [{type: 'band', name: 'Cost between 3¢ and 7¢', y0: D.en('cost3'), y1: D.en('cost7'), fill: 'rgba(247,147,26,.2)'}, {type: 'line', name: 'Cost at 5¢/kWh', y: D.en('cost5'), color: ORANGE, width: 2, fmt: MONEY},
      {type: 'line', name: 'BTC price', y: D.c, color: WHITE, width: 1.4, fmt: MONEY}]}), EN);
add('Mining', 'production-cost-multiple', 'Production Cost Multiple', 'Price divided by the 5-cent cost to mine a bitcoin.',
  'Below 1, the average miner pays more for power than the bitcoin is worth; above 3, price is far ahead of what it costs to make. Since 2016, readings between 1 and 1.5 were followed by a higher price a year later almost every time, and readings above 3 mostly by a lower one, in both halves of the history. It rests on about three cycle bottoms, so treat it as a temperature, not a trigger.' + EN_NOTE,
  D => { const m = D.en('pcm'); return {left: {log: true, label: 'Price ÷ cost to mine', fmt: {dec: 1, suffix: '×'}}, right: PRICE_AX, colorbar: true, xMin: ENX,
    zones: [{from: 0.01, to: 1, color: 'rgba(77,163,255,.14)'}, {from: 3, to: 100, color: 'rgba(255,92,92,.10)'}],
    series: [{type: 'line', name: 'Production Cost Multiple', y: m, color: ORANGE, width: 1.6, fmt: {dec: 2, suffix: '×'}}, priceRight(D, m)], refs: [{v: 1, label: 'Price = cost', color: WHITE}, {v: 3, label: '3×', color: RED}]}; }, EN);
add('Mining', 'shutdown-prices', 'Miner Shutdown Prices', 'The price below which each Antminer generation loses money on power.',
  'The bitcoin price at which a machine’s electricity bill at 5 cents per kWh eats everything it earns. Below its line, running it loses money, so older machines switch off first and hashrate stalls. The lines rise with the difficulty and double at each halving.' + EN_NOTE,
  D => ({left: {log: true, label: 'USD per bitcoin', fmt: MONEY}, xMin: ENX,
    series: Object.keys(SHUT_COL).map(k => ({type: 'line', name: k.replace('Antminer ', '') + ' shutdown', y: D.en('shut.' + k), color: SHUT_COL[k], width: 1.5, fmt: MONEY})).concat([{type: 'line', name: 'BTC price', y: D.c, color: WHITE, width: 1.5, fmt: MONEY}])}), EN);
add('Mining', 'network-power', 'Network Power and Efficiency', 'How much electricity bitcoin mining draws, and how efficient the average machine is.',
  'Our estimate of the network’s power draw in gigawatts (1 GW running for a year is about 8.8 TWh), with the average machine’s efficiency in joules per terahash on the right. Hashrate keeps growing faster than machines improve, so power use keeps rising.' + EN_NOTE,
  D => ({left: {label: 'Gigawatts', fmt: {dec: 0, suffix: ' GW'}, min: 0}, right: {log: true, label: 'Joules per terahash', fmt: {}}, xMin: ENX,
    series: [{type: 'line', name: 'Power draw', y: D.en('gw'), color: GREEN, width: 2, fmt: {dec: 1, suffix: ' GW'}}, {type: 'line', axis: 'right', name: 'Average machine (J/TH)', y: D.en('eff'), color: BLUE, width: 1.6, fmt: {dec: 1}},
      {type: 'line', axis: 'right', name: 'Best machine shipping (J/TH)', y: D.en('front'), color: GREY, width: 1.2, dash: true, fmt: {dec: 1}}]}), EN);
add('Mining', 'energy-per-bitcoin', 'Energy per Bitcoin', 'Kilowatt-hours of electricity spent to mine one bitcoin.',
  'The electricity the network spends for each bitcoin it earns. It jumps at every halving, when the reward is cut but the work stays the same, and otherwise moves with hashrate and machine efficiency.' + EN_NOTE,
  D => { const k = D.en('kwh'); return {left: {log: true, label: 'kWh per bitcoin', fmt: {}}, right: PRICE_AX, colorbar: true, xMin: ENX, vmarks: HALVINGS,
    series: [{type: 'line', name: 'kWh per bitcoin', y: k, color: YELLOW, width: 1.8, fmt: {dec: 0}}, priceRight(D, k)]}; }, EN);

// ===== On-chain =====
add('On-chain', 'blocks-per-day', 'Blocks per Day', 'How many blocks were mined each day.',
  'The target is 144 blocks a day (one every 10 minutes). More blocks mean hashrate grew faster than the last difficulty adjustment expected; fewer mean it shrank.' + SRC_ON,
  D => { const b = D.m('BlkCnt'); return {left: {label: 'Blocks', fmt: {}}, defaultRange: '1y', series: [{type: 'bars', name: 'Blocks', y: b, base: 144, up: 'rgba(61,220,132,.7)', down: 'rgba(255,92,92,.7)', fmt: {dec: 0}}, {type: 'line', name: '14D average', y: avgN(b, 14), color: ORANGE, width: 1.8, fmt: {dec: 1}}], refs: [{v: 144, label: '144 target', color: WHITE}]}; }, ON);
add('On-chain', 'block-time', 'Average Block Time', 'Minutes between blocks, 7-day average.',
  'Calculated from the number of blocks each day. Difficulty adjustments pull it back toward the 10-minute target.' + SRC_ON,
  D => { const b = avgN(D.m('BlkCnt'), 7), t = b.map(v => v ? 1440 / v : null); return {left: {label: 'Minutes', fmt: {dec: 1}}, defaultRange: '4y', series: [{type: 'line', name: 'Block time (7D)', y: t, color: ORANGE, width: 1.5, fmt: {dec: 2, suffix: ' min'}}], refs: [{v: 10, label: '10 minutes', color: WHITE}]}; }, ON);
add('On-chain', 'transactions', 'Daily Transactions', 'Confirmed transactions per day.',
  'The number of on-chain transactions each day with a 30-day average.' + SRC_ON,
  D => { const t = D.m('TxCnt'); return {left: {log: true, label: 'Transactions', fmt: COUNT}, series: [{type: 'line', name: 'Daily', y: t, color: '#ffffff44', width: 1, fmt: {dec: 0}}, {type: 'line', name: '30D average', y: avgN(t, 30), color: ORANGE, width: 1.8, fmt: {dec: 0}}]}; }, ON);
add('On-chain', 'active-addresses', 'Active Addresses', 'Unique addresses sending or receiving each day.',
  'A rough measure of on-chain activity. One person can use many addresses and exchanges batch many users, so treat it as a trend, not a user count.' + SRC_ON,
  D => { const a = D.m('AdrActCnt'); return {left: {log: true, label: 'Addresses', fmt: COUNT}, right: PRICE_AX, series: [{type: 'line', name: 'Active addresses (30D avg)', y: avgN(a, 30), color: ORANGE, width: 1.8, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}]}; }, ON);
add('On-chain', 'fees-per-day', 'Fees per Day', 'Total transaction fees paid each day.',
  'Shown in US dollars, with the BTC amount in the readout. Fee spikes line up with periods of heavy demand for block space.' + SRC_ON,
  D => { const v = val2(D); return {left: {log: true, label: 'USD per day', fmt: MONEY}, series: [{type: 'line', name: 'Fees (USD)', y: v.feeUSD, color: '#ffffff44', width: 1, fmt: MONEY}, {type: 'line', name: '30D average', y: avgN(v.feeUSD, 30), color: ORANGE, width: 1.8, fmt: MONEY}, {type: 'line', axis: 'none', name: 'Fees (BTC)', y: v.fee, color: GREY, noLegend: true, fmt: {dec: 2, suffix: ' BTC'}}]}; }, ON);
add('On-chain', 'fees-per-block', 'Fees per Block', 'Average fees in each block, in BTC.',
  'Daily fees divided by blocks mined. Compare it with the 3.125 BTC block subsidy to see how much fees add to each block’s reward.' + SRC_ON,
  D => { const f = map2(D.m('FeeTotNtv'), D.m('BlkCnt'), (a, b) => b ? a / b : null); return {left: {log: true, label: 'BTC per block', fmt: {}}, defaultRange: '4y', series: [{type: 'line', name: 'Fees per block', y: f, color: '#ffffff55', width: 1, fmt: {dec: 4, suffix: ' BTC'}}, {type: 'line', name: '14D average', y: avgN(f, 14), color: ORANGE, width: 1.8, fmt: {dec: 4, suffix: ' BTC'}}]}; }, ON);
add('On-chain', 'transaction-volume', 'Transaction Volume', 'Estimated dollar value moved on-chain each day.',
  'Blockchain.com’s estimate of the value of transactions each day, excluding change outputs, with a 30-day average.' + SRC_ON,
  D => { const t = D.m('bc_txvolusd'); return {left: {log: true, label: 'USD per day', fmt: MONEY}, series: [{type: 'line', name: 'Daily', y: t, color: '#ffffff44', width: 1, fmt: MONEY}, {type: 'line', name: '30D average', y: avgN(t, 30), color: ORANGE, width: 1.8, fmt: MONEY}]}; }, ON);
add('On-chain', 'nvt', 'NVT Ratio', 'Market cap divided by on-chain transaction volume.',
  'Network Value to Transactions works like a price-to-earnings ratio for the network: market cap divided by the 90-day average daily transaction volume. High values mean the price is running ahead of on-chain use.' + SRC_ON,
  D => { const v = val2(D), n = map2(v.mcap, avgN(D.m('bc_txvolusd'), 90), (a, b) => b ? a / b : null); return {left: {log: true, label: 'NVT (90D)', fmt: {}}, right: PRICE_AX, colorbar: true,
    series: [{type: 'line', name: 'NVT', y: n, color: ORANGE, width: 1.3, fmt: {dec: 1}}, priceRight(D, n)]}; }, ON);
add('On-chain', 'utxo-count', 'Unspent Outputs (UTXOs)', 'Number of unspent transaction outputs.',
  'Every bitcoin sits in an unspent output. Their count grows with usage, and jumped in 2023–2024 with inscription activity. This series comes only from Blockchain.com, which sometimes pauses its feed for days; when it does, the line stops at the last day published and fills in once the feed returns.' + SRC_ON,
  D => ({left: {label: 'UTXOs', fmt: COUNT}, series: [{type: 'line', name: 'UTXO count', y: D.m('UTXOCnt'), color: ORANGE, width: 1.6, fmt: {dec: 0}}]}), ON);
add('On-chain', 'circulating-supply', 'Circulating Supply', 'Bitcoin mined so far, against the 21 million cap.',
  'Total coins issued to date. The curve flattens at each halving as issuance slows.' + SRC_ON,
  D => ({left: {label: 'BTC', fmt: {}, min: 0, max: 21.5e6}, vmarks: HALVINGS, series: [{type: 'line', name: 'Supply', y: D.m('SplyCur', true), color: ORANGE, width: 2, fmt: {dec: 0, suffix: ' BTC'}}], refs: [{v: 21e6, label: '21 million cap', color: WHITE}]}), ON);

// ===== Sentiment =====
const FNG = {needs: ['fng']};
const FNG_NOTE = ' Data: Crypto Fear & Greed Index by alternative.me (https://alternative.me/crypto/fear-and-greed-index/), daily since February 2018.';
const FNG_ZONES = [{from: 75, to: 100, color: 'rgba(61,220,132,.10)'}, {from: 55, to: 75, color: 'rgba(61,220,132,.04)'}, {from: 25, to: 45, color: 'rgba(255,92,92,.04)'}, {from: 0, to: 25, color: 'rgba(255,92,92,.10)'}];
add('Sentiment', 'fear-greed', 'Fear & Greed Index', 'Daily market sentiment from 0 (extreme fear) to 100 (extreme greed).',
  'The index blends volatility, momentum, social media, Bitcoin dominance and search trends. Extreme fear has often been a better time to buy than extreme greed.' + FNG_NOTE,
  D => { const f = D.fg(); return {left: {label: 'Fear & Greed', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2018, 1, 1), zones: FNG_ZONES,
    series: [{type: 'line', name: 'Fear & Greed', y: f, color: ORANGE, width: 1, fmt: {dec: 0}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => f[i] == null ? null : p), colorBy: f, fmt: MONEY}],
    refs: [{v: 75, label: 'Extreme greed', color: GREEN}, {v: 25, label: 'Extreme fear', color: RED}]}; }, FNG);
add('Sentiment', 'fear-greed-100d', 'Fear & Greed 100-Day Average', 'The sentiment trend with daily noise removed.',
  'A 100-day average of the Fear & Greed Index. Long stretches below 30 have lined up with bear-market bottoms.' + FNG_NOTE,
  D => { const f = D.fg(), a = avgN(f, 100); return {left: {label: 'Index', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2018, 1, 1), zones: FNG_ZONES,
    series: [{type: 'line', name: '100D average', y: a, color: ORANGE, width: 2, fmt: {dec: 1}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => a[i] == null ? null : p), colorBy: a, fmt: MONEY}], refs: [{v: 50, color: GREY}]}; }, FNG);
add('Sentiment', 'fear-greed-returns', 'Returns After Fear & Greed Readings', 'Average 90-day return after each sentiment level.',
  'For every day since 2018, the price change over the following 90 days, grouped by that day’s Fear & Greed reading. It tests the old advice to be greedy when others are fearful.' + FNG_NOTE,
  D => { const f = D.fg(), B = [['Extreme fear (0–24)', 0, 24], ['Fear (25–44)', 25, 44], ['Neutral (45–55)', 45, 55], ['Greed (56–75)', 56, 75], ['Extreme greed (76–100)', 76, 100]], out = B.map(() => []);
    f.forEach((v, i) => { if (v == null || i + 90 >= D.n) return; const k = B.findIndex(b => v >= b[1] && v <= b[2]); if (k >= 0) out[k].push((D.c[i + 90] / D.c[i] - 1) * 100); });
    return {catbars: B.map((b, k) => [`${b[0]} · ${out[k].length} days`, out[k].reduce((a, x) => a + x, 0) / (out[k].length || 1)]), unit: '%'}; }, FNG);


// ===== Bitcoin vs Gold (daily gold from data/gold.json via D.au()) =====
const AU = {needs: ['gold']};
const AU_NOTE = ' Gold: COMEX gold futures daily closes (front month) via Yahoo Finance, per troy ounce; futures usually sit a little above the spot price.';
// above-ground gold stock in tonnes: World Gold Council end-2024 216,265t, end-2025 219,891t, Q3 2026 224,200t;
// earlier years worked back from annual mine production (World Gold Council / Metals Focus estimates)
const MINE = {2011: 2860, 2012: 2920, 2013: 3080, 2014: 3170, 2015: 3230, 2016: 3350, 2017: 3410, 2018: 3500, 2019: 3460, 2020: 3400, 2021: 3560, 2022: 3630, 2023: 3644, 2024: 3661};
const STOCK = (() => { const pts = [[Date.UTC(2024, 11, 31), 216265], [Date.UTC(2025, 11, 31), 219891], [Date.UTC(2026, 8, 30), 224200]]; let s = 216265;
  for (let y = 2024; y >= 2011; y--){ s -= MINE[y]; pts.unshift([Date.UTC(y - 1, 11, 31), s]); } return pts; })();
const goldTonnes = t => { const P = STOCK; if (t <= P[0][0]) return P[0][1] - (P[0][0] - t) / (365.25 * DAY) * 2750;
  for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]);
  const [a, b] = [P[P.length - 2], P[P.length - 1]]; return b[1] + (b[1] - a[1]) * (t - b[0]) / (b[0] - a[0]); };
const OZ_PER_TONNE = 32150.7466;
add('Bitcoin vs Gold', 'btc-vs-gold', 'Bitcoin vs Gold Price', 'Bitcoin and gold in dollars, side by side, every trading day since 2010.',
  'Both prices on one log scale, so equal percentage moves look the same size. Gold moves slowly; bitcoin moves in cycles of huge gains and deep drops. Drag across the chart to compare how each did over any stretch.' + AU_NOTE,
  D => { const g = D.au(); return {left: {...PRICE_AX, label: 'Price per BTC / per ounce (USD)'}, xMin: Date.UTC(2010, 6, 18),
    series: [{type: 'line', name: 'Bitcoin', y: D.c, color: ORANGE, width: 1.6, fmt: MONEY}, {type: 'line', name: 'Gold (per oz)', y: g, color: YELLOW, width: 1.6, fmt: MONEY}]}; }, AU);
add('Bitcoin vs Gold', 'btc-in-gold', 'Bitcoin Priced in Gold', 'How many ounces of gold one bitcoin buys.',
  'Bitcoin’s price divided by gold’s. It takes the dollar out of the picture and shows bitcoin’s progress against the oldest store of value. One bitcoin first became worth more than an ounce of gold in March 2017.' + AU_NOTE,
  D => { const g = D.au(), r = map2(D.c, g, (b, a) => b / a); return {left: {label: 'Ounces of gold per BTC', log: true, fmt: {}}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2010, 6, 18),
    series: [{type: 'line', name: 'Ounces per BTC', y: r, color: YELLOW, width: 1.6, fmt: {dec: 2}}, priceRight(D, r)], refs: [{v: 1, label: '1 ounce', color: WHITE}, {v: 10, label: '10 oz', color: GREY}]}; }, AU);
add('Bitcoin vs Gold', 'btc-vs-gold-mcap', 'Bitcoin vs Gold Market Cap', 'Bitcoin’s total value as a share of all the gold above ground.',
  'Bitcoin’s market cap (price × coins issued) divided by the value of all above-ground gold (price × World Gold Council stock estimate). The dashed line on the right is the bitcoin price that would match gold’s total value today, a figure often quoted as a long-run ceiling.' + AU_NOTE + ' Gold stock: World Gold Council, interpolated between yearly estimates.',
  D => { const g = D.au(), sup = D.T.map(t => supplyAt(heightAt(t))), gcap = D.T.map((t, i) => g[i] == null ? null : g[i] * goldTonnes(t) * OZ_PER_TONNE);
    const share = D.c.map((p, i) => gcap[i] == null ? null : p * sup[i] / gcap[i] * 100), parity = gcap.map((v, i) => v == null ? null : v / sup[i]);
    return {left: {label: 'Share of gold’s market cap', log: true, fmt: {suffix: '%'}}, right: PRICE_AX, xMin: Date.UTC(2011, 0, 1),
      series: [{type: 'line', name: 'BTC as % of gold', y: share, color: YELLOW, width: 1.8, fmt: {dec: 2, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}, {type: 'line', axis: 'right', name: 'Price to match gold', y: parity, color: WHITE, width: 1.2, dash: [5, 5], fmt: MONEY}],
      refs: [{v: 100, label: 'Equal to gold', color: WHITE}, {v: 10, label: '10%', color: GREY}]}; }, AU);
add('Bitcoin vs Gold', 'gold-in-sats', 'Gold Priced in Sats', 'How many sats one ounce of gold costs.',
  'Gold’s price in satoshis (1 bitcoin = 100 million sats). Measured in bitcoin, gold has lost most of its value over the years, even while it set records in dollars.' + AU_NOTE,
  D => { const g = D.au(), s = map2(g, D.c, (a, b) => a / b * 1e8); return {left: {label: 'Sats per ounce of gold', log: true, fmt: {}}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2010, 6, 18),
    series: [{type: 'line', name: 'Sats per ounce', y: s, color: YELLOW, width: 1.6, fmt: {dec: 0}}, priceRight(D, s)], refs: [{v: 1e8, label: '1 BTC', color: WHITE}]}; }, AU);
add('Sentiment', 'funding-rate', 'Bitcoin Funding Rate', 'What leveraged traders pay to hold perpetual futures, 7-day average.',
  'Perpetual futures traders pay each other every 8 hours to keep the contract near the spot price. Positive funding means longs pay shorts (leverage is crowded long); negative means shorts pay longs. Extreme readings show crowded positioning. In our tests it did not predict which breakouts or breakdowns became traps; see the regime map. Data: daily average across Kraken Futures, OKX and Hyperliquid; 2020–2023 from an open MIT-licensed dataset covering Binance, Bybit, Gate, HTX, KuCoin, MEXC and dYdX. Shown as % per 8 hours.',
  D => { const f = D.fund(), a = f.map((_, i) => { let s = 0, n = 0; for (let k = 0; k < 7; k++){ const v = f[i - k]; if (v != null){ s += v; n++; } } return n ? s / n : null; });
    return {left: {label: 'Funding, % per 8 hours', fmt: {dec: 3, suffix: '%'}}, right: PRICE_AX, colorbar: true, xMin: Date.UTC(2020, 0, 1),
      zones: [{from: 0.03, to: 1, color: 'rgba(255,92,92,.10)'}, {from: -1, to: 0, color: 'rgba(77,163,255,.10)'}],
      series: [{type: 'line', name: 'Funding (7-day avg)', y: a, color: YELLOW, width: 1.4, fmt: {dec: 4, suffix: '%'}}, {type: 'dots', axis: 'right', name: 'BTC price', y: D.c.map((p, i) => a[i] == null ? null : p), colorBy: a, fmt: MONEY}],
      refs: [{v: 0.01, label: 'Normal (0.01%)', color: GREY}, {v: 0, color: WHITE}]}; }, {needs: ['derivs']});


// ===== Batch 3: FRED macro data via D.x(seriesId) (forward-filled to daily) =====
const MAC = {needs: ['macro']}, MAC_ON = {needs: ['macro', 'onchain']};
const FRED = ' Data: FRED, Federal Reserve Bank of St. Louis; refreshed daily. Monthly, weekly and quarterly series are carried forward until the next release.';
const T2 = v => v == null ? null : v / 1000;   // billions -> trillions
const TRIL = {money: true, suffix: 'T', dec: 2};
const yoy = (a, D) => a.map((v, i) => { if (v == null || i < 365 || a[i - 365] == null) return null; return (v / a[i - 365] - 1) * 100; });
const macroVsPrice = (D, y, name, fmt, extra = {}) => ({left: {label: name, fmt: fmt, ...(extra.left || {})}, right: PRICE_AX, xMin: extra.xMin,
  series: [{type: 'line', name, y, color: ORANGE, width: 1.8, fmt}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff99', width: 1, fmt: MONEY}], refs: extra.refs});
add('Macro', 'cpi-inflation', 'CPI Inflation', 'US consumer price inflation, year over year.',
  'The 12-month change in the Consumer Price Index for all urban consumers. It is the standard measure of how fast the dollar is losing purchasing power.' + FRED,
  D => macroVsPrice(D, yoy(D.x('CPIAUCSL'), D), 'CPI, year over year', PCT, {refs: [{v: 2, label: 'Fed 2% target', color: GREEN}, {v: 0, color: GREY}]}), MAC);
add('Macro', 'recession-risk', 'Recession Risk', 'Eight US signals that have turned before recessions, combined into one 0–100 reading.',
  'The average of up to eight scores, each 0 to 100: the yield curve (highest just after an inversion ends), how fast the Fed is cutting, Chicago Fed financial conditions, the VIX, how far the Nasdaq is off its 1-year high, the 10-year real yield, the Sahm unemployment rule and the rise in weekly jobless claims. Each input is used only from the day it was published. Above 66 (red band) is high; below 33 (blue band) is low. The shaded stretch is the 2020 recession, the only one since bitcoin began trading. The Money vs bitcoin page breaks down today’s reading part by part.' + FRED,
  D => ({left: {label: 'Recession risk (0–100)', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE_AX, xMin: Date.UTC(2010, 6, 18),
    zones: [{from: 66, to: 100, color: 'rgba(255,92,92,.10)'}, {from: 0, to: 33, color: 'rgba(77,163,255,.10)'}], shadeX: [[Date.UTC(2020, 1, 1), Date.UTC(2020, 3, 30)]],
    series: [{type: 'line', name: 'Recession risk', y: D.rk('rec'), color: ORANGE, width: 2, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff99', width: 1, fmt: MONEY}]}), {needs: ['risk']});
add('Macro', 'm2-money-supply', 'US M2 Money Supply', 'Cash, deposits and money-market funds in the US.',
  'M2 is the broad money supply. Bitcoin’s fixed 21 million cap is often framed against the steady growth of dollars shown here. The readout also shows the year-over-year change.' + FRED,
  D => { const m = D.x('M2SL').map(T2); return {left: {label: 'M2 (USD trillions)', fmt: TRIL}, right: PRICE_AX, series: [{type: 'line', name: 'M2', y: m, color: ORANGE, width: 2, fmt: TRIL}, {type: 'line', axis: 'none', noLegend: true, name: 'M2 change, 1 year', y: yoy(m, D), color: GREY, fmt: PCT}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff99', width: 1, fmt: MONEY}]}; }, MAC);
add('Macro', 'm1-money-supply', 'US M1 Money Supply', 'Currency plus checking and savings deposits.',
  'M1 jumped in May 2020 when the Fed reclassified savings deposits into M1, so the step that month is a definition change, not new money.' + FRED,
  D => { const sp = macroVsPrice(D, D.x('M1SL').map(T2), 'M1 (USD trillions)', TRIL); sp.vmarks = (sp.vmarks || []).concat([{x: Date.UTC(2020, 4, 1), label: 'Savings counted in M1'}]); return sp; }, MAC);
add('Macro', 'dollar-devaluation', 'US Dollar Devaluation', 'What one 2010 dollar buys today, against Bitcoin.',
  'The white line is the purchasing power of a dollar held in cash since July 2010, from CPI. The orange line is what that same dollar became if it had bought bitcoin on the same day, on a log scale. Both start at $1.00.' + FRED,
  D => { const c = D.x('CPIAUCSL'), i0 = c.findIndex(v => v != null), pp = c.map(v => v == null ? null : c[i0] / v), btc = D.c.map(p => p / D.c[i0]);
    return {left: {log: true, label: 'Value of $1 from July 2010', fmt: MONEY}, series: [{type: 'line', name: '$1 held as dollars', y: pp, color: WHITE, width: 2, fmt: MONEY}, {type: 'line', name: '$1 held as bitcoin', y: btc, color: ORANGE, width: 1.6, fmt: MONEY}], refs: [{v: 1, color: GREY}]}; }, MAC);
add('Macro', 'treasury-yields', 'US Treasury Yields', '10-year and 2-year Treasury yields and the spread.',
  'Yields set the "risk-free" return that every other asset competes with. When the 2-year yields more than the 10-year (shaded red), the curve is inverted, which has often come before recessions.' + FRED,
  D => { const y10 = D.x('DGS10'), y2 = D.x('DGS2'); return {left: {label: 'Yield (%)', fmt: {dec: 1, suffix: '%'}}, right: PRICE_AX,
    series: [{type: 'band', y0: y10, y1: y2, fill: 'rgba(61,220,132,.0)', neg: 'rgba(255,92,92,.3)'}, {type: 'line', name: '10-year', y: y10, color: ORANGE, width: 1.6, fmt: {dec: 2, suffix: '%'}}, {type: 'line', name: '2-year', y: y2, color: BLUE, width: 1.4, fmt: {dec: 2, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff88', width: 1, fmt: MONEY}]}; }, MAC);
add('Macro', 'fed-funds-rate', 'Fed Funds Rate', 'The Federal Reserve’s effective policy rate.',
  'The overnight rate the Fed targets. Bitcoin’s biggest rallies have tended to come when rates were low or being cut, and its worst drawdown (2022) came during the fastest hiking cycle in decades.' + FRED,
  D => macroVsPrice(D, D.x('DFF'), 'Fed funds rate', {dec: 2, suffix: '%'}, {left: {min: 0}}), MAC);
add('Macro', 'mortgage-rate', '30-Year Mortgage Rate', 'Average US 30-year fixed mortgage rate.',
  'Freddie Mac’s weekly survey rate. It moves with long-term Treasury yields and drives what buyers can afford, which feeds into the median home priced in BTC.' + FRED,
  D => macroVsPrice(D, D.x('MORTGAGE30US'), '30-year mortgage rate', {dec: 2, suffix: '%'}), MAC);
add('Macro', 'fed-balance-sheet', 'Fed Balance Sheet', 'Total assets held by the Federal Reserve.',
  'The Fed buys bonds to add money to the system (quantitative easing) and lets them run off to remove it (quantitative tightening). The 2020 jump was the pandemic response.' + FRED,
  D => ({...macroVsPrice(D, D.x('WALCL').map(v => v == null ? null : v / 1e6), 'Fed assets (USD trillions)', TRIL), panels: () => fedPanels(D)}), MAC);
add('Macro', 'vix', 'Volatility Index (VIX)', 'Expected 30-day volatility of the S&P 500.',
  'The VIX is Wall Street’s fear gauge. Spikes above 30 mark stock market panics, which have usually hit Bitcoin at the same time.' + FRED,
  D => macroVsPrice(D, D.x('VIXCLS'), 'VIX', {dec: 1}, {refs: [{v: 30, label: '30', color: RED}, {v: 20, label: '20', color: GREY}]}), MAC);
add('Macro', 'dollar-index', 'US Dollar Index (Broad)', 'The trade-weighted value of the dollar against major currencies.',
  'The Fed’s broad dollar index covers 26 currencies, including China, Mexico and Canada. For the classic six-currency index, see the US Dollar Index (DXY) chart. A strong dollar has often been a headwind for Bitcoin. Starts in 2006.' + FRED,
  D => macroVsPrice(D, D.x('DTWEXBGS'), 'Broad dollar index', {dec: 1}), MAC);
// A second panel under a chart: how closely a series and bitcoin have moved together. Weekly moves (5 trading days) are used because the
// Fed's noon rates and bitcoin's midnight UTC close are hours apart, which blurs one-day moves. chance: 95% of windows made from shuffled,
// unrelated DXY and bitcoin history landed between minus and plus this value.
const LINK_WIN = [{k: '3m', n: 63, name: '3 months', chance: .45}, {k: '6m', n: 126, name: '6 months', chance: .32}, {k: '1y', n: 250, name: '1 year', chance: .22}];
function linkSeries(D, id, n){
  const s = D.xRaw(id), at = [], o = new Array(D.n).fill(null), start = Date.UTC(2011, 0, 1); for (let i = 0; i < D.n; i++) if (s[i] != null && D.c[i] > 0 && D.T[i] >= start) at.push(i);
  const a = [], b = []; for (let k = 5; k < at.length; k++){ a.push(Math.log(s[at[k]] / s[at[k - 5]])); b.push(Math.log(D.c[at[k]] / D.c[at[k - 5]])); }
  for (let k = n - 1; k < a.length; k++){
    let ma = 0, mb = 0, c = 0, va = 0, vb = 0; for (let j = k - n + 1; j <= k; j++){ ma += a[j] / n; mb += b[j] / n; }
    for (let j = k - n + 1; j <= k; j++){ const x = a[j] - ma, y = b[j] - mb; c += x * y; va += x * x; vb += y * y; }
    const v = c / Math.sqrt(va * vb), i = at[k + 5]; o[i] = v; for (let q = i - 1; q >= 0 && o[q] == null && k > n - 1; q--) o[q] = o[at[k + 4]];
  }
  return o;
}
const linkBelow = (D, id) => ({windows: LINK_WIN, value: '6m', build: w => { const y = linkSeries(D, id, w.n); return {y, T: D.T, spec: {X: D.T, height: [340, 280], left: {label: 'Correlation', fmt: {dec: 2}, min: -.8, max: .8}, right: PRICE_AX,
  zones: [{from: -w.chance, to: w.chance, color: 'rgba(255,255,255,.055)'}], refs: [{v: 0, color: GREY}, {v: w.chance, color: '#6e6e78', label: 'Inside the band could be chance'}, {v: -w.chance, color: '#6e6e78'}],
  series: [{type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff55', width: 1, fmt: MONEY}, {type: 'line', name: 'Correlation', y, color: ORANGE, width: 1.8, fmt: {dec: 2}}]}}; }});
add('Macro', 'dxy', 'US Dollar Index (DXY) vs Bitcoin', 'The DXY dollar index against the bitcoin price.',
  'The DXY measures the dollar against six major currencies, weighted mostly to the euro (57.6%), then the yen (13.6%), pound (11.9%), Canadian dollar (9.1%), Swedish krona (4.2%) and Swiss franc (3.6%). It is calculated here with ICE’s published DXY formula from the Fed’s daily noon exchange rates, so it can differ slightly from the live quoted DXY. For the dollar against more currencies, see the broad dollar index. Since 2020, a stronger dollar has more often come with a weaker bitcoin. Before that there was no steady link.' + FRED,
  D => { const y = D.x('DXY'); if (!y.some(v => v != null)) return {empty: 'The DXY series arrives with the next daily data update.'}; return {...macroVsPrice(D, y, 'DXY', {dec: 2}), below: linkBelow(D, 'DXY')}; }, MAC);
add('Macro', 'btc-vs-gdp', 'Bitcoin vs US GDP', 'Bitcoin’s market cap as a share of US annual GDP.',
  'Bitcoin’s market value divided by US nominal GDP (annual rate). A simple way to see how large Bitcoin has become relative to the US economy.' + FRED + SRC_ON,
  D => { const v = val2(D), g = D.x('GDP'), r = map2(v.mcap, g, (a, b) => b ? a / (b * 1e9) * 100 : null); return {left: {label: 'Share of US GDP', fmt: {dec: 1, suffix: '%'}, min: 0}, right: PRICE_AX,
    series: [{type: 'line', name: 'BTC market cap ÷ GDP', y: r, color: ORANGE, width: 1.8, fmt: {dec: 2, suffix: '%'}}, {type: 'line', axis: 'none', noLegend: true, name: 'US GDP', y: g.map(T2), color: GREY, fmt: TRIL}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff88', width: 1, fmt: MONEY}]}; }, MAC_ON);
add('Macro', 'btc-equity-correlation', 'Bitcoin vs Stocks Correlation', 'Rolling 90-day correlation of daily returns with the NASDAQ and S&P 500.',
  'Correlation runs from −1 (opposite moves) to +1 (identical moves). Near 0, Bitcoin moves independently of stocks. Only days when both markets traded are used.' + FRED,
  D => { const corr = id => { const s = D.xRaw(id), o = new Array(D.n).fill(null), q = []; for (let i = 1; i < D.n; i++){ if (s[i] == null || s[i - 1] == null || D.c[i - 1] == null){ o[i] = o[i - 1]; continue; } q.push([Math.log(D.c[i] / D.c[i - 1]), Math.log(s[i] / s[i - 1])]); if (q.length > 90) q.shift(); if (q.length < 60) continue; const n = q.length, ma = q.reduce((t, r) => t + r[0], 0) / n, mb = q.reduce((t, r) => t + r[1], 0) / n; let c = 0, va = 0, vb = 0; q.forEach(([a, b]) => { c += (a - ma) * (b - mb); va += (a - ma) ** 2; vb += (b - mb) ** 2; }); o[i] = c / Math.sqrt(va * vb); } return o; };
    return {left: {label: 'Correlation', fmt: {dec: 1}, min: -0.6, max: 1}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1), series: [{type: 'line', name: 'vs NASDAQ', y: corr('NASDAQCOM'), color: ORANGE, width: 1.5, fmt: {dec: 2}}, {type: 'line', name: 'vs S&P 500', y: corr('SP500'), color: BLUE, width: 1.3, fmt: {dec: 2}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: '#ffffff66', width: 1, fmt: MONEY}], refs: [{v: 0, color: GREY}]}; }, MAC);

// ===== Money and liquidity (data/liquidity.json via D.lq(id), forward-filled; US series via D.x) =====
const LIQ = {needs: ['macro', 'liquidity']};
const TRN = {dec: 2, suffix: 'T'};
const LIQ_NOTE = ' How it relates to bitcoin is tested on the Money vs Bitcoin page.';
const globalM2 = D => { const us = D.x('M2SL'), ez = D.lq('EZ_M2'), jp = D.lq('JP_M2'), uk = D.lq('UK_M4'), eur = D.lq('DEXUSEU'), jpy = D.lq('DEXJPUS'), gbp = D.lq('DEXUSUK');
  return D.T.map((_, i) => [us[i], ez[i], jp[i], uk[i], eur[i], jpy[i], gbp[i]].some(v => v == null) ? null : (us[i] + ez[i] / 1000 * eur[i] + jp[i] * 0.1 / jpy[i] + uk[i] / 1000 * gbp[i]) / 1000); };
add('Macro', 'global-m2', 'Global M2 Money Supply', 'Money supply of the US, euro area, Japan and the UK, in dollars.',
  'US M2 (Federal Reserve) plus euro-area M2 (European Central Bank), Japan M2 (Bank of Japan) and UK M4 (Bank of England), each converted to dollars at that day’s exchange rate. China is left out because no current free source exists. Monthly data, published several weeks after each month ends; exchange-rate moves alone can shift the dollar total.' + LIQ_NOTE,
  D => { const g = globalM2(D); return {left: {label: 'Trillions of US dollars', fmt: TRN}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'line', name: 'Global M2', y: g, color: BLUE, width: 2, fmt: TRN}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}]}; }, LIQ);
add('Macro', 'net-liquidity', 'Fed Net Liquidity', 'The Fed’s balance sheet minus the Treasury’s cash and reverse repos.',
  'A measure many macro traders watch: Federal Reserve total assets, minus the Treasury General Account (government cash parked at the Fed), minus overnight reverse repos (cash money funds park at the Fed). Money in either of those isn’t circulating in markets.' + LIQ_NOTE,
  D => { const w = D.x('WALCL'), t = D.lq('WTREGEN'), r = D.lq('RRPONTSYD'), n = D.T.map((_, i) => w[i] == null || t[i] == null ? null : (w[i] / 1000 - t[i] / 1000 - (r[i] ?? 0)) / 1000);
    return {left: {label: 'Trillions of US dollars', fmt: TRN}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
      series: [{type: 'line', name: 'Net liquidity', y: n, color: GREEN, width: 2, fmt: TRN}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}], panels: () => [netLiqPanel(D, n)]}; }, LIQ);
add('Macro', 'stablecoin-supply', 'Stablecoin Supply', 'All US dollar stablecoins in circulation.',
  'The total supply of dollar-pegged stablecoins, from DefiLlama. Stablecoins are the cash of crypto markets: rising supply means more dollars waiting on exchanges and in wallets. In our tests it was the one money measure that led bitcoin, by about 11 weeks, mostly in its early years.' + LIQ_NOTE,
  D => { const s = D.lq('STABLES').map(v => v == null ? null : v); return {left: {label: 'Billions of US dollars', log: true, fmt: {dec: 0, suffix: 'B'}}, right: PRICE_AX, xMin: Date.UTC(2018, 0, 1),
    series: [{type: 'line', name: 'Stablecoin supply', y: s, color: '#22b8aa', width: 2, fmt: {dec: 1, suffix: 'B'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}]}; }, LIQ);
add('Macro', 'real-yield', '10-Year Real Yield', 'The 10-year Treasury yield after inflation (TIPS).',
  'What investors earn on 10-year government bonds after expected inflation. Higher real yields make holding assets that pay nothing, like gold and bitcoin, more costly, so they are often called the price of money. In our tests, changes in real yields didn’t reliably lead bitcoin.' + LIQ_NOTE,
  D => { const y = D.lq('DFII10'); return {left: {label: 'Real yield (%)', fmt: {dec: 2, suffix: '%'}}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
    series: [{type: 'line', name: '10-year real yield', y, color: RED, width: 1.8, fmt: {dec: 2, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}], refs: [{v: 0, color: WHITE}]}; }, LIQ);
add('Macro', 'financial-conditions', 'Financial Conditions (NFCI)', 'How tight or loose US credit is, from the Chicago Fed.',
  'The Chicago Fed’s National Financial Conditions Index blends over 100 measures of credit, risk and leverage. Zero is average; above zero means tighter than average, below means looser. In our tests, tightening lined up with weaker bitcoin about 13 weeks later in both halves of history: a weak but steady link.' + LIQ_NOTE,
  D => { const n = D.lq('NFCI'); return {left: {label: 'NFCI (0 = average)', fmt: {dec: 2}}, right: PRICE_AX, xMin: Date.UTC(2012, 0, 1),
    zones: [{from: 0, to: 5, color: 'rgba(255,92,92,.10)'}, {from: -5, to: 0, color: 'rgba(77,163,255,.08)'}],
    series: [{type: 'line', name: 'Financial conditions', y: n, color: PURPLE, width: 1.8, fmt: {dec: 2}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: ORANGE, width: 1.2, fmt: MONEY}], refs: [{v: 0, label: 'Average', color: WHITE}]}; }, LIQ);
add('Macro', 'btc-share-of-m2', 'Bitcoin as a Share of Money Supply', 'Bitcoin’s market cap divided by US M2 and by global M2.',
  'Bitcoin’s market cap (price × coins issued) as a percentage of the US money supply and of global M2 (US, euro area, Japan, UK). It takes money printing out of bitcoin’s price, the way the work-hours chart takes out wage growth.' + LIQ_NOTE,
  D => { const us = D.x('M2SL'), g = globalM2(D), cap = D.T.map((t, i) => D.c[i] * supplyAt(heightAt(t)));
    return {left: {label: 'Percent of money supply', log: true, fmt: {suffix: '%'}}, xMin: Date.UTC(2012, 0, 1),
      series: [{type: 'line', name: '% of US M2', y: cap.map((c, i) => us[i] ? c / (us[i] * 1e9) * 100 : null), color: ORANGE, width: 1.8, fmt: {dec: 2, suffix: '%'}}, {type: 'line', name: '% of global M2', y: cap.map((c, i) => g[i] ? c / (g[i] * 1e12) * 100 : null), color: BLUE, width: 1.8, fmt: {dec: 2, suffix: '%'}}]}; }, LIQ);

// ===== Priced in BTC =====
const inBTC = (id, title, desc, about, unit, opts = {}) => add('Priced in BTC', opts.id, title, desc, about + FRED,
  D => { const usd = D.x(id), btc = map2(usd, D.c, (a, p) => a / p), sats = unit === 'sats';
    return {left: {log: true, label: sats ? 'Sats' : 'BTC', fmt: {}}, right: {log: true, label: 'USD price', fmt: MONEY}, xMin: opts.xMin,
      series: [{type: 'line', name: sats ? `${opts.short} in sats` : `${opts.short} in BTC`, y: sats ? btc.map(v => v == null ? null : v * 1e8) : btc, color: ORANGE, width: 2, fmt: sats ? {dec: 0, suffix: ' sats'} : {dec: 3, suffix: ' BTC'}}, {type: 'line', axis: 'right', name: `${opts.short} in USD`, y: usd, color: '#ffffff88', width: 1.2, fmt: MONEY}]}; }, MAC);
inBTC('SP500', 'S&P 500 Priced in Bitcoin', 'The S&P 500 index measured in BTC.', 'The S&P 500 index level divided by the BTC price. A falling line means Bitcoin is outperforming US large-cap stocks. FRED only provides the last 10 years of this index.', 'btc', {id: 'sp500-in-btc', short: 'S&P 500'});
inBTC('NASDAQCOM', 'NASDAQ Priced in Bitcoin', 'The NASDAQ Composite measured in BTC.', 'The NASDAQ Composite index level divided by the BTC price. A falling line means Bitcoin is outperforming tech stocks.', 'btc', {id: 'nasdaq-in-btc', short: 'NASDAQ'});
inBTC('APU0000708111', 'Eggs Priced in Bitcoin', 'A dozen grade A large eggs, in sats.', 'The US average price of a dozen eggs from the Bureau of Labor Statistics, converted to sats with each day’s BTC price.', 'sats', {id: 'eggs-in-btc', short: 'Dozen eggs'});
inBTC('GASREGW', 'Gasoline Priced in Bitcoin', 'A gallon of regular gas, in sats.', 'The US weekly average retail price of regular gasoline, converted to sats.', 'sats', {id: 'gas-in-btc', short: 'Gallon of gas'});
inBTC('APU0000703112', 'Beef Priced in Bitcoin', 'A pound of ground beef, in sats.', 'The US average price of 100% ground beef per pound, converted to sats.', 'sats', {id: 'beef-in-btc', short: 'Pound of beef'});
inBTC('MSPUS', 'Median US Home Priced in Bitcoin', 'The median sale price of a new US home, in BTC.', 'The quarterly median sales price of houses sold in the US, divided by the BTC price. In 2011 a median home cost tens of thousands of bitcoin.', 'btc', {id: 'house-in-btc', short: 'Median home'});
add('Priced in BTC', 'stocks-vs-btc', 'Stocks vs Bitcoin', 'Growth of $1 in Bitcoin, the NASDAQ and the S&P 500.',
  'Each line shows what $1 invested on the first day of the chart became, on a log scale. Pick a start date to compare any period. Index levels exclude dividends.' + FRED,
  D => ({calc(box){ calcShell(box, [{label: 'Start date', name: 'start', type: 'date', value: isoD(D.T[D.n - 1] - 5 * 365 * DAY)}, {label: 'End date', name: 'end', type: 'date', value: isoD(D.T[D.n - 1])}],
    (v, out, ch) => { const a = idxOf(D, v.start), b = idxOf(D, v.end), X = D.T.slice(a, b + 1), sp = D.x('SP500'), nq = D.x('NASDAQCOM'), norm = arr => { const s0 = arr.slice(a, b + 1).find(x => x != null); return arr.slice(a, b + 1).map(x => x == null || s0 == null ? null : x / s0); };
      const B = norm(D.c), N = norm(nq), S = norm(sp), last = arr => arr.filter(x => x != null).pop(), yrs = (D.T[b] - D.T[a]) / (365.25 * DAY), cg = m => m == null ? '–' : ((Math.pow(m, 1 / yrs) - 1) * 100).toFixed(1) + '% a year';
      out.innerHTML = stats([['Bitcoin', `${last(B) != null ? last(B).toFixed(2) + '×' : '–'} · ${cg(last(B))}`, last(B) >= 1 ? 'pos' : 'neg'], ['NASDAQ', `${last(N) != null ? last(N).toFixed(2) + '×' : '–'} · ${cg(last(N))}`, last(N) >= 1 ? 'pos' : 'neg'], ['S&P 500', S.some(x => x != null) ? `${last(S).toFixed(2)}× · ${cg(last(S))}` : 'No data this early', last(S) >= 1 ? 'pos' : 'neg']]);
      BWChart.create(ch, {X, left: {log: true, label: 'Value of $1', fmt: MONEY}, series: [{type: 'line', name: 'Bitcoin', y: B, color: ORANGE, width: 2, fmt: MONEY}, {type: 'line', name: 'NASDAQ', y: N, color: BLUE, width: 1.6, fmt: MONEY}, {type: 'line', name: 'S&P 500', y: S, color: GREEN, width: 1.6, fmt: MONEY}], refs: [{v: 1, color: GREY}]}).draw();
    }); }}), MAC);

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
  // the newest period is unfinished unless the last close falls on its final day
  const lt = new Date(D.T[D.n - 1]), ly = lt.getUTCFullYear(), lm = lt.getUTCMonth(), lp = kind === 'm' ? lm : Math.floor(lm / 3);
  const endM = kind === 'm' ? lm : lp * 3 + 2, lastDay = new Date(Date.UTC(ly, endM + 1, 0)).getUTCDate();
  const partial = !(lm === endM && lt.getUTCDate() === lastDay) ? {year: ly, idx: lp, through: lt.toISOString().slice(0, 10)} : null;
  return {cols: kind === 'm' ? D.MON || ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] : ['Q1', 'Q2', 'Q3', 'Q4'], rows: rows.reverse(), partial};
}

// ===== Raw-data helpers for the newer datasets (D.J holds each loaded JSON file as-is) =====
// align [[date, value], ...] to the daily price index; ff carries the last value forward
const byDate = (D, pairs, ff, until) => { const o = new Array(D.n).fill(null), m = new Map(pairs); let last = null; const first = pairs.length ? Date.parse(pairs[0][0] + 'T00:00:00Z') : Infinity, stop = until ? Date.parse(until + 'T00:00:00Z') : Infinity;
  for (let i = 0; i < D.n; i++){ const d = new Date(D.T[i]).toISOString().slice(0, 10), v = m.get(d); if (v != null) last = v; o[i] = v != null ? v : (ff && D.T[i] >= first && D.T[i] <= stop ? last : null); } return o; };
const NODATA = msg => ({empty: msg});

// ===== ETFs (scripts/update_etfs.py -> data/etfs.json) =====
const ETF = {needs: ['etfs']};
const ETF_SRC = ' Source: share counts from each fund’s SEC filings, closing prices and volume from Yahoo Finance. Bitcoin per share is the fund’s close divided by bitcoin’s close (a 21-day median), so holdings can be off by about 1%.';
const FUND_COL = {IBIT: '#f7931a', FBTC: '#4da3ff', GBTC: '#b18cff', BTC: '#c9a7ff', TBIT: '#3ddc84', BITB: '#ffd23f', HODL: '#ff7eb6', MSBT: '#5ac8fa', BRRR: '#ff8a65', EZBC: '#9ad0ff', BTCO: '#c3e88d', BTCW: '#e3c07a'};
add('ETFs', 'etf-holdings', 'Bitcoin Held by US Spot ETFs', 'How much bitcoin the US spot ETFs hold, fund by fund, from their SEC filings.',
  'Each fund files its shares outstanding with the SEC every quarter and on the cover of each report. Shares times bitcoin per share gives the bitcoin it holds. The total line is the sum at each quarter end; fund lines step from one filing to the next. Daily share counts aren’t published in a free form, so this updates when the funds file, not daily.' + ETF_SRC,
  D => { const J = D.J && D.J.etfs; if (!J) return NODATA('ETF data hasn’t loaded.');
    const sup = J.supply || 2e7, tot = J.quarters.map(q => [q[0], q[1]]);
    const series = [{type: 'line', name: 'All US spot ETFs', y: byDate(D, tot, true, tot.length ? tot[tot.length - 1][0] : null), color: WHITE, width: 2.2, fmt: {dec: 0, suffix: ' BTC'}}];
    J.funds.slice(0, 6).forEach(f => series.push({type: 'line', name: f.t, y: byDate(D, f.pts.map(p => [p[0], p[3]]), true, f.heldAt), color: FUND_COL[f.t] || GREY, width: 1.4, fmt: {dec: 0, suffix: ' BTC'}}));
    return {left: {label: 'Bitcoin held', fmt: {suffix: ''}}, right: {label: 'Share of all bitcoin', fmt: PCT}, xMin: Date.UTC(2024, 0, 1), series: series.concat([{type: 'line', axis: 'right', name: '% of supply', y: byDate(D, tot.map(([d, v]) => [d, v / sup * 100]), true, tot.length ? tot[tot.length - 1][0] : null), color: '#ffffff00', width: 0, noLegend: true, fmt: {dec: 2, suffix: '%'}}])}; }, ETF);
add('ETFs', 'etf-flows', 'ETF Net Flows by Quarter', 'Bitcoin added to or taken out of the US spot ETFs each quarter.',
  'The change in total ETF holdings from one quarter end to the next, in bitcoin. Positive quarters mean investors bought more fund shares than they sold, so the funds bought bitcoin.' + ETF_SRC,
  D => { const J = D.J && D.J.etfs; if (!J || J.quarters.length < 2) return NODATA('Not enough quarters yet.');
    const q = J.quarters, rows = [];
    for (let i = 1; i < q.length; i++){ const d = new Date(q[i][0] + 'T00:00:00Z'); rows.push([`Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`, q[i][1] - q[i - 1][1]]); }
    rows.unshift([`Q1 2024 (launch)`, q[0][1] - 619000]);   // GBTC held about 619,000 BTC when the funds launched on Jan 11, 2024
    return {catbars: rows.reverse(), unit: 'BTC'}; }, ETF);
add('ETFs', 'etf-volume', 'ETF Trading Volume', 'Dollar value of US spot bitcoin ETF shares traded each day.',
  'Every fund’s daily volume times its closing price, added up, with a 30-day average. Volume is trading between investors on the exchange, not money going into or out of the funds.' + ETF_SRC,
  D => { const J = D.J && D.J.etfs; if (!J) return NODATA('ETF data hasn’t loaded.'); const v = byDate(D, J.volume, false);
    return {left: {log: true, label: 'USD per day', fmt: MONEY}, right: PRICE_AX, xMin: Date.UTC(2024, 0, 1), series: [{type: 'bars', name: 'Daily volume', y: v, color: '#f7931a66', fmt: MONEY}, {type: 'line', name: '30D average', y: avgN(v, 30), color: ORANGE, width: 1.8, fmt: MONEY}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}]}; }, ETF);
add('ETFs', 'gbtc-premium', 'GBTC Premium and Discount', 'How far Grayscale’s trust traded above or below the bitcoin it held, before it became an ETF.',
  'Before January 2024, GBTC shares couldn’t be redeemed for bitcoin, so the price drifted away from the bitcoin behind each share: a premium of up to about 30% in the 2019-2020 rally, then a discount near 50% in late 2022, when it was a sign of forced selling. Conversion to an ETF closed the gap. Bitcoin per share comes from the net asset value GBTC reported each quarter, so day-to-day readings are approximate.' + ETF_SRC,
  D => { const J = D.J && D.J.etfs; if (!J || !J.gbtcPremium.length) return NODATA('No GBTC history yet.');
    // the story ends at conversion: cut the chart's own axis at Feb 2024
    const end = Date.UTC(2024, 1, 15), k = D.T.findIndex(t => t > end), cut = k < 0 ? D.n : k, sl = a => a.slice(0, cut);
    return {X: sl(D.T), left: {label: 'Premium (+) or discount (−)', fmt: PCT}, right: PRICE_AX, xMin: Date.parse(J.gbtcPremium[0][0] + 'T00:00:00Z'), series: [{type: 'line', name: 'GBTC premium', y: sl(byDate(D, J.gbtcPremium, false)), color: PURPLE, width: 1.5, fmt: {dec: 1, suffix: '%'}}, {type: 'line', axis: 'right', name: 'BTC price', y: sl(D.c), color: BLUE, width: 1, fmt: MONEY}], refs: [{v: 0, label: 'Trading at its bitcoin value', color: WHITE}]}; }, ETF);

const LEV_SRC = ' Leveraged and inverse funds hold futures and swaps, not bitcoin, so they are kept apart from the spot ETFs. Source: Yahoo Finance daily closes and volume.';
add('ETFs', 'leveraged-etf-volume', 'Leveraged ETFs: Bull vs Bear', 'Trading in 2x long bitcoin funds against short funds.',
  'Daily dollar volume in the 2x long funds (BITX, BITU, BTCL) and the short funds (SBIT, BTCZ, BITI), as 30-day averages, with the long funds’ share of the total. These funds are mostly traded day to day, so volume shows where short-term traders are leaning. A long share near or below 50% means traders are paying up to bet against bitcoin. Volume isn’t money held: free data doesn’t give these funds’ share counts, so this is a measure of activity, not of assets.' + LEV_SRC,
  D => { const J = D.J && D.J.etfs, L = J && J.leveraged; if (!L || !L.volume.length) return NODATA('Leveraged ETF data hasn’t loaded.');
    const lo = avgN(byDate(D, L.volume.map(r => [r[0], r[1]]), false), 30), sh = avgN(byDate(D, L.volume.map(r => [r[0], r[2]]), false), 30);
    return {left: {log: true, label: 'USD per day, 30-day average', fmt: MONEY}, right: {label: 'Long share of volume', fmt: PCT, min: 0, max: 100}, xMin: Date.parse(L.volume[0][0] + 'T00:00:00Z'),
      series: [{type: 'line', name: '2x long funds', y: lo, color: GREEN, width: 1.6, fmt: MONEY}, {type: 'line', name: 'Short funds', y: sh, color: RED, width: 1.6, fmt: MONEY},
        {type: 'line', axis: 'right', name: 'Long share', y: map2(lo, sh, (a, b) => a + b ? a / (a + b) * 100 : null), color: WHITE, width: 1.2, fmt: {dec: 0, suffix: '%'}}],
      refs: [{v: 50, axis: 'right', label: 'Even', color: GREY}]}; }, ETF);
add('ETFs', 'leveraged-etf-decay', 'Leveraged ETF Decay', 'What 2x bitcoin funds actually returned, against twice bitcoin’s move.',
  'Growth of $1 in BITX, the oldest 2x long fund, and SBIT, a 2x short fund, from their launch, next to what “twice bitcoin’s move” over the same stretch would have given. The funds reset their leverage every day, so in choppy markets they lose ground even when bitcoin ends up where it started. The gap between each pair of lines is that cost, plus fees and financing. Over a single day these funds do track 2x closely; over months they usually don’t. The reset cuts both ways: a 2x short simply held would have been wiped out once bitcoin rose 50% (where its pale line ends), while the daily reset kept SBIT alive.' + LEV_SRC,
  D => { const J = D.J && D.J.etfs, L = J && J.leveraged; if (!L) return NODATA('Leveraged ETF data hasn’t loaded.');
    const pair = (t, k) => { const f = L.funds.find(x => x.t === t); if (!f) return null; const y = byDate(D, f.d.map((d, i) => [d, f.c[i]]), false), i0 = y.findIndex(v => v != null); if (i0 < 0) return null;
      // a leveraged bet simply held is gone for good once bitcoin moves 1/k against it; it stays at zero after that
      const b0 = D.c[i0]; let dead = false; return {i0, fund: y.map(v => v == null ? null : v / y[i0]), naive: D.c.map((c, i) => { if (i < i0 || dead) return null; const v = 1 + k * (c / b0 - 1); if (v <= 0.01){ dead = true; return 0.01; } return v; })}; };
    const L2 = pair('BITX', 2), S2 = pair('SBIT', -2); if (!L2) return NODATA('No BITX history yet.');
    const series = [{type: 'line', name: 'BITX (2x long)', y: L2.fund, color: GREEN, width: 1.8, fmt: {money: true}}, {type: 'line', name: '2x bitcoin’s move since BITX launched', y: L2.naive, color: '#3ddc8466', width: 1.4, fmt: {money: true}}];
    if (S2) series.push({type: 'line', name: 'SBIT (2x short)', y: S2.fund, color: RED, width: 1.8, fmt: {money: true}}, {type: 'line', name: '−2x bitcoin’s move since SBIT launched', y: S2.naive, color: '#ff5c5c66', width: 1.4, fmt: {money: true}});
    return {left: {log: true, label: 'Value of $1 invested at launch', fmt: {money: true}}, xMin: D.T[L2.i0], series, refs: [{v: 1, label: '$1 invested', color: GREY}]}; }, ETF);

// ===== Exchange balances (Coin Metrics, via update_onchain.py) =====
const SRC_EX = ' Source: Coin Metrics community data. Exchange wallets are identified by Coin Metrics’ own address tagging, so totals are estimates and jump when an exchange’s wallets are newly identified. Coin Metrics’ free data files end in May 2026; newer days are added when its free API serves them.';
add('On-chain', 'exchange-balance', 'Bitcoin on Exchanges', 'Bitcoin held in wallets that belong to exchanges.',
  'Coins on exchanges are the ones most easily sold. A falling balance has generally meant holders moving coins into their own custody (or to ETF custodians); a rising balance can mean coins getting ready to sell.' + SRC_EX,
  D => { const b = D.m('SplyExNtv'), s = D.m('SplyCur', true); return {left: {label: 'BTC on exchanges', fmt: {}}, right: PRICE_AX, xMin: Date.UTC(2013, 0, 1), series: [{type: 'line', name: 'On exchanges', y: b, color: ORANGE, width: 1.8, fmt: {dec: 0, suffix: ' BTC'}}, {type: 'line', axis: 'none', name: '% of supply', y: map2(b, s, (x, y) => x && y ? x / y * 100 : null), color: GREY, noLegend: true, fmt: {dec: 1, suffix: '% of supply'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}]}; }, ON);
add('On-chain', 'exchange-netflow', 'Exchange Net Flow', 'Bitcoin moving onto exchanges minus bitcoin moving off, 30-day total.',
  'Above zero, more coins went onto exchanges than left them over the past 30 days, which tends to come before selling. Below zero, coins were withdrawn on net.' + SRC_EX,
  D => { const i = D.m('FlowInExNtv'), o = D.m('FlowOutExNtv'), bal = D.m('SplyExNtv'), n = map2(i, o, (a, b) => a != null && b != null ? a - b : null), s30 = n.map((_, k) => { if (k < 29) return null; let t = 0; for (let j = k - 29; j <= k; j++){ if (n[j] == null) return null; t += n[j]; } return t; });
    return {left: {label: 'BTC, 30-day net', fmt: {}}, right: PRICE_AX, xMin: Date.UTC(2013, 0, 1), series: [{type: 'bars', name: '30D net flow', y: s30, color: '#f7931a88', base: 0, fmt: {dec: 0, suffix: ' BTC'}}, {type: 'line', axis: 'none', name: 'Balance change, 30 days', y: bal.map((v, k) => k > 29 && v != null && bal[k - 30] != null ? v - bal[k - 30] : null), color: GREY, noLegend: true, fmt: {dec: 0, suffix: ' BTC'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}], refs: [{v: 0, color: WHITE}]}; }, ON);
add('On-chain', 'addresses-with-balance', 'Addresses with a Balance', 'How many bitcoin addresses hold any bitcoin.',
  'A slow-moving measure of how widely bitcoin is held. One person can have many addresses and exchanges hold coins for millions of users in a few, so it is a trend, not a count of owners.' + SRC_ON,
  D => ({left: {log: true, label: 'Addresses', fmt: COUNT}, right: PRICE_AX, xMin: Date.UTC(2011, 0, 1), series: [{type: 'line', name: 'Addresses with a balance', y: D.m('AdrBalCnt'), color: ORANGE, width: 1.8, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}]}), ON);

// ===== Derivatives (scripts/update_derivs.py -> data/derivs.json) =====
const DER = {needs: ['derivs']};
add('Derivatives', 'open-interest', 'Futures Open Interest', 'The dollar value of open bitcoin futures positions.',
  'Open interest is the value of futures contracts still open. Rising open interest with rising price means new leverage is coming in; a sharp fall means positions were closed or liquidated. The OKX line is OKX’s own public daily statistics; the total line adds Deribit, OKX, Kraken and Hyperliquid perpetuals and is recorded once a day from when we started tracking it.',
  D => { const J = D.J && D.J.derivs; if (!J) return NODATA('Derivatives data hasn’t loaded.');
    const okx = J.okxoi ? J.okxoi.d.map((d, i) => [d, J.okxoi.v[i]]) : [], tot = J.oi ? J.oi.d.map((d, i) => [d, J.oi.v[i]]) : [];
    if (okx.length < 2 && tot.length < 14) return NODATA('Open interest history is still being recorded. It fills in after the next daily update.');
    const first = Math.min(...[okx[0], tot.length >= 14 ? tot[0] : null].filter(Boolean).map(p => Date.parse(p[0] + 'T00:00:00Z')));
    return {left: {label: 'USD', fmt: MONEY}, right: PRICE_AX, xMin: first - 2 * DAY, series: [okx.length ? {type: 'line', name: 'OKX (all BTC contracts)', y: byDate(D, okx, false), color: ORANGE, width: 1.6, fmt: MONEY} : null, tot.length >= 14 ? {type: 'line', name: 'Perpetuals on 4 venues', y: byDate(D, tot, false), color: WHITE, width: 1.6, fmt: MONEY} : null, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}].filter(Boolean)}; }, DER);
add('Derivatives', 'futures-basis', 'Futures Basis', 'How much more dated futures cost than spot bitcoin, as a yearly rate.',
  'The premium of Deribit’s dated futures over the bitcoin index, annualized to a 90-day contract. High basis (above 15% a year) has come with crowded, leveraged bull markets; near zero or negative, with fear. The chart grows by one point a day from when we started recording it; the table below it shows today’s full curve.',
  D => { const J = D.J && D.J.derivs; if (!J || !J.basis || J.basis.d.length < 2){ const t = J && J.term; return t && t.curve.length ? {table: {cols: ['Days to expiry', 'Annualized premium', 'Open interest (USD)'], rows: t.curve.map(c => [c[0], [c[1], c[2].toFixed(1) + '%', '$' + Math.round(c[3] / 1e6) + 'M']])}, plain: true} : NODATA('Futures basis is being recorded from Dec 2026; it appears after the first two days.'); }
    const pts = J.basis.d.map((d, i) => [d, J.basis.v[i]]);
    return {left: {label: 'Annualized premium', fmt: PCT}, right: PRICE_AX, xMin: Date.parse(pts[0][0] + 'T00:00:00Z') - 2 * DAY, series: [{type: 'line', name: '90-day basis', y: byDate(D, pts, false), color: ORANGE, width: 1.8, fmt: {dec: 1, suffix: '% a year'}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}], refs: [{v: 15, label: 'Hot (15%)', color: RED}, {v: 5, label: 'Normal (5%)', color: GREY}, {v: 0, color: WHITE}]}; }, DER);
add('Derivatives', 'put-call-ratio', 'Options Put/Call Ratio', 'Open puts divided by open calls on bitcoin options.',
  'Puts pay off if bitcoin falls, calls if it rises. A ratio above 1 means more open puts than calls: traders paying for protection. Below about 0.5 means calls dominate. The history is OKX’s public daily statistics; today’s Deribit reading is in the readout when available.',
  D => { const J = D.J && D.J.derivs; if (!J || !J.pcr || J.pcr.d.length < 2) return NODATA('Put/call history hasn’t been recorded yet. It appears after the next daily update.');
    const oi = J.pcr.d.map((d, i) => [d, J.pcr.v[i][0]]), vol = J.pcr.d.map((d, i) => [d, J.pcr.v[i][1]]);
    return {left: {label: 'Puts ÷ calls', fmt: {dec: 2}}, right: PRICE_AX, xMin: Date.parse(oi[0][0] + 'T00:00:00Z') - 2 * DAY, series: [{type: 'line', name: 'Open interest ratio', y: byDate(D, oi, false), color: ORANGE, width: 1.8, fmt: {dec: 2}}, {type: 'line', name: 'Volume ratio', y: byDate(D, vol, false), color: '#ffffff55', width: 1, fmt: {dec: 2}}, {type: 'line', axis: 'right', name: 'BTC price', y: D.c, color: BLUE, width: 1, fmt: MONEY}], refs: [{v: 1, label: 'Equal puts and calls', color: WHITE}]}; }, DER);
window.BW_CHARTS = C;
})();
