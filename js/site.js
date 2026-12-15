// Site-wide: header search (Ctrl/Cmd+K or "/") and the footer data-freshness line.
(function(){
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = t => String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ');

// ---- data freshness ----
const ff = document.getElementById('ftFresh');
if (ff) fetch('/data/health.json?d=' + new Date().toISOString().slice(0, 13)).then(r => r.ok ? r.json() : null).then(h => {
  if (!h) return;
  const t = Date.parse(h.checked_at || h.checked + 'T00:30:00Z'), hrs = Math.max(0, Math.round((Date.now() - t) / 36e5));
  const ago = hrs < 1 ? 'less than an hour ago' : hrs < 48 ? hrs + (hrs === 1 ? ' hour ago' : ' hours ago') : Math.round(hrs / 24) + ' days ago';
  const n = (h.feeds || []).length, bad = (h.stale || []).length;
  ff.classList.add(bad ? 'warn' : 'good');
  ff.innerHTML = `<i></i>${bad ? `${bad} of ${n} data feeds behind` : `All ${n} data feeds current`} · checked ${ago}`;
}).catch(() => {});

// ---- search ----
let IDX = null, box = null, sel = 0, hits = [];
const KIND = {Chart: '#f7931a', Tool: '#3ddc84', Guide: '#8fa8ff', Page: '#b18cff', Glossary: '#ffd84d', Section: '#4dd0c8'};
function open(){
  if (!box){
    box = document.createElement('div'); box.className = 'srch'; box.hidden = true;
    box.innerHTML = `<div class="srch-bg" data-close></div><div class="srch-panel" role="dialog" aria-modal="true" aria-label="Search Blockworx">
      <div class="srch-in"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input type="search" placeholder="Search charts, tools, guides and terms" aria-label="Search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="srchList"><button type="button" data-close aria-label="Close search">Esc</button></div>
      <ul class="srch-list" id="srchList" role="listbox"></ul><p class="srch-foot">↑ ↓ to move · Enter to open · Esc to close</p></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
    const inp = box.querySelector('input');
    inp.addEventListener('input', () => run(inp.value));
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(hits.length, 1); paint(); }
      if (e.key === 'Enter' && hits[sel]){ location.href = hits[sel].u; }
      if (e.key === 'Escape') close();
    });
  }
  box.hidden = false; document.documentElement.classList.add('srch-open');
  const inp = box.querySelector('input'); inp.focus(); inp.select();
  if (!IDX) fetch('/data/search.json').then(r => r.json()).then(j => { IDX = j.items.map(x => ({...x, _t: norm(x.t), _h: norm(x.t + ' ' + (x.s || '') + ' ' + (x.d || '') + ' ' + (x.k || ''))})); run(inp.value); }).catch(() => { box.querySelector('.srch-list').innerHTML = '<li class="srch-empty">Search is unavailable right now.</li>'; });
  else run(inp.value);
}
function close(){ if (box){ box.hidden = true; document.documentElement.classList.remove('srch-open'); } }
function run(q){
  if (!IDX) { box.querySelector('.srch-list').innerHTML = '<li class="srch-empty">Loading…</li>'; return; }
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length){ hits = IDX.filter(x => x.feat).slice(0, 10); sel = 0; return paint('Popular'); }
  hits = IDX.map(x => {
    if (!words.every(w => x._h.includes(w))) return null;
    let sc = 0; words.forEach(w => { if (x._t.startsWith(w)) sc += 6; else if ((' ' + x._t).includes(' ' + w)) sc += 4; else if (x._t.includes(w)) sc += 2; });
    if (x._t === words.join(' ')) sc += 10; if (x.k === 'Tool' || x.k === 'Page') sc += 1;
    return [sc, x];
  }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 12).map(a => a[1]);
  sel = 0; paint();
}
function paint(label){
  const ul = box.querySelector('.srch-list');
  if (!hits.length){ ul.innerHTML = '<li class="srch-empty">No matches. Try a shorter word, like “MA”, “TSP” or “fees”.</li>'; return; }
  ul.innerHTML = (label ? `<li class="srch-lab">${label}</li>` : '') + hits.map((x, i) => `<li role="option" aria-selected="${i === sel}"><a href="${x.u}"><em style="--c:${KIND[x.k] || '#f7931a'}">${x.k}</em><b>${esc(x.t)}</b><span>${esc(x.d || x.s || '')}</span></a></li>`).join('');
  const on = ul.querySelector('[aria-selected="true"]'); if (on) on.scrollIntoView({block: 'nearest'});
}
document.addEventListener('click', e => { if (e.target.closest('[data-search]')){ e.preventDefault(); open(); } });
document.addEventListener('keydown', e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)){ e.preventDefault(); open(); }
  else if (e.key === '/' && !typing && !document.body.classList.contains('cindex')){ e.preventDefault(); open(); }
  else if (e.key === 'Escape' && box && !box.hidden) close();
});
})();

// ---- six-section menu: dropdowns on desktop, one panel on phones ----
(function(){
  const nav = document.querySelector('nav.mn'); if (!nav) return;
  const btns = [...nav.querySelectorAll('.mn-b')], burger = nav.querySelector('.mn-burger');
  const wide = () => window.matchMedia('(min-width:1001px)').matches;
  const set = (b, on) => { b.setAttribute('aria-expanded', on ? 'true' : 'false'); document.getElementById(b.getAttribute('aria-controls')).hidden = !on; };
  const closeAll = except => btns.forEach(b => { if (b !== except) set(b, false); });
  btns.forEach(b => {
    b.addEventListener('click', () => { const on = b.getAttribute('aria-expanded') !== 'true'; if (wide()) closeAll(b); set(b, on); });
    const item = b.parentElement; let t;
    item.addEventListener('mouseenter', () => { if (!wide() || !matchMedia('(hover:hover)').matches) return; clearTimeout(t); t = setTimeout(() => { closeAll(b); set(b, true); }, 120); });
    item.addEventListener('mouseleave', () => { if (!wide() || !matchMedia('(hover:hover)').matches) return; clearTimeout(t); t = setTimeout(() => set(b, false), 220); });
  });
  if (burger) burger.addEventListener('click', () => { const on = !nav.classList.contains('mn-open'); nav.classList.toggle('mn-open', on); burger.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on){ const cur = btns.find(b => b.hasAttribute('data-cur')); if (cur) set(cur, true); } });
  document.addEventListener('click', e => { if (!nav.contains(e.target)){ if (wide()) closeAll(); } });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const o = btns.find(b => b.getAttribute('aria-expanded') === 'true'); closeAll(); if (nav.classList.contains('mn-open')){ nav.classList.remove('mn-open'); burger && burger.setAttribute('aria-expanded', 'false'); burger && burger.focus(); } else if (o) o.focus(); });
  window.addEventListener('resize', () => { if (wide() && nav.classList.contains('mn-open')){ nav.classList.remove('mn-open'); burger && burger.setAttribute('aria-expanded', 'false'); closeAll(); } });
})();

// ---- today's readings: menu numbers, ticker cells, and anything marked data-today ----
window.BWToday = fetch('/data/today.json?d=' + new Date().toISOString().slice(0, 13)).then(r => r.ok ? r.json() : null).catch(() => null);
window.BWToday.then(t => {
  if (!t) return;
  document.querySelectorAll('[data-m]').forEach(el => { const v = (t.menu || {})[el.dataset.m]; if (v) el.textContent = v; });
  const g = document.getElementById('tGauge'); if (g) g.textContent = Math.round(t.gauge) + '/100 · ' + t.temp.toLowerCase();
  const r = document.getElementById('tRegime'); if (r && t.strip) r.textContent = t.strip.regime || '—';
});
