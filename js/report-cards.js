// Indicator report cards. Mounts into #rcApp, reads data/indicator-grades.json and data/btc-daily.json.
(function(){
const root = document.getElementById('rcApp'); if (!root) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dl = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const pct = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: 0}) + '%';
const GC = {A: '#1f9d55', B: '#3fa86b', C: '#d9a400', D: '#e07b24', F: '#d64545', 'N/A': '#8a8a94'};
let G, P, sel = null, kind = 'bottom';
Promise.all([fetch('/data/indicator-grades.json').then(r => r.json()), fetch('/data/btc-daily.json').then(r => r.json())]).then(([g, b]) => {
  G = g; const t0 = Date.parse(b.start + 'T00:00:00Z'); P = b.c.map((v, i) => [t0 + i * 864e5, v]).filter((_, i) => i % 3 === 0 || i === b.c.length - 1);
  const firing = g.indicators.filter(x => x.firing);
  sel = (firing.find(x => x.kind === 'bottom') || g.indicators.find(x => x.kind === 'bottom')).id;
  root.innerHTML = `
  <div class="rc-now">${firing.length ? `<div><b>${firing.length} signal${firing.length === 1 ? '' : 's'} firing right now</b><span>As of ${dl(g.updated)}. ${firing.map(f => esc(f.name)).join(' · ')}</span></div><p>History below shows how often each one has been right. It's a record of the past, not a forecast.</p>` : `<div><b>No signals firing right now</b><span>As of ${dl(g.updated)}.</span></div>`}</div>
  <div class="rc-turns"><div><span>Cycle tops found</span><b>${g.tops.map(t => t.date.slice(0, 7).replace('-', '/')).join(' · ')}</b></div><div><span>Cycle bottoms found</span><b>${g.bottoms.map(t => t.date.slice(0, 7).replace('-', '/')).join(' · ')}</b></div>${g.openCycle ? `<div><span>Current cycle</span><b>Top ${dl(g.openCycle.top)} · lowest so far ${usd(g.openCycle.lowPrice)}</b></div>` : ''}</div>
  <figure class="chartbox rc-chart"><figcaption><span id="rcCap"></span><small>BTC price, log scale · ▼ over the line marks a cycle top, ▲ under it a cycle bottom</small></figcaption><div id="rcSvg"></div><div class="leg"><span><i style="background:#1f9d55"></i>Right: a cycle turn came close after</span><span><i style="background:#d64545"></i>Wrong: no turn came close</span><span><i class="rc-ot"></i>On track: right if this cycle\u2019s low so far holds</span><span><i style="background:#8a8a94"></i>Too early to judge</span><span><b class="rc-tri">▼ ▲</b>Confirmed cycle top, bottom</span><span><b class="rc-tri rc-tri-o">△</b>Lowest so far this cycle (not confirmed)</span></div>${howTo(g)}</figure>
  <div class="rc-tabs" role="tablist"><button data-k="bottom" role="tab">Bottom signals</button><button data-k="top" role="tab">Top signals</button></div>
  <div class="rc-grid" id="rcGrid"></div>`;
  root.addEventListener('click', e => {
    const t = e.target.closest('.rc-tabs button'); if (t){ kind = t.dataset.k; const f = G.indicators.find(x => x.kind === kind && x.firing) || G.indicators.find(x => x.kind === kind); sel = f.id; render(); return; }
    const c = e.target.closest('[data-pick]'); if (c){ sel = c.dataset.pick; render(); document.querySelector('.rc-chart').scrollIntoView({behavior: 'smooth', block: 'nearest'}); }
  });
  render();
}).catch(e => { console.error(e); root.innerHTML = '<p>Report cards are unavailable right now.</p>'; });

function render(){
  const ind = G.indicators.find(x => x.id === sel); kind = ind.kind;
  root.querySelectorAll('.rc-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.k === kind));
  root.querySelector('#rcCap').innerHTML = `<b>${esc(ind.name)}</b>: every signal since ${ind.since.slice(0, 4)}`;
  draw(ind);
  root.querySelector('#rcGrid').innerHTML = G.indicators.filter(x => x.kind === kind).map(x => `
  <article class="rc-card${x.id === sel ? ' sel' : ''}">
    <div class="rc-head"><div class="rc-grade" style="--g:${GC[x.grade]}">${x.grade}</div><div><h3>${esc(x.name)}</h3><p>${esc(x.rule)}</p></div>${x.firing ? '<em class="rc-live">Firing now</em>' : x.added ? '<em class="rc-new">New</em>' : ''}</div>
    <div class="rc-stats">
      <div><b>${x.caught} of ${x.turns}</b><span>cycle ${kind === 'top' ? 'tops' : 'bottoms'} caught</span></div>
      <div><b>${x.hits} of ${x.graded}</b><span>signals were right${x.pending ? ` <i>+${x.pending} not yet graded${x.ontrack ? `, ${x.ontrack} on track` : ''}</i>` : ''}</span></div>
      <div><b>${x.medianLead == null ? '—' : x.medianLead === 0 ? 'Same day' : Math.abs(x.medianLead) + (Math.abs(x.medianLead) === 1 ? ' day ' : ' days ') + (x.medianLead > 0 ? 'early' : 'late')}</b><span>typical timing</span></div>
      <div><b class="${x.median12m == null ? '' : (kind === 'bottom' ? x.median12m >= 0 : x.median12m < 0) ? 'pos' : 'neg'}">${pct(x.median12m)}</b><span>median price change 1 year later</span></div>
    </div>
    ${x.missedTurns.length ? `<p class="rc-miss">Missed: ${x.missedTurns.map(d => d.slice(0, 7).replace('-', '/')).join(', ')}</p>` : ''}
    ${x.added ? (n => `<p class="rc-add"><b>Live since ${dl(x.added)}:</b> ${n ? `${n} signal${n === 1 ? '' : 's'} so far` : 'no signals yet'}. Earlier signals are a backtest.</p>`)(x.signals.filter(s => s.date >= x.added).length) : ''}
    <div class="rc-actions"><button type="button" data-pick="${x.id}">${x.id === sel ? 'Shown on chart' : 'Show on chart'}</button><a href="/charts/${x.chart}/">Open chart →</a></div>
    <details class="rc-emb"><summary>Embed this grade</summary><img src="/badges/indicator-${x.id}.svg" alt="${esc(x.name)}: Keys and Bones grade ${x.grade}" height="20"><input readonly onclick="this.select()" value='&lt;a href="https://keysandbones.com/indicators.html"&gt;&lt;img src="https://keysandbones.com/badges/indicator-${x.id}.svg" alt="${esc(x.name)}: Keys and Bones grade ${x.grade}"&gt;&lt;/a&gt;'></details>
    <details><summary>All ${x.signals.length} signals</summary><div class="tscroll2"><table class="tbl"><thead><tr><th>Signal</th><th>Price</th><th>Result</th><th>1 year later</th></tr></thead><tbody>${x.signals.slice().reverse().map(s => `<tr><td>${dl(s.date)}</td><td>${usd(s.price)}</td><td class="st-${s.status}">${s.status === 'hit' ? (s.lead === 0 ? 'Right, same day' : `Right, ${Math.abs(s.lead)}d ${s.lead > 0 ? 'early' : 'late'}`) : s.status === 'miss' ? 'Wrong' : s.status === 'ontrack' ? 'On track' : 'Too early'}</td><td>${pct(s.r12)}</td></tr>`).join('')}</tbody></table></div></details>
  </article>`).join('');
}
let rcRange = 'all', rcRp = null;
function howTo(g){
  const r = g.rules;
  return `<details class="rc-how"><summary>How each dot is graded</summary>
  <p><b>The triangles are the answer key, not signals.</b> A cycle top (▼) is a record high followed by a drop of at least ${Math.round(r.topDrop * 100)}% before the next record. The cycle bottom (▲) is the lowest close between that top and the next record high. Short dips that don’t fall ${Math.round(r.topDrop * 100)}% from a record are not counted as turns.</p>
  <p><b>The dots are the signals</b>, placed on the day each one started firing. A bottom signal is right if the cycle bottom came between ${r.botBefore} days before and ${r.botAfter} days after it. A top signal is right if the cycle top came between ${r.topBefore} days before and ${r.topAfter} days after it.</p>
  <p><b>Why some dots are not graded yet.</b> This cycle topped on ${dl(g.openCycle ? g.openCycle.top : g.tops[g.tops.length - 1].date)}, but its bottom can only be confirmed once bitcoin sets a new record high; until then a lower low is always possible. ${g.openCycle ? `So recent bottom signals are judged against the lowest close so far, ${usd(g.openCycle.lowPrice)} on ${dl(g.openCycle.lowSoFar)} (the outlined △).` : ''} A signal whose window contains that low is <b>on track</b>: it becomes right if the low holds. A signal whose window has closed without containing it is already <b>wrong</b>, because the bottom can only be at or below that low. A signal whose window is still open but doesn’t contain the low yet is <b>too early to judge</b>. On-track and too-early signals don’t count toward the grade.</p>
  </details>`;
}
function draw(ind){
  const el = root.querySelector('#rcSvg'), W = Math.max(320, el.clientWidth || 900), H = W < 600 ? 260 : 340, pl = W < 600 ? 44 : 58, pr = 10, pt = 14, pb = 24;
  if (!rcRp || !rcRp.host.isConnected){ const host = document.createElement('div'); host.className = 'rp-wrap'; el.before(host); rcRp = BWRange.mount(host, {first: P[0][0], last: P[P.length - 1][0], value: rcRange, onChange: (f, k) => { rcRange = k; draw(G.indicators.find(x => x.id === sel)); }}); rcRp.host = host; }
  const PA = P, x1 = PA[PA.length - 1][0], x0 = BWRange.from(rcRange, PA[0][0], x1), PV = PA.filter(p => p[0] >= x0);
  const lo = Math.log10(Math.min(...PV.map(p => p[1]))) - 0.03, hi = Math.log10(Math.max(...PV.map(p => p[1]))) + 0.03;
  const X = t => pl + (t - x0) / (x1 - x0) * (W - pl - pr), Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
  const at = d => { const t = Date.parse(d + 'T00:00:00Z'); let k = Math.round((t - PA[0][0]) / (3 * 864e5)); k = Math.max(0, Math.min(P.length - 1, k)); return [t, P[k][1]]; };
  const ticks = []; for (let e = Math.floor(lo); e <= hi; e++) for (const m of (hi - lo < 1.2 ? [1, 2, 5] : [1])){ const v = m * 10 ** e; if (Math.log10(v) >= lo && Math.log10(v) <= hi) ticks.push(v); }
  const yrs = (x1 - x0) / 864e5 < 1100 ? BWRange.ticks(x0, x1, W < 600) : (() => { const o = []; for (let y = new Date(x0).getUTCFullYear() + 1; y <= new Date(x1).getUTCFullYear(); y += W < 600 ? 3 : 2) o.push([Date.UTC(y, 0, 1), String(y)]); return o; })();
  const fmt = v => v >= 1e3 ? '$' + (v / 1e3) + 'K' : '$' + v;
  const col = {hit: '#1f9d55', miss: '#d64545', pending: '#8a8a94', ontrack: 'var(--bg)'};
  const tri = (x, y, up, c) => up ? `<path d="M${x} ${y - 13}l-6 -10h12z" fill="${c}"/>` : `<path d="M${x} ${y + 13}l-6 10h12z" fill="${c}"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(ind.name)} signals on the bitcoin price history">
    ${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" class="ax">${fmt(v)}</text>`).join('')}
    ${yrs.map(([t, l]) => `<text x="${X(t)}" y="${H - 6}" text-anchor="middle" class="ax">${l}</text>`).join('')}
    <polyline fill="none" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.3" points="${PV.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>
    ${G.tops.filter(t => Date.parse(t.date) >= x0).map(t => { const [x, v] = at(t.date); return `<path d="M${X(x)} ${Y(v) - 4}l-5 -8h10z" fill="var(--ink)" opacity=".7"><title>Cycle top ${dl(t.date)}</title></path>`; }).join('')}
    ${G.bottoms.filter(t => Date.parse(t.date) >= x0).map(t => { const [x, v] = at(t.date); return `<path d="M${X(x)} ${Y(v) + 4}l-5 8h10z" fill="var(--ink)" opacity=".7"><title>Cycle bottom ${dl(t.date)}</title></path>`; }).join('')}
    ${G.openCycle && ind.kind === 'bottom' && Date.parse(G.openCycle.lowSoFar) >= x0 ? (() => { const [x, v] = at(G.openCycle.lowSoFar); return `<path d="M${X(x)} ${Y(v) + 4}l-5 8h10z" fill="none" stroke="var(--ink)" stroke-width="1.5" opacity=".8"><title>Lowest close so far this cycle, ${dl(G.openCycle.lowSoFar)} (${usd(G.openCycle.lowPrice)}). Not confirmed until bitcoin sets a new record high.</title></path>`; })() : ''}
    ${ind.signals.filter(s => Date.parse(s.date) >= x0).map(s => { const [x, v] = at(s.date); return `<circle cx="${X(x)}" cy="${Y(v)}" r="${W < 600 ? 4.5 : 6}" fill="${col[s.status]}" stroke="${s.status === 'ontrack' ? '#1f9d55' : 'var(--bg)'}" stroke-width="${s.status === 'ontrack' ? 3 : 2}"><title>${dl(s.date)}: ${s.status === 'hit' ? 'right' : s.status === 'miss' ? 'wrong' : s.status === 'ontrack' ? 'on track (right if the low so far holds)' : 'too early to judge'}</title></circle>`; }).join('')}
  ${`<text class="bw-credit" x="${pl + 8}" y="${pt + 18}">Charts by <tspan>Keys and Bones</tspan></text>`}</svg>`;
}
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => G && draw(G.indicators.find(x => x.id === sel)), 150); });
})();
