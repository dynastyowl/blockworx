// Expected-range and touch-odds model, shared by market.html (js/market.js) and the daily grader (scripts/market_live.js).
// Inputs are hourly highs and lows. Coefficients are frozen in data/market-model.json; do not retune them, the live record depends on it.
(function(root){
const nyF = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23', weekday: 'short'});
// hrs: {t0 (epoch seconds of the first hour), h, l, c}. e: index of the hour the window starts at; only hours before it are used.
function sigma(M, hrs, e, H){
  const b = M[H].beta, x = [1]; if (e < 168 || e > hrs.c.length) return null;
  for (const k of [1, 6, 24, 168]){ let s = 0; for (let i = e - k; i < e; i++) s += Math.max(1e-8, Math.log(hrs.h[i] / hrs.l[i]) ** 2 / (4 * Math.log(2))); x.push(Math.log(s / k)); }
  let y = 0; x.forEach((v, i) => y += v * b[i]);
  if (H <= 4){ const p = Object.fromEntries(nyF.formatToParts(new Date((hrs.t0 + e * 3600) * 1e3)).map(q => [q.type, q.value])), h = +p.hour % 24; y += /Sat|Sun/.test(p.weekday) ? b[5] : h ? b[5 + h] : 0; }
  return Math.exp(y / 2) * Math.sqrt(H);
}
function range(M, hrs, e, H){
  const s = sigma(M, hrs, e, H); if (!s) return null; const w = M[H].q80 * s, p = hrs.c[e - 1], t0 = hrs.t0 + e * 3600;
  return {t0, t1: t0 + H * 3600, lo: p * Math.exp(-w), hi: p * Math.exp(w), w};
}
// Chance the price touches K at any time in the window, from how far past windows really travelled.
function odds(M, s, p, K, H){
  const z = M[H][K >= p ? 'zu' : 'zd'], d = Math.abs(Math.log(K / p)) / s; if (d <= 0) return 1; if (d >= z[200]) return 0;
  const i = z.findIndex(v => v > d), a = i ? z[i - 1] : 0, f = (d - a) / ((z[i] - a) || 1); return Math.min(1, 1 - (i - 1 + f) / 200);
}
const api = {sigma, range, odds};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BWRangeModel = api;
})(typeof window !== 'undefined' ? window : this);
