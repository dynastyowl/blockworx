// Boredom Meter: how quiet bitcoin is, 0 (wild) to 100 (bored), and the experimental Buy the Quiet signal.
// Writes data/boredom.json. Called by grade_indicators.js in the daily job; also runs alone: node scripts/boredom.js
// Rules fixed on 2026-12-28, before any result was seen. Do not retune them. The backtest through 2026-12-27 is
// frozen in data/boredom-backtest.json and quoted in pages/boredom-meter.html and pages/quiet-markets.html.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DAY = 864e5;
const RULES = {window: 365, threshold: 80, quietWithin: 14, breakout: 20, coldWithin: 90, gap: 30};
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

function build(){
  const b = load('data/btc-daily.json'), oc = load('data/onchain.json').m;
  const T0 = Date.parse(b.start), C = b.c, H = b.h, L = b.l, N = C.length;
  const iso = i => new Date(T0 + i * DAY).toISOString().slice(0, 10), ix = d => Math.round((Date.parse(d) - T0) / DAY);
  const align = k => { const s = oc[k], o = ix(s.start); return C.map((_, i) => { const v = s.v[i - o]; return v == null || v <= 0 ? null : v; }); };
  const mvrv = align('CapMVRVCur'), tx = align('bc_txvolusd');
  const FIRST = ix('2011-09-01');                       // real daily highs and lows start here
  const sma = (a, n) => a.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - n + 1); j <= i; j++) if (a[j] != null){ s += a[j]; k++; } return k >= n * 0.8 ? s / k : null; });
  const day = C.map((c, i) => i < FIRST ? null : (H[i] - L[i]) / c);

  // the four readings
  const P = {
    range: sma(day, 14),
    vol: C.map((_, i) => { if (i < FIRST + 30) return null; const r = []; for (let j = i - 29; j <= i; j++) r.push(Math.log(C[j] / C[j - 1])); const m = r.reduce((a, x) => a + x) / 30; return Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / 29 * 365); }),
    spread: C.map((_, i) => { if (i < FIRST + 30) return null; let h = 0, l = Infinity; for (let j = i - 29; j <= i; j++){ h = Math.max(h, H[j]); l = Math.min(l, L[j]); } return h / l - 1; }),
    activity: sma(tx, 14)
  };
  // share of the past year's days that were busier than this one
  const rank = a => a.map((v, i) => { if (v == null) return null; let k = 0, c = 0; for (let j = Math.max(0, i - RULES.window + 1); j <= i; j++){ if (a[j] == null) continue; k++; if (a[j] > v) c++; else if (a[j] === v && j !== i) c += 0.5; } return k >= 300 ? c / (k - 1) * 100 : null; });
  const keys = Object.keys(P), R = {}; keys.forEach(k => R[k] = rank(P[k]));
  const M = C.map((_, i) => keys.some(k => R[k][i] == null) ? null : keys.reduce((a, k) => a + R[k][i], 0) / keys.length);
  const start = M.findIndex(v => v != null);

  // Buy the Quiet: cold market, then quiet, then a breakout
  const high = i => { let m = -1; for (let j = i - RULES.breakout; j < i; j++) m = Math.max(m, H[j]); return m; };
  const low = i => { let m = Infinity; for (let j = i - RULES.breakout; j < i; j++) m = Math.min(m, L[j]); return m; };
  const sig = []; let last = -1e9, quiet = -1e9, cold = -1e9;
  for (let i = 0; i < N; i++){
    if (mvrv[i] != null && mvrv[i] <= 1) cold = i;
    if (i < start) continue;
    if (M[i - 1] != null && M[i - 1] >= RULES.threshold) quiet = i - 1;
    if (i - cold <= RULES.coldWithin && i - quiet <= RULES.quietWithin && C[i] > high(i)){ if (i - last > RULES.gap) sig.push(i); last = i; }
  }
  const signals = sig.map(i => { const exit = low(i); let out = null; for (let j = i + 1; j <= Math.min(N - 1, i + 365); j++) if (C[j] < exit){ out = iso(j); break; }
    return {d: iso(i), p: C[i], exit, out, done: i + 365 < N, live: iso(i) >= '2026-12-28'}; });
  return {C, H, L, N, M, P, R, iso, ix, day, mvrv, start, signals, high, cold};
}

module.exports = function(){
  const {C, N, M, P, R, iso, ix, day, mvrv, start, signals, high, cold} = build();
  const n = N - 1, usd = x => '$' + Math.round(x).toLocaleString('en-US');
  const nice = s => new Date(s).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
  let k = n; while (M[k] == null) k--;                                      // latest day with every input
  const lastQ = (() => { for (let i = k; i >= start; i--) if (M[i] != null && M[i] >= RULES.threshold) return i; return null; })();
  const r = x => Math.round(R[x][k]), now = M[k], zone = v => v < 20 ? 'Wild' : v < 40 ? 'Restless' : v < 60 ? 'Normal' : v < 80 ? 'Quiet' : 'Bored';
  let prev = null; const M2 = M.slice(start).map(v => prev = v == null ? prev : +v.toFixed(1));   // a missing input carries the last reading
  const isCold = n - cold <= RULES.coldWithin, isQuiet = lastQ != null && n + 1 - lastQ <= RULES.quietWithin, hi = high(n), isOut = C[n] > hi, next = high(N);
  const out = {start: iso(start), updated: iso(n), asof: iso(k), now: +now.toFixed(1), zone: zone(now), weekAgo: M[k - 7] == null ? null : +M[k - 7].toFixed(1),
    wilderThan: Math.round(M.slice(start, k).filter(v => v != null && v > now).length / M.slice(start, k).filter(v => v != null).length * 100),
    parts: [
      ['Daily range', r('range'), `The average day now covers ${(P.range[k] * 100).toFixed(1)}% from high to low.`],
      ['Volatility', r('vol'), `${(P.vol[k] * 100).toFixed(0)}% annualized over 30 days.`],
      ['30-day spread', r('spread'), `The 30-day high is ${(P.spread[k] * 100).toFixed(0)}% above the 30-day low.`],
      ['On-chain activity', r('activity'), `About $${(P.activity[k] / 1e9).toFixed(1)} billion moves on-chain each day.`]],
    checks: [
      [isCold, 'Cold market', `${isCold ? 'Yes' : 'Not now'}. Price is at ${(mvrv[n] ?? mvrv[n - 1]).toFixed(2)}× what the average holder paid. It needs 1.00× or less in the past ${RULES.coldWithin} days.`],
      [isQuiet, 'Quiet', `${isQuiet ? 'Yes' : 'Not yet'}. The meter reads ${Math.round(now)} and needs ${RULES.threshold} within the past ${RULES.quietWithin} days.${lastQ != null ? ` It was last there on ${nice(iso(lastQ))}.` : ''}`],
      [isOut, 'Breakout', `${isOut ? 'Yes' : 'Not yet'}. The last close was ${usd(C[n])}. The next one needs to beat ${usd(next)}, the ${RULES.breakout}-day high.`]],
    signals, m: M2, c: C.slice(start).map(x => +x.toPrecision(5)), r: day.slice(start).map(x => +(x * 100).toFixed(1))};
  fs.writeFileSync(path.join(ROOT, 'data/boredom.json'), JSON.stringify(out));
  return out;
};
if (require.main === module){ const o = module.exports(); console.log('boredom', o.asof, o.now, o.zone, 'week ago', o.weekAgo, '| wilder than', o.wilderThan + '%', '|', o.parts.map(p => p[0] + ' ' + p[1]).join(', ')); console.log(o.checks.map(c => c[0] + ' ' + c[2]).join('\n')); console.log(o.signals.map(s => s.d + (s.out ? ' out ' + s.out : '')).join(' | ')); }
