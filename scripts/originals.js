// Keys and Bones Originals: computes the four site-made indicators from the repo's data files.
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
// Version 1 (kept for comparison): five parts, each ranked against ALL of its own history.
// Version 2 (the live gauge): six parts, each ranked against only the last four years (one halving cycle),
// because each cycle's extremes have been smaller than the last and an all-history rank can no longer reach "hot".
// Both use only data that existed on each day.
const series = (id, name) => { const c = CH.find(x => x.id === id), y = c.build(dataFor(c)).series.find(s => s.name === name).y; return T.map((_, i) => y[i] == null || !isFinite(y[i]) ? null : y[i]); };
function rankAll(y, min = 365){
  const o = new Array(N).fill(null), seen = [];
  for (let i = 0; i < N; i++){
    const v = y[i]; if (v == null) continue;
    let lo = 0, hi = seen.length; while (lo < hi){ const m = (lo + hi) >> 1; if (seen[m] < v) lo = m + 1; else hi = m; }
    seen.splice(lo, 0, v);                                   // only values up to today are ranked
    if (seen.length >= min) o[i] = lo / (seen.length - 1) * 100;
  }
  return o;
}
const WIN = 1461;                                            // four years
function rankWin(y, min = 365, W = WIN){
  const o = new Array(N).fill(null), win = [], q = [];       // win: sorted values in the window; q: [index, value] in arrival order
  const pos = v => { let lo = 0, hi = win.length; while (lo < hi){ const m = (lo + hi) >> 1; if (win[m] < v) lo = m + 1; else hi = m; } return lo; };
  for (let i = 0; i < N; i++){
    while (q.length && q[0][0] <= i - W){ const [, ov] = q.shift(); win.splice(pos(ov), 1); }
    const v = y[i]; if (v == null) continue;
    const at = pos(v); win.splice(at, 0, v); q.push([i, v]);
    if (q.length >= min) o[i] = at / (win.length - 1) * 100;
  }
  return o;
}
const avgOf = arrs => T.map((_, i) => { const v = arrs.map(a => a[i]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
const yoyPct = y => { let last = null; const ff = y.map(v => v != null ? (last = v) : last); return ff.map((v, i) => i >= 365 && v != null && ff[i - 365] ? (v / ff[i - 365] - 1) * 100 : null); };

const RAW = {nupl: series('nupl', 'NUPL'), mayer: series('mayer-multiple', 'Mayer Multiple'), rsi: series('rsi-weekly', 'Weekly RSI'), puell: series('puell-multiple', 'Puell Multiple'),
  pcm: series('production-cost-multiple', 'Production Cost Multiple'), fg: series('fear-greed', 'Fear & Greed'), fund: series('funding-rate', 'Funding (7-day avg)'), m2: yoyPct(series('global-m2', 'Global M2'))};
const fund14 = T.map((_, i) => { let s = 0, n = 0; for (let k = 0; k < 14; k++){ const v = RAW.fund[i - k]; if (v != null){ s += v; n++; } } return n >= 7 ? s / n : null; });

// version 1
const PARTS1 = [['Valuation', RAW.nupl], ['Trend', RAW.mayer], ['Miners', RAW.puell], ['Sentiment', RAW.fg], ['Momentum', RAW.rsi]];
const parts1 = Object.fromEntries(PARTS1.map(([l, y]) => [l, rankAll(y)]));
const gauge1 = T.map((_, i) => { const v = PARTS1.map(([l]) => parts1[l][i]).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; });

// version 2
const PARTS = [
  ['Valuation', 'NUPL: holders’ unrealized profit', rankWin(RAW.nupl)],
  ['Trend', 'Mayer Multiple and weekly RSI, averaged', avgOf([rankWin(RAW.mayer), rankWin(RAW.rsi)])],
  ['Miners', 'Puell Multiple and price ÷ cost to mine, averaged', avgOf([rankWin(RAW.puell), rankWin(RAW.pcm)])],
  ['Sentiment', 'Fear & Greed Index', rankWin(RAW.fg)],
  ['Leverage', 'Futures funding rate, 14-day average', rankWin(fund14, 180)],
  ['Liquidity', 'Global M2, change over a year', rankWin(RAW.m2)]];
const parts = Object.fromEntries(PARTS.map(([l, , y]) => [l, y]));
const gauge = T.map((_, i) => { const v = PARTS.map(([l]) => parts[l][i]).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; });
// how much the parts agree: lowest and highest part, and how many sit on the gauge's side
const zone = v => v <= 35 ? 'cold' : v >= 65 ? 'hot' : 'neutral';
const gLo = T.map((_, i) => gauge[i] == null ? null : Math.min(...PARTS.map(([l]) => parts[l][i]).filter(x => x != null)));
const gHi = T.map((_, i) => gauge[i] == null ? null : Math.max(...PARTS.map(([l]) => parts[l][i]).filter(x => x != null)));
const agree = T.map((_, i) => { if (gauge[i] == null) return null; const v = PARTS.map(([l]) => parts[l][i]).filter(x => x != null), z = zone(gauge[i]); return Math.round(v.filter(x => zone(x) === z).length / v.length * 100); });

// ---- Sturdiness: the same gauge built nine other ways (3, 5 and 6-year windows, and leaving out each part in turn).
// The lowest and highest of the ten readings each day show how much the number depends on our choices.
const buildGauge = (W, skip) => { const R = (y, m = 365) => rankWin(y, m, W);
  const p = W === WIN ? parts : {Valuation: R(RAW.nupl), Trend: avgOf([R(RAW.mayer), R(RAW.rsi)]), Miners: avgOf([R(RAW.puell), R(RAW.pcm)]), Sentiment: R(RAW.fg), Leverage: R(fund14, 180), Liquidity: R(RAW.m2)}, l = Object.keys(p).filter(k => k !== skip);
  return T.map((_, i) => { const v = l.map(k => p[k][i]).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; }); };
const OTHER = [...[3, 5, 6].map(y => buildGauge(Math.round(365.25 * y))), ...Object.keys(parts).map(k => buildGauge(WIN, k))];
const stLo = T.map((_, i) => gauge[i] == null ? null : Math.min(gauge[i], ...OTHER.map(g => g[i]).filter(x => x != null)));
const stHi = T.map((_, i) => gauge[i] == null ? null : Math.max(gauge[i], ...OTHER.map(g => g[i]).filter(x => x != null)));

// ---- 1a. Confirmed turns: an extreme gauge reading, then money flow turning (added Dec 27, 2026) ----
// Tested against version 2 with rules locked beforehand. Version 3 (half valuation, half trend, miners, sentiment and
// leverage) called tops better and bottoms worse, so version 2 stays the live gauge. Pairing 3 for tops with 2 for
// bottoms was chosen after seeing that test, so earlier signals are a backtest and only later ones are a live record.
const ma = (y, w, m) => y.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - w + 1); k <= i; k++) if (y[k] != null){ s += y[k]; n++; } return n >= m ? s / n : null; });
const val3 = avgOf([rankWin(RAW.nupl), rankWin(ma(C, 1400, 1000).map((v, i) => v ? C[i] / v : null))]);
const gauge3 = T.map((_, i) => { const a = ['Trend', 'Miners', 'Sentiment', 'Leverage'].map(l => parts[l][i]).filter(x => x != null); return val3[i] == null || a.length < 2 ? null : (val3[i] + a.reduce((x, y) => x + y, 0) / a.length) / 2; });
const onM = JSON.parse(read('data/onchain.json')).m;
const onDaily = k => { const o = onM[k], s = Math.round((Date.parse(o.start) - T[0]) / DAY), y = new Array(N).fill(null); o.v.forEach((v, i) => { if (i + s >= 0 && i + s < N) y[i + s] = v; }); for (let i = 1; i < N; i++) if (y[i] == null) y[i] = y[i - 1]; return y; };
const capUSD = onDaily('CapMrktCurUSD'), mvrv = onDaily('CapMVRVCur'), rcap = capUSD.map((v, i) => v && mvrv[i] ? v / mvrv[i] : null);
const flow30 = rcap.map((v, i) => i >= 30 && v && rcap[i - 30] ? v / rcap[i - 30] - 1 : null), flow90 = ma(flow30, 90, 60);
const confirmed = (on, up) => { let last = -1e9; return T.map((_, i) => { if (on(i)) last = i; return i - last <= 90 && flow30[i] != null && flow90[i] != null && (up ? flow30[i] > flow90[i] : flow30[i] < flow90[i]) ? 1 : 0; }); };
const confBottom = confirmed(i => gauge[i] != null && gauge[i] <= 20, true), confTop = confirmed(i => gauge3[i] != null && gauge3[i] >= 80, false);

// ---- 1b. Miner Stress Index: 0 = miners comfortable, 100 = miners squeezed ----
const hp = series('hash-price', '7D average'), dif = series('difficulty', 'Difficulty');
const chg60 = y => y.map((v, i) => i >= 60 && v != null && y[i - 60] ? (v / y[i - 60] - 1) * 100 : null);
const dc = chg60(dif), pc60 = chg60(C);
const squeeze = T.map((_, i) => dc[i] != null && pc60[i] != null ? dc[i] - pc60[i] : null);   // difficulty rising while price falls
const inv = a => a.map(v => v == null ? null : 100 - v);
const stressParts = {hashprice: inv(rankWin(hp)), margin: inv(rankWin(RAW.pcm)), squeeze: rankWin(squeeze)};
const stress = T.map((_, i) => { const v = Object.values(stressParts).map(a => a[i]).filter(x => x != null); return v.length >= 2 ? v.reduce((a, b) => a + b, 0) / v.length : null; });

// ---- 1c. Leverage Heat: funding rank over four years (0 = shorts crowded, 100 = longs crowded) ----
const heat = rankWin(fund14, 180);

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
  gaugeLo: gLo.map(v => r(v, 0)), gaugeHi: gHi.map(v => r(v, 0)), agree: agree,
  sturdyLo: stLo.map(v => r(v, 0)), sturdyHi: stHi.map(v => r(v, 0)),
  gauge3: gauge3.map(v => r(v, 1)), confTop, confBottom,
  gauge1: gauge1.map(v => r(v, 1)), parts1: Object.fromEntries(Object.entries(parts1).map(([l, a]) => [l, a.map(v => r(v, 0))])),
  stress: stress.map(v => r(v, 1)), stressParts: Object.fromEntries(Object.entries(stressParts).map(([l, a]) => [l, a.map(v => r(v, 0))])),
  heat: heat.map(v => r(v, 1)), funding14: fund14.map(v => r(v, 4)),
  paycheck: paycheck.map(v => r(v, v < 1 ? 4 : 2)), hours: hours.map(v => r(v, v < 10 ? 2 : 0)), gap: gap.map(v => r(v, 2)), openCalls: openN}));
// one small file per series, so a chart page fetches only what it draws
{ const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/originals.json'), 'utf8')), dir = path.join(ROOT, 'data/originals');
  fs.mkdirSync(dir, {recursive: true});
  const put = (k, v) => fs.writeFileSync(path.join(dir, k.replace(/[^A-Za-z0-9]+/g, '_') + '.json'), JSON.stringify({start: all.start, v}));
  for (const [k, v] of Object.entries(all)) if (Array.isArray(v)) put(k, v); else if (v && typeof v === 'object') for (const [p, a] of Object.entries(v)) put(k + '.' + p, a); }
// latest + sparklines (weekly, last 4 years) for the homepage and hub
const L = N - 1, wk = (a, d) => { const o = []; for (let i = Math.max(0, L - 4 * 365); i <= L; i += 7) o.push(r(a[i], d)); o.push(r(a[L], d)); return o; };
const pct = a => { const v = a.filter(x => x != null); const now = a[L]; return Math.round(v.filter(x => x < now).length / v.length * 100); };
const openNow = calls.filter(c => c.made <= iso(T[L]) && c.deadline >= iso(T[L]));
const G = JSON.parse(read('data/indicator-grades.json'));
const turnsAt = a => [...G.tops.map(t => ({k: 'top', d: t.date, v: a[Math.round((Date.parse(t.date) - T[0]) / DAY)]})), ...G.bottoms.map(t => ({k: 'bottom', d: t.date, v: a[Math.round((Date.parse(t.date) - T[0]) / DAY)]}))].filter(t => t.d >= '2013-01-01').sort((x, y) => x.d < y.d ? -1 : 1).map(t => ({...t, v: r(t.v, t.v < 1 ? 2 : 1)}));
const rh = id => { const c = CH.find(x => x.id === id), sp = c.build(dataFor(c)), R = sp.rhyme;
  const nx = R.best >= 0 ? sp.series[R.best] : null, d = R.dc, after = nx && nx.y[Math.min(nx.y.length - 1, d + 365)] != null ? nx.y[Math.min(nx.y.length - 1, d + 365)] / nx.y[d] : null;
  return {day: d, scores: R.names.slice(0, -1).map((n, k) => [n, R.scores[k], R.sizes[k] == null ? null : +R.sizes[k].toFixed(2)]), best: R.best >= 0 ? R.names[R.best] : null, bestScore: R.best >= 0 ? R.scores[R.best] : null, nextYear: after == null ? null : r(after * 100 - 100, 0)}; };
const rhymeNow = {peak: rh('cycle-rhyme'), halving: rh('cycle-rhyme-halving')};
const latest = {asof: iso(T[L]), price: C[L], rhyme: rhymeNow,
  gauge: {now: r(gauge[L], 1), weekAgo: r(gauge[L - 7], 1), colderThan: 100 - pct(gauge), parts: PARTS.map(([l]) => [l, r(parts[l][L], 0)]), partNotes: Object.fromEntries(PARTS.map(([l, n]) => [l, n])), spark: wk(gauge, 1),
    lo: r(gLo[L], 0), hi: r(gHi[L], 0), agree: agree[L], zone: zone(gauge[L]), agreeN: PARTS.filter(([l]) => parts[l][L] != null && zone(parts[l][L]) === zone(gauge[L])).length, partsN: PARTS.filter(([l]) => parts[l][L] != null).length,
    v1: r(gauge1[L], 1), v1parts: PARTS1.map(([l]) => [l, r(parts1[l][L], 0)])},
  stress: {now: r(stress[L], 1), weekAgo: r(stress[L - 7], 1), parts: Object.fromEntries(Object.entries(stressParts).map(([l, a]) => [l, r(a[L], 0)])), spark: wk(stress, 1), turns: turnsAt(stress).map(t => ({...t, v: r(t.v, 0)}))},
  heat: {now: r(heat[L], 1), funding: r(fund14[L], 4), spark: wk(heat, 1)},
  paycheck: {now: r(paycheck[L], 1), pay: r(payOn(T[L]), 2), weekAgo: r(paycheck[L - 7], 1), turns: turnsAt(paycheck), spark: wk(paycheck, 2)},
  hours: {now: Math.round(hours[L]), wage: wage[L], weeks: Math.round(hours[L] / 40), turns: turnsAt(hours).map(t => ({...t, v: Math.round(t.v)})), spark: wk(hours, 0)},
  gap: {now: r(gap[L], 2), open: openNow.length, median: openNow.length ? openNow.map(c => c.target).sort((a, b) => a - b)[(openNow.length - 1) >> 1] : null, spark: wk(gap, 2)}};
fs.writeFileSync(path.join(ROOT, 'data/originals-latest.json'), JSON.stringify(latest));
console.log(`originals: gauge ${latest.gauge.now} (colder than ${latest.gauge.colderThan}% of history), paycheck ${latest.paycheck.now} mo, hours ${latest.hours.now}, gap ${latest.gap.now}× (${latest.gap.open} open) as of ${latest.asof}`);
