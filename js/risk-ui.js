// Recession risk (Money vs bitcoin page) and short-term bubble risk (Regime map page), from data/risk-latest.json and data/risk.json.
(function(){
const $ = id => document.getElementById(id);
const hasRec = $('rsRec'), hasBub = $('rsBub'); if (!hasRec && !hasBub) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const usd = v => '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : (+v).toFixed(2));
const pc = v => v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ord = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'}[n % 10] || 'th'));
const pts = d => `${d >= 0 ? 'Up' : 'Down'} ${Math.abs(d)} point${Math.abs(d) === 1 ? '' : 's'}`;
const kp = rows => rows.map(([a, b, c, cls]) => `<div><span>${a}</span><b class="${cls || ''}">${b}</b><small>${c}</small></div>`).join('');
const day = new Date().toISOString().slice(0, 13);
const get = f => fetch(`/data/${f}?d=${day}`).then(r => r.json());
const DAY = 864e5, PRICE = {log: true, label: 'Price', fmt: {money: true}};

Promise.all([get('risk-latest.json'), get('risk.json'), get('btc-daily.json')]).then(([L, S, P]) => {
  const t0 = Date.parse(S.start + 'T00:00:00Z'), T = S.rec.map((_, i) => t0 + i * DAY), last = T[T.length - 1];
  const p0 = Date.parse(P.start + 'T00:00:00Z'), off = Math.round((t0 - p0) / DAY), px = T.map((_, i) => P.c[i + off] ?? null);
  const charts = [];
  const range = (el, ch, def) => { const R = [['1Y', 365], ['4Y', 1461], ['All', 0]]; el.innerHTML = R.map(([k]) => `<button type="button" data-r="${k}" aria-pressed="${k === def}">${k}</button>`).join('');
    const go = k => { const d = R.find(r => r[0] === k)[1]; ch.forEach(c => c.setRange(d ? last - d * DAY : -Infinity, null)); el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === k)); };
    el.onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.r); }; go(def); };

  if (hasRec){
    const r = L.rec, tone = v => v >= 66 ? 'bad' : v >= 50 ? 'hot' : '';
    $('rsRecH').textContent = `Recession risk: ${r.word.toLowerCase()} at ${r.now} of 100`;
    $('rsRecK').innerHTML = kp([['Recession risk today', r.now, r.word, tone(r.now)], ['A month ago', r.m1, pts(r.now - r.m1)],
      ['A year ago', r.y1, pts(r.now - r.y1)], ['Highest since 2010', r.high, nice(r.highDate)]]);
    $('rsRecP').innerHTML = r.parts.map(p => `<div><span>${esc(p.name)}</span><b class="${tone(p.score)}">${p.score}</b><i class="rs-bar"><i style="width:${p.score}%" class="${tone(p.score) || 'cool'}"></i></i><small>${esc(p.text)}</small></div>`).join('');
    $('rsRecT').innerHTML = r.table.map(t => `<tr><td>${t.name}</td><td class="r">${t.share}%</td><td class="r">${pc(t.m3)}</td><td class="r">${pc(t.m12)}</td><td class="r">${t.up12 == null ? '—' : t.up12 + '%'}</td></tr>`).join('');
    if (r.missing && r.missing.length) $('rsRecM').textContent = 'Unemployment (Sahm rule) and jobless claims join the average once the daily data job has fetched them from FRED.';
    const c = BWChart.create($('rsRecC'), {X: T, height: [380, 300], xMin: T[0], left: {label: 'Recession risk (0–100)', fmt: {dec: 0}, min: 0, max: 100}, right: PRICE,
      zones: [{from: 66, to: 100, color: 'rgba(255,92,92,.10)'}, {from: 0, to: 33, color: 'rgba(77,163,255,.10)'}], shadeX: [[Date.UTC(2020, 1, 1), Date.UTC(2020, 3, 30)]],
      series: [{type: 'line', name: 'Recession risk', y: S.rec, color: '#f7931a', width: 2, fmt: {dec: 0}}, {type: 'line', axis: 'right', name: 'BTC price', y: px, color: '#8a8a94', width: 1, fmt: {money: true}}]});
    charts.push(c); range($('rsRecR'), [c], 'All');
  }

  if (hasBub){
    const b = L.bub, tone = b.rank >= 90 ? 'bad' : b.rank >= 75 ? 'hot' : '';
    $('rsBubH').textContent = `Short-term bubble risk: ${b.word.toLowerCase()}`;
    $('rsBubK').innerHTML = kp([['Price vs 20-week average', pc(b.ext), `20-week average ${usd(b.ma)}`, tone], ['Rank, last 4 years', `${ord(b.rank)} percentile`, b.word],
      ['Froth line (top 10%)', pc(b.hi), `Price above ${usd(b.hiPx)} today`], ['Washout line (bottom 10%)', pc(b.lo), `Price below ${usd(b.loPx)} today`]]);
    $('rsBubT').innerHTML = b.spikes.map(s => `<tr><td>${nice(s.d)}</td><td class="r">${usd(s.px)}</td><td class="r hot">${pc(s.ext)}</td><td class="r bad">${pc(s.dd90)}</td><td class="r">${s.r90 == null ? 'not yet' : pc(s.r90)}</td></tr>`).join('');
    $('rsBubS').textContent = `Price was lower 90 days later after ${b.lower90} of the ${b.n90} froth peaks, and every one saw a drop of at least ${Math.min(...b.spikes.map(s => -s.dd90))}% along the way.`;
    const c1 = BWChart.create($('rsBubC'), {X: T, height: [380, 300], xMin: Date.UTC(2012, 0, 1), left: {log: true, label: 'Price (USD)', fmt: {money: true}}, colorbar: true,
      series: [{type: 'dots', name: 'BTC price, colored by short-term bubble risk', y: px, colorBy: S.bubRank, fmt: {money: true}}, {type: 'line', name: '20-week average', y: S.ma140, color: '#e6e6ea', width: 1.4, fmt: {money: true}}]});
    const c2 = BWChart.create($('rsBubC2'), {X: T, height: [220, 180], xMin: Date.UTC(2012, 0, 1), left: {label: '% vs 20-week average', fmt: {pct: true}},
      series: [{type: 'bars', name: 'Stretch vs 20-week average', y: S.bub, base: 0, colorBy: S.bubRank, fmt: {pct: true}}, {type: 'line', name: 'Froth line', y: S.bubHi, color: '#ff6b6b', width: 1.2, dash: true, fmt: {pct: true}}, {type: 'line', name: 'Washout line', y: S.bubLo, color: '#4da3ff', width: 1.2, dash: true, fmt: {pct: true}}],
      refs: [{v: 0, color: '#77777f'}]});
    charts.push(c1, c2); range($('rsBubR'), [c1, c2], '4Y');
  }
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => charts.forEach(c => c.draw()), 120); }).observe(document.body);
}).catch(e => { console.error(e); ['rsRecK', 'rsBubK'].forEach(id => { if ($(id)) $(id).innerHTML = '<p class="src">This reading is unavailable right now.</p>'; }); });
})();
