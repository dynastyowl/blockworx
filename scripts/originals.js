// Blockworx Originals: computes the four site-made indicators from the repo's data files.
//   Cycle Gauge        average of five expanding-window percentiles (no look-ahead)
//   Paycheck Multiple  BTC price ÷ monthly basic pay of an E-4 with over 2 years of service
//   Work-hours         BTC price ÷ average hourly earnings, all private employees (BLS via FRED)
//   Optimism Gap       median target of bullish calls open that day ÷ BTC price
// Writes data/originals.json (daily series aligned to btc-daily.json, for the charts)
// and data/originals-latest.json (today's readings + small sparklines, for the homepage and hub page).
// Run: node scripts/originals.js  (the daily job runs it after grade_calls.js, before the chart pages)
const fs = require('fs'), path = require('path');
const {CH, dataFor, base, ROOT, read} = require('./lib_charts');
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const P = base(), T = P.T, C = P.c, N = P.n;
const r = (v, d) => v == null || !isFinite(v) ? null : +v.toFixed(d);

// ---- 1. Cycle Gauge ----
const PARTS = [['Valuation', 'nupl', 'NUPL'], ['Trend', 'mayer-multiple', 'Mayer Multiple'], ['Miners', 'puell-multiple', 'Puell Multiple'], ['Sentiment', 'fear-greed', 'Fear & Greed'], ['Momentum', 'rsi-weekly', 'Weekly RSI']];
const MIN_HISTORY = 365, parts = {};
for (const [lab, id, name] of PARTS){
  const c = CH.find(x => x.id === id), y = c.build(dataFor(c)).series.find(s => s.name === name).y, o = new Array(N).fill(null), seen = [];
  for (let i = 0; i < N; i++){
    const v = y[i]; if (v == null || !isFinite(v)) continue;
    let lo = 0, hi = seen.length; while (lo < hi){ const m = (lo + hi) >> 1; if (seen[m] < v) lo = m + 1; else hi = m; }
    seen.splice(lo, 0, v);                                   // only values up to today are ranked
    if (seen.length >= MIN_HISTORY) o[i] = lo / (seen.length - 1) * 100;
  }
  parts[lab] = o;
}
const gauge = T.map((_, i) => { const v = PARTS.map(([l]) => parts[l][i]).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; });

// ---- 2. Paycheck Multiple ----
// E-4, over 2 years of service, monthly basic pay. Checked against published tables: 2010 $1,986, 2014 $2,102,
// 2018 $2,248.50, 2026 $3,303.00. Years between follow each January raise; April 2025 added 10% for E-1 to E-4.
global.window = global.window || {}; eval(read('js/pay-data.js'));
const PAY26 = window.BW_PAY.basic['E-4'][1];
const RAISE = {2011: 1.4, 2012: 1.6, 2013: 1.7, 2014: 1.0, 2015: 1.0, 2016: 1.3, 2017: 2.1, 2018: 2.4, 2019: 2.6, 2020: 3.1, 2021: 3.0, 2022: 2.7, 2023: 4.6, 2024: 5.2, 2025: 4.5, 2026: 3.8};
const pay = {2026: PAY26}; pay['2025b'] = PAY26 / 1.038; pay['2025a'] = pay['2025b'] / 1.10; pay[2024] = pay['2025a'] / 1.045;
for (let y = 2023; y >= 2010; y--) pay[y] = pay[y + 1] / (1 + RAISE[y + 1] / 100);
pay[2027] = PAY26 * (1 + window.BW_PAY.raise2027('E-4'));
const payOn = t => { const d = new Date(t), y = d.getUTCFullYear(); if (y >= 2027) return pay[2027]; if (y === 2025) return d.getUTCMonth() >= 3 ? pay['2025b'] : pay['2025a']; return pay[Math.max(2010, y)]; };
const paycheck = C.map((c, i) => c / payOn(T[i]));

// ---- 3. Work-hours ----
const w = JSON.parse(read('data/macro.json')).s.CES0500000003, wt = w.d.map(d => Date.parse(d + 'T00:00:00Z'));
let k = -1; const wage = T.map(t => { while (k + 1 < wt.length && wt[k + 1] <= t) k++; return k < 0 ? null : w.v[k]; });
const hours = C.map((c, i) => wage[i] ? c / wage[i] : null);

// ---- 4. Optimism Gap ----
const calls = JSON.parse(read('data/calls-graded.json')).calls.filter(c => c.dir !== 'below');
const gap = new Array(N).fill(null), openN = new Array(N).fill(0);
for (let i = 0; i < N; i++){
  const d = iso(T[i]), open = calls.filter(c => c.made <= d && c.deadline >= d).map(c => c.target).sort((a, b) => a - b);
  openN[i] = open.length; if (open.length >= 3) gap[i] = open[(open.length - 1) >> 1] / C[i];
}

// ---- write ----
const firstOf = a => a.findIndex(v => v != null);
fs.writeFileSync(path.join(ROOT, 'data/originals.json'), JSON.stringify({start: iso(T[0]), updated: iso(T[N - 1]),
  gauge: gauge.map(v => r(v, 1)), parts: Object.fromEntries(Object.entries(parts).map(([l, a]) => [l, a.map(v => r(v, 0))])),
  paycheck: paycheck.map(v => r(v, v < 1 ? 4 : 2)), hours: hours.map(v => r(v, v < 10 ? 2 : 0)), gap: gap.map(v => r(v, 2)), openCalls: openN}));
// latest + sparklines (weekly, last 4 years) for the homepage and hub
const L = N - 1, wk = (a, d) => { const o = []; for (let i = Math.max(0, L - 4 * 365); i <= L; i += 7) o.push(r(a[i], d)); o.push(r(a[L], d)); return o; };
const pct = a => { const v = a.filter(x => x != null); const now = a[L]; return Math.round(v.filter(x => x < now).length / v.length * 100); };
const openNow = calls.filter(c => c.made <= iso(T[L]) && c.deadline >= iso(T[L]));
const G = JSON.parse(read('data/indicator-grades.json'));
const turnsAt = a => [...G.tops.map(t => ({k: 'top', d: t.date, v: a[Math.round((Date.parse(t.date) - T[0]) / DAY)]})), ...G.bottoms.map(t => ({k: 'bottom', d: t.date, v: a[Math.round((Date.parse(t.date) - T[0]) / DAY)]}))].filter(t => t.d >= '2013-01-01').sort((x, y) => x.d < y.d ? -1 : 1).map(t => ({...t, v: r(t.v, t.v < 1 ? 2 : 1)}));
const latest = {asof: iso(T[L]), price: C[L],
  gauge: {now: r(gauge[L], 1), weekAgo: r(gauge[L - 7], 1), colderThan: 100 - pct(gauge), parts: PARTS.map(([l]) => [l, r(parts[l][L], 0)]), spark: wk(gauge, 1)},
  paycheck: {now: r(paycheck[L], 1), pay: r(payOn(T[L]), 2), weekAgo: r(paycheck[L - 7], 1), turns: turnsAt(paycheck), spark: wk(paycheck, 2)},
  hours: {now: Math.round(hours[L]), wage: wage[L], weeks: Math.round(hours[L] / 40), turns: turnsAt(hours).map(t => ({...t, v: Math.round(t.v)})), spark: wk(hours, 0)},
  gap: {now: r(gap[L], 2), open: openNow.length, median: openNow.length ? openNow.map(c => c.target).sort((a, b) => a - b)[(openNow.length - 1) >> 1] : null, spark: wk(gap, 2)}};
fs.writeFileSync(path.join(ROOT, 'data/originals-latest.json'), JSON.stringify(latest));
console.log(`originals: gauge ${latest.gauge.now} (colder than ${latest.gauge.colderThan}% of history), paycheck ${latest.paycheck.now} mo, hours ${latest.hours.now}, gap ${latest.gap.now}× (${latest.gap.open} open) as of ${latest.asof}`);
