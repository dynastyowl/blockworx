/* Quantum readiness tracker (quantum.html); all content is in js/quantum-data.js. The address check never leaves the page. */
(function(){
const Q = window.BW_QUANTUM, F = window.BWFeed, $ = i => document.getElementById(i); if (!Q || !$('qsS')) return;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'}), WORD = ['Not started', 'Under way', 'Done'], many = (n, f) => Array.from({length: n}, (_, i) => f(i)).join('');

/* ---------- the bridge ---------- */
const S = Q.steps, done = S.filter(s => s[0] === 2).length, at = Math.max(0, S.findIndex(s => s[0] < 2)), OK = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19 7"/></svg>';
$('qsN').innerHTML = `<b>${done} of ${S.length}</b> steps finished on the way to quantum-safe bitcoin`; $('qsAs').textContent = nice(Q.asof);
$('qsS').innerHTML = S.map(([d, t, n], i) => `<li class="s${d}" style="--k:${i}"><button type="button"><span class="qs-c" aria-hidden="true"><b>${i + 1}</b>${OK}</span><h3>${t}</h3><em>${WORD[d]}</em></button><p>${n}</p></li>`).join('');
const li = [...$('qsS').children], pick = i => { li.forEach((l, k) => { l.classList.toggle('on', k === i); l.firstElementChild.setAttribute('aria-pressed', k === i); }); $('qsD').innerHTML = `<h2>${S[i][1]}</h2><p>${S[i][2]}</p>`; };
li.forEach((l, i) => l.firstElementChild.onclick = () => pick(i)); pick(at);
// the traveler hops over the finished blocks and waits where the work is
const me = $('qsMe'), spot = i => { const l = li[Math.min(i, S.length - 1)]; return {x: l.offsetLeft + l.offsetWidth / 2 - 23, y: S[Math.min(i, S.length - 1)][0] === 1 ? 52 : 0}; }, half = () => li[0].querySelector('.qs-c').offsetHeight / 2;
const pose = (p, r = 0) => `translate(${p.x}px,${p.y ? half() + 10 : 10}px) rotate(${r}deg)`, last = S[at][0] === 1 || at === 0 ? at : at - 1; let hopping = false;
const stay = () => { if (!hopping) me.style.transform = pose(spot(last)); };
async function hop(){ if (calm || innerWidth <= 760 || !me.animate) return stay(); hopping = true; me.style.transform = `translate(-120px,10px)`; let p = {x: -120, y: 0}; for (let i = 0; i <= last; i++){ const q = spot(i), mx = (p.x + q.x) / 2; await me.animate([{transform: pose(p)}, {transform: `translate(${mx}px,-46px) rotate(${i % 2 ? 90 : 90}deg)`, offset: .5, easing: 'ease-in'}, {transform: pose(q, 180)}], {duration: 460, delay: i ? 60 : 350, easing: 'ease-out', fill: 'both'}).finished.catch(() => {}); p = q; } me.getAnimations().forEach(a => a.effect.target === me && a.cancel()); hopping = false; stay(); }

/* ---------- waves under the bridge: two sources and the pointer, drawn as dots ---------- */
{ const cv = $('qsCv'), cx = cv.getContext('2d'), box = cv.parentElement; let W = 0, H = 0, raf = 0, vis = true, lastT = 0, mx = null, mp = 0;
  const size = () => { const d = Math.min(1.5, devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); paint(lastT || 2600); stay(); };
  function paint(t){ cx.clearRect(0, 0, W, H); const small = W < 760, C = small ? 40 : 110, R = 24, hor = H * (small ? .06 : .02), s = t / 1000; mp *= .985;
    for (let r = 0; r < R; r++){ const z = 1 + (R - r) * (4 / R), y0 = hor + (H - hor) * (1 / z - .2) / .7, a = Math.min(1, (r + 3) / 7) * (small ? .5 : .95);
      for (let c = 0; c <= C; c++){ const u = (c / C - .5) * 2.6, x = W / 2 + u * W / z * 1.05; if (x < -4 || x > W + 4) continue; const wx = u * 6, wz = z * 3.2, d1 = Math.hypot(wx + 4, wz - 5), d2 = Math.hypot(wx - 4, wz - 5); let h = Math.sin(d1 * 1.9 - s * 1.7) / (1 + d1 * .12) + Math.sin(d2 * 1.9 - s * 1.7) / (1 + d2 * .12);
        if (mx != null && mp > .02){ const d3 = Math.hypot(wx - mx * 7.8 * z / 2.4, wz - 7); h += Math.sin(d3 * 2.6 - s * 5) / (1 + d3 * .5) * 1.8 * mp; }
        const k = Math.max(0, Math.min(1, (h + .5) / 2)), q = Math.max(1.6, 6 / z); cx.globalAlpha = a * (.1 + k * k * .85); cx.fillStyle = k > .5 ? '#f7931a' : '#7f7f8c'; cx.fillRect(x, y0 - h * 26 / z, q, q); } } cx.globalAlpha = 1; }
  const loop = t => { raf = 0; if (!vis || document.hidden) return; if (t - lastT > 32){ lastT = t; paint(t); } raf = requestAnimationFrame(loop); }, wake = () => { if (!raf && !calm) raf = requestAnimationFrame(loop); };
  box.addEventListener('pointermove', e => { mx = e.clientX / W - .5; mp = 1; }); new ResizeObserver(size).observe(box); size();
  if (window.IntersectionObserver) new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; if (vis) wake(); }).observe(box); document.addEventListener('visibilitychange', wake); wake(); }

/* ---------- address check ---------- */
$('qaK').innerHTML = many(64, i => `<i style="--k:${i}"></i>`);
let spent = null, kind = ''; const inp = $('qaI'), say = (c, t, x) => { $('qaR').className = 'qa-r ' + c; $('qaO').innerHTML = `<b>${t}</b><p>${x}</p>`; };
function result(k){ kind = k; $('qaY').hidden = k !== 'h'; $('qaY').querySelectorAll('button').forEach(b => { const y = spent != null && (b.dataset.v === '1') === spent; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); });
  if (k === 'z') return say('warn', 'Not ready to use', 'This is the proposed new address type. Bitcoin doesn’t enforce its rules yet, so coins sent there today could be taken by anyone.');
  if (k === 'p') return say('warn', 'Key visible', 'Taproot addresses show their public key from the first payment. For long-term savings, a fresh address starting with bc1q keeps the key hidden until you spend.');
  if (spent == null) return say('ask', 'One more question', 'Have you ever sent bitcoin from this address?');
  spent ? say('warn', 'Key visible', 'Spending showed this address’s public key. Moving what’s left to a fresh address you haven’t used hides it again.') : say('ok', 'Key hidden', 'The public key isn’t on the blockchain. Keep it that way by using a new address for each payment. The key shows briefly when you spend.'); }
const chips = b => $('qaT').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)), idle = t => { kind = ''; $('qaY').hidden = true; say('', 'Hidden or visible?', t); };
function check(){ const a = inp.value.trim(), l = a.toLowerCase(); let k = ''; spent = null; chips(null);
  if (/^(xprv|yprv|zprv)/.test(l) || a.split(/\s+/).length >= 12 || /^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(a)){ inp.value = ''; $('qaY').hidden = true; return say('bad', 'Never type that into a website', 'That looked like a seed phrase or private key, so we cleared it. This check needs only a public address.'); }
  if (/^bc1z[a-z0-9]{8,}/.test(l)) k = 'z'; else if (/^bc1p[a-z0-9]{8,}/.test(l)) k = 'p'; else if (/^bc1q[a-z0-9]{8,}/.test(l)) k = 'h'; else if (/^[13][a-km-zA-HJ-NP-Z1-9]{20,}/.test(a)) k = 'h';
  if (!a) return idle('Paste an address, or pick how it starts.'); k ? result(k) : idle('That doesn’t look like a full bitcoin address yet.'); }
inp.oninput = check; $('qaT').onclick = e => { const b = e.target.closest('button'); if (!b) return; inp.value = ''; spent = null; chips(b); result(b.dataset.t); }; $('qaY').onclick = e => { const b = e.target.closest('button'); if (!b) return; spent = b.dataset.v === '1'; result(kind); }; check();

/* ---------- exposure: 100 blocks, one per 1% of all bitcoin ---------- */
const E = Q.exp, all = E.total / (E.pct / 100), n = E.rows.map(r => Math.round(r[1] / all * 100)), M = $('qeM'); n[n.indexOf(Math.max(...n))] += Math.round(E.pct) - n.reduce((a, b) => a + b, 0);
{ let k = 0; M.innerHTML = n.map((c, t) => many(c, () => `<i data-t="${t}" style="--c:var(--c${t});--k:${k++}"></i>`)).join('') + many(100 - Math.round(E.pct), () => '<i></i>'); }
M.setAttribute('aria-label', `${E.pct}% of all bitcoin has a visible public key`); $('qeH').textContent = `${Math.round(E.pct)} of every 100 coins are exposed`; $('qeA').textContent = nice(E.asof);
const money = () => { const p = window.BWLive && BWLive.price; $('qeT').textContent = `${(E.total / 1e6).toFixed(2)} million bitcoin have a public key anyone can see${p ? ', worth ' + F.big(E.total * p) : ''}. That’s ${(Math.abs(E.year) / 1e6).toFixed(2)} million ${E.year < 0 ? 'fewer' : 'more'} than a year ago.`; }; money(); { const on = () => { if (window.BWLive && BWLive.price){ money(); removeEventListener('bw:price', on); } }; addEventListener('bw:price', on); }
$('qeR').innerHTML = E.rows.map(([t, v, w], i) => `<li><button type="button" aria-pressed="false" style="--c:var(--c${i})"><i aria-hidden="true"></i><b>${t}</b><strong>${F.n0(v)}</strong><small>${w}</small></button></li>`).join('');
{ const bs = [...$('qeR').querySelectorAll('button')]; let held = -1; const lit = t => { M.classList.toggle('pick', t >= 0); [...M.children].forEach(e => e.classList.toggle('on', +e.dataset.t === t)); };
  bs.forEach((b, i) => { b.onmouseenter = () => lit(i); b.onmouseleave = () => lit(held); b.onclick = () => { held = held === i ? -1 : i; bs.forEach((x, k) => x.setAttribute('aria-pressed', k === held)); lit(held); }; }); }

/* ---------- proposals, signature sizes, timeline ---------- */
const card = (h, [t, s, c, d, w, u]) => `<a class="${c}" href="${u}" target="_blank" rel="noopener">${h === 'h4' ? `<div><h4>${t}</h4><em>${s}</em></div>` : `<h3>${t}</h3><em>${s}</em>`}<p>${d.replace(/P-521/g, 'P\u2011521')}</p><small>Last change: ${w} ↗</small></a>`;
$('qpA').innerHTML = Q.props.slice(0, 2).map(p => card('h3', p)).join(''); $('qpB').innerHTML = Q.props.slice(2).map(p => card('h4', p)).join('');
$('qpZ').innerHTML = Q.sig.map(([t, b]) => `<div><b>${t}<small>${F.n0(b)} bytes</small></b><span aria-hidden="true">${many(Math.round(b / Q.sig[0][1]), i => `<i style="--k:${i}"></i>`)}</span></div>`).join('');
const nx = Q.log.findIndex(l => l[3]), row = ([d, t, u, f]) => `<li class="${f ? 'next' : ''}"><b>${d}</b><i aria-hidden="true"></i><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`;
$('qlL').innerHTML = Q.log.slice(0, nx).map(row).join('') + `<li class="now"><b>Where we are</b><i aria-hidden="true"></i><span>${S[at][1]}</span></li>` + Q.log.slice(nx).map(row).join('');

/* ---------- parts that build when they come into view ---------- */
const parts = [$('qsS'), M, $('qpA'), $('qpZ'), ...$('qlL').children], hit = e => { e.classList.add('in'); if (e === $('qsS')) hop(); };
if (calm || !window.IntersectionObserver) parts.forEach(hit); else { document.documentElement.classList.add('q-js'); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ hit(e.target); io.unobserve(e.target); } }), {threshold: .2}); setTimeout(() => parts.forEach(e => io.observe(e)), 120); }
})();
