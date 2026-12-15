// Regime map: six market regimes, the trap detector and the funding test, computed daily from the repo's data.
// Every regime uses only data up to that day. The rules are fixed and public; see regime.html for the plain-English version.
// Writes data/regime.json (daily series for the master chart and the in-browser strategy tester)
// and data/regime-latest.json (today's regime and trap odds, for the homepage and weekly summary).
// Run: node scripts/regime.js  (after originals.js, which makes the Cycle Gauge)
const fs = require('fs'), path = require('path');
const {CH, dataFor, ROOT, read} = require('./lib_charts');
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const D = dataFor(CH.find(x => x.id === 'cycle-gauge')), T = D.T, C = D.c, N = D.n, gauge = D.o('gauge');
const sma = (a, n) => { const o = new Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++){ s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const ma200 = sma(C, 200), ma140 = sma(C, 140), ma50 = sma(C, 50), ma100 = sma(C, 100);
const slope = ma140.map((v, i) => i >= 28 && v != null && ma140[i - 28] != null ? v / ma140[i - 28] - 1 : null);
const NAMES = ['Accumulation', 'Recovery', 'Bull', 'Euphoria', 'Distribution', 'Bear'];
const reg = T.map((_, i) => {
  const g = gauge[i], m = ma200[i], s = slope[i]; if (g == null || m == null || s == null) return null;
  if (g <= 25) return 0;
  if (C[i] >= m && g >= 75) return 3;
  if (C[i] >= m) return s > 0 ? 2 : 4;
  return s > 0 ? 1 : 5;
});
const first = reg.findIndex(v => v != null);
const fwd = (i, d) => i + d < N ? C[i + d] / C[i] - 1 : null;
const med = a => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const r1 = v => v == null ? null : +(v * 100).toFixed(1);
const regStats = NAMES.map((n, k) => { const idx = []; for (let i = first; i < N; i++) if (reg[i] === k) idx.push(i); const y = idx.map(i => fwd(i, 365)).filter(x => x != null);
  return {name: n, days: idx.length, share: +(idx.length / (N - first) * 100).toFixed(1), r90: r1(med(idx.map(i => fwd(i, 90)))), r365: r1(med(idx.map(i => fwd(i, 365)))), up365: y.length ? Math.round(y.filter(x => x > 0).length / y.length * 100) : null}; });
// traps around the 20-week average
const traps = []; let side = null, since = null;
for (let i = first; i < N; i++){
  const s = C[i] >= ma140[i] ? 'above' : 'below';
  if (side == null){ side = s; since = i; continue; }
  if (s !== side){
    if (i - since >= 30){
      const kind = s === 'below' ? 'breakdown' : 'breakout'; let back = null;
      for (let j = i + 1; j < Math.min(N, i + 22); j++) if ((C[j] >= ma140[j]) === (kind === 'breakdown')){ back = j; break; }
      traps.push({date: iso(T[i]), kind, trend: C[i] >= ma200[i] ? 'up' : 'down', trap: back != null ? true : i + 21 < N ? false : null, days: back != null ? back - i : null, price: +C[i].toPrecision(6), r90: r1(fwd(i, 90))});
    }
    side = s; since = i;
  }
}
const TS = {}; [['breakout', 'down'], ['breakdown', 'up'], ['breakdown', 'down'], ['breakout', 'up']].forEach(([k, tr]) => {
  const e = traps.filter(t => t.kind === k && t.trend === tr && t.trap != null), n = e.filter(t => t.trap).length;
  TS[`${k}-${tr}`] = {n: e.length, traps: n, rate: e.length ? Math.round(n / e.length * 100) : null};
});
// funding: daily mean % per 8h, 7-day average for the chart; the test of funding vs traps
let F = null, fundTest = null;
try {
  const f = JSON.parse(read('data/derivs.json')).funding, m = {}; f.d.forEach((x, i) => m[x] = f.v[i]);
  const avg7 = s => { const t = Date.parse(s); const a = []; for (let k = 0; k < 7; k++){ const v = m[iso(t - k * DAY)]; if (v != null) a.push(v); } return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
  F = T.map(t => { const d = iso(t); return d >= f.d[0] ? avg7(d) : null; });
  const med8 = med(f.v), ev = traps.filter(t => t.trap != null && t.date >= f.d[0]).map(t => ({...t, f: avg7(t.date)})).filter(t => t.f != null);
  const rate = a => a.length ? {n: a.length, rate: Math.round(a.filter(t => t.trap).length / a.length * 100)} : {n: 0, rate: null};
  fundTest = {since: f.d[0], events: ev.length, median: +med8.toFixed(4),
    breakoutHigh: rate(ev.filter(t => t.kind === 'breakout' && t.f >= med8)), breakoutLow: rate(ev.filter(t => t.kind === 'breakout' && t.f < med8)),
    breakdownHigh: rate(ev.filter(t => t.kind === 'breakdown' && t.f >= med8)), breakdownLow: rate(ev.filter(t => t.kind === 'breakdown' && t.f < med8))};
} catch(e){ console.warn('no funding data:', e.message); }
let oi = null; try { const o = JSON.parse(read('data/derivs.json')).oi; if (o.d.length) oi = {d: o.d.slice(-400), v: o.v.slice(-400)}; } catch(e){}
// ---- write ----
const S = first, rnd = (a, p) => a.slice(S).map(v => v == null ? null : +v.toPrecision(p));
fs.writeFileSync(path.join(ROOT, 'data/regime.json'), JSON.stringify({start: iso(T[S]), updated: iso(T[N - 1]), names: NAMES,
  c: rnd(C, 6), r: reg.slice(S), g: gauge.slice(S).map(v => v == null ? null : Math.round(v)), m200: rnd(ma200, 5), m140: rnd(ma140, 5), m100: rnd(ma100, 5), m50: rnd(ma50, 5),
  f: F ? F.slice(S).map(v => v == null ? null : +v.toFixed(4)) : null, oi, regStats, traps, TS, fundTest}));
const L = N - 1; let s0 = L; while (s0 > 0 && reg[s0 - 1] === reg[L]) s0--;
const last = traps[traps.length - 1], ctx = C[L] >= ma200[L] ? 'up' : 'down', side20 = C[L] >= ma140[L] ? 'above' : 'below';
const next = side20 === 'above' ? TS[`breakdown-${ctx}`] : TS[`breakout-${ctx}`];
fs.writeFileSync(path.join(ROOT, 'data/regime-latest.json'), JSON.stringify({asof: iso(T[L]), price: C[L], regime: NAMES[reg[L]], code: reg[L], since: iso(T[s0]),
  gauge: +gauge[L].toFixed(1), ma200: Math.round(ma200[L]), ma20w: Math.round(ma140[L]), trend: ctx, side20, lastEvent: last,
  nextEvent: {kind: side20 === 'above' ? 'breakdown' : 'breakout', trend: ctx, ...next}, funding7: F && F[L] != null ? +F[L].toFixed(4) : null, stats: regStats[reg[L]]}));
console.log(`regime: ${NAMES[reg[L]]} since ${iso(T[s0])}; ${traps.length} trap events; funding ${F ? 'yes' : 'no'}; next ${side20 === 'above' ? 'breakdown' : 'breakout'} in a ${ctx}trend has been a trap ${next.rate}% of the time (${next.traps}/${next.n})`);
