// Site-wide: header search (Ctrl/Cmd+K or "/") and the footer data-freshness line.
// Boxes that scroll sideways can be reached and scrolled from the keyboard.
{ const go = () => document.querySelectorAll('pre, .scroll, .tscroll, .t2-wrap, .wl-tw, .nf-tw').forEach(e => { const on = e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1; if (on && !e.hasAttribute('tabindex')) e.tabIndex = 0; });
  addEventListener('load', () => { go(); setTimeout(go, 1500); }); addEventListener('keydown', e => { if (e.key === 'Tab') go(); }, true); addEventListener('resize', go); }
{ const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear(); }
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
    box.innerHTML = `<div class="srch-bg" data-close></div><div class="srch-panel" role="dialog" aria-modal="true" aria-label="Search Keys and Bones">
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
  if (!IDX) fetch('/data/search.json').then(r => r.json()).then(j => { IDX = j.items.map(x => ({...x, _t: norm(x.t), _h: norm(x.t + ' ' + (x.s || '') + ' ' + (x.d || '') + ' ' + (x.k || '') + ' ' + (x.a || '').replace(/\|/g, ' ')), _a: (x.a || '').split('|').map(norm)})); run(inp.value); }).catch(() => { box.querySelector('.srch-list').innerHTML = '<li class="srch-empty">Search is unavailable right now.</li>'; });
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
    const all = words.join(' '); if (x._t === all) sc += 10; else if (words.length > 1 && x._t.includes(all)) sc += 5; if (x._a.includes(all)) sc += 20; if (x.k === 'Tool' || x.k === 'Page') sc += 1;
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
  const INTRA = [['1h', '1H', 1 / 24], ['1d', '24H', 1], ['7d', '7D', 7]];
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
    if (span <= .1){ for (let t = Math.ceil(t0 / 9e5) * 9e5; t <= t1; t += 9e5) out.push([t, new Date(t).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})]); return out; }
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
    if (key === '1h') return 'the last hour';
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

/* ---------- Motion: block field and magnetic buttons (homepage), scroll reveal, cursor glow, tilt cards,
   count-up numbers and chart draw-in. Off for reduced motion; mouse-only effects are off on touch screens. ---------- */
(function(){
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const start = () => {
    const vh = innerHeight;
    // 1. Scroll reveal: blocks below the fold ease in the first time they come into view, siblings one after another.
    const RV = 'main h2, .cread, .prose > h2, .prose > h3, .hm-head, .hm-grid > a, .hm-chg-row > a, .hm-pick, .hm-pp:not([hidden]), .rh-c, .th-c, .rs-k > div, .rs-chart, .rg-card, .rg-panel, .mn-panel, .or-card, .ex-box, .bld, table.tbl, .cbox, .ch-card, .tool-card, .wk-card, .callout, .gu h2, .gu-b > div, .gu-k > div, .ctr-c > div > div, .ctr-s, .or-tr, .al h2, .al-now, .al-get';
    const seen = new Set(), io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('mo-in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'});
    const reveal = el => { if (seen.has(el) || el.closest('header, footer, nav, .mn-p, .bwc-tip, [hidden]') || (el.parentElement && el.parentElement.closest('.mo-rv'))) return; seen.add(el);
      if (el.getBoundingClientRect().top < vh * .92) return;               // already on screen: never hide it
      const sib = [...el.parentElement.children].filter(x => seen.has(x)), k = Math.min(5, sib.indexOf(el) % 6);
      el.style.transitionDelay = (k * 70) + 'ms'; el.classList.add('mo-rv'); io.observe(el);
      el.addEventListener('transitionend', () => { el.style.transitionDelay = ''; }, {once: true}); };
    document.querySelectorAll(RV).forEach(reveal);

    // 2. Count-up: numbers in reading cards tick up to their value when first seen (waits for numbers filled in by script).
    const CT = '.stats b, .hm-r > b, .hm-c > b, .rs-k > div > b, .rh-kpis b, .mn-kpis b, .or-big, .kp b, .gu-v b, .gu-k b, .gu-x strong, .ctr-r b';
    const NUM = /-?\d[\d,]*\.?\d*/;
    const count = el => { const txt = el.textContent, m = NUM.exec(txt); if (!m || el.dataset.moC) return; el.dataset.moC = 1;
      const raw = m[0], end = parseFloat(raw.replace(/,/g, '')), dec = (raw.split('.')[1] || '').length, comma = raw.includes(','), pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length);
      if (!isFinite(end) || end === 0) return;
      const fmt = v => pre + (comma ? v.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec}) : v.toFixed(dec)) + post;
      const t0 = performance.now(), D = 1200; el.style.fontVariantNumeric = 'tabular-nums';
      let wrote = txt;   // if another script changes the number mid-count (live prices), stop and leave its value
      (function tick(t){ if (el.textContent !== wrote) return; const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3);
        el.textContent = wrote = p < 1 ? fmt(end * e) : txt; if (p < 1) requestAnimationFrame(tick); })(t0); };
    const cio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const el = e.target;
      if (NUM.test(el.textContent)){ cio.unobserve(el); count(el); }
      else { const mo = new MutationObserver(() => { if (NUM.test(el.textContent)){ mo.disconnect(); cio.unobserve(el); if (el.getBoundingClientRect().top < innerHeight) count(el); } }); mo.observe(el, {childList: true, characterData: true, subtree: true}); } }), {threshold: .6});
    const watchCounts = root => root.querySelectorAll(CT).forEach(el => { if (!el.dataset.moW && !el.closest('.tk, header')){ el.dataset.moW = 1; cio.observe(el); } });
    watchCounts(document);

    // 3. Chart draw-in: each chart sweeps in from the left the first time it scrolls into view.
    const dio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const p = e.target.querySelector(':scope > .mo-draw, .bwc-plot.mo-draw, .hc-plot.mo-draw'); if (p) p.classList.add('mo-in'); dio.unobserve(e.target); }), {threshold: .3});
    const drawIn = el => { const box = el.parentElement; if (!box || box.dataset.moD) return; box.dataset.moD = 1; el.classList.add('mo-draw'); dio.observe(box); el.addEventListener('transitionend', () => el.classList.remove('mo-draw', 'mo-in'), {once: true}); };
    document.querySelectorAll('.bwc-plot, .hc-plot, .gu-g > svg').forEach(drawIn);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return;
      if (n.matches('.bwc-plot')) drawIn(n); else n.querySelectorAll && n.querySelectorAll('.bwc-plot').forEach(drawIn);
      if (n.querySelectorAll){ watchCounts(n.parentElement || n); n.querySelectorAll(RV).forEach(reveal); } }))).observe(document.body, {childList: true, subtree: true});

    if (!fine) return;
    // 4. Cursor glow on hub, reading and path cards, and in the dropdown menus.
    const GL = '.cread, .th-c, .rh-c, .hm-r, .hm-c, .hm-ppg > a, .rg-card, .rs-k > div, .ex-box, .gu-b > div, .mn-p .mn-g a';
    const groups = new Set();
    document.querySelectorAll(GL).forEach(el => { el.classList.add('mo-glow'); if (!el.closest('.mn-p')) el.classList.add('mo-edge'); groups.add(el.parentElement); });
    let raf = 0, last;
    document.addEventListener('pointermove', e => { last = e; if (raf) return; raf = requestAnimationFrame(() => { raf = 0;
      const g = last.target.closest && [...groups].find(p => p.contains(last.target));
      groups.forEach(p => p.querySelectorAll(':scope > .mo-glow, :scope .mo-glow').forEach(c => {
        if (p !== g){ if (c.style.getPropertyValue('--mo') !== '0') c.style.setProperty('--mo', 0); return; }
        const r = c.getBoundingClientRect(); c.style.setProperty('--mx', last.clientX - r.left + 'px'); c.style.setProperty('--my', last.clientY - r.top + 'px'); c.style.setProperty('--mo', 1); })); }); }, {passive: true});

    // 5. Tilt: the homepage "pick your path" cards lean toward the cursor.
    document.querySelectorAll('.hm-pick > button').forEach(c => { c.classList.add('mo-tilt'); c.parentElement.classList.add('mo-tiltp');
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg) translateY(-2px)`; c.classList.add('mo-on'); });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; c.classList.remove('mo-on'); }); });

    // 6. Homepage: magnetic buttons and the animated block field behind the headline.
    document.querySelectorAll('.hero .cta, .hero .hm-ghost').forEach(b => { b.classList.add('mo-mag');
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * .22).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * .3).toFixed(1)}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; }); });
  };
  // Block field: drifts on every screen size (no mouse needed), reacts to the cursor where there is one.
  const field = () => {
    const hero = document.querySelector('.hero#top'); if (!hero || !hero.querySelector('.hm-lead') || matchMedia('(max-width: 760px)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'mo-field'; cv.setAttribute('aria-hidden', 'true'); hero.classList.add('mo-hasfield'); hero.prepend(cv);
    const cx = cv.getContext('2d'); let W, H, B = [], mx = -1e4, my = -1e4, tx = 0, ty = 0, vis = true, raf = 0;
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = hero.clientWidth; H = hero.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
      B = Array.from({length: Math.round(W * H / 19000)}, () => { const z = Math.random(); return {x: Math.random() * W, y: Math.random() * H, z, s: 7 + z * 18, vx: (Math.random() - .5) * .1, vy: -.04 - z * .15, ox: 0, oy: 0, hot: Math.random() < .12}; }).sort((a, b) => a.z - b.z); };
    const face = (pts, c) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) cx.lineTo(pts[i], pts[i + 1]); cx.closePath(); cx.fill(); };
    const fineP = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const frame = () => { raf = 0; cx.clearRect(0, 0, W, H);
      const px = mx > -1e3 ? mx / W - .5 : 0, py = my > -1e3 ? my / H - .5 : 0; tx += (px - tx) * .05; ty += (py - ty) * .05;
      for (const b of B){ b.x += b.vx; b.y += b.vy; if (b.y < -40){ b.y = H + 40; b.x = Math.random() * W; } if (b.x < -40) b.x = W + 40; if (b.x > W + 40) b.x = -40;
        const dx = b.x - mx, dy = b.y - my, d = Math.hypot(dx, dy) || 1, push = fineP && d < 130 ? (1 - d / 130) * 36 * (.4 + b.z) : 0;
        b.ox += (dx / d * push - b.ox) * .12; b.oy += (dy / d * push - b.oy) * .12;
        const x = b.x + b.ox - tx * 50 * b.z, y = b.y + b.oy - ty * 34 * b.z, s = b.s, h = s * .98;
        // fade out behind the headline (left) so the text stays easy to read
        cx.globalAlpha = (.06 + b.z * .3) * Math.min(1, Math.max(.25, (x / W - .2) * 2.2)) * (b.hot ? 1.25 : 1);
        face([x, y - s, x + h, y - s * .5, x, y, x - h, y - s * .5], b.hot ? '#ffb347' : '#f7931a');
        face([x - h, y - s * .5, x, y, x, y + s, x - h, y + s * .5], b.hot ? '#e2741a' : '#b85f0a');
        face([x + h, y - s * .5, x, y, x, y + s, x + h, y + s * .5], b.hot ? '#c25a10' : '#7a3e06'); }
      cx.globalAlpha = 1; if (vis && !document.hidden) raf = requestAnimationFrame(frame); };
    size(); frame();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); if (!raf) frame(); }, 150); });
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, {passive: true});
    hero.addEventListener('pointerleave', () => { mx = my = -1e4; });
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf) frame(); }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && vis && !raf) frame(); });
  };
  const go = () => { try { field(); start(); } catch(e){ console.error(e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

/* ---------- Motion, part 2: rolling price (BWRoll), new-block moment, chart previews on hover,
   reading progress bar and shimmer placeholders. Reduced motion: the price and block still update,
   just without movement; previews and placeholders stay (they aren't motion). ---------- */
(function(){
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Rolling price: each digit rolls to its new value; the number flashes green or red when it moves.
  window.BWRoll = function(el, text){
    if (!el) return;
    if (still || !/\d/.test(text)){ if (el.textContent !== text) el.textContent = text; return; }
    const num = s => parseFloat(String(s).replace(/[^\d.]/g, '')) || 0;
    const prev = el.dataset.roll, before = prev != null ? num(prev) : null;
    if (prev === text) return;
    el.dataset.roll = text; el.setAttribute('aria-label', text);
    let cols = el.querySelectorAll(':scope > .ro-d, :scope > .ro-c');
    if (prev == null || prev.length !== text.length || cols.length !== text.length){
      el.innerHTML = [...text].map(c => /\d/.test(c) ? `<span class="ro-d" aria-hidden="true"><span>${'0123456789'.split('').map(d => `<span>${d}</span>`).join('')}</span></span>` : `<span class="ro-c" aria-hidden="true">${c}</span>`).join('');
      cols = el.querySelectorAll(':scope > .ro-d, :scope > .ro-c');
      if (prev == null) el.classList.add('ro-now');
    }
    [...text].forEach((c, k) => { const d = cols[k]; if (d && d.classList.contains('ro-d')) d.firstElementChild.style.transform = `translateY(${-1.2 * c}em)`; else if (d) d.textContent = c; });
    if (prev == null) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('ro-now')));
    if (before != null){ const v = num(text); if (v !== before){ el.classList.remove('ro-up', 'ro-dn'); void el.offsetWidth; el.classList.add(v > before ? 'ro-up' : 'ro-dn'); } }
  };

  const ready = f => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f) : f();
  ready(() => {
    // New-block moment: a cube spins into the ticker's block item and a short note slides in.
    const hEl = document.getElementById('tHeight');
    if (hEl){
      const item = hEl.closest('.tk'); let cube;
      if (item && !item.querySelector('.nb-cube')){ cube = document.createElement('i'); cube.className = 'nb-cube'; cube.setAttribute('aria-hidden', 'true'); cube.innerHTML = '<i></i><i></i><i></i>'; item.insertBefore(cube, item.firstChild); }
      let last = (window.BWLive && BWLive.height) || null, toast, tt;
      window.addEventListener('bw:block', e => {
        const h = e.detail && e.detail.height; if (!h) return;
        if (last != null && h > last){
          if (cube && !still){ cube.classList.remove('nb-go'); void cube.offsetWidth; cube.classList.add('nb-go'); }
          if (!toast){ toast = document.createElement('div'); toast.className = 'nb-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
          toast.innerHTML = `<i class="nb-cube nb-go"><i></i><i></i><i></i></i>Block <b>${h.toLocaleString('en-US')}</b> mined`;
          toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 4200);
        }
        last = Math.max(last || 0, h);
      });
    }

    // Reading progress bar on long articles.
    const prose = [...document.querySelectorAll('.prose, article')], chars = prose.reduce((s, p) => s + p.textContent.length, 0);
    if (chars > 6000 && !document.body.classList.contains('charts')){
      const bar = document.createElement('div'); bar.className = 'rd-bar'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
      let q = 0; const set = () => { q = 0; const h = document.documentElement, p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); bar.style.transform = `scaleX(${Math.min(1, p)})`; };
      addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(set); }, {passive: true}); set();
    }

    // Shimmer placeholders in place of "Loading…" text, until the page's own script fills the spot.
    const shimmer = root => root.querySelectorAll('p, td, div, span, li').forEach(el => {
      if (el.children.length || el.dataset.sk || el.closest('.tk, header, script, .sk-on')) return;  // .sk-on: never shimmer a placeholder's own label, or it nests forever and freezes the page
      if (!/^\s*(Loading|Connecting)[^.]*…\s*$/.test(el.textContent)) return;
      el.dataset.sk = 1; el.setAttribute('aria-busy', 'true');
      const label = el.textContent.trim(), wide = el.tagName === 'TD' || (el.parentElement && el.parentElement.clientWidth > 360);
      el.innerHTML = `<span class="sk-vh">${label}</span><span class="sk-l" style="width:${wide ? 62 : 70}%"></span><span class="sk-l" style="width:${wide ? 88 : 90}%"></span><span class="sk-l" style="width:${wide ? 45 : 55}%"></span>`;
      el.classList.add('sk-on');
    });
    shimmer(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.querySelectorAll) shimmer(n.parentElement || n); }))).observe(document.body, {childList: true, subtree: true});

    // Chart previews: hovering or focusing any link to a chart page shows a small sparkline and today's value.
    if (!fine) return;
    let P = null, loading = null, tip = null, cur = null, timer = 0;
    const load = () => loading || (loading = fetch('/data/chart-previews.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(j => (P = j)));
    const idOf = a => { const m = /(?:^|\/)charts\/([a-z0-9-]+)\/?(?:[#?].*)?$/.exec(a.getAttribute('href') || ''); return m && m[1]; };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const svg = p => { const v = p.v, n = v.length, ys = v.filter(x => x != null); if (ys.length < 3) return '';
      const tf = y => p.log ? Math.log10(Math.max(y, 1e-12)) : y, lo = Math.min(...ys.map(tf)), hi = Math.max(...ys.map(tf));
      const X = i => i / (n - 1) * 256, Y = y => 98 - (tf(y) - lo) / ((hi - lo) || 1) * 90;
      let d = '', k = 0; v.forEach((y, i) => { if (y == null) return; d += (k++ ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1); });
      let li = n - 1; while (li > 0 && v[li] == null) li--;
      return `<svg viewBox="0 0 256 104" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${X(li).toFixed(1)} 104L${X(v.findIndex(x => x != null)).toFixed(1)} 104Z" fill="rgba(247,147,26,.16)"/><path d="${d}" fill="none" stroke="#f7931a" stroke-width="1.6" vector-effect="non-scaling-stroke"/><circle cx="${X(li).toFixed(1)}" cy="${Y(v[li]).toFixed(1)}" r="3" fill="#fff"/></svg>`; };
    const place = (x, y) => { if (!tip) return; const w = 290, h = tip.offsetHeight || 190; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 16)) + 'px'; tip.style.top = (y + h + 24 > innerHeight ? Math.max(8, y - h - 12) : y + 20) + 'px'; };
    const show = (a, x, y) => { const id = idOf(a); if (!id) return; cur = a;
      load().then(() => { if (cur !== a) return; const p = P && P[id]; if (!p) return;
        if (!tip){ tip = document.createElement('div'); tip.className = 'cp-tip'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip); }
        tip.innerHTML = `<b>${esc(p.title)}</b><small>${esc(p.name)}${p.log ? ' · log scale' : ''}</small>${svg(p)}<div class="cp-now">Latest <b>${esc(p.t)}</b></div>`;
        place(x, y); tip.classList.add('on'); }); };
    const hide = () => { cur = null; clearTimeout(timer); if (tip) tip.classList.remove('on'); };
    document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const a = e.target.closest && e.target.closest('a[href*="charts/"]'); if (!a || a === cur || !idOf(a) || a.closest('.cp-skip')) return;
      clearTimeout(timer); const x = e.clientX, y = e.clientY; load(); timer = setTimeout(() => show(a, x, y), 220); });
    document.addEventListener('pointermove', e => { if (cur && tip && tip.classList.contains('on')) place(e.clientX, e.clientY); }, {passive: true});
    document.addEventListener('pointerout', e => { const a = e.target.closest && e.target.closest('a[href*="charts/"]'); if (a && (!e.relatedTarget || !a.contains(e.relatedTarget))) hide(); });
    document.addEventListener('focusin', e => { const a = e.target.closest && e.target.closest('a[href*="charts/"]'); if (a && idOf(a) && e.target.matches(':focus-visible')){ const r = a.getBoundingClientRect(); show(a, r.left, r.bottom - 14); } });
    document.addEventListener('focusout', hide); addEventListener('scroll', hide, {passive: true});
  });
})();

/* Compact gauge dials (.mo-dial, homepage Cycle Gauge card): the needle sweeps up from 0 and the zone glows on first view. */
(function(){
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const go = () => document.querySelectorAll('.mo-dial').forEach(svg => {
    const n = svg.querySelector('.hd-ndl'), z = svg.querySelector('.hd-glow'); if (!n) return;
    {
      n.style.transition = 'none'; n.style.transform = 'rotate(0deg)'; if (z) { z.style.transition = 'none'; z.style.opacity = 0; }
      new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect();
        requestAnimationFrame(() => requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = `rotate(${svg.dataset.deg}deg)`; if (z){ z.style.transition = ''; z.style.opacity = 1; } })); }, {threshold: .6}).observe(svg);
    }
  });
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();

// ---- the move from blockworx.org (shows until March 1, 2027; delete this block after that) ----
// Saved data lives in the browser under the old address. The button opens the old address in a small window, which
// hands the bw- entries back with postMessage (cloudflare/old-domain-worker.js). Nothing passes through a server.
(function(){
  const OLD = 'https://blockworx.org', DONE = 'bw-moved', bar = document.querySelector('.topbar');
  const ls = f => { try { return f(localStorage); } catch(e){ return null; } };
  if (!bar || window.top !== window || Date.now() > Date.UTC(2027, 2, 1) || ls(s => s.getItem(DONE))) return;
  const el = document.createElement('div'); el.className = 'mvd'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'New name');
  el.innerHTML = '<p><b>Blockworx is now Keys and Bones.</b> Same site, new name.</p><button type="button" class="mvd-b">Bring my saved data</button><button type="button" class="mvd-x" aria-label="Close">&times;</button>';
  const msg = t => { el.querySelector('p').textContent = t; }, done = () => ls(s => s.setItem(DONE, '1'));
  el.querySelector('.mvd-x').onclick = () => { done(); el.remove(); };
  el.querySelector('.mvd-b').onclick = () => { if (!window.open(OLD + '/carry', 'bwcarry', 'width=460,height=340')) msg('Your browser blocked the window. Allow pop-ups for this site and try again.'); };
  addEventListener('message', e => {
    if (e.origin !== OLD || !e.data || e.data.t !== 'bw-carry' || typeof e.data.d !== 'object') return;
    const rows = Object.entries(e.data.d || {}).filter(([k, v]) => k.startsWith('bw-') && k !== DONE && typeof v === 'string');
    rows.forEach(([k, v]) => ls(s => s.setItem(k, v)));
    if (!rows.length) return msg('Nothing was saved on the old site in this browser.');
    done(); msg('Your saved data is here. Reloading…'); setTimeout(() => location.reload(), 900);
  });
  bar.before(el);
})();
