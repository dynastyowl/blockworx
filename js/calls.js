// "Every price call, graded": auto-graded prediction scorecard. Mounts into #callsApp.
(function(){
const root = document.getElementById('callsApp');
if (!root || !window.BW_CALLS) return;
const CALLS = window.BW_CALLS, CATS = window.BW_CALL_CATS;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = iso => { const [y, m, d] = iso.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const money = n => n >= 1e6 ? '$' + (n / 1e6).toLocaleString('en-US', {maximumFractionDigits: 2}) + 'M' : '$' + Math.round(n).toLocaleString('en-US');
const COLORS = {bank: '#8fa8ff', fund: '#3ddc84', exec: '#f7931a', media: '#ff7eb6', analyst: '#5ac8fa'};
const pslug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const initials = s => s.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('') || s[0];
let P = null, T0 = 0, LAST = 0;
let st = {status: 'all', cat: 'all', q: '', sort: 'recent', shown: 18};

// ---------- grading ----------
const idx = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - T0) / 864e5);
const dayOf = i => new Date(T0 + i * 864e5).toISOString().slice(0, 10);
const livePx = () => (window.BWLive && window.BWLive.price) || null;
function grade(c){
  const up = c.dir !== 'below', a = Math.max(0, idx(c.made)), b = Math.min(LAST, idx(c.deadline));
  const start = P.c[Math.min(Math.max(a, 0), LAST)];
  let best = null, bestI = -1, hitI = -1;
  for (let i = a; i <= b; i++){
    const v = up ? (P.h[i] ?? P.c[i]) : (P.l[i] ?? P.c[i]); if (v == null) continue;
    if (best == null || (up ? v > best : v < best)){ best = v; bestI = i; }
    if (hitI < 0 && (up ? v >= c.target : v <= c.target)) hitI = i;
  }
  const today = new Date().toISOString().slice(0, 10), px = livePx();
  if (px && today <= c.deadline && today >= c.made){
    if (best == null || (up ? px > best : px < best)){ best = px; bestI = LAST + 1; }
    if (hitI < 0 && (up ? px >= c.target : px <= c.target)) hitI = LAST + 1;
  }
  const deadlinePassed = c.deadline < dayOf(LAST) || (c.deadline < today && idx(c.deadline) <= LAST);
  const r = hitI >= 0 ? 'hit' : deadlinePassed ? 'miss' : 'open';
  const now = px || P.c[LAST];
  // how far it got: share of the move from the price at the call to the target
  const prog = best == null ? 0 : Math.max(0, Math.min(1, (best - start) / (c.target - start)));
  const reach = best == null ? 0 : up ? best / c.target : c.target / best; // closeness
  const bestDate = bestI > LAST ? 'today' : bestI >= 0 ? nice(dayOf(bestI)) : '';
  let note;
  if (r === 'hit') note = `${up ? 'Hit' : 'Fell to'} ${money(c.target)} on ${hitI > LAST ? 'today' : nice(dayOf(hitI))}${hitI <= LAST ? `, ${Math.round((Date.parse(c.deadline) - Date.parse(dayOf(hitI))) / 864e5)} days before the deadline` : ''}.`;
  else if (r === 'miss') note = up ? `Peaked at ${money(best)} on ${bestDate}, ${Math.round((1 - reach) * 100)}% short of the target.` : `Bottomed at ${money(best)} on ${bestDate}, ${Math.round((best / c.target - 1) * 100)}% above the target.`;
  else { const need = up ? c.target / now - 1 : 1 - c.target / now; const left = Math.ceil((Date.parse(c.deadline) - Date.now()) / 864e5);
    note = `Bitcoin is at ${money(now)}; it needs ${up ? '+' : '−'}${Math.abs(need * 100).toLocaleString('en-US', {maximumFractionDigits: Math.abs(need) < 0.1 ? 1 : 0})}% with ${left > 730 ? Math.round(left / 365) + ' years' : left > 60 ? Math.round(left / 30.4) + ' months' : left + ' days'} left. ${up ? 'Highest' : 'Lowest'} since the call: ${money(best)}.`; }
  return {r, up, start, best, prog, reach, note, now, hitI};
}

// ---------- render ----------
function shell(){
  root.innerHTML = `
  <div class="cl-stats" id="clStats"></div>
  <div class="cl-bar">
    <div class="cl-seg" role="group" aria-label="Result">${[['all', 'All'], ['open', 'Open'], ['hit', 'Hits'], ['miss', 'Misses']].map(([k, t]) => `<button type="button" data-status="${k}">${t}</button>`).join('')}</div>
    <div class="cl-cats" role="group" aria-label="Who made the call"><button type="button" data-cat="all">Everyone</button>${Object.entries(CATS).map(([k, t]) => `<button type="button" data-cat="${k}" style="--c:${COLORS[k]}"><i></i>${esc(t)}</button>`).join('')}</div>
    <div class="cl-tools">
      <input type="search" id="clQ" placeholder="Search a name, like “Saylor” or “JPMorgan”" aria-label="Search calls">
      <select id="clSort" aria-label="Sort calls"><option value="recent">Newest calls</option><option value="deadline">Deadline soonest</option><option value="closest">Closest to target</option><option value="furthest">Biggest misses</option><option value="target">Highest target</option></select>
    </div>
  </div>
  <div class="cl-main">
    <div><div class="cl-list" id="clList"></div><button type="button" class="cl-more" id="clMore" hidden>Show more calls</button><p class="cl-empty" id="clEmpty" hidden>No calls match. Try another filter.</p></div>
    <aside class="cl-side">
      <div class="cl-card"><h3>Scorecards</h3><p class="cl-sub">Graded calls by caller. Hit rate, then average distance to target.</p><div id="clBoard"></div><button type="button" class="cl-link" id="clBoardMore">Show all callers</button><p class="cl-sub" style="margin-top:10px"><a href="/calls/">Every caller’s track record →</a><br><a href="https://github.com/dynastyowl/blockworx/issues/new?template=submit-a-call.yml" rel="noopener">Submit a call we missed →</a></p></div>
      <div class="cl-card"><h3>Open calls</h3><p class="cl-sub">Sorted by how close each one is right now.</p><div id="clOpen"></div></div>
      <div class="cl-card"><h3>How grading works</h3>
        <p>A bullish call is a <b>hit</b> if bitcoin traded at or above the target on any day from the day it was made to the deadline. A bearish call needs bitcoin at or below its target. Otherwise it's a <b>miss</b> once the deadline passes.</p>
        <p class="cl-sub">Every call is graded automatically from daily highs and lows (Bitstamp, then Coinbase) plus the live price. Nothing is graded by hand. Vague calls with no target or deadline are left out.</p>
        <a class="cl-suggest" href="https://github.com/dynastyowl/blockworx/issues/new?title=Price%20call%20to%20track&body=Who%20made%20it%3A%0ATarget%20price%3A%0ADeadline%3A%0ADate%20made%3A%0ASource%20link%3A" rel="noopener">Suggest a call to track →</a></div>
    </aside>
  </div>`;
}
let G = [];
function draw(){
  const q = st.q.toLowerCase().trim();
  let rows = G.filter(x => (st.status === 'all' || x.g.r === st.status) && (st.cat === 'all' || x.c.cat === st.cat) && (!q || (x.c.who + ' ' + x.c.by + ' ' + x.c.claim).toLowerCase().includes(q)));
  const S = {recent: (a, b) => b.c.made.localeCompare(a.c.made), deadline: (a, b) => { const ao = a.g.r === 'open', bo = b.g.r === 'open'; if (ao !== bo) return ao ? -1 : 1; return ao ? a.c.deadline.localeCompare(b.c.deadline) : b.c.deadline.localeCompare(a.c.deadline); },
    closest: (a, b) => b.g.reach - a.g.reach, furthest: (a, b) => (a.g.r === 'miss' ? 0 : 1) - (b.g.r === 'miss' ? 0 : 1) || a.g.reach - b.g.reach, target: (a, b) => b.c.target - a.c.target};
  rows.sort(S[st.sort]);
  root.querySelectorAll('[data-status]').forEach(b => b.classList.toggle('sel', b.dataset.status === st.status));
  root.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('sel', b.dataset.cat === st.cat));
  const lbl = {hit: 'Hit', miss: 'Miss', open: 'Open'};
  root.querySelector('#clList').innerHTML = rows.slice(0, st.shown).map(({c, g}) => {
    const col = COLORS[c.cat], pct = Math.round(g.prog * 100), nowPct = g.r === 'open' ? Math.max(0, Math.min(1, (g.now - g.start) / (c.target - g.start))) : null;
    return `<article class="cl-call ${g.r}">
      <div class="ch"><span class="av" style="--c:${col}">${esc(initials(c.by))}</span><div class="who"><b><a class="cl-prof" href="/calls/${pslug(c.by)}/" title="${esc(c.by)}’s full record">${esc(c.who)}</a></b><small style="color:${col}">${esc(CATS[c.cat])}</small></div><span class="badge ${g.r}">${lbl[g.r]}</span></div>
      <p class="claim">${c.dir === 'below' ? '<em class="bear">Bearish</em>' : ''}${esc(c.claim)}</p>
      <div class="track" title="${pct}% of the way from the price at the call to the target"><i class="fill ${g.r}" style="width:${pct}%"></i>${nowPct != null ? `<i class="now" style="left:${nowPct * 100}%"></i>` : ''}</div>
      <div class="ends"><span>${money(g.start)} at the call</span><span>${pct}% of the way</span><span>Target ${money(c.target)}</span></div>
      <p class="ev">${esc(g.note)}</p>
      <div class="cf"><span>Made ${esc(c.madeLabel || nice(c.made))}</span><span>Deadline ${esc(nice(c.deadline))}</span><a href="${esc(c.src)}" rel="noopener" target="_blank">Source: ${esc(c.srcName)} ↗</a></div>
    </article>`; }).join('');
  root.querySelector('#clMore').hidden = rows.length <= st.shown;
  root.querySelector('#clEmpty').hidden = rows.length > 0;
}
function sidebars(){
  const done = G.filter(x => x.g.r !== 'open'), hits = done.filter(x => x.g.r === 'hit').length;
  const avgReach = done.length ? done.reduce((s, x) => s + Math.min(1, x.g.reach), 0) / done.length : 0;
  root.querySelector('#clStats').innerHTML = [[G.length, 'Calls tracked'], [done.length, 'Graded'], [done.length ? Math.round(hits / done.length * 100) + '%' : '–', 'Hit rate'], [G.length - done.length, 'Still open'], [Math.round(avgReach * 100) + '%', 'Average graded call got this close to its target']]
    .map(([v, l], i) => `<div class="${i === 4 ? 'wide' : ''}"><b>${v}</b><span>${l}</span></div>`).join('');
  const sc = {};
  done.forEach(({c, g}) => { const k = c.by; (sc[k] = sc[k] || {h: 0, t: 0, reach: 0, cat: c.cat}); sc[k].t++; sc[k].reach += Math.min(1, g.reach); if (g.r === 'hit') sc[k].h++; });
  const board = Object.entries(sc).sort((a, b) => b[1].h / b[1].t - a[1].h / a[1].t || b[1].reach / b[1].t - a[1].reach / a[1].t);
  const all = root.querySelector('#clBoard').dataset.all === '1';
  root.querySelector('#clBoard').innerHTML = board.slice(0, all ? 99 : 8).map(([k, v]) => `<button type="button" class="sc" data-q="${esc(k)}" title="Show ${esc(k)}’s calls"><span class="av" style="--c:${COLORS[v.cat]}">${esc(initials(k))}</span><span class="nm">${esc(k)}<small>${v.h} of ${v.t} hit · avg ${Math.round(v.reach / v.t * 100)}% of target</small></span><span class="rate ${v.h ? 'pos' : ''}">${Math.round(v.h / v.t * 100)}%</span></button>`).join('');
  root.querySelector('#clBoardMore').hidden = board.length <= 8;
  root.querySelector('#clBoardMore').textContent = all ? 'Show fewer' : `Show all ${board.length} callers`;
  const open = G.filter(x => x.g.r === 'open').sort((a, b) => (b.g.up ? b.g.now / b.c.target : b.c.target / b.g.now) - (a.g.up ? a.g.now / a.c.target : a.c.target / a.g.now));
  root.querySelector('#clOpen').innerHTML = open.map(({c, g}) => { const close = Math.min(1, g.up ? g.now / c.target : c.target / g.now);
    return `<div class="oc"><div class="oc-h"><b>${esc(c.by)}</b><span>${money(c.target)} by ${esc(nice(c.deadline))}</span></div><div class="oc-bar"><i style="width:${close * 100}%;background:${COLORS[c.cat]}"></i></div><small>${Math.round(close * 100)}% of the way there ${g.up ? '' : '(bearish)'}</small></div>`; }).join('');
}
function regrade(){ G = CALLS.map(c => ({c, g: grade(c)})); sidebars(); draw(); }

// ---------- events ----------
root.addEventListener('click', e => {
  const s = e.target.closest('[data-status]'); if (s){ st.status = s.dataset.status; st.shown = 18; draw(); return; }
  const c = e.target.closest('[data-cat]'); if (c){ st.cat = c.dataset.cat; st.shown = 18; draw(); return; }
  const q = e.target.closest('[data-q]'); if (q){ st.q = q.dataset.q; st.status = 'all'; st.cat = 'all'; root.querySelector('#clQ').value = st.q; draw(); root.querySelector('#clList').scrollIntoView({behavior: 'smooth', block: 'start'}); return; }
  if (e.target.id === 'clMore'){ st.shown += 18; draw(); }
  if (e.target.id === 'clBoardMore'){ const b = root.querySelector('#clBoard'); b.dataset.all = b.dataset.all === '1' ? '' : '1'; sidebars(); }
});
root.addEventListener('input', e => { if (e.target.id === 'clQ'){ st.q = e.target.value; st.shown = 18; draw(); } });
root.addEventListener('change', e => { if (e.target.id === 'clSort'){ st.sort = e.target.value; draw(); } });
let lastLive = 0;
window.addEventListener('bw:price', () => { if (P && Date.now() - lastLive > 30000){ lastLive = Date.now(); regrade(); } });

const whenNear = (el, fn) => { if (!('IntersectionObserver' in window)) return fn(); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); fn(); } }, {rootMargin: '800px'}); io.observe(el); };
const load = () => fetch('data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : null).catch(() => null).then(j => {
  if (!j || !j.c){ root.innerHTML = '<p class="note">Price history is unavailable right now, so calls can’t be graded.</p>'; return; }
  P = j; T0 = Date.parse(j.start + 'T00:00:00Z'); LAST = j.c.length - 1;
  shell(); regrade();
});
whenNear(root, load);
})();
