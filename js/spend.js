// Where to spend bitcoin: a dot map of every place that takes it, and a finder that runs entirely in the browser.
// data/places-map.json (dots), data/map-shapes.json (outlines). data/places.json and data/cities.json load only when someone searches or taps.
{
const $ = i => document.getElementById(i), box = $('spMap'), cv = $('spCv'), ctx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), get = f => fetch(`/data/${f}.json?d=${new Date().toISOString().slice(0, 10)}`).then(r => { if (!r.ok) throw r.status; return r.json(); });
const P = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = ['M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 2-3 5-3 9h3m0-9v18', 'M4 5h2l2 10h10l2-7H7M9 19h.01M17 19h.01', 'M4 9l1.500-5h13L20 9M4 9h16M5 9v11h14V9M10 20v-6h4v6', 'M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-8v6M6.500 11h.01', 'M12 5v14M5 12h14', 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', 'M14 7a4 4 0 0 0 5 5l-9 9-3-3 9-9M14 7l3-3', 'M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z'].map(P);

/* ---------- map ---------- */
const MX = lon => (lon + 180) / 360, MY = lat => .5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI), LAT = y => (Math.atan(Math.exp((.5 - y) * 2 * Math.PI)) * 360 / Math.PI) - 90;
let W = 0, H = 0, home = null, v = null, to = null, shapes = null, dots = null, pick = null, near = [], hover = -1, born = 0, raf = 0, vis = true, pings = [];
const paths = {};
function fit() { const small = W < 760, top = small ? 210 : 74, k = small ? Math.max(W * 1.3, (H - top) / .62) : (H - top) / .485; return {x: small ? .43 : .485, y: .405 - top / 2 / k, k}; }
const clamp = q => { q.k = Math.max(home.k, Math.min(home.k * 260, q.k)); const hw = W / 2 / q.k, hh = H / 2 / q.k; q.x = hw > .5 ? (q.k <= home.k * 1.01 ? home.x : .5) : Math.max(hw - .02, Math.min(1.02 - hw, q.x)); q.y = Math.max(.08 + Math.min(hh, .3) * .5, Math.min(.74, q.y)); return q; };
function size() { W = box.clientWidth; H = box.clientHeight; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; const was = home && v && v.k / home.k; home = fit(); if (!v || was < 1.02) v = {...home}; else v = clamp({...v}); go(); }
function shape(name) { if (paths[name]) return paths[name]; const p = new Path2D(), s = shapes.scale; for (let r of shapes[name]) {
  if (name === 'land') { r = r.slice(0, -2); for (let i = 2; i < r.length; i += 2) if (Math.abs(r[i] - r[i - 2]) > 180 * s) { r = r.slice(i).concat(r.slice(0, i)); break; } }   // a shape cut by the date line starts at the cut
  for (let i = 0; i < r.length; i += 2) { const x = MX(r[i] / s), y = MY(Math.max(-60, Math.min(80, r[i + 1] / s))); i && Math.abs(r[i] - r[i - 2]) < 180 * s ? p.lineTo(x * 4096, y * 4096) : p.moveTo(x * 4096, y * 4096); } if (name === 'land') p.closePath(); } return paths[name] = p; }
const sprite = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,214,150,1)'); r.addColorStop(.18, 'rgba(255,165,50,.95)'); r.addColorStop(.4, 'rgba(247,147,26,.28)'); r.addColorStop(1, 'rgba(247,147,26,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; })();
const sx = x => (x - v.x) * v.k + W / 2, sy = y => (y - v.y) * v.k + H / 2;
function draw(t) {
  const d = cv.width / W, z = v.k / home.k; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, W, H);
  if (shapes) { const q = v.k / 4096; ctx.save(); ctx.setTransform(d * q, 0, 0, d * q, d * (W / 2 - v.x * v.k), d * (H / 2 - v.y * v.k)); ctx.fillStyle = '#1a1a1f'; ctx.fill(shape('land')); ctx.lineWidth = 1 / q; ctx.strokeStyle = '#2b2b33'; ctx.stroke(shape('borders')); if (z > 1.8) { ctx.globalAlpha = Math.min(1, (z - 1.8) / 1.5); ctx.stroke(shape('states')); } ctx.restore(); ctx.globalAlpha = 1; }
  let busy = false;
  if (dots) {
    const p = dots.p, age = calm ? 9 : (t - born) / 1000, s = Math.min(24, 1.6 + Math.log2(z + 1) * 3); ctx.globalCompositeOperation = 'lighter'; busy = age < 2.4;
    for (let i = 0; i < p.length; i += 3) { if (p[i + 2]) continue; const mx = MX(p[i + 1] / 100), x = sx(mx), y = sy(dots.y[i / 3]); if (x < -s || x > W + s || y < -s || y > H + s) continue; const a = busy ? Math.max(0, Math.min(1, (age - mx * 1.6) * 2.4)) : 1; if (!a) continue; const f = busy ? 1 + (1 - a) * 1.6 : 1; ctx.globalAlpha = a * Math.min(.85, (W < 760 ? .26 : .4) + Math.log2(z) * .13); ctx.drawImage(sprite, x - s * f, y - s * f, s * 2 * f, s * 2 * f); }
    if (!calm && age > 2.4 && z < 6) { if (pings.length < 9 && Math.random() < .07) { const i = Math.floor(Math.random() * p.length / 3) * 3; if (!p[i + 2]) pings.push({x: MX(p[i + 1] / 100), y: dots.y[i / 3], t}); }
      ctx.lineWidth = 1.5; pings = pings.filter(q => t - q.t < 1600); for (const q of pings) { const e = (t - q.t) / 1600; ctx.globalAlpha = 1 - e; ctx.strokeStyle = '#ffb861'; ctx.beginPath(); ctx.arc(sx(q.x), sy(q.y), 3 + e * 20, 0, 7); ctx.stroke(); } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  if (pick) { const x = sx(MX(pick.lon)), y = sy(MY(pick.lat)), r = pick.km / (40075 * Math.cos(pick.lat * Math.PI / 180)) * v.k; ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#fff'; for (const n of near) { ctx.beginPath(); ctx.arc(sx(MX(n.r[2])), sy(MY(n.r[1])), n.r[0] === hover ? 7 : 3, 0, 7); ctx.fill(); } }
  return busy;
}
function frame(t) { raf = 0; let move = false; if (to) { const e = Math.min(1, (t - to.t0) / to.d), k = e < .5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2, lk = Math.log(to.a.k) + (Math.log(to.b.k) - Math.log(to.a.k)) * k, kk = Math.exp(lk), f = Math.abs(to.b.k - to.a.k) < 1 ? k : (1 / to.a.k - 1 / kk) / (1 / to.a.k - 1 / to.b.k); v = {x: to.a.x + (to.b.x - to.a.x) * f, y: to.a.y + (to.b.y - to.a.y) * f, k: kk}; move = e < 1; if (!move) { v = to.b; to = null; tools(); } }
  const busy = draw(t); if (vis && !document.hidden && (busy || move || (dots && !calm && v.k / home.k < 6))) go(); }
const go = () => { if (!raf && W) raf = requestAnimationFrame(frame); };
const tools = () => { $('spAll').hidden = v.k < home.k * 1.05; };
function fly(b) { b = clamp({...b}); $('spTip').hidden = true; if (calm) { v = b; to = null; tools(); return go(); } to = {a: {...v}, b, t0: performance.now(), d: 1100}; go(); }
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const zoom = (f, px = W / 2, py = H / 2, now) => { const k = Math.max(home.k, Math.min(home.k * 260, v.k * f)), q = {k, x: v.x + (px - W / 2) * (1 / v.k - 1 / k), y: v.y + (py - H / 2) * (1 / v.k - 1 / k)}; if (now) { to = null; v = clamp(q); tools(); go(); } else fly(q); };
document.querySelectorAll('.sp-z button').forEach(b => b.onclick = () => b.dataset.z === '0' ? fly(home) : zoom(b.dataset.z === '1' ? 2.2 : 1 / 2.2));
cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .01), ...at(e), true); }, {passive: false});
let drag = null;
cv.addEventListener('pointerdown', e => { const [x, y] = at(e); drag = {x, y, v: {...v}, on: false, touch: e.pointerType === 'touch'}; if (!drag.touch) cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { const [x, y] = at(e); if (drag) { if (drag.on || Math.hypot(x - drag.x, y - drag.y) > 6) { drag.on = true; to = null; box.classList.add('drag'); v = clamp({k: v.k, x: drag.v.x - (x - drag.x) / v.k, y: drag.v.y - (y - drag.y) / v.k}); go(); } return; } tip(x, y); });
cv.addEventListener('pointerup', e => { const d = drag; drag = null; box.classList.remove('drag'); if (d && !d.on) { const [x, y] = at(e), lon = ((x - W / 2) / v.k + v.x) * 360 - 180, lat = LAT((y - H / 2) / v.k + v.y); search({lat, lon, name: ''}); } });
cv.addEventListener('pointercancel', () => { drag = null; box.classList.remove('drag'); }); cv.addEventListener('pointerleave', () => { $('spTip').hidden = true; });
function tip(x, y) { let b = null, bd = 144; for (const n of near) { const d = (sx(MX(n.r[2])) - x) ** 2 + (sy(MY(n.r[1])) - y) ** 2; if (d < bd) { bd = d; b = n; } } const e = $('spTip'); e.hidden = !b; if (b) { e.textContent = b.r[4]; e.style.left = Math.max(70, Math.min(W - 70, sx(MX(b.r[2])))) + 'px'; e.style.top = sy(MY(b.r[1])) + 'px'; } }

/* ---------- finder ---------- */
let full = null, cities = null, cat = -1, shown = 12, req = 0;
const places = () => full = full || get('places').catch(e => { full = null; throw e; }), towns = () => cities = cities || get('cities').then(j => j.rows.map(r => [...r, fold(r[0] + ', ' + r[1])])).catch(e => { cities = null; throw e; });
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), msg = t => { $('spMsg').textContent = t; };
const dist = (a, b, c, d) => { const R = Math.PI / 180, x = Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
async function search(q) {
  const my = ++req; msg('Looking…'); let j; try { j = await places(); } catch (e) { return msg('The list couldn’t load. Please try again.'); } if (my !== req) return;
  const all = []; for (const r of j.rows) if (!r[8]) { const dl = Math.abs(r[1] - q.lat); if (dl < 4) { const d = dist(q.lat, q.lon, r[1], r[2]); if (d < 322) all.push({r, d}); } } all.sort((a, b) => a.d - b.d);
  let mi = 25; for (const m of [25, 50, 100, 200]) { mi = m; if (all.some(a => a.d <= m * 1.609)) break; } const L = all.filter(a => a.d <= mi * 1.609);
  pick = {lat: q.lat, lon: q.lon, km: mi * 1.609}; near = L; cat = -1; shown = 12; const name = q.name || 'this spot'; msg('');
  $('spH').textContent = L.length ? `${L.length.toLocaleString('en-US')} ${L.length === 1 ? 'place' : 'places'} within ${mi} miles of ${name}` : `Nothing within ${mi} miles of ${name} yet`;
  $('spSpotW').hidden = true; $('spRes').hidden = false; list(j.cats);
  const span = Math.max(.004, pick.km * 2.9 / (40075 * Math.cos(q.lat * Math.PI / 180))); fly({x: MX(q.lon), y: MY(q.lat) - (W < 760 ? 40 : 24) / (Math.min(W, H) / span), k: Math.min(W, H - 60) / span});
  if (q.jump) { const r = $('spH').getBoundingClientRect(); if (r.top > innerHeight - 60) box.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'center'}); }
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function list(cats) {
  if (cats) list.cats = cats; cats = list.cats; const n = cats.map((_, i) => near.filter(a => a.r[3] === i).length), L = cat < 0 ? near : near.filter(a => a.r[3] === cat);
  $('spCat').innerHTML = near.length ? `<button type="button" data-c="-1"${cat < 0 ? ' class="on"' : ''} aria-pressed="${cat < 0}">Everything</button>` + cats.map((c, i) => n[i] ? `<button type="button" data-c="${i}"${cat === i ? ' class="on"' : ''} aria-pressed="${cat === i}">${c}<small>${n[i]}</small></button>` : '').join('') : '';
  $('spList').innerHTML = L.slice(0, shown).map(({r, d}) => { const m = d / 1.609, c = r[6] ? `Checked ${MON[+r[6].slice(5) - 1]} ${r[6].slice(0, 4)}` : ''; return `<a class="sp-p" data-i="${r[0]}" href="https://btcmap.org/merchant/${r[0]}" target="_blank" rel="noopener"><i class="sp-i">${ICONS[r[3]]}</i><b>${esc(r[4])}</b><em>${m < 10 ? m.toFixed(1) : Math.round(m)} mi</em><span class="a">${esc(r[5] || cats[r[3]])}</span><span class="t">${r[7] & 1 ? '<span class="l">Lightning</span>' : ''}${r[7] & 4 ? '<strong>Tap to pay</strong>' : ''}${r[7] & 2 ? '<strong>On-chain</strong>' : ''}<span>${c}</span></span></a>`; }).join('') || '<p>Try a bigger city, or pay with a gift card instead: see below.</p>';
  $('spMore').hidden = L.length <= shown; $('spMore').textContent = `Show more (${(L.length - shown).toLocaleString('en-US')} left)`;
}
$('spCat').onclick = e => { const b = e.target.closest('button'); if (b) { cat = +b.dataset.c; shown = 12; list(); $('spCat').querySelector(`[data-c="${cat}"]`).focus(); } };
$('spMore').onclick = () => { shown += 24; list(); };
for (const [t, f] of [['pointerover', e => { const a = e.target.closest('.sp-p'); hover = a ? +a.dataset.i : -1; go(); }], ['pointerleave', () => { hover = -1; go(); }]]) $('spList').addEventListener(t, f);
$('spClr').onclick = () => { req++; pick = null; near = []; $('spRes').hidden = true; $('spSpotW').hidden = false; $('spQ').value = ''; msg(''); fly(home); };

/* city box */
const inp = $('spQ'), ul = $('spL'); let opts = [], sel = -1, askT = 0;
const shut = () => { ul.hidden = true; sel = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
async function suggest() {
  const q = fold(inp.value.trim()).replace(/\s*,\s*/, ', '); if (q.length < 2) return shut(); const my = ++askT; let T; try { T = await towns(); } catch (e) { return msg('The city list couldn’t load. Try tapping the map.'); } if (my !== askT) return;
  opts = []; for (const c of T) if (c[4].startsWith(q)) { opts.push(c); if (opts.length === 7) break; } if (opts.length < 4) for (const c of T) if (c[4].includes(' ' + q) && !opts.includes(c)) { opts.push(c); if (opts.length === 7) break; }
  sel = opts.length ? 0 : -1; if (!opts.length) { shut(); return msg('No city by that name. Try a bigger one nearby, or tap the map.'); } msg(''); paint();
}
const paint = () => { ul.innerHTML = opts.map((c, i) => `<li role="option" id="spO${i}" data-i="${i}" aria-selected="${i === sel}">${esc(c[0])} <span>${esc(c[1])}</span></li>`).join(''); ul.hidden = false; inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-activedescendant', 'spO' + sel); };
const take = c => { if (!c) return; inp.value = `${c[0]}, ${c[1]}`; askT++; shut(); search({lat: c[2], lon: c[3], name: `${c[0]}, ${c[1]}`, jump: true}); };
inp.addEventListener('focus', () => { towns().catch(() => {}); places().catch(() => {}); }); inp.addEventListener('input', suggest); inp.addEventListener('blur', () => setTimeout(shut, 150));
inp.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); if (!ul.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; paint(); } });
$('spF').addEventListener('submit', async e => { e.preventDefault(); if (ul.hidden) await suggest(); take(opts[Math.max(0, sel)]); });
ul.addEventListener('pointerdown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); take(opts[+li.dataset.i]); } });
$('spMe').onclick = () => { if (!navigator.geolocation) return msg('This browser can’t share a location. Type a city instead.'); msg('Asking your browser…'); navigator.geolocation.getCurrentPosition(p => search({lat: p.coords.latitude, lon: p.coords.longitude, name: 'you', jump: true}), () => msg('No location shared. Type a city instead.'), {timeout: 9000, maximumAge: 6e5}); };

/* ---------- start ---------- */
new ResizeObserver(size).observe(box); new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; if (vis) go(); }).observe(box); document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
get('map-shapes').then(j => { shapes = j; go(); }).catch(() => {});
get('places-map').then(j => {
  j.y = new Float64Array(j.p.length / 3); for (let i = 0; i < j.y.length; i++) j.y[i] = MY(j.p[i * 3] / 100); dots = j; born = performance.now(); go();
  let live = 0; for (let i = 2; i < j.p.length; i += 3) if (!j.p[i]) live++; $('spN').textContent = live.toLocaleString('en-US'); $('spY').textContent = j.fresh.toLocaleString('en-US');
  const us = j.spots.filter(s => /^(Texas|Tennessee|Colorado|Florida|California|Georgia|Illinois|Oregon)$/.test(s[1])).slice(0, 4), out = j.spots.filter(s => !us.includes(s) && !/^(Texas|Tennessee|Colorado|Florida|California|Georgia|Illinois|Oregon)$/.test(s[1])).slice(0, 4);
  const S = [...us, ...out]; $('spSpots').innerHTML = S.map((s, i) => `<button type="button" data-i="${i}"><div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div><i>${s[4]}</i></button>`).join(''); $('spSpots').onclick = e => { const b = e.target.closest('button'); if (b) { const s = S[+b.dataset.i]; search({lat: s[2], lon: s[3], name: `${s[0]}, ${s[1]}`}); box.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'center'}); } };
}).catch(() => msg('The map couldn’t load. Please refresh.'));
}
