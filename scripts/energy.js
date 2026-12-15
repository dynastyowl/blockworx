// Energy and the cost to mine: estimates the network's electricity cost per bitcoin from the difficulty, fees and a
// fleet model built from published Antminer specs, then tests the Production Cost Multiple (price / 5-cent cost)
// against bitcoin's next-year return. Writes data/energy.json (daily, for the charts), data/energy-page.json
// (every third day plus tests, for energy.html) and data/energy-latest.json. Runs daily after the data updates.
// Fleet settings (one-year delay before new machines arrive in volume, seven-year life) were chosen to match
// Cambridge's published power estimates (138 TWh in its 2025 mining report); see energy.html for the caveats.
// When Bitmain ships a new generation, add it to FRONT with its shipping month and efficiency.
const fs = require('fs'), R = require('path').join(__dirname, '..', 'data') + '/';
const oc = JSON.parse(fs.readFileSync(R + 'onchain.json')).m, px = JSON.parse(fs.readFileSync(R + 'btc-daily.json'));
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const T0 = Date.UTC(2016, 0, 1);
const ser = s => { const t0 = Date.parse(s.start + 'T00:00:00Z'), m = {}; s.v.forEach((v, i) => m[iso(t0 + i * DAY)] = v); return m; };
const DIFF = ser(oc.DiffMean), FEE = ser(oc.FeeTotNtv), BLK = ser(oc.BlkCnt);
const PX = {}; { const t0 = Date.parse(px.start + 'T00:00:00Z'); px.c.forEach((v, i) => PX[iso(t0 + i * DAY)] = v); }
// best air-cooled Antminer shipping at each date (J/TH). Ship dates, not announcement dates.
const FRONT = [['2013-12-01', 'Antminer S1', 2000], ['2014-07-01', 'Antminer S3', 770], ['2014-12-01', 'Antminer S5', 510], ['2015-09-01', 'Antminer S7', 273], ['2016-06-01', 'Antminer S9', 98],
  ['2018-12-01', 'Antminer S15', 57], ['2019-05-01', 'Antminer S17 Pro', 39.5], ['2020-05-01', 'Antminer S19 Pro', 29.5], ['2022-07-01', 'Antminer S19 XP', 21.5], ['2024-01-01', 'Antminer S21', 17.5],
  ['2024-03-01', 'Antminer S21 Pro', 15], ['2024-09-01', 'Antminer S21 XP', 13.5], ['2026-01-01', 'Antminer S23', 11]];
const LAG = 365;  // machines reach the network in volume about six months after they start shipping
const shiftD = (d, n) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY);
const frontier = d => { let e = FRONT[0]; for (const f of FRONT) if (f[0] <= d) e = f; return e; };
const buying = d => frontier(shiftD(d, -LAG));
const subsidy = d => d < '2012-11-28' ? 50 : d < '2016-07-09' ? 25 : d < '2020-05-11' ? 12.5 : d < '2024-04-20' ? 6.25 : d < '2028-04-01' ? 3.125 : 1.5625;
const LIFE = 7 * 365;  // machines retire after six years
const KWH = [0.03, 0.05, 0.07];
const out = {d: [], price: [], eff: [], front: [], cost: [[], [], []], pcm: [], kwhPerBtc: [], gw: [], shut: {}};
const MACH = [['Antminer S9', 98, '2016-06-01'], ['Antminer S19 Pro', 29.5, '2020-05-01'], ['Antminer S19 XP', 21.5, '2022-07-01'], ['Antminer S21', 17.5, '2024-01-01'], ['Antminer S21 XP', 13.5, '2024-09-01'], ['Antminer S23', 11, '2026-01-01']];
MACH.forEach(m => out.shut[m[0]] = []);
let fleet = [], feeQ = [], hQ = [], lastDiff = null;  // cohorts {t, eff, h}
for (let t = Date.UTC(2013, 6, 1); ; t += DAY){
  const d = iso(t); if (t > Date.now()) break;
  // difficulty only changes every ~2 weeks, so carry the last value forward for up to 14 days when the feed lags price
  if (DIFF[d] == null && lastDiff && t - lastDiff[0] <= 14 * DAY) DIFF[d] = lastDiff[1];
  if (DIFF[d] == null || PX[d] == null) continue;
  lastDiff = [t, DIFF[d]];
  const Hraw = DIFF[d] * 2 ** 32 / 600 / 1e12;   // TH/s implied by difficulty
  hQ.push(Hraw); if (hQ.length > 7) hQ.shift(); const H = hQ.reduce((a, b) => a + b) / hQ.length;
  // fleet: retire old, shed least efficient on drops, add frontier on growth
  fleet = fleet.filter(c => t - c.t < LIFE * DAY);
  // switch off machines whose power bill at $0.05/kWh is more than double what they earn (long obsolete)
  { const rw = subsidy(d) + (feeQ.length ? feeQ.reduce((a, b) => a + b) / feeQ.length : 0), costPerBtc = e => DIFF[d] * 2 ** 32 / rw / 1e12 * e / 3.6e6 * 0.05;
    fleet = fleet.filter(c => costPerBtc(c.eff) < 2 * PX[d]); }
  let tot = fleet.reduce((a, c) => a + c.h, 0);
  if (tot > H){ const k = H / tot; fleet.forEach(c => c.h *= k); }
  else if (H > tot){ const f = buying(d); fleet.push({t, eff: f[2], h: H - tot}); }
  tot = fleet.reduce((a, c) => a + c.h, 0);
  const eff = fleet.reduce((a, c) => a + c.eff * c.h, 0) / tot;
  if (t < T0) continue;
  if (FEE[d] != null) feeQ.push(FEE[d] / (BLK[d] || 144)); if (feeQ.length > 30) feeQ.shift();
  const reward = subsidy(d) + (feeQ.length ? feeQ.reduce((a, b) => a + b) / feeQ.length : 0);
  const hashesPerBtc = DIFF[d] * 2 ** 32 / reward;
  const kwhPerBtc = (e) => hashesPerBtc / 1e12 * e / 3.6e6;
  out.d.push(d); out.price.push(PX[d]); out.eff.push(+eff.toFixed(2)); out.front.push(frontier(d)[2]);
  KWH.forEach((k, j) => out.cost[j].push(Math.round(kwhPerBtc(eff) * k)));
  out.pcm.push(+(PX[d] / (kwhPerBtc(eff) * 0.05)).toFixed(3));
  out.kwhPerBtc.push(Math.round(kwhPerBtc(eff)));
  out.gw.push(+(H * eff / 1e9).toFixed(2));
  MACH.forEach(([n, e, rel]) => out.shut[n].push(d >= rel ? Math.round(kwhPerBtc(e) * 0.05) : null));
}
// ---- tests: forward 1-year return by Production Cost Multiple bucket, locked buckets, split halves
const N = out.d.length, B = [[0, 1, 'Below 1 (price under cost)'], [1, 1.5, '1 to 1.5'], [1.5, 3, '1.5 to 3'], [3, 1e9, 'Above 3']];
const fwd = i => i + 365 < N ? out.price[i + 365] / out.price[i] - 1 : null;
const halves = [['2016-01-01', '2020-12-31', '2016–2020'], ['2021-01-01', '2026-12-31', '2021–2026'], ['2016-01-01', '2026-12-31', 'All']];
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const test = B.map(([lo, hi, name]) => ({name, lo, hi, cols: halves.map(([a, b, lab]) => { const r = []; let days = 0; for (let i = 0; i < N; i++){ if (out.d[i] < a || out.d[i] > b) continue; const m = out.pcm[i]; if (m < lo || m >= hi) continue; days++; const f = fwd(i); if (f != null) r.push(f); } return {lab, days, n: r.length, med: med(r), up: r.length ? r.filter(x => x > 0).length / r.length : null}; })}));
// baseline
const base = halves.map(([a, b]) => { const r = []; for (let i = 0; i < N; i++) if (out.d[i] >= a && out.d[i] <= b){ const f = fwd(i); if (f != null) r.push(f); } return {med: med(r), up: r.filter(x => x > 0).length / r.length}; });
// episodes below cost
const eps = []; let s = null;
for (let i = 0; i < N; i++){ const below = out.pcm[i] < 1; if (below && s == null) s = i; if ((!below || i === N - 1) && s != null){ const e = below ? i : i - 1; if (e - s >= 2){ let lo = s; for (let k = s; k <= e; k++) if (out.price[k] < out.price[lo]) lo = k; eps.push({from: out.d[s], to: out.d[e], days: e - s + 1, low: out.price[lo], lowD: out.d[lo], minPcm: Math.min(...out.pcm.slice(s, e + 1)), after: fwd(s), maxDd: out.price[lo] / out.price[s] - 1}); } s = null; } }
// merge episodes less than 30 days apart
const ep2 = []; for (const e of eps){ const p = ep2[ep2.length - 1]; if (p && (Date.parse(e.from) - Date.parse(p.to)) / DAY < 30){ p.to = e.to; p.days += e.days; if (e.low < p.low){ p.low = e.low; p.lowD = e.lowD; } p.minPcm = Math.min(p.minPcm, e.minPcm); p.maxDd = p.low / out.price[out.d.indexOf(p.from)] - 1; } else ep2.push({...e}); }
const L = N - 1;
out.now = {d: out.d[L], price: out.price[L], eff: out.eff[L], front: out.front[L], cost: out.cost.map(c => c[L]), pcm: out.pcm[L], kwhPerBtc: out.kwhPerBtc[L], gw: out.gw[L], twh: +(out.gw[L] * 8.766).toFixed(0),
  shut: MACH.map(([n, e]) => ({n, e, p: out.shut[n][L]})), pcmPct: out.pcm.filter(x => x <= out.pcm[L]).length / N};
out.test = test; out.base = base; out.episodes = ep2; out.front_table = FRONT;
const r2 = a => a.map(v => v == null ? null : Math.round(v));
fs.writeFileSync(R + 'energy.json', JSON.stringify({updated: new Date().toISOString(), start: out.d[0], end: out.d[L], eff: out.eff, front: out.front, cost3: out.cost[0], cost5: out.cost[1], cost7: out.cost[2], pcm: out.pcm, gw: out.gw, kwh: out.kwhPerBtc, shut: Object.fromEntries(Object.entries(out.shut).map(([k, v]) => [k, r2(v)]))}));
const idx = []; for (let i = 0; i < N; i += 3) idx.push(i); if (idx[idx.length - 1] !== L) idx.push(L);
const p = a => idx.map(i => a[i]);
fs.writeFileSync(R + 'energy-page.json', JSON.stringify({d: p(out.d), price: p(out.price).map(v => Math.round(v)), eff: p(out.eff), front: p(out.front), cost: out.cost.map(p), pcm: p(out.pcm), gw: p(out.gw), kwh: p(out.kwhPerBtc),
  shut: Object.fromEntries(Object.entries(out.shut).map(([k, v]) => [k, p(v)])), now: out.now, test: out.test, base: out.base, episodes: out.episodes, front_table: out.front_table,
  peak: {gw: Math.max(...out.gw), d: out.d[out.gw.indexOf(Math.max(...out.gw))]}, check: {'2024-06-30': Math.round(out.gw[out.d.indexOf('2024-06-30')] * 8.766), '2025-12-15': Math.round(out.gw[out.d.indexOf('2025-12-15')] * 8.766)}}));
fs.writeFileSync(R + 'energy-latest.json', JSON.stringify(out.now));
console.log(`energy: ${out.now.d} cost5 $${out.now.cost[1]} pcm ${out.now.pcm} eff ${out.now.eff} J/TH ${out.now.gw} GW; ${out.episodes.length} below-cost episodes`);
