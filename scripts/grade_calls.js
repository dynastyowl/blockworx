// Grades every call in js/calls-data.js exactly like the scorecard (daily highs/lows from data/btc-daily.json)
// and writes data/calls-graded.json for the pundit pages and badges. Run: node scripts/grade_calls.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js/calls-data.js'), 'utf8'));
const CALLS = window.BW_CALLS, CATS = window.BW_CALL_CATS;
const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/btc-daily.json'), 'utf8'));
const T0 = Date.parse(P.start + 'T00:00:00Z'), LAST = P.c.length - 1;
const idx = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - T0) / 864e5), dayOf = i => new Date(T0 + i * 864e5).toISOString().slice(0, 10);
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const out = CALLS.map(c => {
  const up = c.dir !== 'below', a = Math.max(0, idx(c.made)), b = Math.min(LAST, idx(c.deadline)), start = P.c[Math.min(a, LAST)];
  let best = null, bestI = -1, hitI = -1;
  for (let i = a; i <= b; i++){ const v = up ? (P.h[i] ?? P.c[i]) : (P.l[i] ?? P.c[i]); if (v == null) continue;
    if (best == null || (up ? v > best : v < best)){ best = v; bestI = i; }
    if (hitI < 0 && (up ? v >= c.target : v <= c.target)) hitI = i; }
  const r = hitI >= 0 ? 'hit' : c.deadline < dayOf(LAST) ? 'miss' : 'open';
  const reach = best == null ? 0 : up ? best / c.target : c.target / best;
  return {...c, slug: slug(c.by), r, start: +start.toPrecision(6), best: best && +best.toPrecision(6), bestDate: bestI >= 0 ? dayOf(bestI) : null, hitDate: hitI >= 0 ? dayOf(hitI) : null, reach: +Math.min(1, reach).toFixed(3)};
});
fs.writeFileSync(path.join(ROOT, 'data/calls-graded.json'), JSON.stringify({updated: dayOf(LAST), price: P.c[LAST], cats: CATS, calls: out}));
const by = {}; out.forEach(c => (by[c.by] = by[c.by] || []).push(c));
console.log(out.length, 'calls,', Object.keys(by).length, 'callers,', out.filter(c => c.r === 'hit').length, 'hits', out.filter(c => c.r === 'miss').length, 'misses', out.filter(c => c.r === 'open').length, 'open');
