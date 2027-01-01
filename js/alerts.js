// Signal alerts page. Data: data/alerts.json (scripts/alerts.js).
(function(){
const $ = id => document.getElementById(id); if (!$('alNow')) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], nice = d => { const [y, m, x] = d.split('-'); return `${MON[+m - 1]} ${+x}, ${y}`; };
const COL = {cold: '#4da3ff', mid: '#8a8a94', hot: '#ff5c5c'}, usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)), cap = s => s[0].toUpperCase() + s.slice(1), pct = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('en-US') + '%';
const root = document.querySelector('.al'), day = new Date().toISOString().slice(0, 10);
const FEED = 'https://keysandbones.com/data/alerts.xml';
$('alCopy').onclick = () => { const b = $('alCopy'), done = t => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy the feed address'; }, 2200); }; (navigator.clipboard ? navigator.clipboard.writeText(FEED) : Promise.reject()).then(() => done('Copied'), () => done(FEED)); };
fetch('/data/alerts.json?d=' + day).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(j => {
  const all = [...j.live.map(a => ({...a, live: true})), ...j.replay].sort((a, b) => a.d < b.d ? 1 : -1), n = j.now;
  if (/^https:\/\/t\.me\//.test(j.telegram || '')){ $('alTg').href = j.telegram; $('alTg').hidden = false; }
  $('alAny').textContent = j.any + '%';
  $('alNow').innerHTML = `<p class="al-k">Right now</p><b class="al-z">${esc(cap(n.zone))}, ${n.gauge}</b>
    <p>${n.firing.length ? `<strong>${n.firing.length} of ${n.watched}</strong> watched signals ${n.firing.length === 1 ? 'is' : 'are'} firing: ${n.firing.map(f => esc(f.name)).join(', ')}.` : `None of the ${n.watched} watched signals is firing.`}</p>
    <p>Next alert: ${n.next.map(x => `three closes, ending at <strong>${x.at} or ${x.dir === 'up' ? 'higher' : 'lower'}</strong>, moves the gauge to ${esc(x.to)}`).join('; ')}.</p>`;
  $('alRec').innerHTML = j.rec.filter(r => r.done).map(r => { const u = Math.round(r.up / r.done * 100), c = /top|hot|warm/.test(r.name) ? COL.hot : /neutral/.test(r.name) ? COL.mid : COL.cold; return `<div style="--c:${c};--any:${j.any}%"><span>${esc(r.name)}</span><i><u style="width:${u}%"></u></i><b>${u}%<small>${r.up} of ${r.done} alerts</small></b></div>`; }).join('');
  if (window.IntersectionObserver && !matchMedia('(prefers-reduced-motion: reduce)').matches){ root.classList.add('al-js'); const io = new IntersectionObserver(e => { if (e[0].isIntersecting){ $('alRec').classList.add('al-in'); io.disconnect(); } }, {threshold: .25}); io.observe($('alRec')); }
  const SHOW = {all: 'All alerts', signal: 'Signals only', ends: 'Very cold and hot only'}; let mode = 'all', lim = 12, D = null, ch = null;
  const pick = i => mode === 'all' || (mode === 'signal' ? i.type === 'signal' : i.k === 'zone-0' || i.k === 'zone-4');
  const list = () => all.map(a => ({...a, items: a.items.filter(pick)})).filter(a => a.items.length);
  $('alF').innerHTML = Object.keys(SHOW).map(k => `<button type="button" data-k="${k}">${SHOW[k]}</button>`).join('');
  function paint(){
    $('alF').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === mode));
    const L = list();
    $('alLog').innerHTML = `<div class="al-e hd"><i style="background:none"></i><time>Date</time><div>Alert</div><span>Price</span><b>A year later</b></div>` + L.slice(0, lim).map(a => `<div class="al-e" style="--c:${COL[a.items[0].side]}"><i></i><time datetime="${a.d}">${nice(a.d)}</time><div>${a.items.map((i, k) => `<a href="${esc(i.href)}">${esc(i.t)}${a.live && !k ? '<em>Live</em>' : ''}</a>`).join('')}</div><span>${usd(a.price)}</span>${a.y1 == null ? '<b class="so">Too soon</b>' : `<b class="${a.y1 >= 0 ? 'pos' : 'neg'}">${pct(a.y1)}</b>`}</div>`).join('');
    $('alMore').hidden = L.length <= lim;
    if (D){ const at = d => Math.round((Date.parse(d) - D.T[0]) / 864e5), ev = s => L.flatMap(a => a.items.filter(i => i.side === s).slice(0, 1).map(() => ({x: D.T[at(a.d)], y: D.c[at(a.d)], up: s === 'cold', color: COL[s]}))).filter(e => e.y);
      $('alChart').innerHTML = ''; ch = BWChart.create($('alChart'), {X: D.T, xMin: Date.UTC(2012, 0, 1), left: {log: true, min: 2, max: 400000, label: 'Price (USD)', fmt: {money: true}}, image: {title: 'Every Keys and Bones signal alert', file: 'signal-alerts', url: 'keysandbones.com/alerts'},
        series: [{type: 'line', name: 'BTC price', y: D.c, color: '#f7931a', width: 1.8, fmt: {money: true}}, {type: 'events', name: 'Cold side', color: COL.cold, events: ev('cold')}, {type: 'events', name: 'Hot side', color: COL.hot, events: ev('hot')}, {type: 'events', name: 'Neutral', color: COL.mid, events: ev('mid')}],
        tipExtra: i => { const d = new Date(D.T[i]).toISOString().slice(0, 10), a = L.find(x => x.d === d); return a ? a.items.map(q => `<div><i style="background:${COL[q.side]}"></i>${esc(q.t)}</div>`).join('') : ''; }}); ch.setRange(-Infinity, null); }
  }
  $('alF').onclick = e => { const b = e.target.closest('button'); if (b){ mode = b.dataset.k; lim = 12; paint(); } };
  $('alMore').onclick = () => { lim += 24; paint(); };
  paint(); BWData.load().then(d => { D = d; paint(); }).catch(() => { $('alChart').innerHTML = '<p class="loading">Couldn’t load the price chart. Please refresh the page.</p>'; });
}).catch(e => { console.error(e); $('alNow').innerHTML = '<p>Couldn’t load the alerts. Please refresh the page.</p>'; });
})();
