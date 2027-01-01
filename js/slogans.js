// Motion for the slogan sections (css/slogans.css). Canvases pause off screen; reduced motion gets one still frame.
(function(){
  if (window.BWSlogans) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver;
  if (!still) document.documentElement.classList.add('sl-js');
  const words = p => { let i = 0; p.innerHTML = p.innerHTML.replace(/(<em>)?([^\s<]+)(<\/em>)?/g, (m, a, w) => `<span class="sl-w${a ? ' sl-o' : ''}" style="--i:${i++}">${w}</span>`); };
  // Runs draw(t, dt) at about 40 frames a second while the canvas is on screen.
  function loop(cv, draw){
    const g = cv.getContext('2d'); let w = 0, h = 0, on = false, last = 0, t = 0, first = false;
    const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; if (!r.width) return; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); draw(g, w, h, still ? 99 : t); };
    new ResizeObserver(size).observe(cv);
    if (still) return size;
    const step = n => { if (!on) return; requestAnimationFrame(step); if (n - last < 24) return; t += Math.min(.06, (n - last) / 1000); last = n; g.clearRect(0, 0, w, h); draw(g, w, h, t); };
    new IntersectionObserver(e => { const v = e[e.length - 1]; const now = v.isIntersecting && (first || v.intersectionRatio > .25); if (now && !on){ first = on = true; last = performance.now(); requestAnimationFrame(step); } else if (!v.isIntersecting) on = false; }, {threshold: [0, .26]}).observe(cv);
  }
  // A field of 3D blocks that rises into place, rolls slowly and lifts under the pointer.
  function cubes(cv){
    const dark = cv.dataset.field === 'dark', host = cv.closest('.sl');
    const C = dark ? {t: '#2b2b33', l: '#1b1b21', r: '#141418'} : {t: '#ffb95c', l: '#d9770b', r: '#b85f05'}, L = {t: '#ffb347', l: '#f08a12', r: '#c56a08'};
    let px = -1e4, py = -1e4, lift = {};
    if (!still && matchMedia('(hover: hover)').matches){
      host.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; });
      host.addEventListener('pointerleave', () => { px = py = -1e4; });
    }
    const redraw = loop(cv, (g, w, h, t) => {
      const ph = w < 760, s = ph ? 27 : 41, a = s * .866, n = ph ? 10 : 13, ox = ph ? w * .56 : w * .85, oy = ph ? h - n * s * .72 : h * .5 - n * s * .42;
      const face = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
      const fl = cv.dataset.flag && window.BWFlag, fi = ph ? 3 : 4, fj = ph ? 6 : 9; let base = null;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){
        const seed = (i * 73 + j * 151 + i * j * 17) % 97, k = i * n + j, x = ox + (i - j) * a, y0 = oy + (i + j) * s * .5;
        const wait = (i + j) * .055 + seed * .004, e = Math.max(0, Math.min(1, (t - wait) / .8)), up = 1 - Math.pow(1 - e, 3);
        const d = Math.hypot(px - x, (py - y0) * 1.4), want = d < 150 ? (1 - d / 150) * s * 1.7 : 0;
        lift[k] = (lift[k] || 0) + (want - (lift[k] || 0)) * .14;
        const H = up * (s * (.25 + seed / 97 * 1.15) + Math.sin(t * .9 + i * .55 + j * .4) * s * .28 + s * .3) + lift[k], y = y0 - H;
        if (up < .01) continue;
        const c = dark && ((fl && i === fi && j === fj) || (seed % 11 === 0 && (ph || x > w * .68)) || lift[k] > s * .35) ? L : C;
        face(c.l, [[x - a, y + s * .5], [x, y + s], [x, y + s + H], [x - a, y + s * .5 + H]]);
        face(c.r, [[x + a, y + s * .5], [x, y + s], [x, y + s + H], [x + a, y + s * .5 + H]]);
        face(c.t, [[x, y], [x + a, y + s * .5], [x, y + s], [x - a, y + s * .5]]);
        if (fl && i === fi && j === fj) base = [x, y + s * .5];
      }
      if (fl && base){  // the flag (js/flag.js), run up the pole once its block has risen
        const q = Math.max(0, Math.min(1, (t - 1.3) / 1.1)), up = 1 - Math.pow(1 - q, 3), m = ph ? 6 : 10, W = ph ? Math.min(190, w * .5) : Math.min(370, w - base[0] - 30), P = W * (ph ? 1.05 : 1.1), top = base[1] - P;
        if (q > 0){ fl.pole(g, base[0] - m / 2, base[1] - P * Math.min(1, q * 3), m, P * Math.min(1, q * 3)); g.globalAlpha = Math.min(1, q * 2); fl.wave(g, base[0] + m / 2, top + 14 + (1 - up) * P * .35, W, W * 2 / 3, t); g.globalAlpha = 1; }
      }
    });
    if (redraw && cv.dataset.flag && window.BWFlag) BWFlag.ready(redraw);
  }
  // Hourglass: sand runs out, then it turns over.
  function glass(cv){
    loop(cv, (g, w, h, t) => {
      const T = 15, c = still ? .45 : (t % T) / T, run = Math.min(1, c / .92), turn = c > .92 ? (c - .92) / .08 : 0;
      const W = Math.min(w * .4, h * .3), H = h * .38, ink = '#141416', q = turn * turn * (3 - 2 * turn);
      g.save(); g.translate(w / 2, h / 2); g.rotate(q * Math.PI);
      const bulb = d => { g.beginPath(); g.moveTo(-W, d * H); g.bezierCurveTo(-W, d * H * .42, -5, d * H * .3, -5, 0); g.lineTo(5, 0); g.bezierCurveTo(5, d * H * .3, W, d * H * .42, W, d * H); g.closePath(); };
      g.fillStyle = '#ffffff40'; bulb(-1); g.fill(); bulb(1); g.fill();
      g.fillStyle = ink;
      g.save(); bulb(-1); g.clip(); const top = -H * .86 * Math.sqrt(1 - run); g.beginPath(); g.moveTo(-W, top - 2); g.quadraticCurveTo(0, top + 16 * Math.min(1, run * 6), W, top - 2); g.lineTo(W, 0); g.lineTo(-W, 0); g.fill(); g.restore();
      g.save(); bulb(1); g.clip(); const lvl = H - H * .8 * Math.pow(run, .7); g.beginPath(); g.moveTo(-W, H); g.lineTo(-W, Math.min(H, lvl + 34)); g.quadraticCurveTo(0, lvl - 22, W, Math.min(H, lvl + 34)); g.lineTo(W, H); g.fill();
      if (run < 1 && !turn) for (let i = 0; i < 16; i++){ const f = (t * 1.7 + i / 16) % 1; g.fillRect(Math.sin(i * 9) * 2.5 - 1.5, f * lvl, 3.2, 6); } g.restore();
      g.fillRect(-W - 12, -H - 12, W * 2 + 24, 13); g.fillRect(-W - 12, H - 1, W * 2 + 24, 13);
      g.strokeStyle = ink; g.lineWidth = 3; bulb(-1); g.stroke(); bulb(1); g.stroke(); g.restore();
    });
  }
  // Clock on the network page: one mark per second, and a new block drops in when miners find one.
  function clock(el){
    const svg = el.querySelector('.sl-clock'), marks = svg.querySelector('.sl-marks'), out = el.querySelector('.sl-since');
    let s = ''; for (let i = 0; i < 60; i++) s += `<line x1="120" y1="8" x2="120" y2="${i % 5 ? 18 : 25}" transform="rotate(${i * 6} 120 120)"/>`;
    marks.innerHTML = s; const L = [...marks.children]; let b = null, top = 0;
    const tick = () => { const n = Date.now() / 1000, el2 = b ? Math.max(0, Math.floor(n - b.timestamp)) : Math.floor(n), k = el2 % 60;
      L.forEach((l, i) => l.setAttribute('class', i === k ? 'now' : i < k ? 'on' : ''));
      if (b){ const m = Math.floor(el2 / 60); out.hidden = false; out.querySelector('b').textContent = (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(k).padStart(2, '0'); out.querySelector('span').textContent = 'since block ' + b.height.toLocaleString('en-US') + ' was found'; } };
    const got = x => { if (!x || !x.height || !x.timestamp || x.height < top) return; const fresh = top && x.height > top; top = x.height; b = x; tick();
      if (fresh && !still){ el.classList.remove('sl-hit'); void el.offsetWidth; el.classList.add('sl-hit'); } };
    window.addEventListener('bw:block', e => got(e.detail)); got(window.BWLive && window.BWLive.block); tick(); setInterval(tick, 1000);
  }
  function mount(root){
    const all = [...root.querySelectorAll('.sl, .mf-bars')]; if (root.matches && root.matches('.sl')) all.push(root);
    const io = still ? null : new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('sl-in'); io.unobserve(e.target); } }), {threshold: .3});
    all.forEach(el => {
      if (el.dataset.sl) return; el.dataset.sl = 1;
      el.querySelectorAll('[data-words]').forEach(words);
      el.querySelectorAll('canvas[data-field]').forEach(cubes);
      el.querySelectorAll('canvas[data-glass]').forEach(glass);
      if (el.matches('.sl-tick')) clock(el);
      if (io) io.observe(el);
      if (el.matches('.sl-close') && !still){ const w = [...el.querySelectorAll('.sl-w')], p = w[0].parentElement;
        const lit = () => { const r = p.getBoundingClientRect(), f = (innerHeight * .88 - r.top) / (r.height + innerHeight * .04); w.forEach((x, i) => x.classList.toggle('on', f > (i + .5) / w.length)); };
        addEventListener('scroll', lit, {passive: true}); addEventListener('resize', lit); lit(); }
    });
  }
  window.BWSlogans = {mount}; mount(document);
})();
