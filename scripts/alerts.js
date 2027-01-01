// Signal alerts: Cycle Gauge zone changes and A/B-graded signals firing. Writes data/alerts.json and data/alerts.xml (RSS).
// Run by grade_indicators.js after the grades are written. scripts/send_alerts.py posts new ones to Telegram.
// Rules, fixed at launch (2026-12-27); do not retune them to change the record:
//   Zone change: three daily closes in the new zone, the last at least 2 points past the line.
//   Signal: an A or B signal on the report cards (graded that day) starts firing. Everything on one day is one alert.
// "replay" is what the rules would have sent before launch, frozen then (it uses the grades of that day, so it flatters
// the signals). "live" is append-only: an alert that went out is never removed or reworded.
const fs = require('fs'), path = require('path');
const {base, ROOT, read} = require('./lib_charts');
const DAY = 864e5, LAUNCH = '2026-12-27', iso = t => new Date(t).toISOString().slice(0, 10);
const ZONES = ['very cold', 'cold', 'neutral', 'warm', 'hot'], EDGE = [15, 35, 65, 85], zone = v => EDGE.filter(e => v >= e).length;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
function zoneMoves(start, g){
  const s = Date.parse(start), out = []; let cur = null, cand = null, n = 0;
  g.forEach((v, i) => { if (v == null) return; const z = zone(v); if (cur == null){ cur = z; return; } if (z === cur){ cand = null; n = 0; return; }
    if (z === cand) n++; else { cand = z; n = 1; }
    if (n >= 3 && (z > cur ? v >= EDGE[z - 1] + 2 : v <= EDGE[z] - 2)){ out.push({d: iso(s + i * DAY), type: 'zone', from: cur, to: z, v: Math.round(v)}); cur = z; cand = null; n = 0; } });
  return {out, cur};
}
module.exports = function(){
  const P = base(), T0 = P.T[0], C = P.c, N = P.n, LAST = iso(P.T[N - 1]), ix = d => Math.round((Date.parse(d) - T0) / DAY);
  const O = JSON.parse(read('data/originals.json')), G = JSON.parse(read('data/indicator-grades.json'));
  let old = null; try { old = JSON.parse(read('data/alerts.json')); } catch(e){}
  const {out: zm, cur} = zoneMoves(O.start, O.gauge);
  const sg = G.indicators.filter(x => 'AB'.includes(x.grade)).flatMap(x => x.signals.map(s => ({d: s.date, type: 'signal', id: x.id, kind: x.kind, name: x.name, grade: x.grade, caught: x.caught, turns: x.turns, hits: x.hits, graded: x.graded, chart: x.chart})));
  const up1 = d => { const i = ix(d); return i + 365 < N ? +((C[i + 365] / C[i] - 1) * 100).toFixed(1) : null; };
  const side = e => e.type === 'signal' ? (e.kind === 'top' ? 'hot' : 'cold') : e.to < 2 ? 'cold' : e.to > 2 ? 'hot' : 'mid';
  const title = e => e.type === 'signal' ? `${e.name.replace(/^Keys and Bones /, '')} fired: grade ${e.grade} ${e.kind === 'top' ? 'top' : 'bottom'} signal` : `Cycle Gauge moved from ${ZONES[e.from]} to ${ZONES[e.to]} (${e.v})`;
  const key = e => e.type === 'signal' ? e.id : 'zone-' + e.to;
  const href = e => e.type === 'signal' ? `/charts/${e.chart}/` : '/originals.html#gauge';
  const bundle = es => { const by = {}; es.forEach(e => (by[e.d] ??= []).push(e)); return Object.keys(by).sort().map(d => ({d, price: C[ix(d)], items: by[d].map(e => ({k: key(e), type: e.type, side: side(e), t: title(e), href: href(e)}))})); };
  // before launch
  const replay = old && old.replay ? old.replay : bundle([...zm, ...sg].filter(e => e.d >= '2012-01-01' && e.d < LAUNCH));
  replay.forEach(a => { a.y1 = up1(a.d); });
  // record by group, used on the page and in each message
  const groups = [['zone-0', 'Gauge moves to very cold'], ['zone-1', 'Gauge moves to cold'], ['zone-2', 'Gauge moves to neutral'], ['zone-3', 'Gauge moves to warm'], ['zone-4', 'Gauge moves to hot'], ['bottom', 'A or B bottom signal fires'], ['top', 'A or B top signal fires']];
  const live = (old && old.live) || [];
  const rec = groups.map(([k, name]) => { const m = [...replay, ...live].filter(a => a.items.some(i => k === 'bottom' ? i.type === 'signal' && i.side === 'cold' : k === 'top' ? i.type === 'signal' && i.side === 'hot' : i.k === k)), f = m.filter(a => a.y1 != null); const s = f.map(a => a.y1).sort((a, b) => a - b);
    return {k, name, n: m.length, done: f.length, up: f.filter(a => a.y1 > 0).length, med: s.length ? Math.round(s[s.length >> 1]) : null}; });
  const note = e => { if (e.type === 'signal') return `It has caught ${e.caught} of ${e.turns} cycle ${e.kind === 'top' ? 'tops' : 'bottoms'}, and ${e.hits} of its ${e.graded} graded signals were right.`; const r = rec.find(x => x.k === key(e)); return r.done ? `Bitcoin was higher a year after ${r.up} of ${r.done} earlier moves to ${ZONES[e.to]}.` : ''; };
  // since launch: add what is new, never touch what is there
  const seen = [...replay, ...live], recent = (e, days) => ix(LAST) - ix(e.d) <= days;
  const dup = e => seen.some(a => Math.abs(ix(a.d) - ix(e.d)) <= 10 && a.items.some(i => i.k === key(e)));
  const fresh = [...zm, ...sg].filter(e => e.d >= LAUNCH && recent(e, e.type === 'signal' ? 5 : 30) && !dup(e));
  bundle(fresh).forEach(a => { const es = fresh.filter(e => e.d === a.d); a.items.forEach((i, k) => { i.note = note(es[k]); }); a.id = `${a.d}-${a.items.map(i => i.k).join('-')}`; live.push(a); });
  live.sort((a, b) => a.d < b.d ? -1 : 1).forEach(a => { a.y1 = up1(a.d); });
  const L = O.gauge.length - 1, now = Math.round(O.gauge[L]);
  const next = []; if (cur < 4) next.push({to: ZONES[cur + 1], at: EDGE[cur] + 2, dir: 'up'}); if (cur > 0) next.push({to: ZONES[cur - 1], at: EDGE[cur - 1] - 2, dir: 'down'});
  let upAll = 0, nAll = 0; for (let i = ix('2012-01-01'); i + 365 < N; i++){ nAll++; if (C[i + 365] > C[i]) upAll++; }
  const out = {launch: LAUNCH, updated: LAST, now: {gauge: now, zone: ZONES[cur], next, firing: G.indicators.filter(x => 'AB'.includes(x.grade) && x.firing).map(x => ({name: x.name, kind: x.kind, grade: x.grade, chart: x.chart})), watched: G.indicators.filter(x => 'AB'.includes(x.grade)).length},
    any: Math.round(upAll / nAll * 100), rec, telegram: (old && old.telegram) || '', ...(old && old.tgWelcome ? {tgWelcome: true} : {}), live, replay};
  fs.writeFileSync(path.join(ROOT, 'data/alerts.json'), JSON.stringify(out));
  // feed: a pinned "you're set" entry plus every live alert, newest first
  const rfc = d => new Date(d + 'T23:59:59Z').toUTCString(), it = (t, l, g, d, b) => `<item><title>${esc(t)}</title><link>https://keysandbones.com${l}</link><guid isPermaLink="false">${esc(g)}</guid><pubDate>${rfc(d)}</pubDate><description>${esc(b)}</description></item>`;
  const items = live.slice().reverse().map(a => it(a.items.map(i => i.t).join('; '), a.items[0].href, 'bw-alert-' + a.id, a.d, `Bitcoin closed at ${usd(a.price)}. ${a.items.map(i => i.note).filter(Boolean).join(' ')} Educational only, not financial advice.`)).join('\n');
  fs.writeFileSync(path.join(ROOT, 'data/alerts.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Keys and Bones signal alerts</title><link>https://keysandbones.com/alerts.html</link><atom:link href="https://keysandbones.com/data/alerts.xml" rel="self" type="application/rss+xml"/><description>When the Cycle Gauge changes zone or an A or B graded bitcoin signal fires. About ten a year.</description><language>en-us</language>
${items}${items ? '\n' : ''}${it('You’re subscribed to Keys and Bones signal alerts', '/alerts.html', 'bw-alert-welcome', LAUNCH, 'New entries appear here when the Cycle Gauge changes zone or an A or B graded signal fires, after the daily close.')}
</channel></rss>
`);
  return out;
};
if (require.main === module){ const o = module.exports(); console.log(JSON.stringify(o.now), 'any', o.any); console.log(o.rec.map(r => `${r.name}: ${r.n}, up ${r.up}/${r.done}, med ${r.med}`).join('\n')); const y = {}; o.replay.forEach(a => y[a.d.slice(0, 4)] = (y[a.d.slice(0, 4)] || 0) + 1); console.log(JSON.stringify(y), 'live', o.live.length); console.log(o.replay.slice(-6).map(a => a.d + ' ' + a.items.map(i => i.t).join(' + ')).join('\n')); }
