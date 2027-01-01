// Bitcoin obituaries page. Entries and yearly totals: js/obituaries-data.js. Prices: /data/btc-daily.json, then the live price.
(function(){
const $ = id => document.getElementById(id); if (!$('obChain') || !window.BW_OBITS) return;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, DAY = 864e5;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; }, ms = s => Date.parse(s + 'T00:00:00Z');
const num = v => v.toLocaleString('en-US'), usd = v => v == null ? '—' : '$' + (v >= 100 ? num(Math.round(v)) : v.toFixed(2));
const CAUSE = {hack: ['Exchange failure', '#e5484d'], bubble: ['Bubble or fraud', '#d4a20b'], design: ['Broken design', '#4da3ff'], rules: ['Governments and Wall Street', '#a07cf0'], novalue: ['No real value', '#2fbf71']};
// block height estimated from the date, as on the history page
const HT = [['2009-01-03', 0], ['2010-12-29', 100000], ['2011-10-20', 150000], ['2012-11-28', 210000], ['2014-05-10', 300000], ['2016-07-09', 420000], ['2017-12-18', 500000], ['2020-05-11', 630000], ['2021-09-11', 700000], ['2024-04-20', 840000], ['2026-12-13', 980076]].map(([d, h]) => [ms(d), h]);
const heightAt = t => { for (let i = 1; i < HT.length; i++) if (t <= HT[i][0]){ const [a, x] = HT[i - 1], [b, y] = HT[i]; return Math.round(x + (y - x) * (t - a) / (b - a)); } const [a, x] = HT[HT.length - 1]; return Math.round(x + (t - a) / DAY * 144); };
const EV = window.BW_OBITS.map(([d, who, out, title, q, c, note, url, ul], k) => ({k, d, y: d.slice(0, 4), who, out, title, q, c, note, url, ul, id: 'o-' + d}));
EV.forEach((e, k) => { const n = EV.slice(0, k).filter(x => x.d === e.d).length; if (n) e.id += '-' + (n + 1); });
const YR = window.BW_OBIT_YEARS, total = Object.values(YR.y).reduce((a, b) => a + b, 0);
let P = null, now = null;
const priceOn = d => { const i = P ? Math.round((ms(d) - P.t0) / DAY) : -1; return i >= 0 && i < P.c.length ? P.c[i] : null; };
const goTo = el => el.scrollIntoView({behavior: still ? 'auto' : 'smooth', block: 'start'});

// ---- yearly counts ----
$('obAsof').textContent = nice(YR.asof); if (window.BW_OBIT_CHECKED) $('obChk').textContent = '. Last checked ' + nice(BW_OBIT_CHECKED);
const peak = Math.max(...Object.values(YR.y));
$('obYears').innerHTML = Object.entries(YR.y).map(([y, n], k) => { const has = EV.some(e => e.y === y);
  return `<button type="button" data-y="${y}" class="${n === peak ? 'top' : ''}" style="--h:${(n / peak).toFixed(3)};--k:${k}" ${has ? '' : 'disabled'} aria-label="${y}: declared dead ${n} time${n > 1 ? 's' : ''}${has ? '. Go to its obituaries' : ''}"><b>${n}</b><i></i><span>${y}</span></button>`; }).join('');
$('obYears').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) jump(b.dataset.y); };

// ---- timeline ----
let html = '<div class="ob-fill" id="obFill"></div>', ly = '';
EV.forEach(e => {
  if (e.y !== ly){ ly = e.y; html += `<div class="ob-y" id="oy${ly}" data-y="${ly}">${ly}<small>declared dead ${YR.y[ly]} time${YR.y[ly] > 1 ? 's' : ''}</small></div>`; }
  const [cn, col] = CAUSE[e.c];
  html += `<article class="ob-e" id="${e.id}" data-k="${e.k}" data-c="${e.c}" data-y="${e.y}" style="--c:${col}"><div class="ob-c">
    <div><div class="ob-m"><time datetime="${e.d}">${nice(e.d)}</time><span>≈ block ${num(heightAt(ms(e.d)))}</span><em>${cn}</em></div>
    <h3>${e.q ? '“' + e.title + '”' : e.title}</h3><p class="by">${e.who ? e.who + ', ' : ''}${e.out}</p><p class="nt">${e.note}</p></div>
    <div class="ob-x"><span>Since then</span><b>…</b><small></small></div>
    <div class="ob-ft"><svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="M0 20H150"/><path class="p" d="M150 20H172L178 15L184 20H194L199 25L207 2L215 29L220 20H234L243 13L252 20H292L298 15L304 20H314L319 25L327 2L335 29L340 20H354L363 13L372 20H400"/></svg><a href="${e.url}" target="_blank" rel="noopener">${e.ul} ↗</a></div>
  </div></article>`;
});
$('obChain').innerHTML = html + `<div class="ob-end"><h3>Still alive</h3><p id="obEnd">A new block about every ten minutes.</p></div>`;
const cards = [...document.querySelectorAll('.ob-e')];
if (!still && window.IntersectionObserver){
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting){ x.target.classList.remove('w'); io.unobserve(x.target); } }), {rootMargin: '0px 0px -12% 0px'});
  cards.forEach(c => { if (c.getBoundingClientRect().top > innerHeight){ c.classList.add('w'); io.observe(c); } });
  const yo = new IntersectionObserver(es => { if (es[0].isIntersecting){ $('obYears').classList.add('on'); yo.disconnect(); } }, {threshold: .3}); yo.observe($('obYears'));
} else $('obYears').classList.add('on');
let raf = 0; const fill = () => { raf = 0; const r = $('obChain').getBoundingClientRect(); $('obFill').style.transform = `scaleY(${Math.max(0, Math.min(1, (innerHeight * .6 - r.top) / r.height)).toFixed(4)})`; };
addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(fill); }, {passive: true}); fill();

// ---- filters ----
let sel = 'all';
$('obChips').innerHTML = `<button type="button" data-c="all" aria-pressed="true">All ${EV.length}</button>` + Object.entries(CAUSE).map(([k, [n, c]]) => `<button type="button" data-c="${k}" aria-pressed="false"><i style="background:${c}"></i>${n}</button>`).join('');
const setSel = c => { sel = c; $('obChips').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  cards.forEach(x => x.hidden = c !== 'all' && x.dataset.c !== c);
  document.querySelectorAll('.ob-y').forEach(y => y.hidden = !cards.some(x => !x.hidden && x.dataset.y === y.dataset.y)); drawOv(); fill(); };
$('obChips').onclick = e => { const b = e.target.closest('button'); if (b) setSel(b.dataset.c); };
const jump = y => { if (sel !== 'all') setSel('all'); goTo($('oy' + y)); };
const years = [...new Set(EV.map(e => e.y))];
$('obJump').innerHTML = '<option value="">Year…</option>' + years.map(y => `<option>${y}</option>`).join('');
$('obJump').onchange = () => { const y = $('obJump').value; if (y) jump(y); $('obJump').value = ''; };
$('obFrom').innerHTML = years.map(y => `<option>${y}</option>`).join('');

// ---- numbers that move with the price ----
function since(){
  cards.forEach(c => { const e = EV[+c.dataset.k], p = priceOn(e.d); if (!p || !now) return; const m = now / p, b = c.querySelector('.ob-x b');
    b.textContent = m >= 10 ? num(Math.round(m)) + 'x' : m >= 2 ? m.toFixed(1) + 'x' : (m >= 1 ? '+' : '−') + Math.abs((m - 1) * 100).toFixed(0) + '%'; b.className = m < 1 ? 'dn' : '';
    c.querySelector('.ob-x small').textContent = 'from ' + usd(p); });
}
function buy(){
  if (!now) return; const amt = Math.max(0, Math.min(1e6, +$('obAmt').value || 0)), L = EV.filter(e => e.y >= $('obFrom').value && priceOn(e.d));
  const worth = L.map(e => amt / priceOn(e.d) * now), w = worth.reduce((a, b) => a + b, 0), put = amt * L.length;
  $('obW').textContent = usd(w);
  $('obWs').innerHTML = put ? `${usd(put)} spent over ${L.length} obituar${L.length > 1 ? 'ies' : 'y'}, ${w >= put ? 'up ' + (w / put >= 10 ? num(Math.round(w / put)) + 'x' : Math.round((w / put - 1) * 100) + '%') : 'down ' + Math.round((1 - w / put) * 100) + '%'}.` + (worth[0] / w > .5 && L.length > 1 ? ` The first purchase makes up ${Math.min(99, Math.floor(worth[0] / w * 100))}% of it.` : '') : 'Enter an amount.';
}
function kpis(){
  const ahead = EV.filter(e => priceOn(e.d) && now > priceOn(e.d)).length, h = (window.BWLive && BWLive.height) || heightAt(Date.now());
  $('obKpis').innerHTML = [['Times declared dead', num(total), `since 2009, as of ${nice(YR.asof)}`], ['Price is higher since', `${ahead} of ${EV.length}`, 'obituaries on this page'], ['Blocks since the first obituary', '≈ ' + num(h - heightAt(ms(EV[0].d))), 'about one every ten minutes'], ['Actual deaths', '0', 'the chain is still running']].map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');
  $('obEnd').textContent = `Block ${num(h)}${window.BWLive && BWLive.height ? '' : ' (estimated)'}, ${usd(now)} a coin.`;
}
$('obAmt').oninput = $('obFrom').onchange = buy;

// ---- price chart with headstones ----
let range = 'all', rp = null;
function drawOv(){
  if (!P) return; const svg = $('obOv'), W = svg.clientWidth || 900, sm = W < 600, H = sm ? 280 : 360, pl = sm ? 46 : 56, pr = 14, pt = 22, pb = 26, tEnd = P.t0 + (P.c.length - 1) * DAY;
  if (!rp){ const h = document.createElement('div'); h.className = 'rp-wrap'; svg.before(h); rp = BWRange.mount(h, {first: P.t0, last: tEnd, value: range, onChange: (f, k) => { range = k; drawOv(); }}); }
  const t0 = BWRange.from(range, P.t0, tEnd), i0 = Math.max(0, Math.round((t0 - P.t0) / DAY)), X = t => pl + (t - t0) / (tEnd - t0) * (W - pl - pr);
  const vis = P.c.slice(i0).filter(v => v > 0), lo = Math.log10(Math.min(...vis)) - .05, hi = Math.log10(Math.max(...vis)) + .08, Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
  let s = ''; for (let e = Math.floor(lo); e <= hi; e++) for (const m of (hi - lo < 1.2 ? [1, 2, 5] : [1])){ const v = m * 10 ** e, g = Math.log10(v); if (g >= lo && g <= hi) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? '$' + v / 1000 + 'K' : '$' + +v.toPrecision(1)}</text>`; }
  if ((tEnd - t0) / DAY < 1100) BWRange.ticks(t0, tEnd, sm).forEach(([t, l]) => s += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${l}</text>`);
  else for (let y = new Date(t0).getUTCFullYear() + 1; y <= new Date(tEnd).getUTCFullYear(); y += sm ? 3 : 1) s += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${y}</text>`;
  let p = ''; const st = (tEnd - t0) / DAY > 1500 ? 2 : 1; for (let i = i0; i < P.c.length; i += st){ const v = P.c[i]; if (v > 0) p += (p ? 'L' : 'M') + X(P.t0 + i * DAY).toFixed(1) + ' ' + Y(v).toFixed(1); }
  s += `<path d="${p}" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="1.4"/><text class="bw-credit" x="${pl + 8}" y="${pt + 14}">Charts by <tspan>Keys and Bones</tspan></text>`;
  EV.forEach(e => { const v = priceOn(e.d), t = ms(e.d); if (!v || t < t0 || (sel !== 'all' && e.c !== sel)) return; s += `<g class="st" tabindex="0" role="link" aria-label="${nice(e.d)}: ${e.title}" data-k="${e.k}" style="--c:${CAUSE[e.c][1]}" transform="translate(${X(t).toFixed(1)} ${Y(v).toFixed(1)})"><path d="M-6 0V-10A6 6 0 0 1 6 -10V0Z"/></g>`; });
  svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
}
const tip = $('obTip'), ov = $('obOv'), at = e => e.target.closest('.st');
const show = g => { const e = EV[+g.dataset.k], b = ov.parentElement.getBoundingClientRect(), r = g.getBoundingClientRect(); tip.innerHTML = `<b>${e.title}</b><span>${e.out}, ${nice(e.d)} · ${usd(priceOn(e.d))}</span>`; tip.hidden = false;
  tip.style.left = Math.max(0, Math.min(b.width - tip.offsetWidth, r.left + r.width / 2 - b.left - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(0, r.top - b.top - tip.offsetHeight - 10) + 'px'; };
const read = g => { const e = EV[+g.dataset.k], el = $(e.id); tip.hidden = true; el.classList.remove('w'); history.replaceState(null, '', '#' + e.id); goTo(el); };
['pointerover', 'focusin'].forEach(n => ov.addEventListener(n, e => at(e) && show(at(e)))); ['pointerout', 'focusout'].forEach(n => ov.addEventListener(n, () => tip.hidden = true));
ov.addEventListener('click', e => at(e) && read(at(e))); ov.addEventListener('keydown', e => { if (at(e) && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); read(at(e)); } });

// ---- the monitor: beats, flatlines at each obituary, and starts again ----
function monitor(){
  const box = $('obMon'), cv = $('obCv'), cx = cv.getContext('2d'), SP = 170, BEAT = .82; let W, H, Q = [], vis = true, paused = false, last = 0, run = 0;
  // one heartbeat, u from 0 to 1, in units of height
  const g = (u, m, w, a) => a * Math.exp(-(((u - m) / w) ** 2)), wave = u => g(u, .2, .03, .1) - g(u, .34, .012, .14) + g(u, .38, .014, 1) - g(u, .42, .014, .3) + g(u, .62, .05, .2);
  let i = -1, mode = 'beat', t = 0, len = BEAT * 2;
  const hud = (dead, title, sub, n) => { box.classList.toggle('flat', dead); $('obPill').textContent = dead ? 'Declared dead' : 'Alive'; if (title != null){ $('obT').textContent = title; $('obS').textContent = sub; } $('obN').textContent = n; };
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); };
  const paint = () => { cx.clearRect(0, 0, W, H); cx.strokeStyle = 'rgba(255,255,255,.045)'; cx.lineWidth = 1; cx.beginPath(); for (let x = W % 28; x < W; x += 28){ cx.moveTo(x + .5, 0); cx.lineTo(x + .5, H); } for (let y = 20; y < H; y += 28){ cx.moveTo(0, y + .5); cx.lineTo(W, y + .5); } cx.stroke();
    const base = H * .77, amp = H * .3, head = W - (W < 700 ? 24 : 130); cx.lineWidth = 2.5; cx.lineJoin = 'round';
    for (let a = 0; a < Q.length;){ let b = a; const dead = Q[a][1]; cx.beginPath(); while (b < Q.length && Q[b][1] === dead){ const x = head - (Q.length - 1 - b) * 2; b === a ? cx.moveTo(x, base - Q[b][0] * amp) : cx.lineTo(x, base - Q[b][0] * amp); b++; } if (b < Q.length) cx.lineTo(head - (Q.length - 1 - b) * 2, base - Q[b][0] * amp);
      cx.strokeStyle = dead ? '#ff5c5c' : '#f7931a'; cx.shadowColor = cx.strokeStyle; cx.shadowBlur = 10; cx.stroke(); a = b; }
    cx.shadowBlur = 0; const f = cx.createLinearGradient(0, 0, W * .3, 0); f.addColorStop(0, '#0b0b0d'); f.addColorStop(1, 'rgba(11,11,13,0)'); cx.fillStyle = f; cx.fillRect(0, H * .4, W * .3, H * .6);
    const q = Q[Q.length - 1]; if (q){ cx.fillStyle = q[1] ? '#ff5c5c' : '#ffd19a'; cx.shadowColor = q[1] ? '#ff5c5c' : '#f7931a'; cx.shadowBlur = 16; cx.beginPath(); cx.arc(head, base - q[0] * amp, 4.5, 0, 7); cx.fill(); cx.shadowBlur = 0; } };
  const step = dt => { t += dt;
    Q.push([mode === 'beat' ? wave((t % BEAT) / BEAT) : 0, mode === 'flat']); if (Q.length > W / 2 + 4) Q.shift();
    if (t < len) return; t = 0;
    if (mode === 'beat'){ if (++i >= EV.length){ i = -1; hud(false, 'Still alive', 'And every ten minutes, another block.', EV.length); len = BEAT * 7; return; }
      const e = EV[i], p = priceOn(e.d); mode = 'flat'; len = 1.9; hud(true, e.q ? '“' + e.title + '”' : e.title, `${e.out}, ${nice(e.d)}${p ? ' · ' + usd(p) : ''}`, i); }
    else { mode = 'beat'; len = BEAT * 2; hud(false, null, null, i + 1); } };
  size(); hud(false, 'Bitcoin starts beating', 'January 3, 2009', 0);
  if (still){ EV.slice(0, 3).forEach(() => { for (let k = 0; k < 90; k++) Q.push([wave(k % 70 / 70), false]); for (let k = 0; k < 60; k++) Q.push([0, true]); }); for (let k = 0; k < 160; k++) Q.push([wave(k % 70 / 70), false]); hud(false, 'Still alive', 'And every ten minutes, another block.', EV.length); paint(); $('obPause').hidden = true; addEventListener('resize', () => { size(); paint(); }); return; }
  let acc = 0; const frame = n => { run = 0; acc += Math.min(.1, (n - last) / 1000); last = n; const s = 2 / SP; while (acc >= s){ step(s); acc -= s; } paint(); go(); };
  const go = () => { if (!run && vis && !paused && !document.hidden) run = requestAnimationFrame(frame); }, wake = () => { last = performance.now(); go(); };
  for (let k = Math.ceil(W / 2); k > 0; k--) Q.push([wave(1 - (k * 2 / SP % BEAT) / BEAT), false]);
  new IntersectionObserver(es => { vis = es[0].isIntersecting; wake(); }).observe(box); document.addEventListener('visibilitychange', wake);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); paint(); }, 120); });
  $('obPause').onclick = () => { paused = !paused; $('obPause').textContent = paused ? 'Play' : 'Pause'; $('obPause').setAttribute('aria-pressed', paused); wake(); };
}
monitor();

fetch('/data/btc-daily.json').then(r => r.json()).then(j => {
  P = {t0: ms(j.start), c: j.c}; now = (window.BWLive && BWLive.price) || j.c[j.c.length - 1];
  since(); buy(); kpis(); drawOv(); new ResizeObserver(drawOv).observe(ov);
  let t = 0; addEventListener('bw:price', e => { now = e.detail || now; if (Date.now() - t < 5000) return; t = Date.now(); since(); buy(); }); addEventListener('bw:block', kpis);
}).catch(() => { $('obOver').hidden = true; document.querySelector('.ob-buy').hidden = true; document.querySelectorAll('.ob-x').forEach(x => x.hidden = true); });
if (location.hash){ const el = $(location.hash.slice(1)); if (el) setTimeout(() => { el.classList.remove('w'); el.scrollIntoView({block: 'start'}); }, 50); }
})();
