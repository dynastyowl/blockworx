// Track records for the in-house charts: what bitcoin did in the year after high and low readings, and what each
// chart read at every cycle turn. Writes data/track-record.json. Run by build_chart_pages.js; nothing here looks ahead
// except the one-year result being measured.
// Rules, fixed on 2026-12-27 before the results were seen:
//   High / low: 80+ / 20 or less on 0-100 charts; otherwise the top / bottom fifth of the chart's own past four years.
//   A stretch starts after at least 90 days out of the zone. Only stretches with a finished year count as evidence.
//   A zone "worked" if bitcoin was higher a year later at least 10 points more often (or less often, for zones meant to
//   warn) than on any day the chart covers, with at least 3 finished stretches.
//   Label: both zones worked, one worked, or neither ("Context, not a signal"). Fewer than 3 stretches in both: too early.
const fs = require('fs'), path = require('path');
const {base, ROOT, read, CH, dataFor} = require('./lib_charts');
const DAY = 864e5, Y = 365, iso = t => new Date(t).toISOString().slice(0, 10);
module.exports = function(){
  const P = base(), T = P.T, C = P.c, N = P.n;
  const O = JSON.parse(read('data/originals.json')), CS = JSON.parse(read('data/consensus.json')), FR = JSON.parse(read('data/froth.json')), G = JSON.parse(read('data/indicator-grades.json'));
  const at = (start, v) => { const o = Math.round((Date.parse(start) - T[0]) / DAY), y = new Array(N).fill(null); v.forEach((x, i) => { if (i + o >= 0 && i + o < N) y[i + o] = x; }); return y; };
  const o = k => at(O.start, O[k]);
  const rank4 = y => y.map((v, i) => { if (v == null) return null; let n = 0, b = 0; for (let k = Math.max(0, i - 1460); k <= i; k++) if (y[k] != null){ n++; if (y[k] < v) b++; } return n >= Y ? b / Math.max(1, n - 1) * 100 : null; });
  const turns = [...G.tops.map(x => ({k: 'top', d: x.date})), ...G.bottoms.map(x => ({k: 'low', d: x.date})), ...(G.openCycle ? [{k: 'low', d: G.openCycle.lowSoFar, open: true}] : [])].sort((a, b) => a.d < b.d ? -1 : 1);
  const ix = d => Math.round((Date.parse(d) - T[0]) / DAY);
  const stat = on => { let up = 0, n = 0, last = -999, st = 0, stDone = 0, cur = false; const r = [];
    for (let i = 0; i < N; i++){ if (!on[i]) continue; if (i - last > 90){ st++; if (i + Y < N) stDone++; } last = i; if (i + Y < N){ const v = C[i + Y] / C[i] - 1; r.push(v); n++; if (v > 0) up++; } }
    r.sort((a, b) => a - b); cur = !!on[N - 1];
    return {up: n ? Math.round(up / n * 100) : null, med: n ? Math.round(r[n >> 1] * 100) : null, days: n, stretches: stDone, now: cur}; };
  const out = {};
  function add(id, y, q){
    // q: {hi, lo: 'up' | 'down' = what each zone is meant to come before, hiT, loT text, rank, dec, suf}
    const z = q.rank ? rank4(y) : y, has = z.map(v => v != null), all = stat(has);
    const hi = stat(z.map(v => v != null && v >= (q.hiAt || 80))), lo = q.loAt === null ? null : stat(z.map(v => v != null && v <= (q.loAt || 20)));
    const works = (s, dir) => !!s && s.stretches >= 3 && s.up != null && (dir === 'up' ? s.up - all.up : all.up - s.up) >= 10;
    const H = works(hi, q.hi), L = works(lo, q.lo), thin = hi.stretches < 3 && (!lo || lo.stretches < 3);
    const verdict = H && (L || !lo) ? 'good' : H || L ? 'part' : thin ? 'early' : 'context';
    const label = {good: lo ? 'Both ends have worked so far' : 'Has worked so far', part: H ? `High readings have ${q.hi === 'up' ? 'paid off' : 'warned well'} so far` : `Low readings have ${q.lo === 'up' ? 'paid off' : 'warned well'} so far`, early: 'Too early to judge', context: 'Context, not a signal'}[verdict];
    out[id] = {verdict, label, since: iso(T[has.indexOf(true)]), hiT: q.hiT, loT: q.loT, hi, lo, all, hiWorked: H, loWorked: L, hiDir: q.hi, loDir: q.lo,
      turns: turns.map(t => { const v = y[ix(t.d)], zv = z[ix(t.d)]; return v == null ? null : {k: t.k, d: t.d, open: t.open, v: +(+v).toPrecision(4), t: (+v).toFixed(q.dec || 0) + (q.suf || ''), p: zv == null ? null : Math.round(zv)}; }).filter(Boolean), rank: !!q.rank};
  }
  add('cycle-gauge', o('gauge'), {hi: 'down', lo: 'up', hiT: 'Hot, 80 or more', loT: 'Cold, 20 or less'});
  add('miner-stress', o('stress'), {hi: 'up', lo: 'down', hiT: 'Heavy stress, 80 or more', loT: 'Comfortable, 20 or less'});
  add('leverage-heat', o('heat'), {hi: 'down', lo: 'up', hiT: 'Longs crowded, 80 or more', loT: 'Shorts crowded, 20 or less'});
  const F = [' for its past four years'];
  add('paycheck-multiple', o('paycheck'), {rank: 1, hi: 'down', lo: 'up', hiT: 'Costly' + F, loT: 'Cheap' + F, dec: 1, suf: ' mo'});
  add('work-hours', o('hours'), {rank: 1, hi: 'down', lo: 'up', hiT: 'Costly' + F, loT: 'Cheap' + F, dec: 0, suf: ' h'});
  add('optimism-gap', o('gap'), {rank: 1, hi: 'up', lo: 'down', hiT: 'Wide gap' + F, loT: 'Narrow gap' + F, dec: 1, suf: '×'});
  add('treasury-froth', at(FR.start, FR.mstr), {rank: 1, hi: 'down', lo: 'up', hiT: 'Rich premium' + F, loT: 'Thin premium' + F, dec: 2, suf: '×'});
  { const b = at(CS.start, CS.bottom), t = at(CS.start, CS.top), xm = ix('2012-01-01'), m = y => y.map((v, i) => i < xm ? null : v);
    add('signal-consensus', m(b), {hi: 'up', lo: 'down', hiAt: 50, loAt: null, hiT: 'Half or more of the bottom signals firing', dec: 0, suf: '%'});
    const S = m(t), all = out['signal-consensus'].all, s = stat(S.map(v => v != null && v >= 50)); out['signal-consensus'].lo = s; out['signal-consensus'].loT = 'Half or more of the top signals firing';
    const L = s.stretches >= 3 && all.up - s.up >= 10, q = out['signal-consensus'], H = q.hiWorked; q.loWorked = L; q.verdict = H && L ? 'good' : H || L ? 'part' : 'context'; q.label = H && L ? 'Both sides have worked so far' : H ? 'Bottom signals have paid off so far' : L ? 'Top signals have warned well so far' : 'Context, not a signal';
    q.turns = turns.map(x => { const v = (x.k === 'top' ? S : b)[ix(x.d)]; return v == null || ix(x.d) < xm ? null : {k: x.k, d: x.d, open: x.open, v, t: Math.round(v) + '%', p: Math.round(v)}; }).filter(Boolean); }
  out['cycle-gauge-parts'] = {...out['cycle-gauge'], of: 'cycle-gauge', partsAt: turns.map(t => ({k: t.k, d: t.d, open: t.open, v: Object.keys(O.parts).map(k => at(O.start, O.parts[k])[ix(t.d)])})).filter(x => x.v.some(v => v != null)), parts: Object.keys(O.parts)};
  // Rhyme: replay it in the past. Each week, find the best match among earlier cycles only, then ask whether bitcoin went
  // the same way over the next year as that earlier cycle did from the same day count.
  const lg = Math.log10;
  function replay(starts, from){
    let n = 0, same = 0, upN = 0, st = []; const per = [];
    for (let c = 1; c < starts.length; c++){ const s = starts[c], end = c + 1 < starts.length ? starts[c + 1] : N; let cn = 0, cs = 0;
      for (let d = Math.max(60, from); s + d + Y < N && s + d < end; d += 7){
        let best = -1, bi = -1; for (let k = 0; k < c; k++){ const p = starts[k]; let ma = 0, mb = 0; for (let i = 0; i <= d; i++){ ma += lg(C[p + i]); mb += lg(C[s + i]); } ma /= d + 1; mb /= d + 1; let ab = 0, aa = 0, bb = 0; for (let i = 0; i <= d; i++){ const a = lg(C[p + i]) - ma, b = lg(C[s + i]) - mb; ab += a * b; aa += a * a; bb += b * b; } const q = ab / Math.sqrt(aa * bb || 1); if (q > best){ best = q; bi = k; } }
        if (bi < 0) continue; const p = starts[bi]; const pred = C[p + d + Y] > C[p + d], real = C[s + d + Y] > C[s + d]; n++; cn++; if (pred === real){ same++; cs++; } if (real) upN++; }
      if (cn >= 20) per.push({cycle: iso(T[s]).slice(0, 4), same: Math.round(cs / cn * 100), weeks: cn}); }
    return {n, same: Math.round(same / n * 100), up: Math.round(upN / n * 100), per};
  }
  const pk = ['2013-12-04', '2017-12-16', '2021-11-08', '2025-10-06'].map(ix), hv = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'].map(ix);
  for (const [id, r] of [['cycle-rhyme', replay(pk, 60)], ['cycle-rhyme-halving', replay(hv, 60)]]){
    const naive = Math.max(r.up, 100 - r.up), ok = r.per.length >= 2 && r.per.every(x => x.same >= 60) && r.same - naive >= 10;
    out[id] = {rhyme: r, naive, verdict: ok ? 'good' : r.per.length < 2 ? 'early' : 'context', label: ok ? 'The best match has led well so far' : r.per.length < 2 ? 'Too early to judge' : 'Context, not a signal'}; }
  fs.writeFileSync(path.join(ROOT, 'data/track-record.json'), JSON.stringify({updated: iso(T[N - 1]), sturdy: {lo: O.sturdyLo[O.sturdyLo.length - 1], hi: O.sturdyHi[O.sturdyHi.length - 1], now: O.gauge[O.gauge.length - 1]}, charts: out}));
  return out;
};
if (require.main === module){ const o = module.exports(); for (const k in o){ const x = o[k]; console.log(k.padEnd(20), x.label, x.rhyme ? JSON.stringify(x.rhyme) + ' naive ' + x.naive : `| since ${x.since} | hi ${JSON.stringify(x.hi)} | lo ${JSON.stringify(x.lo)} | all ${x.all.up}% ${x.all.med}% | ${x.turns.map(t => t.k[0] + t.d.slice(2, 4) + ':' + t.t + (x.rank ? '(' + t.p + ')' : '')).join(' ')}`); } }
