// Seasonality for traders: bitcoin's month and quarter returns, split by year of the halving cycle.
// Renders into every [data-seasonality] element. data-mode="full" adds the lists and the year-by-year table.
(function(){
  const roots = [...document.querySelectorAll('[data-seasonality]')]; if (!roots.length) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const pct = (v, d = 0) => v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%';
  const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const heat = v => { if (v == null) return 'transparent'; const a = Math.min(1, Math.abs(v) / 30) * 0.55 + 0.08; return v >= 0 ? `rgba(46,204,113,${a.toFixed(2)})` : `rgba(255,92,92,${a.toFixed(2)})`; };
  const TAG = {long: 'Long window', short: 'Short window'};

  fetch('/data/seasonality.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(D => roots.forEach(el => render(el, D))).catch(() => roots.forEach(el => el.innerHTML = '<p class="note">Seasonality data could not be loaded.</p>'));

  function render(el, D){
    const full = el.dataset.mode === 'full', phaseName = k => k === 'all' ? 'All years' : D.phases.find(p => p.key === k).name;
    const ud = x => x.up * 2 >= x.n ? `up ${x.up} of ${x.n} times` : `down ${x.n - x.up} of ${x.n} times`;
    const plural = k => phaseName(k).replace(/year/i, m => m + 's').toLowerCase();
    const st = {phase: D.now.phase, base: 'since2015', unit: el.dataset.unit === 'q' ? 'q' : 'm'};
    const now = D.now, M = D.months;

    function score(s){ return s ? (s.up / s.n) * 100 + s.med : -1e9; }
    function cell(s, label, i, isNow, kind){
      if (!s) return `<div class="ss-c ss-empty"><b>${label}</b><span>No data yet</span></div>`;
      const ys = st.years.filter(y => D.years[y][kind][i] != null);
      const bars = ys.map(y => { const v = D.years[y][kind][i], h = Math.max(3, Math.min(100, Math.abs(v) / 40 * 100)); return `<i class="${v >= 0 ? 'u' : 'd'}" style="height:${h.toFixed(0)}%" title="${y}: ${pct(v, 1)}"></i>`; }).join('');
      return `<div class="ss-c${isNow ? ' ss-now' : ''}${s.tag ? ' ss-' + s.tag : ''}" style="--h:${heat(s.med)}">
        <div class="ss-ct"><b>${label}</b>${s.tag ? `<em>${TAG[s.tag]}</em>` : isNow ? '<em class="ss-nowt">Now</em>' : ''}</div>
        <strong>${pct(s.med)}</strong><span>median · ${s.up * 2 >= s.n ? 'up ' + s.up : 'down ' + (s.n - s.up)} of ${s.n}</span>
        <div class="ss-bars" aria-hidden="true">${bars}</div>
        <small>Best ${pct(s.best)} · worst ${pct(s.worst)}</small></div>`;
    }

    function draw(){
      const G = D.stats[st.base][st.phase]; st.years = G.years.map(String);
      const curPhaseMatch = st.phase === 'all' || st.phase === now.phase;
      const mGrid = G.m.map((s, i) => cell(s, M[i], i, curPhaseMatch && i === now.month - 1, 'm')).join('');
      const qGrid = G.q.map((s, i) => cell(s, 'Q' + (i + 1), i, curPhaseMatch && i === Math.floor((now.month - 1) / 3), 'q')).join('');
      const ranked = G.m.map((s, i) => ({s, i})).filter(x => x.s && x.s.n >= 2);
      const longs = [...ranked].sort((a, b) => score(b.s) - score(a.s)).slice(0, 3);
      const shorts = [...ranked].sort((a, b) => score(a.s) - score(b.s)).slice(0, 3);
      const li = x => `<li><b>${MONL[x.i]}</b><span>${pct(x.s.med)} median · ${x.s.med >= 0 ? 'up' : 'down'} ${x.s.med >= 0 ? x.s.up : x.s.n - x.s.up} of ${x.s.n}</span></li>`;
      const tabs = ['all', ...D.phases.map(p => p.key)].map(k => `<button type="button" aria-pressed="${k === st.phase}" data-ph="${k}">${esc(phaseName(k))}${k === now.phase ? ' <small>now</small>' : ''}</button>`).join('');
      const desc = st.phase === 'all' ? `Every year since ${st.base === 'since2015' ? 2015 : 2011}.` : esc(D.phases.find(p => p.key === st.phase).desc) + '.';
      const table = full ? `<details class="ss-yrs"><summary>Every ${st.phase === 'all' ? 'year' : esc(phaseName(st.phase).toLowerCase())}, month by month</summary><div class="tscroll"><table><thead><tr><th>Year</th>${M.map(m => `<th>${m}</th>`).join('')}<th>Year</th></tr></thead><tbody>${[...st.years].reverse().map(y => { const r = D.years[y]; const yr = r.m.reduce((a, v) => v == null ? a : a * (1 + v / 100), 1); return `<tr><td>${y}</td>${r.m.map(v => `<td style="background:${heat(v)}">${v == null ? '' : pct(v, 0)}</td>`).join('')}<td><b>${pct((yr - 1) * 100, 0)}</b></td></tr>`; }).join('')}</tbody></table></div></details>` : '';
      el.innerHTML = `
        <div class="ss-head"><div class="ss-tabs" role="group" aria-label="Year of the halving cycle">${tabs}</div>
          <div class="ss-base" role="group" aria-label="Years included"><button type="button" aria-pressed="${st.base === 'since2015'}" data-b="since2015">Since 2015</button><button type="button" aria-pressed="${st.base === 'since2011'}" data-b="since2011">Since 2011</button></div></div>
        <p class="ss-desc">${desc} ${st.base === 'since2011' ? 'Includes 2011–2014, when bitcoin was tiny and moves of several hundred percent were common, so medians run hot.' : ''}</p>
        ${st.unit === 'q' ? `<div class="ss-grid ss-q">${qGrid}</div><h3 class="ss-sub">By month</h3><div class="ss-grid">${mGrid}</div>` : `<div class="ss-grid">${mGrid}</div><h3 class="ss-sub">By quarter</h3><div class="ss-grid ss-q">${qGrid}</div>`}
        ${full ? `<div class="ss-lists"><div class="ss-l ss-ll"><h3>Strongest months for longs</h3><ol>${longs.map(li).join('')}</ol></div><div class="ss-l ss-ls"><h3>Strongest months for shorts</h3><ol>${shorts.map(li).join('')}</ol></div></div>` : ''}
        <p class="ss-key"><b>Long window</b>: up in at least three of every four years, with a median gain of 5% or more. <b>Short window</b>: down in at least three of every four, with a median loss of 5% or more. Bars under each month show every year in the set.</p>
        ${table}`;
    }
    el.addEventListener('click', e => {
      const p = e.target.closest('[data-ph]'), b = e.target.closest('[data-b]');
      if (p){ st.phase = p.dataset.ph; draw(); } else if (b){ st.base = b.dataset.b; draw(); }
    });
    draw();

    // the "right now" banner sits just above, if the page has a slot for it
    const nb = el.parentElement.querySelector('[data-seasonality-now]');
    if (nb){
      const S = D.stats.since2015, here = S[now.phase].m[now.month - 1], all = S.all.m[now.month - 1];
      const nextRows = now.next.map(n => { const s = S[n.phase].m[n.m - 1]; return `<li><b>${MONL[n.m - 1]} ${n.y}</b><span>${s ? `${pct(s.med)} median · ${s.up * 2 >= s.n ? 'up ' + s.up : 'down ' + (s.n - s.up)} of ${s.n}` : 'No history'}${s && s.tag ? ` · <em class="ss-${s.tag}">${TAG[s.tag]}</em>` : ''}</span></li>`; }).join('');
      const nPhase = now.next[0].phase;
      nb.innerHTML = `<div class="ss-nowbox">
        <div><p class="ss-k">Right now</p><h3>${MONL[now.month - 1]} ${now.year}: a ${esc(phaseName(now.phase).toLowerCase())}</h3>
          <p>${now.mtd != null ? `Bitcoin is ${pct(now.mtd, 1)} so far this month. ` : ''}${here ? `In past ${esc(plural(now.phase))} since 2015, ${MONL[now.month - 1]} was ${ud(here)}, median ${pct(here.med, 1)}.` : ''} ${all ? `Across all years since 2015: ${ud(all)}, median ${pct(all.med, 1)}.` : ''}</p></div>
        <div><p class="ss-k">Next three months${nPhase !== now.phase ? ` · ${esc(phaseName(nPhase).toLowerCase())}` : ''}</p><ol class="ss-next">${nextRows}</ol></div></div>`;
    }
  }
})();
