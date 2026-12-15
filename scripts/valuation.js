// Valuation page: runs the traditional-finance and monetary models on bitcoin with only data known on each day,
// and writes data/valuation.json (weekly series + today's readings). Runs daily after energy.js, money.js and the
// treasury and options updates. Models: cost basis (realized price, MVRV), network value (Metcalfe, NVT, velocity /
// quantity theory), store-of-value share (gold, M2), cost of production, options-implied range, miner margins,
// treasury-company mNAV and the yield spread on bitcoin-backed preferred stock.
const fs = require('fs'), path = require('path');
const {base, ROOT} = require('./lib_charts');
const R = p => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); } catch(e){ return null; } };
const P = base(), T = P.T, C = P.c, N = P.n, DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const OC = R('data/onchain.json').m, AU = R('data/gold.json'), EN = R('data/energy.json'), MO = R('data/money.json'), TR = R('data/treasuries.json'), OP = R('data/options.json'), MAC = R('data/macro.json');
const align = (start, v, ff) => { const off = Math.round((Date.parse(start + 'T00:00:00Z') - T[0]) / DAY), o = new Array(N).fill(null); let last = null; for (let i = 0; i < N; i++){ const k = i - off, x = k >= 0 && k < v.length ? v[k] : null; if (x != null) last = x; o[i] = x != null ? x : (ff && k >= 0 && last != null ? last : null); } return o; };
const m = (name, ff = true) => OC[name] ? align(OC[name].start, OC[name].v, ff) : new Array(N).fill(null);
const avg = (a, n) => a.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - n + 1); k <= i; k++) if (a[k] != null){ s += a[k]; c++; } return c >= n * 0.6 ? s / c : null; });
// supply from the block schedule
const HEIGHTS = [[Date.UTC(2009,0,3),0],[Date.UTC(2012,10,28),210000],[Date.UTC(2016,6,9),420000],[Date.UTC(2020,4,11),630000],[Date.UTC(2024,3,20),840000]];
const heightAt = t => { for (let i = 1; i < HEIGHTS.length; i++) if (t <= HEIGHTS[i][0]){ const [a, ha] = HEIGHTS[i-1], [b, hb] = HEIGHTS[i]; return ha + (hb - ha) * (t - a) / (b - a); } const [a, ha] = HEIGHTS[HEIGHTS.length-1]; return ha + (t - a) / DAY * 144; };
const supplyAt = h => { let s = 0, e = 0; while (h > 210000 * (e + 1) && e < 33){ s += 210000 * 50 / 2 ** e; e++; } return s + (h - 210000 * e) * 50 / 2 ** e; };
const supply = T.map(t => supplyAt(heightAt(t)));
const mcap = C.map((p, i) => p * supply[i]);
// 1) cost basis: realized cap = market cap / MVRV (Coin Metrics), realized price = realized cap / supply
const mvrv = m('CapMVRVCur'), cmMcap = m('CapMrktCurUSD'), sply = m('SplyCur');
const realized = cmMcap.map((v, i) => v && mvrv[i] && sply[i] ? v / mvrv[i] / sply[i] : null);
const mvrvLive = C.map((p, i) => realized[i] ? p / realized[i] : null);
// 2) Network value (Metcalfe-style): log(market cap) = a + b * log(active addresses), fitted by least squares on all
//    EARLIER days only (an expanding fit from 2011), so each day's fair value uses no future data. Pure Metcalfe is b = 2.
const A = avg(m('AdrActCnt', false), 30), metcalfe = new Array(N).fill(null), metB = new Array(N).fill(null);
{ let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < N; i++){
    if (n >= 365 && A[i]){ const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; metcalfe[i] = Math.exp(a + b * Math.log(A[i])) / supply[i]; metB[i] = b; }
    if (A[i] && mcap[i] > 0 && T[i] >= Date.UTC(2011, 0, 1)){ const x = Math.log(A[i]), y = Math.log(mcap[i]); n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
  } }
// 3) NVT and velocity (on-chain transfer volume in USD, Blockchain.com estimate)
const vol90 = avg(m('bc_txvolusd', false), 90);
const nvt = mcap.map((v, i) => vol90[i] ? v / vol90[i] : null), velocity = mcap.map((v, i) => vol90[i] ? vol90[i] * 365 / v : null);
// 4) gold: above-ground stock (World Gold Council) x daily gold price
const MINE = {2011: 2860, 2012: 2920, 2013: 3080, 2014: 3170, 2015: 3230, 2016: 3350, 2017: 3410, 2018: 3500, 2019: 3460, 2020: 3400, 2021: 3560, 2022: 3630, 2023: 3644, 2024: 3661};
const STOCK = (() => { const pts = [[Date.UTC(2024, 11, 31), 216265], [Date.UTC(2025, 11, 31), 219891], [Date.UTC(2026, 8, 30), 224200]]; let s = 216265; for (let y = 2024; y >= 2011; y--){ s -= MINE[y]; pts.unshift([Date.UTC(y - 1, 11, 31), s]); } return pts; })();
const goldTonnes = t => { const Pp = STOCK; if (t <= Pp[0][0]) return Pp[0][1] - (Pp[0][0] - t) / (365.25 * DAY) * 2750; for (let i = 1; i < Pp.length; i++) if (t <= Pp[i][0]) return Pp[i - 1][1] + (Pp[i][1] - Pp[i - 1][1]) * (t - Pp[i - 1][0]) / (Pp[i][0] - Pp[i - 1][0]); const [a, b] = [Pp[Pp.length - 2], Pp[Pp.length - 1]]; return b[1] + (b[1] - a[1]) * (t - b[0]) / (b[0] - a[0]); };
const goldPx = (() => { const o = new Array(N).fill(null), mp = {}; AU.d.forEach((d, q) => mp[d] = AU.v[q]); let last = null; for (let i = 0; i < N; i++){ const d = iso(T[i]); if (mp[d] != null) last = mp[d]; o[i] = d >= AU.d[0] ? last : null; } return o; })();
const goldCap = T.map((t, i) => goldPx[i] ? goldPx[i] * goldTonnes(t) * 32150.7466 : null);
const goldShare = mcap.map((v, i) => goldCap[i] ? v / goldCap[i] : null);
// 5) cost of production (energy model)
const cost5 = EN ? align(EN.start, EN.cost5, false) : new Array(N).fill(null);
// 6) miner economics: revenue per TH/s per day vs power cost per TH/s per day at the fleet's efficiency and 5 cents/kWh
const iss = m('IssTotUSD', false), fee = m('FeeTotNtv', false), hr = avg(m('HashRate', false), 7), effF = EN ? align(EN.start, EN.eff, false) : [];
const revTH = T.map((_, i) => iss[i] != null && hr[i] ? (iss[i] + (fee[i] || 0) * C[i]) / hr[i] : null);
const revTH7 = avg(revTH, 7);
const costTH = T.map((_, i) => effF[i] ? effF[i] * 24 / 1000 * 0.05 : null);
// percentile of today's reading among all earlier days
const pctl = (a, i) => { const v = a[i]; if (v == null) return null; let lo = 0, n = 0; for (let k = 0; k < i; k++) if (a[k] != null){ n++; if (a[k] < v) lo++; } return n ? lo / n : null; };
const lastIdx = a => { for (let i = N - 1; i >= 0; i--) if (a[i] != null) return i; return -1; };
const L = N - 1, at = (a) => { const i = lastIdx(a); return i < 0 ? null : {v: a[i], d: iso(T[i]), p: pctl(a, i)}; };
// weekly series (Sundays) from 2011
const W = []; for (let i = 0; i < N; i++) if (new Date(T[i]).getUTCDay() === 0 && T[i] >= Date.UTC(2011, 0, 1)) W.push(i); if (W[W.length - 1] !== L) W.push(L);
const r = (a, d) => W.map(i => a[i] == null ? null : +a[i].toPrecision(d || 5));
// realized vol (fallback for the options range): 90-day daily log returns, annualized
const rets = []; for (let i = L - 89; i <= L; i++) rets.push(Math.log(C[i] / C[i - 1])); const mu = rets.reduce((a, b) => a + b) / rets.length;
const rv = Math.sqrt(rets.reduce((a, b) => a + (b - mu) ** 2, 0) / (rets.length - 1) * 365);
const iv = OP && OP.atmIV ? OP.atmIV : null;
const sig = iv || rv, rng = z => C[L] * Math.exp(z * sig - sig * sig / 2);
// treasury companies and their preferred stock
let tre = null;
if (TR){ const cs = TR.companies.filter(c => c.ev != null), strf = TR.credit.find(k => k.t === 'STRF'), sats = TR.credit.find(k => k.t === 'SATS');
  const dgs = MAC && MAC.s.DGS10 ? MAC.s.DGS10.v[MAC.s.DGS10.v.length - 1] : null;
  tre = {mnav: cs.reduce((a, c) => a + c.ev, 0) / cs.reduce((a, c) => a + c.nav, 0), below: cs.filter(c => c.mnav < 1).length, n: cs.length,
    strf: strf && strf.yld, sats: sats && sats.yld, t10: dgs, spread: strf && strf.yld && dgs != null ? strf.yld - dgs : null, asOf: TR.companies[0].priceDate}; }
const now = {d: iso(T[L]), price: C[L], supply: supply[L], mcap: mcap[L], realized: at(realized), mvrv: at(mvrvLive), metcalfe: at(metcalfe), metB: metB[L], metcalfeRatio: at(C.map((p, i) => metcalfe[i] ? p / metcalfe[i] : null)),
  nvt: at(nvt), velocity: at(velocity), vol365: lastIdx(vol90) >= 0 ? vol90[lastIdx(vol90)] * 365 : null, goldCap: at(goldCap), goldShare: at(goldShare), goldPx: at(goldPx),
  cost5: at(cost5), usM2: MO ? MO.now.usM2 : null, gm2: MO ? MO.now.gm2 : null, minerRev: at(revTH7), minerCost: at(costTH),
  vol: {iv, rv, src: iv ? OP.src : 'realized', expiry: iv ? OP.expiry : null, days: iv ? OP.days : null, asOf: iv ? OP.asof : iso(T[L]),
    lo68: rng(-1), hi68: rng(1), lo95: rng(-1.96), hi95: rng(1.96)}, treasury: tre,
  velMedian: (() => { const v = velocity.filter((x, i) => x != null && T[i] >= Date.UTC(2014, 0, 1)).sort((a, b) => a - b); return v[v.length >> 1]; })()};
const out = {updated: new Date().toISOString(), t: W.map(i => iso(T[i])), price: r(C), realized: r(realized), metcalfe: r(metcalfe), cost5: r(cost5), mvrv: r(mvrvLive, 3), nvt: r(nvt, 3), velocity: r(velocity, 3),
  goldShare: r(goldShare, 3), minerRev: r(revTH7, 3), minerCost: r(costTH, 3), now};
fs.writeFileSync(path.join(ROOT, 'data/valuation.json'), JSON.stringify(out));
const f = x => x == null ? '-' : Math.round(x).toLocaleString('en-US');
console.log(`valuation: price ${f(C[L])} realized ${f(now.realized.v)} (MVRV ${now.mvrv.v.toFixed(2)}) metcalfe ${f(now.metcalfe.v)} cost5 ${f(now.cost5 && now.cost5.v)} gold share ${(now.goldShare.v * 100).toFixed(1)}% velocity ${now.velocity.v.toFixed(2)} (median ${now.velMedian.toFixed(2)}) vol ${(sig * 100).toFixed(0)}% ${now.vol.src} miner margin ${(now.minerRev.v / now.minerCost.v - 1).toFixed(2)}`);
