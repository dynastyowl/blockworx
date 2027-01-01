/* The Keys and Bones flag: a block-shaped skull with a bitcoin symbol over crossed bones that end in keys. Our own drawing.
   BWFlag.wave and BWFlag.pole draw it on any canvas; <canvas data-flag> gets a whole flag on a mast. */
(function(){
  const img = new Image(), wait = []; let ok = false;
  const wave = (g, X, Y, w, h, T) => {
    if (!ok) return; X = Math.round(X); w = Math.round(w);
    for (let k = 0; k < w; k += 2){
      const u = k / w, z = Math.min(2, w - k), a = u * 7 - T * 2.6, e = Math.min(1, u * 2.2), y = Y + Math.sin(a) * h * .07 * e, v = Math.cos(a) * e;
      g.drawImage(img, u * 900, 0, z / w * 900, 600, X + k, y, z, h);
      g.fillStyle = v > 0 ? `rgba(0,0,0,${.26 * v})` : `rgba(255,255,255,${-.12 * v})`; g.fillRect(X + k, y, z, h);
    }
  };
  const pole = (g, x, y, m, h, knob = '#f7931a') => { g.fillStyle = '#8a5233'; g.fillRect(x, y, m, h); g.fillStyle = '#55301f'; g.fillRect(x, y, m * .4, h); g.fillStyle = knob; g.beginPath(); g.arc(x + m / 2, y, m * .95, 0, 7); g.fill(); };
  window.BWFlag = {wave, pole, ready: f => ok ? f() : wait.push(f)};
  img.onload = () => { ok = true; wait.forEach(f => f()); };
  img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 300 200"><path fill="#121115" d="M0 0h300v200H0z"/><g fill="#fff3df"><g transform="rotate(27 150 120)"><path d="M48 120H250" stroke="#fff3df" stroke-width="13"/><circle cx="44" cy="111" r="11"/><circle cx="44" cy="129" r="11"/><path d="M222 126v20h10v-9h8v9h10v-20z"/><circle cx="252" cy="120" r="6.5"/></g><g transform="rotate(-27 150 120)"><path d="M48 120H250" stroke="#fff3df" stroke-width="13"/><circle cx="44" cy="111" r="11"/><circle cx="44" cy="129" r="11"/><path d="M222 114v-20h10v9h8v-9h10v20z"/><circle cx="252" cy="120" r="6.5"/></g></g><g transform="translate(150 96) scale(.84) translate(-150 -96)"><path fill="#fff3df" stroke="#121115" stroke-width="9" paint-order="stroke" d="M150 20L201 48Q207 52 207 60V104Q207 112 200 117L182 128V150Q182 157 175 157H125Q118 157 118 150V128L100 117Q93 112 93 104V60Q93 52 99 48Z"/><path fill="#121115" d="M110 88l28 9v12l-12 7-16-9zM190 88l-28 9v12l12 7 16-9zM150 114l8 14h-16zM133 139h4v18h-4zM148 139h4v18h-4zM163 139h4v18h-4z"/><path fill="none" stroke="#f7931a" stroke-width="6.5" d="M142 44V80M136 44H153a8.5 8.5 0 0 1 0 17H142M153 61h2a9.5 9.5 0 0 1 0 19H136M147 36v8M155 36v8M147 80v8M155 80v8"/></g></svg>');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('canvas[data-flag=""]').forEach(c => {
    const g = c.getContext('2d'); let on = false;
    const draw = T => { const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d)){ c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const m = Math.max(9, w * .022), W = w * .93 - m; pole(g, w * .03, h * .05, m, h, c.dataset.knob); wave(g, w * .03 + m, h * .13, W, W * 2 / 3, T); };
    const step = n => { if (!on) return; draw(n / 1000); requestAnimationFrame(step); };
    new ResizeObserver(() => draw(1)).observe(c); BWFlag.ready(() => draw(1));
    if (!still) new IntersectionObserver(e => { const v = e[e.length - 1].isIntersecting; if (v && !on){ on = true; requestAnimationFrame(step); } else if (!v) on = false; }).observe(c);
  });
})();
