// Recession risk and short-term bubble risk.
// Writes data/risk.json (daily series for the charts) and data/risk-latest.json (today's readings for the pages and menu).
//
// Recession risk: up to eight US signals, each scored 0-100, averaged. Each input is used only from the day it was
// published (monthly data about five weeks after the month starts, weekly claims five days after the week ends).
// Short-term bubble risk: price against its 20-week (140-day) average, ranked against the previous four years.
// Frothy = top 10% of those four years, washed out = bottom 10%.
const fs = require('fs'), path = require('path');
const {base} = require('./lib_charts');
const ROOT = path.join(__dirname, '..');
const R = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const M = R('data/macro.json').s, Lq = R('data/liquidity.json').s;
const P = base(), T = P.T, C = P.c, N = P.n, DAY = 864e5;
const iso = i => new Date(T[i]).toISOString().slice(0, 10);
const idx = d => Math.round((Date.parse(d + 'T00:00:00Z') - T[0]) / DAY);
const clip = v => Math.max(0, Math.min(100, v));
const r1 = v => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;

// forward-fill a sparse series onto the daily grid, visible only lagDays after its date
function daily(s, lagDays = 1){
  const o = new Array(N).fill(null); if (!s) return o;
  const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z') + lagDays * DAY); let q = -1;
  for (let i = 0; i < N; i++){ while (q + 1 < ts.length && ts[q + 1] <= T[i]) q++; o[i] = q < 0 ? null : s.v[q]; }
  return o;
}
const sma = (a, n) => { const o = new Array(a.length).fill(null); let s = 0, c = 0; for (let i = 0; i < a.length; i++){ if (a[i] == null){ s = 0; c = 0; continue; } s += a[i]; c++; if (c > n){ s -= a[i - n]; c = n; } if (c === n) o[i] = s / n; } return o; };
function ranker(a, from){ const v = []; for (let i = from; i < a.length; i++) if (a[i] != null) v.push(a[i]); v.sort((x, y) => x - y);
  return x => { let lo = 0, hi = v.length; while (lo < hi){ const m = (lo + hi) >> 1; if (v[m] < x) lo = m + 1; else hi = m; } return lo / v.length * 100; }; }
const med = a => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

// ---------------- recession risk ----------------
const y10 = daily(M.DGS10), y2 = daily(M.DGS2), ff = daily(M.DFF), vix = daily(M.VIXCLS), nasdaq = daily(M.NASDAQCOM);
const nfci = daily(Lq.NFCI, 5), real = daily(Lq.DFII10);
const unrate = M.UNRATE ? daily(M.UNRATE, 36) : null, claims = M.ICSA ? daily(M.ICSA, 5) : null;
const spread = y10.map((v, i) => v != null && y2[i] != null ? v - y2[i] : null);
const vix20 = sma(vix, 20);
const from09 = idx('2009-06-01');
const rkNF = ranker(nfci, from09), rkVX = ranker(vix20, from09), rkRY = ranker(real, from09);
// Sahm rule: 3-month average unemployment minus its low over the prior 12 months (monthly, from FRED's release)
let sahm = null;
if (M.UNRATE){
  const v = M.UNRATE.v, a3 = v.map((_, k) => k >= 2 ? (v[k] + v[k - 1] + v[k - 2]) / 3 : null);
  const s = a3.map((x, k) => { if (x == null || k < 14) return null; let lo = Infinity; for (let j = k - 12; j < k; j++) if (a3[j] != null) lo = Math.min(lo, a3[j]); return x - lo; });
  sahm = daily({d: M.UNRATE.d, v: s}, 36);
}
// jobless claims: 4-week average against its low of the past year
let claimsRise = null;
if (M.ICSA){
  const v = M.ICSA.v, a4 = v.map((_, k) => k >= 3 ? (v[k] + v[k - 1] + v[k - 2] + v[k - 3]) / 4 : null);
  const s = a4.map((x, k) => { if (x == null || k < 55) return null; let lo = Infinity; for (let j = k - 52; j <= k; j++) if (a4[j] != null) lo = Math.min(lo, a4[j]); return (x / lo - 1) * 100; });
  claimsRise = daily({d: M.ICSA.d, v: s}, 5);
}
const PARTS = {curve: [], fed: [], fin: [], vix: [], stocks: [], real: [], sahm: [], claims: []};
let lastNeg = -1e9;
for (let i = 0; i < N; i++){
  const sp = spread[i]; if (sp != null && sp < 0) lastNeg = i;
  const since = i - lastNeg;
  // inverted: risk rises with depth; recently un-inverted: highest, fading over 18 months; normal: low
  PARTS.curve[i] = sp == null ? null : sp < 0 ? clip(60 + -sp * 30) : since < 540 ? clip(90 - since / 540 * 40) : clip(35 - sp * 10);
  let mx = -Infinity; for (let j = Math.max(0, i - 365); j <= i; j++) if (ff[j] != null) mx = Math.max(mx, ff[j]);
  const cut = ff[i] == null ? null : ff[i] - mx, ago = i >= 365 ? ff[i - 365] : null;
  PARTS.fed[i] = ff[i] == null ? null : cut <= -1.5 ? 90 : cut <= -0.75 ? 70 : cut <= -0.25 ? 50 : ago != null && ff[i] - ago > 0.5 ? 45 : 20;
  PARTS.fin[i] = nfci[i] == null ? null : rkNF(nfci[i]);
  PARTS.vix[i] = vix20[i] == null ? null : rkVX(vix20[i]);
  let h = -Infinity; for (let j = Math.max(0, i - 365); j <= i; j++) if (nasdaq[j] != null) h = Math.max(h, nasdaq[j]);
  PARTS.stocks[i] = nasdaq[i] == null ? null : clip((1 - nasdaq[i] / h) / 0.25 * 100);
  PARTS.real[i] = real[i] == null ? null : rkRY(real[i]);
  PARTS.sahm[i] = sahm && sahm[i] != null ? clip(sahm[i] / 0.5 * 80) : null;          // 0.5 points (the recession trigger) scores 80
  PARTS.claims[i] = claimsRise && claimsRise[i] != null ? clip(claimsRise[i] / 25 * 100) : null;   // claims 25% above their 1-year low scores 100
}
const R0 = Math.max(0, idx('2010-07-18'));
const rec = T.map((_, i) => { if (i < R0) return null; const v = Object.values(PARTS).map(a => a[i]).filter(x => x != null); return v.length >= 4 ? v.reduce((a, b) => a + b, 0) / v.length : null; });
const L = N - 1;
const rWord = v => v >= 66 ? 'High' : v >= 50 ? 'Elevated' : v >= 33 ? 'Moderate' : 'Low';
let recHi = R0; for (let i = R0; i <= L; i++) if (rec[i] != null && rec[i] > rec[recHi]) recHi = i;
const lastOf = a => { for (let i = L; i >= 0; i--) if (a && a[i] != null) return a[i]; return null; };
let mx1 = -Infinity; for (let j = L - 365; j <= L; j++) if (ff[j] != null) mx1 = Math.max(mx1, ff[j]);
let nh = -Infinity; for (let j = L - 365; j <= L; j++) if (nasdaq[j] != null) nh = Math.max(nh, nasdaq[j]);
const since = L - lastNeg, pS = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';
const partText = {
  curve: ['Yield curve', `10-year minus 2-year Treasury yield: ${spread[L].toFixed(2)} points. ${spread[L] < 0 ? 'Inverted now.' : since < 540 ? `Turned positive ${Math.round(since / 30)} months ago after an inversion, the stage that has come right before past recessions.` : 'Normal, with no inversion in the last 18 months.'}`],
  fed: ['Fed rate cuts', `Fed funds ${ff[L].toFixed(2)}%, ${(ff[L] - mx1).toFixed(2)} points from its 1-year high. Fast cutting usually means the Fed sees trouble.`],
  fin: ['Financial conditions', `Chicago Fed index ${lastOf(nfci).toFixed(2)}: tighter than ${Math.round(PARTS.fin[L])}% of weeks since mid-2009.`],
  vix: ['Market fear (VIX)', `VIX 20-day average ${vix20[L].toFixed(1)}, higher than ${Math.round(PARTS.vix[L])}% of days since mid-2009.`],
  stocks: ['Stocks off their high', `Nasdaq ${pS((nasdaq[L] / nh - 1) * 100)} from its 1-year high. A 25% drop scores 100.`],
  real: ['Real interest rates', `10-year TIPS yield ${lastOf(real).toFixed(2)}%, higher than ${Math.round(PARTS.real[L])}% of days since mid-2009.`],
  sahm: ['Unemployment (Sahm rule)', sahm && lastOf(sahm) != null ? (lastOf(sahm) > 0.005 ? `3-month average unemployment is ${lastOf(sahm).toFixed(2)} points above its low of the past year.` : 'Unemployment (3-month average) is at its lowest in a year, so the rule reads 0.') + ' At 0.50 it has signalled every US recession since 1970.' : null],
  claims: ['Jobless claims', claimsRise && lastOf(claimsRise) != null ? (lastOf(claimsRise) >= 0.05 ? `New weekly claims (4-week average) are ${lastOf(claimsRise).toFixed(1)}% above their low of the past year.` : 'New weekly claims (4-week average) are at their lowest of the past year.') + ' A 25% rise scores 100.' : null],
};
const parts = Object.entries(partText).filter(([k, [, t]]) => t && PARTS[k][L] != null).map(([k, [name, text]]) => ({id: k, name, score: Math.round(PARTS[k][L]), text}));
const BK = [[0, 33, 'Low (under 33)'], [33, 50, 'Moderate (33–50)'], [50, 66, 'Elevated (50–66)'], [66, 101, 'High (66 and up)']];
const s12 = idx('2012-01-01'), tot = rec.slice(s12).filter(x => x != null).length;
const recTable = BK.map(([a, b, name]) => {
  const d = []; for (let i = s12; i <= L; i++) if (rec[i] != null && rec[i] >= a && rec[i] < b) d.push(i);
  const f3 = d.filter(i => i + 91 <= L).map(i => (C[i + 91] / C[i] - 1) * 100), f12 = d.filter(i => i + 365 <= L).map(i => (C[i + 365] / C[i] - 1) * 100);
  return {name, share: Math.round(d.length / tot * 100), m3: f3.length ? Math.round(med(f3)) : null, m12: f12.length ? Math.round(med(f12)) : null, up12: f12.length ? Math.round(f12.filter(x => x > 0).length / f12.length * 100) : null};
});

// ---------------- short-term bubble risk ----------------
const W4 = 1461, MIN = 365;
const ma = sma(C, 140), ext = C.map((p, i) => ma[i] ? (p / ma[i] - 1) * 100 : null);
const bRank = new Array(N).fill(null), bHi = new Array(N).fill(null), bLo = new Array(N).fill(null);
for (let i = 0; i < N; i++){
  if (ext[i] == null) continue;
  const w = []; for (let j = Math.max(0, i - W4 + 1); j <= i; j++) if (ext[j] != null) w.push(ext[j]);
  if (w.length < MIN) continue;
  let below = 0; for (const x of w) if (x < ext[i]) below++;
  bRank[i] = below / w.length * 100;
  w.sort((a, b) => a - b); bHi[i] = w[Math.floor(0.9 * (w.length - 1))]; bLo[i] = w[Math.floor(0.1 * (w.length - 1))];
}
const bWord = r => r >= 90 ? 'Frothy' : r >= 75 ? 'Running hot' : r <= 10 ? 'Washed out' : r <= 25 ? 'Stretched low' : 'Normal';
const spikes = []; let on = false;
for (let i = 0; i <= L; i++){ const r = bRank[i]; if (r == null) continue;
  if (!on && r >= 90){ on = true; spikes.push({pk: i}); } else if (on){ const s = spikes[spikes.length - 1]; if (ext[i] > ext[s.pk]) s.pk = i; if (r < 70) on = false; } }
const spikeRows = spikes.map(({pk}) => { const end = Math.min(L, pk + 90); let mn = C[pk]; for (let j = pk; j <= end; j++) mn = Math.min(mn, C[j]);
  return {d: iso(pk), px: Math.round(C[pk] * 100) / 100, ext: Math.round(ext[pk]), dd90: Math.round((mn / C[pk] - 1) * 100), r90: pk + 90 <= L ? Math.round((C[pk + 90] / C[pk] - 1) * 100) : null}; }).reverse();
// how often a froth reading was followed by a drop, for the page summary
const after = spikeRows.filter(s => s.r90 != null), lower90 = after.filter(s => s.r90 < 0).length;

const cut = a => a.map(r1);
fs.writeFileSync(path.join(ROOT, 'data/risk.json'), JSON.stringify({start: iso(0), asof: iso(L),
  rec: cut(rec), parts: Object.fromEntries(Object.entries(PARTS).filter(([k]) => PARTS[k].some(v => v != null)).map(([k, a]) => [k, cut(a)])),
  bub: cut(ext), bubRank: cut(bRank), bubHi: cut(bHi), bubLo: cut(bLo), ma140: ma.map(v => v == null ? null : Math.round(v))}));
const recAt = d => rec[Math.max(R0, L - d)];
fs.writeFileSync(path.join(ROOT, 'data/risk-latest.json'), JSON.stringify({asof: iso(L),
  rec: {now: Math.round(rec[L]), word: rWord(rec[L]), m1: Math.round(recAt(30)), y1: Math.round(recAt(365)), high: Math.round(rec[recHi]), highDate: iso(recHi), parts, table: recTable,
    missing: ['sahm', 'claims'].filter(k => !parts.find(p => p.id === k))},
  bub: {ext: Math.round(ext[L] * 10) / 10, rank: Math.round(bRank[L]), word: bWord(bRank[L]), ma: Math.round(ma[L]), hi: Math.round(bHi[L]), lo: Math.round(bLo[L]),
    hiPx: Math.round(ma[L] * (1 + bHi[L] / 100)), loPx: Math.round(ma[L] * (1 + bLo[L] / 100)), spikes: spikeRows, n90: after.length, lower90}}, null, 0));
console.log('risk: recession', Math.round(rec[L]), rWord(rec[L]), 'parts', parts.map(p => p.id + '=' + p.score).join(' '), '| bubble', ext[L].toFixed(1) + '%', 'rank', Math.round(bRank[L]), bWord(bRank[L]), 'spikes', spikeRows.length);
