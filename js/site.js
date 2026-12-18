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
  const n = (h.feeds || []).length, bad = (h.stale || []).length, minor = (h.minor || []).length;
  ff.classList.add(bad ? 'warn' : minor ? 'minor' : 'good');
  ff.innerHTML = `<i></i>${bad ? `${bad} of ${n} data feeds behind` : minor ? `Main data current · ${minor} minor feed${minor > 1 ? 's' : ''} behind` : `All ${n} data feeds current`} · checked ${ago}`;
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
// any page opens the search with ?q=… (used by search engines' site search box)
try { const q0 = new URLSearchParams(location.search).get('q'); if (q0 && !document.body.classList.contains('cindex')){ open(); const inp = box.querySelector('input'); inp.value = q0; inp.dispatchEvent(new Event('input')); } } catch(e){}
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

// ---- time range picker shared by every dated chart: 1M, 3M, 6M, 1Y, 4Y, All, since a year, since a date ----
window.BWRange = (function(){
  const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const INTRA = [['1d', '24H', 1], ['7d', '7D', 7]];
  const PRESETS = [['1m', '1M', 30.4], ['3m', '3M', 91.3], ['6m', '6M', 182.6], ['1y', '1Y', 365.25], ['4y', '4Y', 1461], ['all', 'All', null]];
  const iso = t => new Date(t).toISOString().slice(0, 10);
  function from(key, first, last){
    if (!key || key === 'all') return first;
    const p = PRESETS.find(x => x[0] === key) || INTRA.find(x => x[0] === key); if (p) return Math.max(first, last - p[2] * DAY);
    if (/^y\d{4}$/.test(key)) return Math.max(first, Date.UTC(+key.slice(1), 0, 1));
    if (/^d\d{4}-\d\d-\d\d$/.test(key)) return Math.min(last - 7 * DAY, Math.max(first, Date.parse(key.slice(1) + 'T00:00:00Z')));
    if (/^\d+y$/.test(key)) return Math.max(first, last - parseInt(key) * 365.25 * DAY);   // older presets like 5y, 8y
    return first;
  }
  // x-axis labels that suit the span: years, months or days
  function ticks(t0, t1, small){
    const span = (t1 - t0) / DAY, out = [], d0 = new Date(t0);
    if (span <= 2){ // hours, in the visitor's own time zone
      const st = (small ? 6 : 3) * 36e5; for (let t = Math.ceil(t0 / st) * st; t <= t1; t += st) out.push([t, new Date(t).toLocaleTimeString('en-US', {hour: 'numeric'})]);
      return out;
    }
    if (span > 1100){ const y0 = d0.getUTCFullYear() + 1, y1 = new Date(t1).getUTCFullYear(), n = y1 - y0 + 1, st = Math.max(1, Math.ceil(n / (small ? 5 : 12))); for (let y = y0; y <= y1; y++) if ((y - y0) % st === 0) out.push([Date.UTC(y, 0, 1), String(y)]); return out; }
    if (span > 75){ const st = span > 700 ? (small ? 6 : 3) : span > 300 ? (small ? 3 : 2) : 1; for (let m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)); m.getTime() <= t1; m.setUTCMonth(m.getUTCMonth() + st)) out.push([m.getTime(), m.getUTCMonth() === 0 ? String(m.getUTCFullYear()) : MON[m.getUTCMonth()]]); return out; }
    const st = span > 40 ? 14 : span > 20 ? 7 : span > 8 ? 2 : 1;
    for (let t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate() + 1); t <= t1; t += st * DAY){ const d = new Date(t); out.push([t, `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`]); }
    return small ? out.filter((_, i) => i % 2 === 0) : out;
  }
  function label(key, t0){
    const p = PRESETS.find(x => x[0] === key);
    if (!key || key === 'all') return 'all history';
    if (key === '1d') return 'the last 24 hours';
    if (key === '7d') return 'the last 7 days';
    if (p) return {'1m': 'the last month', '3m': 'the last 3 months', '6m': 'the last 6 months', '1y': 'the last year', '4y': 'the last 4 years'}[key];
    const d = new Date(t0); return `since ${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  }
  let uid = 0;
  function mount(el, o){
    // o: {first, last (ms), value, onChange(fromMs, key)}
    const id = 'rp' + (++uid), y0 = new Date(o.first).getUTCFullYear(), y1 = new Date(o.last).getUTCFullYear();
    let key = o.value || 'all';
    if (/^\d+y$/.test(key) && !PRESETS.find(x => x[0] === key)) key = '4y';
    const span = (o.last - o.first) / DAY, years = []; for (let y = y1; y >= y0; y--) years.push(y);
    el.classList.add('rp'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Time range');
    el.innerHTML = `<div class="rp-seg">${(o.intraday ? INTRA : []).map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}${PRESETS.filter(p => !p[2] || p[2] < span * 0.95).map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}</div>
      <label class="rp-y"><span class="sr-only">Since year</span><select><option value="">Since year</option>${years.map(y => `<option value="y${y}">Since ${y}</option>`).join('')}</select></label>
      <label class="rp-d"><span>Since</span><input type="date" min="${iso(o.first)}" max="${iso(o.last - 7 * DAY)}" aria-label="Since date"></label>`;
    const sel = el.querySelector('select'), inp = el.querySelector('input');
    function paint(){
      el.querySelectorAll('.rp-seg button').forEach(b => { const on = b.dataset.k === key; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      sel.value = /^y/.test(key) ? key : ''; sel.parentElement.classList.toggle('on', /^y/.test(key));
      if (/^d/.test(key)) inp.value = key.slice(1); else inp.value = '';
      inp.parentElement.classList.toggle('on', /^d/.test(key));
    }
    function set(k, quiet){ key = k; paint(); if (!quiet) o.onChange(from(key, o.first, o.last), key); }
    el.addEventListener('click', e => { const b = e.target.closest('.rp-seg button'); if (b) set(b.dataset.k); });
    sel.addEventListener('change', () => { if (sel.value) set(sel.value); });
    inp.addEventListener('change', () => { if (inp.value) set('d' + inp.value); });
    paint();
    return {set, get key(){ return key; }, from: () => from(key, o.first, o.last)};
  }
  return {mount, from, ticks, label, PRESETS};
})();

/* Currency for prices: the visitor's choice is kept in this browser. Rates are units per US dollar, from the
   daily data job (data/fx-latest.json for today, data/fx.json for history on chart pages). */
window.BWCcy = (function(){
  const LIST = {USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'C$', CHF: 'CHF ', AUD: 'A$'};
  const KEY = 'bw-ccy';
  let code = 'USD';
  try { const v = localStorage.getItem(KEY); if (v && LIST[v]) code = v; } catch(e){}
  let latest = null;
  const ready = fetch('/data/fx-latest.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : null).then(j => { latest = j; return j; }).catch(() => null);
  const rate = () => code === 'USD' ? 1 : (latest && latest.r && latest.r[code]) || null;
  return {
    LIST, ready,
    get code(){ return rate() ? code : 'USD'; },      // falls back to USD until (or unless) rates load
    get wanted(){ return code; },
    sym(){ return LIST[this.code]; },
    rate,
    set(c){ if (!LIST[c]) return; code = c; try { localStorage.setItem(KEY, c); } catch(e){} window.dispatchEvent(new Event('bw:ccy')); },
    picker(cls){ const s = document.createElement('select'); s.className = cls || ''; s.setAttribute('aria-label', 'Currency');
      s.innerHTML = Object.keys(LIST).map(k => `<option value="${k}"${k === code ? ' selected' : ''}>${k}</option>`).join('');
      s.onchange = () => this.set(s.value); window.addEventListener('bw:ccy', () => { s.value = code; }); return s; },
  };
})();

// research pages: turn the freshness dot amber when the data is more than two days old
(function(){
  var d = document.querySelector('.rp-dot[data-asof]'); if (!d || !d.dataset.asof) return;
  var age = (Date.now() - Date.parse(d.dataset.asof + 'T23:59:59Z')) / 864e5;
  if (age > 2){ d.classList.add('stale'); var t = d.parentNode.querySelector('.rp-txt'); if (t) t.textContent += ' · may be behind; see data status'; }
})();

/* Share a result: BWShare.bar({url, text}) returns a row of buttons (the phone's share sheet where there is one,
   a post on X, and copy link). url defaults to the current address; text is the line that goes with the link. */
window.BWShare = (function(){
  function copy(t){ return navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(); }
  function bar(o){
    o = o || {};
    const el = document.createElement('div'); el.className = 'bwshare';
    const url = () => (typeof o.url === 'function' ? o.url() : o.url) || location.href;
    const text = () => (typeof o.text === 'function' ? o.text() : o.text) || document.title;
    el.innerHTML = `<span class="bwshare-l">${o.label || 'Share this result'}</span>` +
      (navigator.share ? '<button type="button" data-a="native">Share…</button>' : '') +
      '<button type="button" data-a="x">Post on X</button><button type="button" data-a="copy">Copy link</button>';
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const u = url(), t = text();
      if (b.dataset.a === 'native') navigator.share({title: document.title, text: t, url: u}).catch(() => {});
      if (b.dataset.a === 'x') window.open('https://x.com/intent/post?text=' + encodeURIComponent(t) + '&url=' + encodeURIComponent(u), '_blank', 'noopener,width=600,height=520');
      if (b.dataset.a === 'copy') copy(u).then(() => { b.textContent = 'Link copied'; setTimeout(() => { b.textContent = 'Copy link'; }, 1800); }, () => prompt('Copy this link:', u));
    });
    return el;
  }
  return {bar};
})();
