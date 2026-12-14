{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CH = window.BW_CHARTS, SECS = window.BW_SECTIONS;
const params = new URLSearchParams(location.search), id = params.get('c');
const cur = CH.find(c => c.id === id);
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');

// sidebar + mobile picker
$('side').innerHTML = `<a class="side-home${cur ? '' : ' on'}" href="charts.html">All charts</a>` + SECS.map(s => `<div class="side-sec"><h4>${esc(s)}</h4>${CH.filter(c => c.section === s).map(c => `<a href="charts.html?c=${c.id}"${cur && cur.id === c.id ? ' class="on" aria-current="page"' : ''}>${esc(c.title)}</a>`).join('')}</div>`).join('');
$('pick').innerHTML = `<option value="">All charts</option>` + SECS.map(s => `<optgroup label="${esc(s)}">${CH.filter(c => c.section === s).map(c => `<option value="${c.id}"${cur && cur.id === c.id ? ' selected' : ''}>${esc(c.title)}</option>`).join('')}</optgroup>`).join('');
$('pick').addEventListener('change', e => { location.href = e.target.value ? 'charts.html?c=' + e.target.value : 'charts.html'; });

if (!cur){
  document.title = 'Bitcoin Charts | Blockworx';
  $('main').innerHTML = `<h1>Bitcoin charts</h1><p class="lede">${CH.length} charts built from Bitcoin’s full daily price history since July 2010, updated every day and topped up with the live price. Pick one to open it.</p>` +
    SECS.map(s => `<div class="grp" id="${slug(s)}"><h2>${esc(s)}</h2><div class="cards">${CH.filter(c => c.section === s).map(c => `<a class="ccard" href="charts.html?c=${c.id}"><b>${esc(c.title)}</b><span>${esc(c.desc)}</span></a>`).join('')}</div></div>`).join('');
} else {
  document.title = cur.title + ' | Blockworx Charts';
  const md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', cur.desc);
  $('main').innerHTML = `<div class="chead"><div><p class="crumb">${esc(cur.section)}</p><h1>${esc(cur.title)}</h1><p class="lede">${esc(cur.desc)}</p></div>
    <div class="ctools"><div class="seg" id="rng" role="group" aria-label="Time range"></div><button class="tbtn" id="csv">Download CSV</button></div></div>
    <div class="cbox" id="cbox"><p class="loading">Loading price history…</p></div>
    <div class="cabout"><h2>How to read it</h2><p>${esc(cur.about)}</p><p class="note" id="src"></p></div>`;
  Promise.all([BWData.load(), ...(cur.needs || []).map(k => fetch(`data/${k}.json?d=${new Date().toISOString().slice(0, 10)}`).then(r => r.json()))]).then(([D, ...extra]) => {
    const align = (start, v, ff) => { const off = Math.round((Date.parse(start + 'T00:00:00Z') - D.T[0]) / 864e5), o = new Array(D.n).fill(null); let last = null; for (let i = 0; i < D.n; i++){ const j = i - off, x = j >= 0 && j < v.length ? v[j] : null; if (x != null) last = x; o[i] = x != null ? x : (ff && j >= 0 && last != null ? last : null); } return o; };
    (cur.needs || []).forEach((k, n) => { const j = extra[n]; if (k === 'onchain') D.m = (name, ff) => { const s = j.m[name]; return s ? align(s.start, s.v, ff) : new Array(D.n).fill(null); }; if (k === 'fng') D.fg = () => align(j.start, j.v, false);
      if (k === 'macro'){ const sparse = (id, ff) => { const s = j.s[id], o = new Array(D.n).fill(null); if (!s) return o; let k2 = 0, last = null; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); for (let i = 0; i < D.n; i++){ let hit = null; while (k2 < ts.length && ts[k2] <= D.T[i]){ last = s.v[k2]; if (ts[k2] === D.T[i]) hit = s.v[k2]; k2++; } o[i] = ff ? (ts.length && D.T[i] >= ts[0] ? last : null) : hit; } return o; };
        D.x = id => sparse(id, true); D.xRaw = id => sparse(id, false); } });
    const built = cur.build(D);
    if ((cur.needs || []).includes('onchain') && built.xType !== 'num' && built.xMin == null && !built.X) built.xMin = Date.UTC(2011, 0, 1);
    if ((cur.needs || []).includes('fng')){ const at = document.createElement('p'); at.className = 'note attrib'; at.innerHTML = 'Fear &amp; Greed data: <a href="https://alternative.me/crypto/fear-and-greed-index/" rel="noopener">alternative.me Crypto Fear &amp; Greed Index</a>'; $('cbox').after(at); }
    if (built.kpis){ const kp = document.createElement('div'); kp.className = 'kpis live-kpis'; kp.innerHTML = '<div><span>Live estimate</span><b>Loading…</b></div>'; $('cbox').before(kp); built.kpis().then(rows => { kp.innerHTML = rows.map(([l, v, c]) => `<div><span>${esc(l)}</span><b class="${c || ''}">${esc(v)}</b></div>`).join(''); }).catch(() => kp.remove()); }
    $('src').textContent = `Data: ${D.source}. Daily closes in UTC, last point is today’s live price. Educational only, not financial advice.`;
    if (built.calc){ $('cbox').innerHTML = ''; $('cbox').classList.add('calcbox'); built.calc($('cbox'), D); $('rng').innerHTML = ''; $('csv').hidden = true; return; }
    if (built.table) return drawTable(built.table);
    if (built.catbars) return drawBars(built);
    built.X = built.X || D.T;
    $('cbox').innerHTML = '';
    const ch = BWChart.create($('cbox'), built);
    const last = built.X[built.X.length - 1];
    const ranges = built.noRange ? [] : [['all', 'All', -Infinity], ['4y', '4Y', last - 4 * 365.25 * 864e5], ['1y', '1Y', last - 365.25 * 864e5], ['3m', '3M', last - 91 * 864e5]];
    $('rng').innerHTML = ranges.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('');
    const set = k => { const r = ranges.find(x => x[0] === k); if (!r) return; ch.setRange(r[2], null); [...$('rng').children].forEach(b => b.classList.toggle('on', b.dataset.k === k)); };
    $('rng').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.k); });
    if (ranges.length) set(built.defaultRange || 'all'); else ch.draw();
    $('csv').onclick = () => {
      const ss = built.series.filter(s => s.name && (s.y || s.c) && (s.x === built.X || !s.x));
      const head = ['date', ...ss.map(s => s.name)];
      const lines = built.X.map((t, i) => [built.xType === 'num' ? t : new Date(t).toISOString().slice(0, 10), ...ss.map(s => { const v = (s.y || s.c)[i]; return v == null ? '' : +(+v).toPrecision(10); })].join(','));
      download(cur.id + '.csv', [head.join(','), ...lines].join('\n'));
    };
  }).catch(e => { $('cbox').innerHTML = `<p class="loading">Couldn’t load price data right now. Please refresh in a minute.</p>`; console.error(e); });
}
function download(name, text){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function cell(v){ if (v == null) return '<td></td>'; const a = Math.min(Math.abs(v) / 60, 1), bg = v >= 0 ? `rgba(61,220,132,${0.12 + a * 0.6})` : `rgba(255,92,92,${0.12 + a * 0.6})`; return `<td style="background:${bg}">${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%</td>`; }
function drawTable(t){
  const stat = f => t.cols.map((_, k) => { const v = t.rows.map(r => r[1][k]).filter(x => x != null); return v.length ? f(v) : null; });
  const avg = stat(v => v.reduce((a, b) => a + b, 0) / v.length), med = stat(v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; });
  $('cbox').innerHTML = `<div class="scroll"><table class="heat"><thead><tr><th>Year</th>${t.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${t.rows.map(([y, r]) => `<tr><th>${y}</th>${r.map(cell).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>Average</th>${avg.map(cell).join('')}</tr><tr><th>Median</th>${med.map(cell).join('')}</tr></tfoot></table></div>`;
  $('rng').innerHTML = '';
  $('csv').onclick = () => download(cur.id + '.csv', ['year,' + t.cols.join(','), ...t.rows.map(([y, r]) => [y, ...r.map(v => v == null ? '' : v.toFixed(2))].join(','))].join('\n'));
}
function drawBars(b){
  const vals = b.catbars.map(r => r[1]), mx = Math.max(...vals.map(v => b.log ? Math.log10(Math.max(v, 1)) : Math.abs(v))) || 1;
  const fv = v => b.unit === '$' ? '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(b.dec || 1) + '%';
  $('cbox').innerHTML = `<div class="cbars">${b.catbars.map(([k, v]) => { const w = (b.log ? Math.log10(Math.max(v, 1)) : Math.abs(v)) / mx * 100; return `<div class="cbar"><span>${esc(k)}</span><div class="trk${b.unit === '%' ? ' mid' : ''}"><i class="${v >= 0 ? 'up' : 'dn'}" style="width:${b.unit === '%' ? w / 2 : w}%"></i></div><b class="${b.unit === '%' ? (v >= 0 ? 'pos' : 'neg') : ''}">${fv(v)}</b></div>`; }).join('')}</div>`;
  $('rng').innerHTML = '';
  $('csv').onclick = () => download(cur.id + '.csv', ['label,value', ...b.catbars.map(([k, v]) => `${k},${v.toFixed(4)}`)].join('\n'));
}
}
