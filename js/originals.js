// Blockworx Originals page: today's readings, the Cycle Gauge dial and its honest test, turn tables and the share card.
(function(){
const $ = id => document.getElementById(id); if (!$('orToday')) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const fmt = v => v.toLocaleString('en-US');
const GC = {A: '#1f9d55', B: '#3fa86b', C: '#c99700', D: '#e07b24', F: '#d64545'};
const word = g => g < 15 ? ['Very cold', '#4da3ff'] : g < 35 ? ['Cold', '#6fb6ff'] : g < 65 ? ['Neutral', '#a3a3ad'] : g < 85 ? ['Warm', '#f7931a'] : ['Hot', '#ff5c5c'];
let L;
function spark(a, color, log){
  const v = a.map((x, i) => [i, x]).filter(p => p[1] != null && (!log || p[1] > 0)); if (v.length < 2) return '';
  const f = x => log ? Math.log10(x) : x, ys = v.map(p => f(p[1])), lo = Math.min(...ys), hi = Math.max(...ys), n = a.length - 1;
  const pts = v.map(([i, x]) => `${(i / n * 116 + 2).toFixed(1)},${(50 - (f(x) - lo) / (hi - lo || 1) * 44).toFixed(1)}`);
  const last = pts[pts.length - 1].split(',');
  return `<svg viewBox="0 0 120 54" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" points="${pts.join(' ')}"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="${color}"/></svg>`;
}
function dial(g){
  // semicircle from 180° (0) to 0° (100), colored cold → hot, needle at g
  const cx = 120, cy = 112, R = 92, arc = (a0, a1, c) => { const p = a => [cx + R * Math.cos(Math.PI * (1 - a / 100)), cy - R * Math.sin(Math.PI * (1 - a / 100))]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `<path d="M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}" stroke="${c}" stroke-width="18" fill="none"/>`; };
  const ang = Math.PI * (1 - g / 100), nx = cx + (R - 26) * Math.cos(ang), ny = cy - (R - 26) * Math.sin(ang), [w, c] = word(g);
  return `<svg viewBox="0 0 240 150" role="img" aria-label="Cycle Gauge ${g.toFixed(0)} out of 100, ${w}">
    ${arc(0, 15, '#4da3ff')}${arc(15.6, 35, '#8cc4ff')}${arc(35.6, 65, '#55555f')}${arc(65.6, 85, '#f7a64a')}${arc(85.6, 100, '#ff5c5c')}
    <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="var(--ink)"/>
    <text x="${cx}" y="${cy + 32}" text-anchor="middle" font-size="30" font-weight="800" fill="var(--ink)" font-family="Inter,sans-serif">${g.toFixed(0)}</text>
    <text x="22" y="${cy + 20}" text-anchor="middle" font-size="11" fill="var(--mut)" font-family="Inter">0</text><text x="218" y="${cy + 20}" text-anchor="middle" font-size="11" fill="var(--mut)" font-family="Inter">100</text></svg>
    <div class="lab" style="text-align:center;margin-top:-4px;color:${c};font-size:15px">${w}</div>`;
}
Promise.all([fetch('/data/originals-latest.json').then(r => r.json()), fetch('/data/indicator-grades.json').then(r => r.json()).catch(() => null)]).then(([l, G]) => {
  L = l; const g = l.gauge, p = l.paycheck, h = l.hours, x = l.gap;
  const pc = v => v < 15 ? '#4da3ff' : v < 35 ? '#8cc4ff' : v < 65 ? '#8a8a94' : v < 85 ? '#f7a64a' : '#ff5c5c';
  $('orToday').innerHTML = `
  <div class="or-dial"><div>${dial(g.now)}</div>
    <div><h3>Cycle Gauge: ${g.now.toFixed(0)} / 100</h3><p>Colder than ${g.colderThan}% of days since 2011. A week ago: ${g.weekAgo.toFixed(0)}.</p>
      <div class="or-parts">${g.parts.map(([n, v]) => `<div class="or-part"><span>${n}</span><div><i style="width:${Math.max(3, v ?? 0)}%;background:${pc(v ?? 0)}"></i></div><b>${v ?? '—'}</b></div>`).join('')}</div>
      <p style="margin:10px 0 0;font-size:13px">Each part: today ranked against its own history (0 = lowest yet).</p></div></div>
  <div class="or-cards">
    <a class="or-card" href="#paycheck"><span>Paycheck Multiple</span><b>${p.now.toFixed(1)} months</b><small>of E-4 basic pay buys 1 bitcoin</small>${spark(p.spark, '#f7931a', true)}</a>
    <a class="or-card" href="#hours"><span>Work-hours per bitcoin</span><b>${fmt(h.now)} hours</b><small>about ${h.weeks} weeks of full-time work at $${h.wage.toFixed(2)}/hr</small>${spark(h.spark, '#4da3ff', true)}</a>
    <a class="or-card" href="#gap"><span>Crowd Optimism Gap <em>Experimental</em></span><b>${x.now != null ? x.now.toFixed(1) + '×' : '—'}</b><small>${x.median ? `median open target ${usd(x.median)} vs. ${usd(l.price)}` : 'too few open calls today'}</small>${spark(x.spark, '#ff7eb6', true)}</a>
  </div>`;
  $('orToday').insertAdjacentHTML('afterend', `<p class="or-asof">As of the ${nice(l.asof)} close, bitcoin at ${usd(l.price)}. Updated every day.</p>`);
  // honest test: the locked row is live from the report cards; the tuned rows are the dated research result
  const gi = id => G && G.indicators.find(i => i.id === id), hot = gi('gauge-hot'), cold = gi('gauge-cold');
  const chip = (lab, gr, s) => `<span class="or-g"><i style="background:${GC[gr]}">${gr}</i>${lab}${s ? ': ' + s : ''}</span>`;
  const row = (t, a, b, note) => `<div class="or-test"><b>${t}</b>${a}${b}<small>${note}</small></div>`;
  $('orTests').innerHTML =
    (hot && cold ? row('Locked recipe: hot at 80+, cold at 20 or less', chip('Tops', hot.grade, `${hot.caught}/${hot.turns} caught`), chip('Bottoms', cold.grade, `${cold.caught}/${cold.turns} caught`), `Graded daily on the <a href="indicators.html">report cards</a>. ${hot.hits} of ${hot.graded} hot signals and ${cold.hits} of ${cold.graded} cold signals were right${cold.pending ? `; ${cold.pending} recent cold signals are still pending` : ''}.`) : '') +
    row('Best of 30 designs, tuned on 2011–2018', chip('Tops', 'A', '3/3 caught'), chip('Bottoms', 'C', '2/3 caught'), 'Hot at 90+, cold at 15 or less. Looks excellent on the years it was tuned on.') +
    row('Same design on 2019–2026, years it never saw', chip('Tops', 'F', '0/2 caught'), chip('Bottoms', 'F', '0/1 caught'), 'It caught none of the turns it hadn’t seen. Its 2019+ cold signals came in early 2019, the March 2020 crash and May 2022, all outside the window around a real bottom. Tested December 15, 2026.');
  // paycheck turns
  $('orPayTurns').innerHTML = `<table class="or-turns"><tbody>${p.turns.map(t => `<tr><td>${t.k === 'top' ? '<span class="neg">Top</span>' : '<span class="pos">Bottom</span>'}</td><td>${nice(t.d)}</td><td>${t.v} mo</td></tr>`).join('')}<tr class="now"><td>Today</td><td>${nice(l.asof)}</td><td>${p.now.toFixed(1)} mo</td></tr></tbody></table><p class="src">E-4 over 2 years earns ${usd(p.pay)} a month in basic pay today.</p>`;
  // hour bars (since 2017)
  const ht = h.turns.filter(t => t.d >= '2017-01-01'), mx = Math.max(...ht.map(t => t.v), h.now);
  $('orHourBars').innerHTML = [...ht.map(t => [`${t.k === 'top' ? 'Top' : 'Bottom'} ${t.d.slice(0, 4)}`, t.v, t.k === 'top' ? '#ff5c5c' : '#3ddc84']), ['Today', h.now, '#f7931a']].map(([lab, v, c]) => `<div class="or-hb"><span>${lab}</span><div><i style="width:${Math.max(2, v / mx * 100)}%;background:${c}"></i></div><b>${fmt(v)}</b></div>`).join('') + `<p class="src">One year of full-time work is 2,080 hours.</p>`;
}).catch(e => { console.error(e); $('orToday').innerHTML = '<p>Today’s readings are unavailable right now.</p>'; });

// share card for the Paycheck Multiple
$('orShare') && $('orShare').addEventListener('click', () => {
  if (!L) return;
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const F = (w, z) => `${w} ${z}px Inter, "Helvetica Neue", Arial, sans-serif`;
  x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, W, H);
  const gr = x.createRadialGradient(W, 0, 0, W, 0, 760); gr.addColorStop(0, 'rgba(247,147,26,.3)'); gr.addColorStop(1, 'rgba(247,147,26,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.fillStyle = '#f7931a'; x.font = F(900, 34); x.fillText('Blockworx', 64, 84);
  x.fillStyle = '#a3a3ad'; x.font = F(600, 24); x.fillText('Paycheck Multiple', 270, 82);
  x.fillStyle = '#fff'; x.font = F(800, 64); x.fillText('1 bitcoin =', 64, 210);
  x.fillStyle = '#f7931a'; x.font = F(900, 128); x.fillText(`${L.paycheck.now.toFixed(1)} months`, 60, 340);
  x.fillStyle = '#fff'; x.font = F(700, 40); x.fillText('of E-4 basic pay', 64, 400);
  // sparkline of the last 4 years
  const s = L.paycheck.spark.filter(v => v != null), lo = Math.log10(Math.min(...s)), hi = Math.log10(Math.max(...s));
  x.strokeStyle = '#f7931a'; x.lineWidth = 4; x.lineJoin = 'round'; x.beginPath();
  s.forEach((v, i) => { const px = 860 + i / (s.length - 1) * 276, py = 230 - (Math.log10(v) - lo) / (hi - lo || 1) * 100; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
  x.fillStyle = '#a3a3ad'; x.font = F(500, 20); x.fillText('last 4 years', 860, 262);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(64, 470, W - 128, 2);
  x.fillStyle = '#a3a3ad'; x.font = F(500, 24); x.fillText(`E-4 over 2 years: ${usd(L.paycheck.pay)}/month · BTC ${usd(L.price)} · ${nice(L.asof)}`, 64, 530);
  x.fillStyle = '#f7931a'; x.font = F(800, 26); x.textAlign = 'right'; x.fillText('blockworx.org/originals.html', W - 64, 590);
  c.toBlob(async b => {
    const file = new File([b], 'blockworx-paycheck-multiple.png', {type: 'image/png'}), text = `1 bitcoin = ${L.paycheck.now.toFixed(1)} months of E-4 basic pay. https://blockworx.org/originals.html#paycheck`;
    try { if (navigator.canShare && navigator.canShare({files: [file]})) return await navigator.share({files: [file], text}); } catch(e){ if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
});
})();
