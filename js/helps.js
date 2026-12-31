// Who bitcoin helps. The stories are in pages/who-bitcoin-helps.html (data-at = longitude,latitude); this draws the map and links the dots to them.
(() => {
  const {$, load, ctx, loop, still, resize, drag, cube} = BWF, A = [...document.querySelectorAll('.wh')], cv = $('whC'), P = A.map(a => a.dataset.at.split(',').map(Number)); let M = null, bg = null, on = 0, hov = -1, L = null, last = 0, pin = false;
  $('whB').innerHTML = A.map((a, i) => `<button data-k="${i}" aria-pressed="${!i}">${a.dataset.n}</button>`).join('');
  // the map runs from 25° west to 105° east, where all the stories are
  const view = (w, h) => { const sm = w < 700, c = sm ? 42 : 40, m = 10, s = Math.min(h / 104, w / (sm ? 108 : 150)); return {s, x: v => w / 2 + (v - c) * s, y: v => h / 2 - (v - m) * s * 1.04}; };
  const land = (w, h) => { const V = view(w, h), d = Math.min(2, devicePixelRatio || 1); bg = document.createElement('canvas'); bg.width = w * d; bg.height = h * d; const g = bg.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    // fill the land with small dots, using the outlines as a mask
    g.beginPath(); M.land.forEach(r => { let lo = 1e9, hi = -1e9, b = 1e9, t = -1e9; for (let i = 0; i < r.length; i += 2){ lo = Math.min(lo, r[i]); hi = Math.max(hi, r[i]); b = Math.min(b, r[i + 1]); t = Math.max(t, r[i + 1]); } if (hi - lo > 300 * M.scale && t - b < 10 * M.scale) return;   // small islands split by the date line would draw a stripe across the map
      for (let i = 0; i < r.length; i += 2){ const x = V.x(r[i] / M.scale), y = V.y(r[i + 1] / M.scale); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }); g.save(); g.clip('evenodd'); g.fillStyle = '#4a4a54'; const q = Math.max(6, V.s * 1.35); for (let y = 0; y < h; y += q) for (let x = (Math.round(y / q) % 2) * q / 2; x < w; x += q){ g.beginPath(); g.arc(x, y, q * .24, 0, 7); g.fill(); } g.restore(); };
  const paint = t => { const [g, w, h] = ctx(cv); if (!M) return; if (!bg || bg._w !== w + h){ land(w, h); bg._w = w + h; } const V = view(w, h); g.drawImage(bg, 0, 0, w, h);
    if (!still && !pin && t - last > 3200){ last = t; pick((on + 1) % A.length); }
    P.forEach((p, i) => { const x = V.x(p[0]), y = V.y(p[1]), hot = i === on || i === hov, k = still ? .5 : (t / 2200 + i * .37) % 1, R = hot ? 54 : 30, gl = g.createRadialGradient(x, y, 0, x, y, R); gl.addColorStop(0, `rgba(247,147,26,${hot ? .5 : .28})`); gl.addColorStop(1, 'rgba(247,147,26,0)'); g.fillStyle = gl; g.fillRect(x - R, y - R, 2 * R, 2 * R);
      g.strokeStyle = `rgba(255,179,71,${(1 - k) * (hot ? .9 : .4)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 8 + k * (hot ? 34 : 18), 0, 7); g.stroke(); cube(g, x, y, hot ? 9 : 6); });
    const p = P[on], x = V.x(p[0]), y = V.y(p[1]), n = A[on].dataset.n; g.font = '800 17px Archivo,sans-serif'; const tw = g.measureText(n).width, lx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, x)); g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#0e0e10'; g.lineJoin = 'round'; g.strokeText(n, lx, y - 24); g.fillStyle = '#fff'; g.fillText(n, lx, y - 24); };
  const pick = i => { on = i; [...$('whB').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); if (still) paint(0); };
  const go = i => { pin = true; pick(i); A[i].scrollIntoView({behavior: still ? 'auto' : 'smooth', block: 'start'}); };
  $('whB').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.k); });
  const near = (x, y, r) => { const V = view(r.width, r.height); let b = -1, d = 34; P.forEach((p, i) => { const q = Math.hypot(V.x(p[0]) - x, V.y(p[1]) - y); if (q < d){ d = q; b = i; } }); return b; };
  drag(cv, (x, y, r) => { hov = near(x, y, r); cv.style.cursor = hov >= 0 ? 'pointer' : 'default'; }, () => { hov = -1; }); cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), i = near(e.clientX - r.left, e.clientY - r.top, r); if (i >= 0) go(i); });
  load('map-shapes').then(j => { M = j; if (still) paint(0); else L = loop(cv, paint); resize(cv, () => paint(performance.now())); }).catch(e => console.error(e));
})();
