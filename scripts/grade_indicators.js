// Indicator report cards: backtests popular cycle top and bottom signals against the actual cycle turns
// in bitcoin's price history and writes data/indicator-grades.json. Uses the same series the charts draw.
// Run: node scripts/grade_indicators.js  (the daily job runs it)
const fs = require('fs'), path = require('path');
const {CH, dataFor, base, ROOT} = require('./lib_charts');
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const RULES = {topDrop: 0.6, topBefore: 30, topAfter: 120, botBefore: 60, botAfter: 180, gap: 30};

// ---- ground truth: cycle tops and bottoms from daily closes ----
const P = base(), T = P.T, C = P.c, N = P.n, LAST = T[N - 1];
const tops = [], bottoms = [];
{
  let ath = 0, athI = 0, minSince = Infinity, minI = 0, confirmed = false;
  for (let i = 0; i < N; i++){
    if (C[i] > ath){
      if (confirmed){ tops.push(athI); bottoms.push({i: minI, top: athI}); }
      ath = C[i]; athI = i; minSince = Infinity; confirmed = false;
    } else {
      if (C[i] < minSince){ minSince = C[i]; minI = i; }
      if (!confirmed && C[i] <= ath * (1 - RULES.topDrop)) confirmed = true;
    }
  }
  if (confirmed) tops.push(athI);            // latest top: confirmed by its drop, its bottom not yet known
  var openTop = confirmed ? athI : null;     // cycle still unresolved after this top
  var lowSoFar = confirmed ? minI : null;
}
const priceAt = (t) => { const i = Math.round((t - T[0]) / DAY); return i >= 0 && i < N ? C[i] : null; };

// ---- signals ----
const ser = (spec, name) => { const s = spec.series.find(x => x.name === name); if (!s) throw new Error('no series ' + name); return s.y; };
const evs = (spec, up) => (spec.series.find(x => x.type === 'events') || {events: []}).events.filter(e => up == null || !!e.up === up).map(e => e.x);
const above = (name, v) => s => ser(s, name).map(x => x != null && x >= v);
const below = (name, v) => s => ser(s, name).map(x => x != null && x <= v);
const ORIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/originals.json'), 'utf8'));
const own = k => (s, D) => { const off = Math.round((s.X[0] - Date.parse(ORIG.start)) / DAY); return s.X.map((_, i) => ORIG[k][i + off] === 1); };
const ADDED = {'gauge-conf-top': '2026-12-27', 'gauge-conf-bottom': '2026-12-27'};   // signals before this date are a backtest
const SIG = [
  // [id, kind, name, chart, rule text, function(spec, D) -> boolean[] or event times]
  ['pi-cycle-top', 'top', 'Pi Cycle Top', 'pi-cycle-top', 'The 111-day average crosses above 2× the 350-day average', s => evs(s)],
  ['mayer-high', 'top', 'Mayer Multiple above 2.4', 'mayer-multiple', 'Price at least 2.4× its 200-day average', above('Mayer Multiple', 2.4)],
  ['mvrv-high', 'top', 'MVRV Z-Score above 7', 'mvrv-z-score', 'Market value far above realized value (Z-score ≥ 7)', above('MVRV Z-score', 7)],
  ['nupl-high', 'top', 'NUPL euphoria', 'nupl', 'Unrealized profit at least 75% of market cap', above('NUPL', 0.75)],
  ['puell-high', 'top', 'Puell Multiple above 4', 'puell-multiple', 'Miner revenue at least 4× its yearly average', above('Puell Multiple', 4)],
  ['rsi-high', 'top', 'Weekly RSI above 90', 'rsi-weekly', 'Weekly RSI at 90 or higher', above('Weekly RSI', 90)],
  ['gauge-hot', 'top', 'Keys and Bones Cycle Gauge 80+', 'cycle-gauge', 'Our own composite reading 80 or higher (version 2; same thresholds as version 1, locked before testing)', above('Cycle Gauge', 80)],
  ['gauge-conf-top', 'top', 'Keys and Bones Confirmed Top', 'cycle-gauge', 'A valuation-heavy version of our gauge at 80 or higher in the past 90 days, then money flowing into bitcoin slows (30-day realized cap growth below its 90-day average)', own('confTop')],
  ['gauge1-hot', 'top', 'Cycle Gauge version 1, 80+', 'cycle-gauge', 'The original five-part gauge ranked against all history, kept for comparison', above('Cycle Gauge v1', 80)],
  ['fg-high', 'top', 'Extreme greed (90+)', 'fear-greed', 'Fear & Greed Index at 90 or higher', above('Fear & Greed', 90)],
  ['pi-cycle-bottom', 'bottom', 'Pi Cycle Bottom', 'pi-cycle-bottom', 'The 150-day EMA crosses below 0.745× the 471-day average', s => evs(s)],
  ['mayer-low', 'bottom', 'Mayer Multiple below 0.6', 'mayer-multiple', 'Price at most 0.6× its 200-day average', below('Mayer Multiple', 0.6)],
  ['mvrv-low', 'bottom', 'MVRV Z-Score below 0', 'mvrv-z-score', 'Market value below realized value (Z-score ≤ 0)', below('MVRV Z-score', 0)],
  ['nupl-low', 'bottom', 'NUPL capitulation', 'nupl', 'Holders in net unrealized loss (NUPL ≤ 0)', below('NUPL', 0)],
  ['puell-low', 'bottom', 'Puell Multiple below 0.5', 'puell-multiple', 'Miner revenue at most half its yearly average', below('Puell Multiple', 0.5)],
  ['below-200w', 'bottom', 'Price below the 200-week MA', 'ma-200w', 'Daily close below the 200-week moving average', s => { const p = ser(s, 'BTC price'), m = ser(s, '200W MA'); return p.map((x, i) => x != null && m[i] != null && x < m[i]); }],
  ['below-realized', 'bottom', 'Price below realized price', 'realized-price', 'Daily close below the average on-chain cost basis', s => { const p = ser(s, 'BTC price'), m = ser(s, 'Realized price'); return p.map((x, i) => x != null && m[i] != null && x < m[i]); }],
  ['below-cost', 'bottom', 'Price below the cost to mine', 'cost-to-mine', 'Daily close below the estimated electricity cost to mine one bitcoin at 5¢/kWh (data from 2016)', s => { const p = ser(s, 'BTC price'), m = ser(s, 'Cost at 5¢/kWh'); return p.map((x, i) => x != null && m[i] != null && x < m[i]); }],
  ['hash-ribbons', 'bottom', 'Hash Ribbons buy signal', 'hash-ribbons', 'Hashrate recovers after a miner capitulation', s => evs(s, true)],
  ['rsi-low', 'bottom', 'Weekly RSI below 30', 'rsi-weekly', 'Weekly RSI at 30 or lower', below('Weekly RSI', 30)],
  ['gauge-cold', 'bottom', 'Keys and Bones Cycle Gauge 20 or less', 'cycle-gauge', 'Our own composite reading 20 or lower (version 2; same thresholds as version 1, locked before testing)', below('Cycle Gauge', 20)],
  ['gauge-conf-bottom', 'bottom', 'Keys and Bones Confirmed Bottom', 'cycle-gauge', 'Cycle Gauge at 20 or lower in the past 90 days, then money flowing into bitcoin picks up (30-day realized cap growth above its 90-day average)', own('confBottom')],
  ['gauge1-cold', 'bottom', 'Cycle Gauge version 1, 20 or less', 'cycle-gauge', 'The original five-part gauge ranked against all history, kept for comparison', below('Cycle Gauge v1', 20)],
  ['fg-low', 'bottom', 'Extreme fear (10 or less)', 'fear-greed', 'Fear & Greed Index at 10 or lower', below('Fear & Greed', 10)]
];

function episodes(out, X){
  if (out.length && typeof out[0] === 'number') return out.map(t => ({start: t, end: t}));
  const ep = []; let cur = null, lastOn = -Infinity;
  out.forEach((on, i) => { if (!on) return; const t = X[i];
    if (cur && t - lastOn <= RULES.gap * DAY) cur.end = t; else { cur = {start: t, end: t}; ep.push(cur); }
    lastOn = t; });
  return ep;
}
const res = [], ACTIVE = {};   // ACTIVE: id -> daily on/off, for Signal Consensus
for (const [id, kind, name, chart, rule, fn] of SIG){
  const c = CH.find(x => x.id === chart); if (!c) continue;
  let spec, out;
  try { const D = dataFor(c); spec = c.build(D); spec.X = spec.X || D.T; out = fn(spec, D); } catch(e){ console.warn('skip', id, e.message); continue; }
  const X = spec.X, eps = episodes(out, X);
  { const on = new Uint8Array(N), ix = t => Math.round((t - T[0]) / DAY), isEvent = out.length && typeof out[0] === 'number';
    eps.forEach(ep => { const a = Math.max(0, ix(ep.start)), b = Math.min(N - 1, isEvent ? ix(ep.start) + 30 : ix(ep.end)); for (let i = a; i <= b; i++) on[i] = 1; });
    ACTIVE[id] = on; }
  // where the indicator has data at all (for which cycle turns it can be judged on)
  // the latest start among the indicator's own lines (moving averages need time to warm up)
  const firstVal = (() => { const ls = spec.series.filter(x => x.type === 'line' && x.name && x.name !== 'BTC price' && Array.isArray(x.y)); if (!ls.length) return X[400] || X[0]; return Math.max(...ls.map(s => { const i = s.y.findIndex(v => v != null); return i >= 0 ? X[i] : X[0]; })); })();
  const events = kind === 'top' ? tops.map(i => T[i]) : bottoms.map(b => T[b.i]);
  const [bef, aft] = kind === 'top' ? [RULES.topBefore, RULES.topAfter] : [RULES.botBefore, RULES.botAfter];
  const near = t => events.find(e => e >= t - bef * DAY && e <= t + aft * DAY);
  const signals = eps.map(ep => {
    const t = ep.start, hit = near(t);
    let status = hit != null ? 'hit' : 'miss';
    if (hit == null){
      if (kind === 'top' && t > LAST - aft * DAY) status = 'pending';
      // The current cycle's bottom is the lowest close before the next record high, so it is not
      // confirmed yet. Judge each bottom signal against the lowest close so far:
      //   low so far inside the window   -> 'ontrack' (right if that low holds)
      //   window over, low so far outside -> 'miss' (the bottom is at or below that low, so it can't be in the window)
      //   window still open, low outside  -> 'pending' (a lower low could still land in the window)
      if (kind === 'bottom' && openTop != null && t >= T[openTop] - bef * DAY){
        const lo = T[lowSoFar], inWin = lo >= t - bef * DAY && lo <= t + aft * DAY;
        status = inWin ? 'ontrack' : t + aft * DAY <= LAST ? 'miss' : 'pending';
      }
    }
    const p0 = priceAt(t), p1 = priceAt(t + 365 * DAY), p6 = priceAt(t + 182 * DAY);
    return {date: iso(t), end: iso(ep.end), status, lead: hit != null ? Math.round((hit - t) / DAY) : null, price: p0 && +p0.toPrecision(5),
      r6: p0 && p6 ? +((p6 / p0 - 1) * 100).toFixed(1) : null, r12: p0 && p1 ? +((p1 / p0 - 1) * 100).toFixed(1) : null};
  });
  // which cycle turns this indicator could have caught (data existed a while before them)
  const judged = events.filter(e => e - bef * DAY >= firstVal);
  const caught = judged.filter(e => eps.some(ep => e >= ep.start - bef * DAY && e <= ep.start + aft * DAY));
  const graded = signals.filter(s => s.status === 'hit' || s.status === 'miss'), hits = graded.filter(s => s.status === 'hit');
  const coverage = judged.length ? caught.length / judged.length : null, precision = graded.length ? hits.length / graded.length : null;
  const score = coverage == null || precision == null ? null : 0.5 * coverage + 0.5 * precision;
  const grade = score == null ? 'N/A' : score >= 0.85 ? 'A' : score >= 0.7 ? 'B' : score >= 0.55 ? 'C' : score >= 0.4 ? 'D' : 'F';
  const leads = hits.map(s => s.lead).sort((a, b) => a - b), r12 = graded.map(s => s.r12).filter(v => v != null).sort((a, b) => a - b);
  const med = a => a.length ? a[Math.floor((a.length - 1) / 2)] : null;
  const lastEp = eps[eps.length - 1], firing = !!lastEp && LAST - lastEp.end <= 2 * DAY;
  res.push({id, kind, name, chart, rule, ...(ADDED[id] ? {added: ADDED[id]} : {}), grade, score: score == null ? null : +score.toFixed(3), caught: caught.length, turns: judged.length,
    missedTurns: judged.filter(e => !caught.includes(e)).map(iso), hits: hits.length, graded: graded.length, pending: signals.length - graded.length, ontrack: signals.filter(s => s.status === 'ontrack').length,
    medianLead: med(leads), median12m: med(r12), firing, since: iso(firstVal), signals});
}
res.sort((a, b) => (a.kind > b.kind ? -1 : a.kind < b.kind ? 1 : 0) || (b.score ?? -1) - (a.score ?? -1));
const out = {updated: iso(LAST), rules: RULES,
  tops: tops.map(i => ({date: iso(T[i]), price: +C[i].toPrecision(5)})),
  bottoms: bottoms.map(b => ({date: iso(T[b.i]), price: +C[b.i].toPrecision(5)})),
  openCycle: openTop != null ? {top: iso(T[openTop]), lowSoFar: iso(T[lowSoFar]), lowPrice: +C[lowSoFar].toPrecision(5)} : null,
  indicators: res};
fs.writeFileSync(path.join(ROOT, 'data/indicator-grades.json'), JSON.stringify(out));

// ---- Signal Consensus: share of the graded signals firing each day, weighted by today's grade ----
// The Cycle Gauge rows are left out (the gauge is built from several of these signals already).
const W = {A: 4, B: 3, C: 2, D: 1, F: 0}, cons = {};
for (const kind of ['top', 'bottom']){
  const rows = res.filter(r => r.kind === kind && !r.id.startsWith('gauge') && W[r.grade] > 0 && ACTIVE[r.id]);
  const tot = rows.reduce((a, r) => a + W[r.grade], 0);
  const firstDay = Math.max(...rows.map(r => Math.round((Date.parse(r.since) - T[0]) / DAY)).filter(x => isFinite(x)).sort((a, b) => a - b).slice(0, 3));
  cons[kind] = T.map((_, i) => i < firstDay ? null : +(rows.reduce((a, r) => a + (ACTIVE[r.id][i] ? W[r.grade] : 0), 0) / tot * 100).toFixed(1));
  cons[kind + 'Rows'] = rows.map(r => ({id: r.id, name: r.name, grade: r.grade, weight: W[r.grade], on: !!ACTIVE[r.id][N - 1]}));
}
fs.writeFileSync(path.join(ROOT, 'data/consensus.json'), JSON.stringify({start: iso(T[0]), updated: iso(LAST), weights: W, top: cons.top, bottom: cons.bottom,
  net: T.map((_, i) => cons.top[i] == null || cons.bottom[i] == null ? null : +(cons.bottom[i] - cons.top[i]).toFixed(1)), topRows: cons.topRows, bottomRows: cons.bottomRows}));
console.log('consensus now: bottom', cons.bottom[N - 1], 'top', cons.top[N - 1]);
console.log('tops', out.tops.map(t => t.date).join(' '), '| bottoms', out.bottoms.map(t => t.date).join(' '));
res.forEach(r => console.log(r.kind.padEnd(6), r.grade.padEnd(3), r.name.padEnd(30), `caught ${r.caught}/${r.turns}`, `signals ${r.hits}/${r.graded} (+${r.pending} pending)`, `lead ${r.medianLead}`, `12m ${r.median12m}%`, r.firing ? 'FIRING' : ''));

// signal alerts (page, feed and Telegram) are built from the grades just written
try { const a = require('./alerts')(); console.log('alerts: live', a.live.length, 'replay', a.replay.length, 'zone', a.now.zone); } catch(e){ console.warn('alerts not updated:', e.message); }

// Boredom Meter: daily quietness reading (data/boredom.json)
try { const b = require('./boredom')(); console.log('boredom:', b.now, b.zone); } catch(e){ console.warn('boredom not updated:', e.message); }
