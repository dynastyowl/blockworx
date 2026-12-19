// Depth tabs on research pages: Quick take / Full analysis / Data and method.
// The full page is always in the document; the tabs only choose what shows. Needs site.js (window.BWToday).
(function(){
  const bar = document.querySelector('.lv'); if (!bar) return;
  const key = bar.dataset.depth, tabs = [...bar.querySelectorAll('[role=tab]')];
  const P = {quick: document.getElementById('lv-quick'), full: document.getElementById('lv-full'), data: document.getElementById('lv-data')};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const FILES = {valuation: ['valuation.json', 'options.json'], energy: ['energy-page.json', 'energy.json'], money: ['money.json'], treasuries: ['treasuries.json', 'treasuries-src.json'],
    originals: ['originals-latest.json'], regime: ['regime.json', 'regime-latest.json'], indicators: ['indicator-grades.json'], scorecard: ['calls-graded.json'], etfs: ['etfs.json'],
    seasonality: ['seasonality.json', 'seasonality-weekly.json']};

  // ---- data and method: move the page's own "how it works" section here, then add the files ----
  const box = document.getElementById('dpData');
  let method = P.full.querySelector('#method');
  if (!method){
    const h = [...P.full.querySelectorAll('h2')].find(x => /^(How (it|the|we|this)|What this can)/i.test(x.textContent.trim()));
    if (h){
      method = document.createElement('div'); method.className = 'lv-moved';
      const nodes = [h]; let n = h.nextElementSibling;
      while (n && n.tagName !== 'H2'){ nodes.push(n); n = n.nextElementSibling; }
      h.before(method); nodes.forEach(x => method.appendChild(x));
    }
  } else if (method.tagName === 'SECTION'){ method.classList.add('lv-moved-sec'); }
  const files = (FILES[key] || []).map(f => `<li><a href="/data/${f}" download>${f}</a></li>`).join('');
  box.innerHTML = `<div class="lv-files"><div><h2>The data</h2><p>Everything on this page is built from free public sources and refreshed every day. Download the same files the charts use:</p><ul>${files}</ul></div>
    <div><h2>Sources and freshness</h2><p>Each source, its terms and how often it updates are listed on <a href="/sources.html">Data sources</a>. <a href="/status.html">Data status</a> shows whether every feed is current right now.</p><p class="note">Educational information only, not financial advice.</p></div></div>`;
  if (method){ const w = document.createElement('div'); w.className = 'lv-method'; w.appendChild(method); box.prepend(w); }

  // ---- quick take ----
  const q = document.getElementById('dpQuick');
  const nice = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}); } catch(e){ return d; } };
  const TONE = {cheap: 'Cheap side', rich: 'Expensive side', cold: 'Cold', hot: 'Hot', neutral: 'Today'};
  (window.BWToday || Promise.resolve(null)).then(t => {
    const p = t && t.pages && t.pages[key];
    if (!p || !p.answer){ q.innerHTML = `<p class="lv-more">${esc(document.querySelector('.ghero p:not(.crumb)') ? document.querySelector('.ghero p:not(.crumb)').textContent : '')}</p><button type="button" class="pri" data-go="full">Read the full analysis</button>`; return; }
    q.innerHTML = `<div class="lv-ans lv-${esc(p.tone)}"><span>${esc(TONE[p.tone] || 'Today')} · as of ${esc(nice(t.asof))}</span><p>${esc(p.answer)}</p></div>
      <div class="lv-kpis">${p.metrics.map(m => `<div class="lv-k"><span>${esc(m.l)}</span><b>${esc(m.v)}</b><small class="lv-${esc(m.t)}">${esc(m.s)}</small></div>`).join('')}</div>
      <p class="lv-more">${esc(p.more)}</p>
      <div class="lv-go"><button type="button" class="pri" data-go="full">Read the full analysis</button><button type="button" data-go="data">Data and method</button></div>`;
  });

  // ---- keep the tab bar just under the sticky header ----
  const tb = document.querySelector('.topbar');
  const fit = () => { const h = tb ? tb.offsetHeight : 0; bar.style.setProperty('--lv-top', h + 'px'); document.documentElement.style.scrollPaddingTop = (h + bar.offsetHeight + 12) + 'px'; };
  fit(); window.addEventListener('resize', fit);

  // ---- switching ----
  const store = v => { try { if (v) localStorage.setItem('bw-depth', v); return localStorage.getItem('bw-depth'); } catch(e){ return null; } };
  function show(k, save, focus){
    tabs.forEach(b => { const on = b.dataset.t === k; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    P.quick.hidden = k !== 'quick'; P.data.hidden = k !== 'data';
    P.full.classList.toggle('lv-off', k !== 'full'); P.full.inert = k !== 'full';
    if (P.full.inert) P.full.setAttribute('aria-hidden', 'true'); else P.full.removeAttribute('aria-hidden');
    if (k === 'full') window.dispatchEvent(new Event('resize'));
    if (save) store(k);
    if (focus) tabs.find(b => b.dataset.t === k).focus();
    if (sticky){ sticky.hidden = !phone.matches; sticky.querySelector('button').dataset.go = k === 'quick' ? 'full' : 'quick'; sticky.querySelector('button').innerHTML = k === 'quick' ? 'Read the full analysis &rarr;' : '&uarr; Back to the quick take'; }
  }
  // phones: a button pinned to the bottom of the screen to switch between the quick take and the full analysis
  const phone = window.matchMedia('(max-width: 760px)');
  const sticky = document.createElement('div'); sticky.className = 'lv-sticky'; sticky.hidden = true;
  sticky.innerHTML = '<button type="button" data-go="full"></button>';
  document.body.appendChild(sticky);
  bar.querySelector('.lv-tabs').hidden = false;
  bar.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) show(b.dataset.t, true); });
  bar.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const j = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (j >= 0){ e.preventDefault(); show(tabs[j].dataset.t, true, true); }
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; show(b.dataset.go, true); bar.scrollIntoView({block: 'start', behavior: 'smooth'}); });
  function fromHash(){
    const h = decodeURIComponent(location.hash.slice(1)); if (!h) return null;
    if (/^(quick|full|data)$/.test(h)) return h;
    const el = document.getElementById(h);
    if (el && P.data.contains(el)) return 'data';
    if (el && P.full.contains(el)) return 'full';
    return null;
  }
  // on phones every visit starts with the one-minute answer; desktop remembers the reader's last tab
  const first = fromHash() || (phone.matches ? 'quick' : store()) || 'quick';
  show(first === 'quick' || first === 'full' || first === 'data' ? first : 'quick');
  if (location.hash && fromHash() && !/^#(quick|full|data)$/.test(location.hash)) requestAnimationFrame(() => { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) el.scrollIntoView(); });
  window.addEventListener('hashchange', () => { const k = fromHash(); if (k){ show(k); const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el && !/^(quick|full|data)$/.test(el.id)) el.scrollIntoView(); } });
})();
