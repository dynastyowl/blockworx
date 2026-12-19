// Seasonality week by week: each window month split into four calendar weeks, one cell per year, grouped by cycle year.
// Renders into [data-seasonality-weekly] from data/seasonality-weekly.json (written by scripts/seasonality.py).
(function(){
  const root = document.querySelector('[data-seasonality-weekly]'); if (!root) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const pct = (v, d = 1) => v == null ? '' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%';
  const heat = v => { if (v == null) return 'transparent'; const a = Math.min(1, Math.abs(v) / 20) * 0.6 + 0.08; return v >= 0 ? `rgba(46,204,113,${a.toFixed(2)})` : `rgba(255,92,92,${a.toFixed(2)})`; };
  const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); if (!s.length) return null; const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const PH = [['halving', 'Halving year'], ['peak', 'Year after the halving'], ['bear', 'Bear year'], ['recovery', 'Recovery year']];
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function load(){
    fetch('/data/seasonality-weekly.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(render)
      .catch(() => { root.innerHTML = '<p class="note">Weekly seasonality could not be loaded.</p>'; });
  }
  if ('IntersectionObserver' in window){
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); load(); } }, {rootMargin: '600px'});
    io.observe(root);
  } else load();

  function render(D){
    const yNow = +D.asof.slice(0, 4), cur = PH.find(p => D.p[p[0]].years.includes(yNow))[0];
    const st = {p: cur, v: 'win'};
    try { const s = JSON.parse(localStorage.getItem('bw-season-weeks') || '{}'); if (D.p[s.p]) st.p = s.p; if (s.v === 'all' || s.v === 'win') st.v = s.v; } catch(e){}
    const name = k => PH.find(p => p[0] === k)[1];
    root.innerHTML = `<div class="sw-ctl"><div class="ss-tabs" role="group" aria-label="Cycle year">${PH.map(([k, n]) => `<button type="button" data-p="${k}">${esc(n)}${k === cur ? '<small>Now</small>' : ''}</button>`).join('')}</div>
      <div class="ss-base" role="group" aria-label="Which months"><button type="button" data-v="win">Window months</button><button type="button" data-v="all">All 12 months</button></div></div>
      <div class="sw-lead"></div><div class="sw-grid"></div>
      <p class="sw-key"><span><i></i>Every year moved with the window that week</span><span>Each cell is bitcoin’s return from the close before the week starts to the week’s last close. Weeks in progress are left blank.</span></p>
      <h3 class="sw-dh"></h3><p class="sw-dp"></p><div class="sw-bars"></div>`;
    const $ = s => root.querySelector(s);

    function card(m, i){
      const ys = D.p[st.p].years, tag = m.tag;
      const rows = m.w.map((w, k) => {
        const vals = w.filter(x => x != null), md = med(w), dir = tag === 'short' ? -1 : 1;
        const agree = vals.filter(x => dir > 0 ? x > 0 : x < 0).length;
        const uni = tag && vals.length >= 3 && agree === vals.length;
        return `<tr${uni ? ' class="sw-uni"' : ''}><td class="sw-wk">${esc(D.weeks[k])}</td>${w.map((v, j) => `<td style="background:${heat(v)}" title="${ys[j]}: ${pct(v)}">${pct(v, 0)}</td>`).join('')}<td class="sw-md" style="background:${heat(md)}">${pct(md)}</td><td class="sw-ag">${tag ? `${agree}/${vals.length}` : ''}</td></tr>`;
      }).join('');
      const mm = med(m.mo);
      return `<article class="sw-c${tag ? ' ss-' + tag : ''}"><div class="ss-ct"><b>${MONL[i]}</b>${tag ? `<em>${tag === 'long' ? 'Long window' : 'Short window'}</em>` : ''}</div>
        <div class="sw-tw"><table><thead><tr><th>Week</th>${ys.map(y => `<th>${y}</th>`).join('')}<th>Median</th><th>${tag ? 'With' : ''}</th></tr></thead>
        <tbody>${rows}<tr class="sw-mo"><td class="sw-wk">Whole month</td>${m.mo.map(v => `<td style="background:${heat(v)}">${pct(v, 0)}</td>`).join('')}<td class="sw-md" style="background:${heat(mm)}">${pct(mm)}</td><td></td></tr></tbody></table></div></article>`;
    }
    function lead(){
      const P = D.p[st.p]; let best = null, n = 0, uni = 0;
      P.m.forEach((m, i) => { if (!m.tag) return; n++; m.w.forEach((w, k) => {
        const vals = w.filter(x => x != null), md = med(w), ag = vals.filter(x => m.tag === 'long' ? x > 0 : x < 0).length;
        if (vals.length >= 3 && ag === vals.length){ uni++; if (!best || Math.abs(md) > Math.abs(best.md)) best = {i, k, md, tag: m.tag}; } }); });
      $('.sw-lead').innerHTML = `<div><b>${n}</b><span>window months in the ${esc(name(st.p).toLowerCase())}: ${esc(P.years.join(', '))}</span></div>
        <div><b>${uni}</b><span>weeks that moved with their window in every one of those years</span></div>
        <div><b>${best ? `${MONL[best.i].slice(0, 3)} ${esc(D.weeks[best.k])}` : 'None'}</b><span>${best ? `strongest repeat: ${best.tag === 'long' ? 'up' : 'down'} every year, median ${pct(best.md)}` : 'no week repeated every year'}</span></div>`;
    }
    function dow(){
      const a = D.dow[st.p], max = Math.max(...Object.values(D.dow).flat().map(x => Math.abs(x[0]))) || 1;
      $('.sw-dh').textContent = `Day of the week in the ${name(st.p).toLowerCase()}`;
      $('.sw-dp').textContent = `Average daily return and share of up days for each weekday, ${D.p[st.p].years.join(', ')}. About ${a[0][2]} of each day in all.`;
      $('.sw-bars').innerHTML = DAYS.map((d, i) => { const [v, up] = a[i], w = Math.abs(v) / max * 50;
        return `<div class="sw-br"><b>${d}</b><div class="sw-tr"><i class="${v >= 0 ? 'u' : 'd'}" style="left:${v >= 0 ? 50 : 50 - w}%;width:${w}%"></i></div><span>${pct(v, 2)} · ${up}% up</span></div>`; }).join('');
    }
    function draw(){
      root.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === st.p));
      root.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.v));
      $('.sw-grid').innerHTML = D.p[st.p].m.map((m, i) => st.v === 'all' || m.tag ? card(m, i) : '').join('');
      lead(); dow();
      try { localStorage.setItem('bw-season-weeks', JSON.stringify(st)); } catch(e){}
    }
    root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.p){ st.p = b.dataset.p; draw(); } else if (b.dataset.v){ st.v = b.dataset.v; draw(); } });
    const C = D.chance, ch = document.getElementById('swChance');
    if (ch && C) ch.textContent = `Across all ${C.cells} week cells (four cycle years × 12 months × four weeks), ${C.real} moved the same way in every year by a median of at least 3%. With the same years randomly reassigned to cycle years, ${C.shuffled} cells do on average. The strongest week from earlier cycles repeated its direction in the next cycle ${C.walk[0]} of ${C.walk[1]} times.`;
    draw();
  }
})();
