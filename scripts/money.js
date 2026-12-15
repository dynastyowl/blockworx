// Money vs bitcoin: tests monetary measures against bitcoin and writes data/money.json (weekly series, verdicts, Fed moves)
// and data/money-latest.json (today's readings). Every series is shifted by its real publication delay before testing,
// so no test uses data before it was public. Runs daily after the data updates.
// Lead/lag test: correlation of each measure's 13-week change with bitcoin's next 13-week return, at head starts of 0-26 weeks.
const fs = require('fs');
const {base} = require('./lib_charts');
const R = p => JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', p), 'utf8'));
const M = R('data/macro.json').s, Lq = R('data/liquidity.json').s, AU = R('data/gold.json');
const P = base(), T = P.T, C = P.c, N = P.n, DAY = 864e5, WK = 7 * DAY, iso = t => new Date(t).toISOString().slice(0, 10);
// supply from block schedule (same as the charts)
const HEIGHTS = [[Date.UTC(2009,0,3),0],[Date.UTC(2012,10,28),210000],[Date.UTC(2016,6,9),420000],[Date.UTC(2020,4,11),630000],[Date.UTC(2024,3,20),840000]];
const heightAt = t => { for (let i = 1; i < HEIGHTS.length; i++) if (t <= HEIGHTS[i][0]){ const [a, ha] = HEIGHTS[i-1], [b, hb] = HEIGHTS[i]; return ha + (hb - ha) * (t - a) / (b - a); } const [a, ha] = HEIGHTS[HEIGHTS.length-1]; return ha + (t - a) / DAY * 144; };
const supplyAt = h => { let s = 0, e = 0; while (h > 210000 * (e + 1) && e < 33){ s += 210000 * 50 / 2 ** e; e++; } return s + (h - 210000 * e) * 50 / 2 ** e; };
// weekly frame: Sundays from 2012
const W = []; for (let i = 0; i < N; i++) if (new Date(T[i]).getUTCDay() === 0 && T[i] >= Date.UTC(2012, 0, 1)) W.push(i);
const wt = W.map(i => T[i]), btc = W.map(i => C[i]);
// value of a series as it was KNOWN on date t: observation date + publication lag
function known(s, lagDays){ const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z') + lagDays * DAY); return wt.map(t => { let lo = 0, hi = ts.length - 1, k = -1; while (lo <= hi){ const m = (lo + hi) >> 1; if (ts[m] <= t){ k = m; lo = m + 1; } else hi = m - 1; } return k < 0 ? null : s.v[k]; }); }
const LAG = {month: 56, week: 6, day: 1};
const usM2 = known(M.M2SL, LAG.month), walcl = known(M.WALCL, LAG.week), tga = known(Lq.WTREGEN, LAG.week), rrp = known(Lq.RRPONTSYD, LAG.day);
const ez = known(Lq.EZ_M2, LAG.month), jp = known(Lq.JP_M2, 45), uk = known(Lq.UK_M4, 35), eur = known(Lq.DEXUSEU, LAG.day), jpy = known(Lq.DEXJPUS, LAG.day), gbp = known(Lq.DEXUSUK, LAG.day);
const gm2 = wt.map((_, k) => [usM2[k], ez[k], jp[k], uk[k], eur[k], jpy[k], gbp[k]].some(v => v == null) ? null : usM2[k] + ez[k] / 1000 * eur[k] + jp[k] * 0.1 / jpy[k] + uk[k] / 1000 * gbp[k]);
const netliq = wt.map((_, k) => walcl[k] == null || tga[k] == null ? null : walcl[k] / 1000 - tga[k] / 1000 - (rrp[k] ?? 0));
const stables = known(Lq.STABLES, 1), nfci = known(Lq.NFCI, 5), real = known(Lq.DFII10, LAG.day);
const goldW = known({d: AU.d, v: AU.v}, 0);
const capPctM2 = wt.map((t, k) => usM2[k] ? btc[k] * supplyAt(heightAt(t)) / (usM2[k] * 1e9) * 100 : null);
const capPctG = wt.map((t, k) => gm2[k] ? btc[k] * supplyAt(heightAt(t)) / (gm2[k] * 1e9) * 100 : null);
// ---- lead/lag test on 13-week log changes: corr(series change over [t-13,t], BTC change over [t+L, t+L+13]) ----
const ch = (a, k, n = 13) => k - n >= 0 && a[k] > 0 && a[k - n] > 0 ? Math.log(a[k] / a[k - n]) : null;
const dch = (a, k, n = 13) => k - n >= 0 && a[k] != null && a[k - n] != null ? a[k] - a[k - n] : null;   // for rates/indices
function corr(x, y){ const p = x.map((v, i) => [v, y[i]]).filter(q => q[0] != null && q[1] != null && isFinite(q[0]) && isFinite(q[1])); const n = p.length; if (n < 20) return {r: null, n};
  const mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n; let sxy = 0, sxx = 0, syy = 0; p.forEach(([a, b]) => { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; }); return {r: sxy / Math.sqrt(sxx * syy), n}; }
function leadlag(series, diff, from = 0){
  const x = wt.map((_, k) => (diff ? dch : ch)(series, k)), out = [];
  for (let L = 0; L <= 26; L += 1){
    const y = wt.map((_, k) => k + L + 13 < wt.length ? Math.log(btc[k + L + 13] / btc[k + L]) : null);
    const xs = x.map((v, k) => wt[k] >= from ? v : null), r = corr(xs, y);
    out.push({L, r: r.r == null ? null : +r.r.toFixed(3), n: r.n});
  }
  return out;
}
function split(series, diff, L){ const x = wt.map((_, k) => (diff ? dch : ch)(series, k)), y = wt.map((_, k) => k + L + 13 < wt.length ? Math.log(btc[k + L + 13] / btc[k + L]) : null);
  const cut = Date.UTC(2020, 0, 1); return [corr(x.map((v, k) => wt[k] < cut ? v : null), y), corr(x.map((v, k) => wt[k] >= cut ? v : null), y)].map(c => c.r == null ? null : +c.r.toFixed(2)); }
function verdict(ll, sp){
  const best = ll.filter(o => o.L >= 4 && o.r != null).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0], same = ll[0];
  const effN = Math.max(3, (best ? best.n : 0) / 13), crit = 2 / Math.sqrt(effN);       // rough 95% bar for overlapping 13-week windows
  const stable = sp[0] != null && sp[1] != null && Math.sign(sp[0]) === Math.sign(sp[1]) && Math.min(Math.abs(sp[0]), Math.abs(sp[1])) >= 0.1;
  if (best && Math.abs(best.r) >= Math.max(0.2, crit) && Math.abs(best.r) > Math.abs(same.r) + 0.05) return {v: stable ? 'Leads' : 'Leads, but unstable', lag: best.L, r: best.r, crit: +crit.toFixed(2)};
  if (Math.abs(same.r) >= Math.max(0.2, crit)) return {v: stable ? 'Moves with' : 'Moves with, but unstable', lag: 0, r: same.r, crit: +crit.toFixed(2)};
  const consistent = sp[0] != null && sp[1] != null && Math.sign(sp[0]) === Math.sign(sp[1]) && Math.min(Math.abs(sp[0]), Math.abs(sp[1])) >= 0.2;
  if (consistent) return {v: 'Weak but consistent', lag: best ? best.L : 0, r: best ? best.r : null, crit: +crit.toFixed(2)};
  return {v: 'No meaningful link', lag: best ? best.L : 0, r: best ? best.r : null, crit: +crit.toFixed(2)};
}
const TESTS = [
  ['us-m2', 'US M2 money supply', usM2, false, 'FRED M2SL, monthly, known about 8 weeks after the month'],
  ['global-m2', 'Global M2 (US, euro area, Japan, UK)', gm2, false, 'Fed, ECB, Bank of Japan, Bank of England, in dollars; China excluded (no current free source)'],
  ['net-liquidity', 'Fed net liquidity', netliq, false, 'Fed balance sheet minus Treasury cash account minus reverse repo'],
  ['stablecoins', 'Stablecoin supply', stables, false, 'USD-pegged stablecoins, DefiLlama'],
  ['real-yield', '10-year real yield', real, true, 'TIPS yield; a rise means tighter money'],
  ['nfci', 'Financial conditions (NFCI)', nfci, true, 'Chicago Fed; a rise means tighter credit'],
  ['gold', 'Gold price', goldW, false, 'For comparison']
];
const tests = TESTS.map(([id, name, s, diff, src]) => { const ll = leadlag(s, diff), v0 = verdict(ll, [0, 0]); const sp = split(s, diff, v0.lag); const v = verdict(ll, sp); return {id, name, src, ll, sp, ...v, first: iso(wt[s.findIndex(x => x != null)])}; });
// ---- Fed turns from the target upper bound ----
const tu = Lq.DFEDTARU, ev = [];
for (let i = 1; i < tu.d.length; i++){ if (tu.v[i] === tu.v[i - 1] || tu.d[i] < '2015-01-01') continue; ev.push({date: tu.d[i], dir: tu.v[i] > tu.v[i - 1] ? 'hike' : 'cut', size: +(tu.v[i] - tu.v[i - 1]).toFixed(2), to: tu.v[i]}); }
let lastDir = null; ev.forEach(e => { e.first = e.dir !== lastDir; lastDir = e.dir; });
const idx = d => Math.round((Date.parse(d + 'T00:00:00Z') - T[0]) / DAY), ret = (d, m) => { const i = idx(d), j = i + Math.round(m * 30.44); return j < N ? +((C[j] / C[i] - 1) * 100).toFixed(0) : null; };
ev.forEach(e => { e.r3 = ret(e.date, 3); e.r6 = ret(e.date, 6); e.r12 = ret(e.date, 12); e.price = Math.round(C[idx(e.date)]); });
const med = a => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const turns = ev.filter(e => e.first), fedSum = ['hike', 'cut'].map(dir => { const a = ev.filter(e => e.dir === dir); return {dir, n: a.length, r3: med(a.map(e => e.r3)), r6: med(a.map(e => e.r6)), r12: med(a.map(e => e.r12)), up12: (() => { const v = a.map(e => e.r12).filter(x => x != null); return v.length ? Math.round(v.filter(x => x > 0).length / v.length * 100) : null; })()}; });
// all-days baseline for context
const base12 = (() => { const v = []; for (let i = idx('2015-01-01'); i + 365 < N; i++) v.push(C[i + 365] / C[i] - 1); return Math.round(med(v) * 100); })();
// ---- output ----
const sw = a => a.map(v => v == null ? null : +(+v).toPrecision(5));
const out = {asof: iso(T[N - 1]), wt: wt.map(iso), btc: sw(btc), usM2: sw(usM2), gm2: sw(gm2), netliq: sw(netliq), stables: sw(stables), real: sw(real), nfci: sw(nfci), capPctM2: sw(capPctM2), capPctG: sw(capPctG),
  tests, turns, fedEvents: ev, fedSum, base12, now: {usM2: usM2[usM2.length - 1], gm2: gm2[gm2.length - 1], netliq: netliq[netliq.length - 1], stables: stables[stables.length - 1], real: real[real.length - 1], nfci: nfci[nfci.length - 1], fed: tu.v[tu.v.length - 1], pctM2: capPctM2[capPctM2.length - 1], pctG: capPctG[capPctG.length - 1],
    yoy: {usM2: (usM2[usM2.length - 1] / usM2[usM2.length - 53] - 1) * 100, gm2: (gm2[gm2.length - 1] / gm2[gm2.length - 53] - 1) * 100, netliq: (netliq[netliq.length - 1] / netliq[netliq.length - 53] - 1) * 100, stables: (stables[stables.length - 1] / stables[stables.length - 53] - 1) * 100}},
  sources: {ez: Lq.EZ_M2.d.slice(-1)[0], jp: Lq.JP_M2.d.slice(-1)[0], uk: Lq.UK_M4.d.slice(-1)[0], us: M.M2SL.d.slice(-1)[0]}};
const path = require('path'), ROOT = path.join(__dirname, '..');
fs.writeFileSync(path.join(ROOT, 'data/money.json'), JSON.stringify(out));
fs.writeFileSync(path.join(ROOT, 'data/money-latest.json'), JSON.stringify({asof: out.asof, now: out.now, verdicts: tests.map(t => ({id: t.id, name: t.name, v: t.v, lag: t.lag, r: t.r})), lastFed: ev[ev.length - 1]}));
if (process.argv.includes('--verbose')) tests.forEach(t => console.log(t.name.padEnd(38), t.v.padEnd(26), 'lag', t.lag, 'r', t.r, 'bar', t.crit, 'r@0', t.ll[0].r, 'halves', t.sp.join(' / '), 'from', t.first));
console.log(`money: ${tests.map(t => t.id + '=' + t.v).join(', ')}; ${ev.length} Fed moves since 2015; global M2 through ${out.sources.ez} (EZ) ${out.sources.jp} (JP) ${out.sources.uk} (UK)`);
