// "This week in bitcoin": computes the facts for each week (Monday to Sunday, UTC closes) straight from the data
// and writes data/weekly/<sunday>.json plus data/weekly/index.json. No opinions, no forecasts, only what the data says.
// Writes the most recent finished week if it is missing; --backfill N also writes the N weeks before it.
// Run: node scripts/weekly_facts.js  (the daily job runs it after grade_indicators.js and grade_calls.js)
const fs = require('fs'), path = require('path');
const {CH, dataFor, base, ROOT, E} = require('./lib_charts');
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const monthYr = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
const OUT = path.join(ROOT, 'data/weekly'); fs.mkdirSync(OUT, {recursive: true});
const P = base(), T = P.T, C = P.c, H = P.h, L = P.l;
const idxOf = t => Math.round((t - T[0]) / DAY);
const lastI = P.n - 1;
// Sundays to write
let sun = lastI; while (new Date(T[sun]).getUTCDay() !== 0) sun--;
const back = +(process.argv[process.argv.indexOf('--backfill') + 1] || 0) * (process.argv.includes('--backfill') ? 1 : 0);
const weeks = []; for (let k = back; k >= 0; k--) weeks.push(sun - 7 * k);

// metrics with thresholds worth reporting (same series and lines the charts draw)
const M = [
  {chart: 'mayer-multiple', s: 'Mayer Multiple', fmt: v => v.toFixed(2), lines: [[2.4, 'the overheated line of 2.4'], [1, '1.0, its 200-day average'], [0.8, '0.8'], [0.6, '0.6']]},
  {chart: 'mvrv-z-score', s: 'MVRV Z-score', name: 'MVRV Z-Score', fmt: v => v.toFixed(2), lines: [[7, '7'], [0, 'zero, the realized-value line']]},
  {chart: 'nupl', s: 'NUPL', fmt: v => v.toFixed(2), lines: [[0.75, '0.75 (euphoria)'], [0.5, '0.5 (belief)'], [0.25, '0.25 (optimism)'], [0, 'zero (capitulation)']]},
  {chart: 'fear-greed', s: 'Fear & Greed', name: 'The Fear & Greed Index', fmt: v => String(Math.round(v)), lines: [[90, '90'], [75, '75 (extreme greed)'], [25, '25 (extreme fear)'], [10, '10']]},
  {chart: 'rsi-weekly', s: 'Weekly RSI', fmt: v => v.toFixed(0), lines: [[70, '70'], [30, '30']]},
  {chart: 'puell-multiple', s: 'Puell Multiple', fmt: v => v.toFixed(2), lines: [[4, '4'], [0.5, '0.5']]},
  {chart: 'cycle-gauge', s: 'Cycle Gauge', name: 'The Blockworx Cycle Gauge', fmt: v => v.toFixed(0), lines: [[85, '85 (hot)'], [50, '50'], [15, '15 (cold)']]},
  {chart: 'paycheck-multiple', s: 'Months of pay', name: 'The Paycheck Multiple', fmt: v => v.toFixed(1) + ' months of E-4 pay', lines: [[12, 'one year of E-4 basic pay']]},
  {chart: 'work-hours', s: 'Work-hours', name: 'Work-hours per bitcoin', fmt: v => Math.round(v).toLocaleString('en-US') + ' hours', lines: [[2080, 'one year of full-time work']]},
  {chart: 'optimism-gap', s: 'Optimism Gap', name: 'The Crowd Optimism Gap', fmt: v => v.toFixed(1) + '×', lines: []},
  {chart: 'btc-in-gold', s: 'Ounces per BTC', name: 'Bitcoin priced in gold', fmt: v => v.toFixed(1) + ' ounces', lines: [[10, '10 ounces of gold']]},
  {chart: 'net-liquidity', s: 'Net liquidity', name: 'Fed net liquidity', fmt: v => '$' + v.toFixed(2) + 'T', lines: []},
  {chart: 'stablecoin-supply', s: 'Stablecoin supply', name: 'Stablecoin supply', fmt: v => '$' + v.toFixed(0) + 'B', lines: []},
  {chart: 'global-m2', s: 'Global M2', name: 'Global M2', fmt: v => '$' + v.toFixed(1) + 'T', lines: []},
  {chart: 'cost-to-mine', s: 'Cost at 5¢/kWh', name: 'The cost to mine one bitcoin (5¢/kWh)', fmt: v => '$' + Math.round(v).toLocaleString('en-US'), lines: []},
  {chart: 'production-cost-multiple', s: 'Production Cost Multiple', name: 'The Production Cost Multiple', fmt: v => v.toFixed(2) + '×', lines: [[3, '3'], [1, '1, where price equals the cost to mine']]},
  {chart: 'ma-200w', pair: ['BTC price', '200W MA'], name: 'Price vs. the 200-week moving average'},
  {chart: 'realized-price', pair: ['BTC price', 'Realized price'], name: 'Price vs. the realized price'}
];
const series = {};
for (const m of M){ const c = CH.find(x => x.id === m.chart); if (!c) continue; try { const spec = c.build(dataFor(c)); const get = n => (spec.series.find(x => x.name === n) || {}).y; series[m.chart] = m.pair ? [get(m.pair[0]), get(m.pair[1])] : get(m.s); } catch(e){ console.warn('skip', m.chart, e.message); } }
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/indicator-grades.json'), 'utf8'));
const CG = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/calls-graded.json'), 'utf8'));
let RG = null; try { RG = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/regime.json'), 'utf8')); } catch(e){}
const rgAt = i => { if (!RG) return null; const k = Math.round((T[i] - Date.parse(RG.start + 'T00:00:00Z')) / DAY); return k >= 0 && k < RG.r.length ? RG.r[k] : null; };

function lastBefore(y, i0, test){ for (let i = i0; i >= 0; i--) if (y[i] != null && test(y[i], i)) return i; return -1; }
function week(e){
  const s = e - 6, prev = e - 7, t0 = T[s], t1 = T[e];
  const facts = [], price = C[e], chg = C[e] / C[prev] - 1;
  let hi = -Infinity, lo = Infinity; for (let i = s; i <= e; i++){ hi = Math.max(hi, H[i] ?? C[i]); lo = Math.min(lo, L[i] ?? C[i]); }
  let ath = 0, athI = 0; for (let i = 0; i <= e; i++) if ((H[i] ?? C[i]) > ath){ ath = H[i] ?? C[i]; athI = i; }
  const fromAth = price / ath - 1;
  const bigMove = Math.abs(chg) >= 0.1;
  // biggest weekly move in how long?
  let since = null; if (Math.abs(chg) >= 0.08){ for (let i = prev - 1; i >= 7; i--){ const w = C[i] / C[i - 7] - 1; if (Math.sign(w) === Math.sign(chg) && Math.abs(w) >= Math.abs(chg)){ since = i; break; } } }
  facts.push({k: 'price', t: `Bitcoin ${chg >= 0 ? 'rose' : 'fell'} ${pct(Math.abs(chg)).slice(1)} this week to ${usd(price)}${since != null ? `, its biggest weekly ${chg >= 0 ? 'gain' : 'drop'} since ${monthYr(T[since])}` : ''}. It traded between ${usd(lo)} and ${usd(hi)}.`});
  if (athI >= s) facts.push({k: 'ath', t: `New all-time high: ${usd(ath)} on ${nice(T[athI])}.`});
  else facts.push({k: 'ath', t: `The price is ${pct(-fromAth).slice(1)} below the all-time high of ${usd(ath)} from ${nice(T[athI])}, ${Math.round((t1 - T[athI]) / DAY)} days ago.`});
  facts.push({k: 'sats', t: `One dollar buys ${Math.round(1e8 / price).toLocaleString('en-US')} sats, ${C[prev] > price ? 'up' : 'down'} from ${Math.round(1e8 / C[prev]).toLocaleString('en-US')} a week ago.`});
  // threshold crossings this week, with "first time since"
  const cross = [];
  for (const m of M){
    const y = series[m.chart]; if (!y) continue;
    if (m.pair){
      const [p, ma] = y; if (p[e] == null || ma[e] == null || p[prev] == null || ma[prev] == null) continue;
      const nowB = p[e] < ma[e], wasB = p[prev] < ma[prev];
      if (nowB !== wasB){ const j = lastBefore(p, prev - 1, (v, i) => ma[i] != null && (v < ma[i]) === nowB);
        const what = m.pair[1] === '200W MA' ? 'its 200-week moving average' : 'the realized price';
        cross.push({k: 'cross', chart: m.chart, h: `Bitcoin closes ${nowB ? 'below' : 'above'} ${what}${j >= 0 ? ` for the first time since ${monthYr(T[j])}` : ''}`, t: `Bitcoin closed ${nowB ? 'below' : 'above'} ${what} (${usd(ma[e])})${j >= 0 ? ` for the first time since ${monthYr(T[j])}` : ''}.`}); }
      continue;
    }
    const a = y[prev], b = y[e]; if (a == null || b == null) continue;
    for (const [lv, label] of m.lines){
      if ((a < lv) === (b < lv)) continue;
      const down = b < lv, j0 = lastBefore(y, prev - 1, v => (v < lv) === down), j = j0 >= 0 && T[prev] - T[j0] > 60 * DAY ? j0 : -1;  // skip "last time" when it was only weeks ago
      const nm = m.name || m.s;
      cross.push({k: 'cross', chart: m.chart, h: `${nm.replace(/^The /, 'The ')} ${down ? 'falls below' : 'rises above'} ${String(lv)}${j >= 0 ? `, ${down ? 'lowest' : 'highest'} since ${monthYr(T[j])}` : ''}`, t: `${nm} ${down ? 'fell below' : 'rose above'} ${label}, now ${m.fmt(b)}${j >= 0 ? `. Last time it was ${down ? 'this low' : 'this high'}: ${monthYr(T[j])}` : ''}.`});
    }
  }
  // current readings for context
  const readings = M.filter(m => !m.pair && series[m.chart] && series[m.chart][e] != null).map(m => ({chart: m.chart, name: m.name || m.s, now: m.fmt(series[m.chart][e]), prev: series[m.chart][prev] != null ? m.fmt(series[m.chart][prev]) : null}));
  // report card signals that started this week
  const sig = G.indicators.flatMap(x => x.signals.filter(z => z.date >= iso(t0) && z.date <= iso(t1)).map(z => ({k: 'signal', chart: x.chart, t: `${x.name}: a new ${x.kind} signal on ${nice(Date.parse(z.date))}. Its record: ${x.hits} of ${x.graded} past signals were right (grade ${x.grade}).`})));
  // predictions graded this week
  const calls = [];
  CG.calls.forEach(c => {
    if (c.hitDate && c.hitDate >= iso(t0) && c.hitDate <= iso(t1)) calls.push({k: 'call', slug: c.slug, t: `${c.who}'s call, “${c.claim}”, hit its target of ${usd(c.target)}.`});
    else if (c.r === 'miss' && c.deadline >= iso(t0) && c.deadline <= iso(t1)) calls.push({k: 'call', slug: c.slug, t: `${c.who}'s call, “${c.claim}”, expired without reaching ${usd(c.target)}. Best price: ${usd(c.best)}.`});
  });
  const openSoon = CG.calls.filter(c => c.r === 'open' && Date.parse(c.deadline) - t1 <= 45 * DAY && Date.parse(c.deadline) > t1).map(c => ({k: 'call', slug: c.slug, t: `Coming due: ${c.who}'s “${c.claim}” (deadline ${nice(Date.parse(c.deadline))}). Bitcoin needs ${pct(c.target / price - 1)} to get there.`}));
  // regime map: regime now, any change this week, and 20-week breaks with their historical trap rates
  const regime = [];
  if (RG){
    const a = rgAt(prev), b = rgAt(e);
    if (b != null){
      const st = RG.regStats[b];
      if (a != null && a !== b) regime.push({k: 'regime', h: `Bitcoin moves into ${RG.names[b]}`, t: `The regime map moved from ${RG.names[a]} to ${RG.names[b]}. After past ${RG.names[b]} days, bitcoin was higher a year later ${st.up365}% of the time (median ${st.r365 >= 0 ? '+' : '−'}${Math.abs(st.r365).toFixed(0)}%).`});
      else regime.push({k: 'regime', t: `The regime map is in ${RG.names[b]}. After past ${RG.names[b]} days, bitcoin was higher a year later ${st.up365}% of the time (median ${st.r365 >= 0 ? '+' : '−'}${Math.abs(st.r365).toFixed(0)}%).`});
    }
    RG.traps.filter(x => x.date >= iso(t0) && x.date <= iso(t1)).forEach(x => { const ts = RG.TS[`${x.kind}-${x.trend}`];
      regime.push({k: 'trap', h: `Bitcoin ${x.kind === 'breakout' ? 'breaks above' : 'breaks below'} its 20-week average`, t: `Bitcoin ${x.kind === 'breakout' ? 'broke above' : 'broke below'} its 20-week average on ${nice(Date.parse(x.date))} in ${x.trend === 'up' ? 'an uptrend' : 'a downtrend'}. Breaks like this reversed within 21 days ${ts.traps} of ${ts.n} times (${ts.rate}%).`}); });
  }
  // Fed target-rate moves this week
  try {
    const tu = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/liquidity.json'), 'utf8')).s.DFEDTARU;
    for (let q = 1; q < tu.d.length; q++) if (tu.d[q] >= iso(t0) && tu.d[q] <= iso(t1) && tu.v[q] !== tu.v[q - 1]){
      const up = tu.v[q] > tu.v[q - 1];
      regime.push({k: 'fed', h: `The Fed ${up ? 'raises' : 'cuts'} rates to ${(tu.v[q] - 0.25).toFixed(2)}–${tu.v[q].toFixed(2)}%`, t: `The Federal Reserve ${up ? 'raised' : 'cut'} its target rate by ${Math.abs(tu.v[q] - tu.v[q - 1]).toFixed(2)} points to ${(tu.v[q] - 0.25).toFixed(2)}–${tu.v[q].toFixed(2)}% on ${nice(Date.parse(tu.d[q]))}. How bitcoin did after past Fed moves is on the Money vs Bitcoin page.`});
    }
  } catch(err){}
  // miner shutdown prices crossed this week
  try {
    const c = CH.find(x => x.id === 'shutdown-prices'), sp = c.build(dataFor(c)), P = sp.series.find(x => x.name === 'BTC price').y;
    sp.series.filter(x => x.name.endsWith(' shutdown')).forEach(x => { const m = x.name.replace(' shutdown', '');
      for (let i = s; i <= e; i++){ if (x.y[i] == null || x.y[i - 1] == null || P[i] == null || P[i - 1] == null) continue; const was = P[i - 1] >= x.y[i - 1], is = P[i] >= x.y[i]; if (was === is) continue;
        regime.push({k: 'energy', h: is ? `Bitcoin climbs back above the ${m}’s shutdown price` : `Bitcoin falls below the ${m}’s shutdown price`, t: `On ${nice(T[i])} bitcoin ${is ? 'rose above' : 'fell below'} ${usd(x.y[i])}, the price at which an Antminer ${m} paying 5¢/kWh ${is ? 'covers its power bill again' : 'stops covering its power bill'}. Shutdown prices for every generation are on the Energy page.`}); break; } });
  } catch(err){}
  // headline: the most notable thing
  const head = athI >= s ? `Bitcoin hits a new all-time high of ${usd(ath)}` :
    regime.find(x => x.h) && !(bigMove || since != null) ? regime.find(x => x.h).h :
    bigMove || since != null ? `Bitcoin ${chg >= 0 ? 'jumps' : 'drops'} ${pct(Math.abs(chg)).slice(1)} to ${usd(price)}${since != null ? `, its biggest weekly ${chg >= 0 ? 'gain' : 'drop'} since ${monthYr(T[since])}` : ''}` :
    cross.length ? cross[0].h :
    `Bitcoin ${chg >= 0 ? 'up' : 'down'} ${pct(Math.abs(chg)).slice(1)} at ${usd(price)}`;
  return {week: iso(t1), start: iso(t0), title: head, price: +price.toPrecision(6), change: +(chg * 100).toFixed(2), facts, cross, regime, readings, signals: sig, calls, openSoon};
}
let n = 0;
for (const e of weeks){
  if (e - 7 < 0) continue;
  const f = path.join(OUT, iso(T[e]) + '.json');
  if (fs.existsSync(f) && !process.argv.includes('--force')) continue;
  fs.writeFileSync(f, JSON.stringify(week(e))); n++;
}
const all = fs.readdirSync(OUT).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse();
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(all.map(f => { const j = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); return {week: j.week, title: j.title, price: j.price, change: j.change}; })));
console.log(`wrote ${n} weekly issue(s); ${all.length} in the archive; latest ${all[0]}`);
