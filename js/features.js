// Shared pieces for the pages added on 2026-12-31: 2026 in Bitcoin, Bottom checklist, Guess the key, Supply clock,
// Bank penalties, Analyst desk and Kings of Money. Styles are in css/features.css on top of css/growing.css.
window.BWF = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = 864e5;
  const ms = d => Date.parse(d + 'T00:00:00Z'), date = (t, y = true) => { const d = new Date(typeof t === 'string' ? ms(t) : t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}${y ? ', ' + d.getUTCFullYear() : ''}`; };
  const usd = v => v >= 1e12 ? '$' + (v / 1e12).toFixed(v >= 1e13 ? 1 : 2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : v >= 1e7 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + (v < 100 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US'));
  const pct = (v, d = 0) => (v < 0 ? '−' : '+') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: d, minimumFractionDigits: d}) + '%';
  const load = f => fetch(`/data/${f}.json?d=${new Date().toISOString().slice(0, 10)}`).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const ease = p => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
  // run once, when the element first comes into view
  function seen(el, cb, th = .2){ if (still || !window.IntersectionObserver) return cb(); const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)){ io.disconnect(); cb(); } }, {threshold: th}); io.observe(el); }
  // animation loop that stops while the element is off screen or the tab is hidden; fn returns false to finish
  function loop(el, fn){ let vis = false, on = false, done = false; const go = t => { if (!vis || document.hidden || done){ on = false; return; } if (fn(t) === false) done = true; requestAnimationFrame(go); }, kick = () => { if (!on && vis && !document.hidden && !done){ on = true; requestAnimationFrame(go); } };
    new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; kick(); }).observe(el); document.addEventListener('visibilitychange', kick); return {wake(){ done = false; kick(); }}; }
  function run(dur, fn, end){ if (still){ fn(1); end && end(); return; } let t0 = null; const go = t => { t0 ??= t; const p = Math.min(1, (t - t0) / dur); fn(p); p < 1 ? requestAnimationFrame(go) : end && end(); }; requestAnimationFrame(go); }
  // canvas sized to its box, in CSS pixels
  function ctx(cv){ const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)){ cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
  const resize = (el, fn) => { let w = el.clientWidth; new ResizeObserver(() => { if (el.clientWidth !== w){ w = el.clientWidth; fn(); } }).observe(el); };
  function drag(el, fn, out){ const m = e => { const r = el.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, r); }; el.addEventListener('pointermove', m); el.addEventListener('pointerdown', m); el.addEventListener('pointerleave', () => out && out()); }
  // the logo's block: top, left and right faces
  function cube(g, x, y, s, c = ['#ffb347', '#e2741a', '#b8560c']){ const h = s * .98, f = (p, k) => { g.fillStyle = c[k]; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
    f([[x, y - s], [x + h, y - s / 2], [x, y], [x - h, y - s / 2]], 0); f([[x - h, y - s / 2], [x, y], [x, y + s], [x - h, y + s / 2]], 1); f([[x + h, y - s / 2], [x, y], [x, y + s], [x + h, y + s / 2]], 2); }
  /* Line chart in the style of "Bitcoin is growing up". o: {x: [from, to], y: [lo, hi], log, yt: [[v, label]], xt: [[x, label]], pad: right margin,
     lines: [{p: [[x, y]…], c, w, dash, t (end label), tc}], areas: [{p: [[x, lo, hi]…], c}], bars: [{x0, x1, c}], dots: [{x, y, c, t}], tip: x => html or null, snap: x => x} */
  function chart(svg, o){
    const box = svg.parentElement; let tip = box.querySelector('.gu-p'); if (!tip){ tip = document.createElement('div'); tip.className = 'gu-p'; tip.hidden = true; box.append(tip); }
    let hx = null, S = o;
    const draw = () => { const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const sm = W < 600, L = S.left || 52, R = typeof S.pad === 'function' ? S.pad(sm) : S.pad ?? (sm ? 14 : 20), f = S.log ? Math.log : v => v, [lo, hi] = S.y.map(f);
      const X = v => L + (W - L - R) * (v - S.x[0]) / (S.x[1] - S.x[0]), Y = v => 14 + (H - 46) * (1 - (Math.min(Math.max(f(v), lo), hi) - lo) / (hi - lo)); svg._ = {X, W, L, R};
      let h = ''; (S.bars || []).forEach(b => h += `<rect x="${X(b.x0).toFixed(1)}" y="14" width="${Math.max(1, X(b.x1) - X(b.x0)).toFixed(1)}" height="${H - 46}" style="fill:${b.c}"/>`);
      S.yt.forEach(([v, t, z]) => h += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="${z ? 'z' : 'g'}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${t}</text>`);
      (typeof S.xt === 'function' ? S.xt(sm) : S.xt).forEach(([v, t]) => h += `<text x="${X(v)}" y="${H - 8}" text-anchor="${X(v) > W - R - 20 ? 'end' : X(v) < L + 14 ? 'start' : 'middle'}">${t}</text>`);
      (S.areas || []).forEach(a => h += `<path style="stroke:none;fill:${a.c}" d="M${a.p.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[2]).toFixed(1)).join('L')}L${a.p.slice().reverse().map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L')}Z"/>`);
      const lb = []; S.lines.forEach(l => { const k = Math.max(1, Math.floor(l.p.length / 700)); let on = false, d = ''; l.p.forEach((q, i) => { if (i % k && i < l.p.length - 1) return; if (q[1] == null){ on = false; return; } d += (on ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); on = true; });
        h += `<path d="${d}" style="stroke:${l.c};stroke-width:${l.w || 2.4};${l.dash ? 'stroke-dasharray:5 5;' : ''}"/>`; if (l.t){ const e = l.p[l.p.length - 1]; lb.push({t: l.t, c: l.tc || l.c, x: X(e[0]) + 8, y: Y(e[1]) + 4}); } });
      lb.sort((a, b) => a.y - b.y).forEach((a, i) => { if (i && Math.abs(a.x - lb[i - 1].x) < 70 && a.y - lb[i - 1].y < 17) a.y = lb[i - 1].y + 17; });
      (S.dots || []).forEach(q => h += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${q.r || 6}" style="fill:${q.c};stroke:var(--bg);stroke-width:2.5"/>` + (q.t ? `<text x="${X(q.x)}" y="${Y(q.y) - 12}" text-anchor="${X(q.x) > W - 90 ? 'end' : 'middle'}" style="font-weight:800;fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:4px">${q.t}</text>` : ''));
      lb.forEach(l => h += `<text x="${l.x}" y="${l.y}" style="font-size:14px;font-weight:800;fill:${l.c};paint-order:stroke;stroke:var(--bg);stroke-width:4px">${l.t}</text>`);
      if (hx != null) h += `<line x1="${X(hx)}" x2="${X(hx)}" y1="8" y2="${H - 32}" class="z"/>`; svg.innerHTML = h;
      const t = hx == null || !S.tip ? null : S.tip(hx); tip.hidden = !t; if (t){ tip.innerHTML = t; const px = X(hx); tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, px > W / 2 ? px - tip.offsetWidth - 14 : px + 14)) + 'px'; } };
    drag(svg, x => { const q = svg._; if (!q) return; const v = S.x[0] + (x - q.L) / (q.W - q.L - q.R) * (S.x[1] - S.x[0]); hx = v < S.x[0] || v > S.x[1] ? null : S.snap ? S.snap(v) : v; draw(); }, () => { hx = null; draw(); });
    resize(box, draw); draw(); return {set(n){ S = Object.assign({}, S, n); draw(); }, draw};
  }
  const fail = (id, what) => e => { console.error(e); const s = document.getElementById(id); if (s) s.textContent = `${what} didn’t load. Please refresh the page.`; };
  const toggle = (el, fn) => { el.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.k); }); };
  return {still, MON, DAY, ms, date, usd, pct, load, ease, seen, loop, run, ctx, resize, drag, cube, chart, fail, toggle, $: i => document.getElementById(i)};
})();
