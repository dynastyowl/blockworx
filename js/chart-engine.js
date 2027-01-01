// Keys and Bones chart engine: canvas time-series charts with dual axes, log scales,
// percentile-colored dots, bars around a baseline, bands, reference lines, hover readout.
window.BWChart = (() => {
  let SYM = '$';   // currency symbol for money values; a spec converted to another currency sets spec.ccySym
  const DAY = 864e5, MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const STOPS = [[0,[40,60,255]],[.18,[0,160,255]],[.38,[20,200,120]],[.55,[170,225,40]],[.7,[255,210,30]],[.85,[255,130,20]],[1,[230,30,30]]];
  function ramp(p){
    if (p == null) return '#888';
    for (let i = 1; i < STOPS.length; i++) if (p <= STOPS[i][0]){
      const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], k = (p - a) / (b - a || 1);
      return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',')})`;
    }
    return 'rgb(230,30,30)';
  }
  function percentiles(vals){
    const idx = []; vals.forEach((v, i) => { if (v != null && isFinite(v)) idx.push(i); });
    idx.sort((a, b) => vals[a] - vals[b]);
    const out = new Array(vals.length).fill(null), n = idx.length - 1 || 1;
    idx.forEach((i, r) => out[i] = r / n);
    return out;
  }
  function fmt(v, o = {}){
    if (v == null || !isFinite(v)) return '–';
    if (o.signed && o.pct){ const a = Math.abs(v); return (v > 0 ? '+' : v < 0 ? '−' : '') + (a >= 1000 && o.compact ? Math.round(a / 1000) + 'K' : a >= 1000 ? Math.round(a).toLocaleString('en-US') : a >= 10 ? a.toFixed(0) : a.toFixed(1).replace(/\.0$/, '')) + '%'; }
    const pre = o.money ? SYM : '', suf = o.pct ? '%' : (o.suffix || '');
    const a = Math.abs(v);
    let s;
    if (o.si){ const x = a * (o.mult || 1), P = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y']; let k = 0, m = x; while (m >= 1000 && k < P.length - 1){ m /= 1000; k++; } return (v < 0 ? '−' : '') + (m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(0) : +m.toPrecision(2)) + ' ' + P[k] + o.si; }
    if (o.dec != null) s = a > 0 && a < 0.5 * 10 ** -o.dec ? String(+v.toPrecision(1)) : v.toFixed(o.dec);   // tiny values keep one significant digit instead of rounding to 0
    else if (a >= 1e12) s = (v / 1e12).toFixed(a >= 1e13 ? 0 : 1) + 'T';
    else if (a >= 1e9) s = (v / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'B';
    else if (a >= 1e6) s = (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
    else if (a >= 1e4) s = (v / 1e3).toFixed(0) + 'K';
    else if (a >= 1000) s = Math.round(v).toLocaleString('en-US');
    else if (a >= 100) s = v.toFixed(0);
    else if (a >= 10) s = v.toFixed(o.money ? 0 : 1);
    else if (a >= 1) s = v.toFixed(2);
    else if (a === 0) s = '0';
    else s = v.toPrecision(2);
    return (v < 0 && pre ? '−' + pre + s.replace('-', '') : pre + s) + suf;
  }
  function fmtFull(v, o = {}){
    if (v == null || !isFinite(v)) return '–';
    if (o.money) return SYM + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) + (o.suffix || '');
    if (o.pct) return v.toFixed(1) + '%';
    const a = Math.abs(v), d = o.dec != null ? o.dec : a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 3 : 4;
    return v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}) + (o.suffix || '');
  }
  function niceTicks(lo, hi, n){
    const span = hi - lo || 1, raw = span / n, m = Math.pow(10, Math.floor(Math.log10(raw)));
    const st = [1, 2, 2.5, 5, 10].map(k => k * m).find(s => span / s <= n) || 10 * m;
    const t = []; for (let v = Math.ceil(lo / st) * st; v <= hi + st * 1e-9; v += st) t.push(+v.toPrecision(12));
    return t;
  }
  function logTicks(lo, hi, maxN){
    const t = [], a = Math.floor(Math.log10(lo)), b = Math.ceil(Math.log10(hi));
    for (const mults of [[1, 2, 5], [1, 3], [1]]){
      t.length = 0;
      for (let e = a; e <= b; e++) for (const m of mults){ const v = m * Math.pow(10, e); if (v >= lo * 0.999 && v <= hi * 1.001) t.push(v); }
      if (t.length <= maxN) return t;
    }
    const step = Math.ceil(t.length / maxN); return t.filter((_, i) => i % step === 0);
  }
  // short form for labels: full value when it fits, compact when it is long ($991B, 2.4M BTC)
  const brief = (v, f) => { const t = fmtFull(v, f); return t.length > 13 ? fmt(v, Object.assign({}, f, {dec: undefined})) : t; };
  const CALM = '#9a9aa6';   // price line beside an indicator when the rainbow is off
  const solid = c => /^#f{6}[0-9a-f]{2}$/i.test(c) ? '#b4b4be' : /^#[0-9a-f]{8}$/i.test(c) ? c.slice(0, 7) : c;   // full-strength ink for a see-through line
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } };
  const lb = (arr, x) => { let lo = 0, hi = arr.length - 1; while (lo < hi){ const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
  const nearest = (arr, x) => { const i = lb(arr, x); return i > 0 && Math.abs(arr[i - 1] - x) <= Math.abs(arr[i] - x) ? i - 1 : i; };

  function create(wrap, spec){
    wrap.innerHTML = '<div class="bwc-top"><div class="bwc-legend"></div><div class="bwc-tools"></div></div><div class="bwc-plot"><canvas></canvas><div class="bwc-tip" hidden></div></div>';
    const cv = wrap.querySelector('canvas'), tip = wrap.querySelector('.bwc-tip'), screen = cv.getContext('2d');
    let ctx = screen;
    const legend = wrap.querySelector('.bwc-legend');
    const S = {spec, from: -Infinity, to: Infinity, hover: null, geo: null, base: [-Infinity, Infinity], zoomed: false, sel: null};
    const X = spec.X;
    if (spec.height){ const setH = () => { cv.style.height = (window.innerWidth < 900 ? spec.height[1] : spec.height[0]) + 'px'; }; setH(); window.addEventListener('resize', setH); }
    if (spec.lanes) legend.style.display = 'none';
    spec.series.forEach(s => { s.x = s.x || X; if (s.colorBy && !s._pc) s._pc = percentiles(s.colorBy); });
    // price drawn as rainbow dots beside an indicator starts as a quiet gray line; the Color price button brings the rainbow back
    const rainS = spec.colorbar && !spec.keepRainbow ? spec.series.find(s => s.type === 'dots' && s.colorBy && s.axis === 'right') : null;
    const setRain = on => { if (!rainS) return; S.rain = on; rainS.type = on ? 'dots' : 'line'; rainS.color = CALM; rainS.width = 1.3; spec.colorbar = on; };
    setRain(store('bw-rainbow') === '1');
    // ---- names and latest values at the line ends (wide charts with up to six lines); the rest stay in the legend ----
    const endName = s => s.name.replace(/\s*\([^)]*\)/g, '').trim();
    function ended(W){
      if (W < 620 || spec.lanes || spec.noEnds) return [];
      const c = spec.series.filter(s => s.name && !s.noLegend && ['line', 'dots', 'bars'].includes(s.type) && spec[s.axis || 'left']);
      return c.length > 6 || c.some(s => s.name.includes(' · ')) ? [] : c;
    }
    const legendFor = W => { const e = ended(W); return spec.lanes ? [] : spec.series.filter(s => s.name && !s.noLegend && !(e.includes(s) && endName(s) === s.name)); };
    const lastVal = (s, x1) => { const y = s.type === 'candles' ? s.c : s.y; if (!y) return -1; let i = Math.min(s.x.length - 1, lb(s.x, x1)); if (s.x[i] > x1) i--; while (i >= 0 && (y[i] == null || !isFinite(y[i]))) i--; return i; };
    let legKey = '';
    function paintLegend(W, x1){
      const L = legendFor(W), small = W < 620, vals = L.map(s => { if (!small || s.type === 'band' || !spec[s.axis || 'left']) return ''; const i = lastVal(s, x1); return i < 0 ? '' : brief((s.y || s.c)[i], s.fmt || spec[s.axis || 'left'].fmt); });
      const key = L.map((s, i) => s.name + s.type + vals[i]).join('|') + S.rain; if (key === legKey) return; legKey = key;
      legend.hidden = !L.length;
      legend.innerHTML = L.map((s, i) => {
        const sw = s.type === 'dots' && s.colorBy ? `<i style="background:linear-gradient(90deg,${ramp(0)},${ramp(.5)},${ramp(1)})"></i>` : s.type === 'bars' ? `<i style="background:${s.up || s.color || ramp(.7)}"></i>` : s.type === 'band' ? `<i style="background:${s.fill}"></i>` : `<i class="ln" style="border-color:${s.color}${s.dash ? ';border-top-style:dashed' : ''}"></i>`;
        return `<span>${sw}${s.name}${vals[i] ? ` <b>${vals[i]}</b>` : ''}</span>`;
      }).join('');
    }

    function extent(axis){
      const sp = spec[axis]; if (!sp) return null;
      let lo = Infinity, hi = -Infinity;
      for (const s of spec.series){
        if ((s.axis || 'left') !== axis || s.noScale || s.type === 'events') continue;
        const ys = s.type === 'band' ? [s.y0, s.y1] : s.type === 'candles' ? [s.h, s.l] : [s.y];
        const i0 = lb(s.x, Math.max(S.from, spec.xMin != null ? spec.xMin : -Infinity)), i1 = Math.min(s.x.length - 1, lb(s.x, S.to + 1) );
        for (const y of ys) for (let i = i0; i <= i1; i++){ const v = y[i]; if (v == null || !isFinite(v) || (sp.log && v <= 0)) continue; if (v < lo) lo = v; if (v > hi) hi = v; }
        if (s.type === 'bars' && s.base != null){ lo = Math.min(lo, s.base); hi = Math.max(hi, s.base); }
      }
      (spec.refs || []).filter(r => (r.axis || 'left') === axis && r.inScale !== false).forEach(r => { lo = Math.min(lo, r.v); hi = Math.max(hi, r.v); });
      if (sp.min != null) lo = sp.min; if (sp.max != null) hi = sp.max;
      if (!isFinite(lo)) { lo = sp.log ? 1 : 0; hi = sp.log ? 10 : 1; }
      const room = (spec.marks || []).some(m => (m.axis || 'left') === axis && m.x >= S.from && m.x <= S.to);   // space above and below for callouts
      if (sp.log){ lo = Math.max(lo, 1e-9); const k = room ? Math.pow(hi / lo, .09) : 1.15; return [lo / (room ? Math.max(1.15, Math.sqrt(k)) : k), hi * Math.max(1.15, k)]; }
      if (sp.growth){ const g = v => (1 + v / 100); lo = Math.max(lo, -99); return [(g(lo) / 1.15 - 1) * 100, (g(hi) * 1.15 - 1) * 100]; }
      const pad = (hi - lo) * (room ? 0.1 : 0.05) || Math.abs(hi) * 0.1 || 1;
      return [sp.min != null ? lo : lo - pad, sp.max != null ? hi : hi + pad];
    }

    const paintNow = (W, x1, off) => { if (!off) paintLegend(W, x1); };
    // out: {ctx, w, h} draws the chart at that size on another canvas (saved images) instead of on screen
    function draw(out){
      const off = out && out.ctx ? out : null; ctx = off ? off.ctx : screen;
      SYM = spec.ccySym || '$';
      const dpr = window.devicePixelRatio || 1, W = off ? off.w : cv.clientWidth, H = off ? off.h : cv.clientHeight; if (!W) return;
      if (!off){ cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); }
      const small = W < 560;
      const pt = (spec.vmarks || []).some(m => m.label) ? 32 : 14, pb = 34, ph = H - pt - pb;   // labelled marks get their own strip above the plot
      const xs = X.filter(x => x >= S.from && x <= S.to);
      const x0 = Math.max(spec.xMin != null ? spec.xMin : -Infinity, xs.length ? xs[0] : X[0]), x1 = xs.length ? xs[xs.length - 1] : X[X.length - 1];
      const ax = {};
      ctx.font = '12px Inter, system-ui, sans-serif';
      for (const a of ['left', 'right']){
        const sp = spec[a]; if (!sp) continue;
        const [lo, hi] = extent(a);
        const f = sp.log ? Math.log10 : sp.growth ? v => Math.log10(Math.max(1 + v / 100, 1e-4)) : v => v, flo = f(lo), fhi = f(hi);
        const A = ax[a] = {sp, lo, hi, y: v => pt + (1 - (f(Math.max(v, sp.log ? 1e-12 : -Infinity)) - flo) / (fhi - flo || 1)) * ph};
        let t = sp.ticks ? sp.ticks.filter(v => v >= lo && v <= hi) : sp.log ? (hi / lo < 4 ? niceTicks(lo, hi, small ? 4 : 6).filter(v => v > 0) : logTicks(lo, hi, small ? 6 : 9)) : niceTicks(lo, hi, small ? 5 : 7);
        if (sp.ticks && small && t.length > 6) t = t.filter((v, i) => v === 0 || i % 2 === 0);
        A.ticks = t.map(v => [v, fmt(v, small && sp.growth ? Object.assign({}, sp.fmt, {compact: true}) : sp.fmt)]).filter(([v]) => { const y = A.y(v); return y >= pt - 1 && y <= pt + ph + 1; });
        A.w = spec.lanes ? 0 : Math.max(0, ...A.ticks.map(q => ctx.measureText(q[1]).width));   // the margin fits the widest number, so nothing overlaps or gets cut off
        // with two axes, numbers take the color of the one line they belong to
        const own = spec.left && spec.right && !spec.lanes ? spec.series.filter(s => s.name && !s.noLegend && s.type !== 'band' && s.type !== 'events' && (s.axis || 'left') === a) : [];
        A.ink = own.length === 1 && own[0].type === 'line' && /^#[0-9a-f]{6}/i.test(own[0].color) ? solid(own[0].color) : '#8a8a94';
      }
      const pl = Math.max(small ? 40 : 56, ax.left ? ax.left.w + (small ? 12 : spec.left.label ? 32 : 14) : 0), cb = spec.colorbar ? 34 : 0;
      const pr = ax.right ? Math.max(small ? 40 : 56, ax.right.w + (small ? 10 : spec.right.label ? 30 : 12)) + cb : 16 + cb, pw = W - pl - pr;
      // room at the right end of the plot for the line-end labels
      const wrapName = t => { const o = ['']; t.split(' ').forEach(w => { const q = (o[o.length - 1] + ' ' + w).trim(); if (o[o.length - 1] && ctx.measureText(q).width > 92) o.push(w); else o[o.length - 1] = q; }); return o; };
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      const ends = ended(W).map(s => { const i = lastVal(s, x1); if (i < 0 || s.x[i] < x0) return null; const v = s.y[i], A = ax[s.axis || 'left'], t = wrapName(endName(s)), val = brief(v, s.fmt || A.sp.fmt);
        return {s, x: s.x[i], y: A.y(v), t, val, w: Math.max(ctx.measureText(val).width, ...t.map(q => ctx.measureText(q).width)), h: t.length * 14 + 14, c: s.type === 'bars' ? (s.colorBy ? '#d9d9e0' : v >= (s.base || 0) ? s.up || s.color : s.down || s.color) : s.type === 'dots' ? '#d9d9e0' : s.color}; }).filter(Boolean);
      const gut = ends.some(e => (e.x - x0) / (x1 - x0 || 1) > .97) ? Math.min(130, Math.max(...ends.map(e => e.w)) + 16) : 0, dw = pw - gut;
      const sx = x => pl + (x - x0) / (x1 - x0 || 1) * dw;
      paintNow(W, x1, off);
      // lanes: each series with lane:k gets its own 0-100 strip stacked top to bottom
      const lanes = [];
      if (spec.lanes){
        const gap = small ? 8 : 12, wsum = spec.lanes.reduce((a, l) => a + (l.weight || 1), 0), avail = ph - gap * (spec.lanes.length - 1);
        let top = pt;
        spec.lanes.forEach(l => { const h = avail * (l.weight || 1) / wsum, t = top, ih = h - 22; lanes.push({...l, t, h, y: v => t + 20 + (1 - Math.max(0, Math.min(100, v)) / 100) * ih}); top += h + gap; });
      }
      if (!off) S.geo = {sx, ax, pl, pt, pw: dw, ph, x0, x1};
      ctx.font = '12px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      // zones
      if (!spec.lanes) (spec.zones || []).forEach(z => { const A = ax[z.axis || 'left']; const ya = A.y(Math.min(z.to, A.hi)), yb = A.y(Math.max(z.from, A.lo)); ctx.fillStyle = z.color; ctx.fillRect(pl, ya, pw, yb - ya); });
      // y grid + labels
      for (const a of ['left', 'right']){
        const A = ax[a]; if (!A || spec.lanes) continue;
        ctx.textAlign = a === 'left' ? 'right' : 'left';
        A.ticks.forEach(([v, t]) => {
          const y = A.y(v);
          if (a === 'left' || !ax.left){ ctx.strokeStyle = '#24242b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + pw, y); ctx.stroke(); }
          ctx.fillStyle = A.ink; ctx.fillText(t, a === 'left' ? pl - 8 : pl + pw + 8, y);
        });
      }
      // x labels
      ctx.fillStyle = '#8a8a94'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      if (spec.xType === 'num'){
        niceTicks(x0, x1, small ? 5 : 9).filter(v => !spec.xInt || Number.isInteger(v)).forEach(v => { const x = sx(v); ctx.fillText(spec.xName === 'Year' ? String(v) : fmt(v), x, H - 12); ctx.strokeStyle = '#1c1c22'; ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + ph); ctx.stroke(); });
        if (spec.xLabel){ ctx.fillText('', 0, 0); }
      } else {
        const d0 = new Date(x0), d1 = new Date(x1), yrs = d1.getUTCFullYear() - d0.getUTCFullYear();
        let ticks = [];
        if (x1 - x0 < 800 * DAY && typeof window !== 'undefined' && window.BWRange){ ticks = window.BWRange.ticks(x0, x1, small); }
        else if (x1 - x0 < 800 * DAY){ const stepM = (x1 - x0) < 200 * DAY ? 1 : small ? 3 : 2; for (let d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)); d <= d1; d.setUTCMonth(d.getUTCMonth() + stepM)) ticks.push([d.getTime(), d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : MON[d.getUTCMonth()]]); }
        else { const every = Math.max(1, Math.ceil(yrs / (small ? 5 : 14))); for (let y = d0.getUTCFullYear() + 1; y <= d1.getUTCFullYear(); y++) if (y % every === 0) ticks.push([Date.UTC(y, 0, 1), String(y)]); }
        ticks.forEach(([t, l]) => { const x = sx(t); ctx.strokeStyle = '#1c1c22'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + ph); ctx.stroke(); ctx.fillText(l, x, H - 12); });
      }
      ctx.save(); ctx.beginPath(); ctx.rect(pl, pt, pw, ph); ctx.clip();
      // shaded x spans
      (spec.shadeX || []).forEach(([a, b]) => { if (b < x0 || a > x1) return; const xa = sx(Math.max(a, x0)), xb = sx(Math.min(b, x1)); ctx.fillStyle = 'rgba(247,147,26,.07)'; ctx.fillRect(xa, pt, xb - xa, ph); });
      // pillars: a glowing column from the price down to the axis on each marked day
      if (spec.pillars && !lanes.length){ const P = spec.pillars, A = ax[P.axis || 'left']; if (A){ const i0 = Math.max(0, lb(X, x0)), i1 = Math.min(X.length - 1, lb(X, x1)), bw = Math.max(1, dw / Math.max(1, i1 - i0)), g = ctx.createLinearGradient(0, pt, 0, pt + ph); g.addColorStop(0, `rgba(${P.color},.75)`); g.addColorStop(1, `rgba(${P.color},.04)`); ctx.fillStyle = g;
        for (let i = i0; i <= i1; i++) if (P.on[i] && P.y[i] != null){ const y = A.y(P.y[i]); ctx.fillRect(sx(X[i]) - bw / 2, y, bw, pt + ph - y); } } }
      // vertical markers
      (spec.vmarks || []).forEach(m => { if (m.x < x0 || m.x > x1) return; const x = sx(m.x); ctx.strokeStyle = m.color || '#55555f'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + ph); ctx.stroke(); ctx.setLineDash([]); });
      // lane frames
      lanes.forEach(L => {
        const y0 = L.y(100), y1 = L.y(0);
        ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.fillRect(pl, L.t, pw, L.h);
        (spec.zones || []).forEach(z => { const ya = L.y(z.to), yb = L.y(z.from); ctx.fillStyle = z.color; ctx.fillRect(pl, ya, pw, yb - ya); });
        ctx.strokeStyle = '#2a2a32'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(pl, L.y(50)); ctx.lineTo(pl + pw, L.y(50)); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#2e2e36'; ctx.beginPath(); ctx.moveTo(pl, y1 + .5); ctx.lineTo(pl + pw, y1 + .5); ctx.stroke();
      });
      // series
      for (const s of spec.series){
        const L = s.lane != null ? lanes[s.lane] : null;
        const A = L ? {sp: {}, y: L.y} : ax[s.axis || 'left']; if (!A) continue;
        const i0 = Math.max(0, lb(s.x, x0) - 1), i1 = Math.min(s.x.length - 1, lb(s.x, x1) + 1);
        if (s.type === 'band'){
          for (let i = i0; i < i1; i++){
            const a0 = s.y0[i], b0 = s.y1[i], a1 = s.y0[i + 1], b1 = s.y1[i + 1];
            if ([a0, b0, a1, b1].some(v => v == null || !isFinite(v))) continue;
            ctx.fillStyle = s.neg && a0 < b0 ? s.neg : s.fill;
            ctx.beginPath(); ctx.moveTo(sx(s.x[i]), A.y(a0)); ctx.lineTo(sx(s.x[i + 1]), A.y(a1)); ctx.lineTo(sx(s.x[i + 1]), A.y(b1)); ctx.lineTo(sx(s.x[i]), A.y(b0)); ctx.closePath(); ctx.fill();
          }
        } else if (s.type === 'bars'){
          const n = Math.max(1, i1 - i0), bw = Math.max(1, dw / n * (s.widthK || 1)), base = s.base != null ? s.base : 0, yb = A.y(base);
          for (let i = i0; i <= i1; i++){ const v = s.y[i]; if (v == null || !isFinite(v)) continue; const y = A.y(v); ctx.fillStyle = s.colorBy ? ramp(s._pc[i]) : v >= base ? (s.up || s.color) : (s.down || s.color); ctx.fillRect(sx(s.x[i]) - bw / 2, Math.min(y, yb), bw, Math.max(1, Math.abs(yb - y))); }
        } else if (s.type === 'candles'){
          const n = Math.max(1, i1 - i0 + 1), bw = Math.max(3, dw / n * 0.6);
          for (let i = i0; i <= i1; i++){ const up = s.c[i] >= s.o[i]; ctx.strokeStyle = ctx.fillStyle = up ? '#3ddc84' : '#ff5c5c'; const x = sx(s.x[i]); ctx.beginPath(); ctx.moveTo(x, A.y(s.h[i])); ctx.lineTo(x, A.y(s.l[i])); ctx.stroke(); const ya = A.y(Math.max(s.o[i], s.c[i])), yb2 = A.y(Math.min(s.o[i], s.c[i])); ctx.fillRect(x - bw / 2, ya, bw, Math.max(1, yb2 - ya)); }
        } else if (s.type === 'dots'){
          const n = i1 - i0, r = s.r || (n > 3000 ? 1.6 : n > 800 ? 2.2 : 3);
          for (let i = i0; i <= i1; i++){ const v = s.y[i]; if (v == null || !isFinite(v)) continue; ctx.fillStyle = s.colorBy ? ramp(s._pc[i]) : s.color; ctx.beginPath(); ctx.arc(sx(s.x[i]), A.y(v), r, 0, 6.2832); ctx.fill(); }
        } else if (s.type === 'events'){
          (s.events || []).forEach(e => { if (e.x < x0 || e.x > x1) return; const x = sx(e.x), y = A.y(e.y); ctx.fillStyle = e.color || s.color; ctx.beginPath(); if (e.up){ ctx.moveTo(x, y + 6); ctx.lineTo(x - 6, y + 16); ctx.lineTo(x + 6, y + 16); } else { ctx.moveTo(x, y - 6); ctx.lineTo(x - 6, y - 16); ctx.lineTo(x + 6, y - 16); } ctx.fill(); });
        } else {
          if (L){
            ctx.fillStyle = s.color + '2e'; ctx.beginPath(); let st = null, lx = null;
            for (let i = i0; i <= i1; i++){ const v = s.y[i]; if (v == null){ if (st != null){ ctx.lineTo(lx, L.y(0)); ctx.lineTo(st, L.y(0)); ctx.closePath(); st = null; } continue; } const X2 = sx(s.x[i]), Y2 = L.y(v); if (st == null){ ctx.moveTo(X2, L.y(0)); ctx.lineTo(X2, Y2); st = X2; } else ctx.lineTo(X2, Y2); lx = X2; }
            if (st != null){ ctx.lineTo(lx, L.y(0)); ctx.lineTo(st, L.y(0)); ctx.closePath(); } ctx.fill();
          }
          ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 1.6; ctx.setLineDash(s.dash ? [5, 4] : []); ctx.lineJoin = 'round';
          ctx.beginPath(); let on = false;
          for (let i = i0; i <= i1; i++){ const v = s.y[i]; if (v == null || !isFinite(v) || (A.sp.log && v <= 0)){ on = false; continue; } const X2 = sx(s.x[i]), Y2 = A.y(v); if (on) ctx.lineTo(X2, Y2); else { ctx.moveTo(X2, Y2); on = true; } }
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      // reference lines
      const refBoxes = [];
      (spec.refs || []).forEach(r => { const A = ax[r.axis || 'left']; if (!A || r.v < A.lo || r.v > A.hi) return; const y = A.y(r.v); ctx.strokeStyle = r.color || '#e6e6ea'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + pw, y); ctx.stroke(); ctx.setLineDash([]); if (r.label){ ctx.fillStyle = r.color || '#e6e6ea'; ctx.textAlign = 'left';
        // label sits above its line unless that clips the top of the plot or collides with a label already drawn
        const clash = ty => refBoxes.some(b => Math.abs(b - ty) < 14);
        let ty = y - 3, base = 'bottom';
        if (y - 15 < pt || clash(ty - 6)){ ty = y + 3; base = 'top'; if (clash(ty + 6)){ ty = y - 3; base = 'bottom'; } }
        refBoxes.push(base === 'bottom' ? ty - 6 : ty + 6);
        ctx.textBaseline = base; ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(14,14,18,.8)'; ctx.lineWidth = 3.5; ctx.strokeText(r.label, pl + 6, ty); ctx.restore(); ctx.fillText(r.label, pl + 6, ty); } });
      // zoom selection
      if (S.sel && !off){ const a = Math.min(...S.sel), b = Math.max(...S.sel); ctx.fillStyle = 'rgba(247,147,26,.16)'; ctx.fillRect(a, pt, b - a, ph); ctx.fillStyle = 'rgba(247,147,26,.9)'; ctx.fillRect(a, pt, 1.5, ph); ctx.fillRect(b - 1.5, pt, 1.5, ph); }
      // hover
      if (S.hover != null && !off){ const x = sx(S.hover); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + ph); ctx.stroke(); }
      ctx.restore();
      // labels for vertical marks sit in the strip above the plot, so no line can run through them
      let lastR = -Infinity;
      (spec.vmarks || []).forEach(m => {
        if (!m.label || m.x < x0 || m.x > x1) return;
        const x = sx(m.x), t = small ? m.label.replace(/^(\d)\w\w halving$/, 'H$1') : m.label;
        ctx.font = (small ? '11px' : '12px') + ' Inter, system-ui, sans-serif';
        const w = ctx.measureText(t).width;
        let lx = x + 4; if (lx + w > pl + pw) lx = x - 4 - w;
        if (lx < lastR + 6) return;
        ctx.fillStyle = '#9a9aa5'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, lx, pt - 9);
        ctx.strokeStyle = m.color || '#55555f'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x, pt - 6); ctx.lineTo(x, pt); ctx.stroke(); ctx.setLineDash([]);
        lastR = lx + w;
      });
      // line-end labels: pushed apart so they never overlap, with a short lead when moved
      const inG = ends.filter(e => gut && (e.x - x0) / (x1 - x0 || 1) > .97).sort((a, b) => a.y - b.y);
      inG.forEach(e => { e.y = Math.max(pt, Math.min(pt + ph, e.y)); e.c0 = e.y; });
      for (let k = 0; k < 60; k++){ let mv = false; inG.forEach((e, i) => { const p = inG[i - 1]; if (p){ const need = (p.h + e.h) / 2 + 3 - (e.c0 - p.c0); if (need > .5){ p.c0 -= need / 2; e.c0 += need / 2; mv = true; } } e.c0 = Math.max(pt + e.h / 2, Math.min(pt + ph - e.h / 2, e.c0)); }); if (!mv) break; }
      ctx.save(); ctx.lineJoin = 'round'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      
      ends.forEach(e => { const g = inG.includes(e), px = sx(e.x), c = solid(e.c), tx = g ? pl + dw + 11 : px + 8, cy = g ? e.c0 : Math.max(pt + e.h / 2, Math.min(pt + ph - e.h / 2, e.y));
        if (!g && tx + e.w > pl + pw) return;
        if (g && Math.abs(cy - e.y) > 9){ ctx.strokeStyle = c; ctx.globalAlpha = .45; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px + 3, e.y); ctx.lineTo(tx - 3, cy); ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, e.y, 3, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(14,14,18,.85)'; ctx.lineWidth = 4;
        [...e.t.map(t => [t, 600, c]), [e.val, 700, '#f1f1f5']].forEach(([t, w, col], i) => { const y = cy - e.h / 2 + 7 + i * 14; ctx.font = w + ' 12px Inter, system-ui, sans-serif'; ctx.strokeText(t, tx, y); ctx.fillStyle = col; ctx.fillText(t, tx, y); }); });
      // callouts: a few key moments explained on the plot, placed where they cover the least of the lines
      const mk = (spec.marks || []).filter(m => m.x >= x0 && m.x <= x1 && ax[m.axis || 'left']).slice(0, small ? 1 : 3);
      if (mk.length && !lanes.length){
        ctx.font = `600 ${small ? 11 : 12.5}px Inter, system-ui, sans-serif`;
        const key = [W, H, x0, x1, S.rain, mk.length, gut].join();
        if (!S.mk || S.mk.key !== key){
          const P = [];
          spec.series.forEach(s => { const A = ax[s.axis || 'left']; if (!A || !s.y || s.type === 'events') return; const a = Math.max(0, lb(s.x, x0)), b = Math.min(s.x.length - 1, lb(s.x, x1)), st = Math.max(1, Math.floor((b - a) / 2500)); for (let i = a; i <= b; i += st){ const v = s.y[i]; if (v != null && isFinite(v)) P.push([sx(s.x[i]), A.y(v)]); } });
          const used = refBoxes.map(y => [pl, y - 8, 130, 16]).concat([[pl, pt, 150, 24]]), hit = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
          S.mk = {key, at: mk.map(m => { const px = sx(m.x), py = ax[m.axis || 'left'].y(m.y), w = ctx.measureText(m.t).width + 8, h = 18; let best = null;
            for (const dy of [-24, 24, -40, 40, -60, 60, -84, 84, -112, 112]) for (const k of [-1.15, -.85, -.5, -.15, .15]){ const b = [px + w * k + (k > 0 ? 6 : k < -1 ? -6 : 0), py + dy - h / 2, w, h]; if (b[0] < pl + 4 || b[0] + w > pl + dw - 2 || b[1] < pt + 2 || b[1] + h > pt + ph - 2) continue;
              let sc = Math.abs(dy) * .4 + Math.abs(k + .5) * 4 + (m.up == null || m.up === dy < 0 ? 0 : 14); for (const q of P) if (q[0] > b[0] - 3 && q[0] < b[0] + w + 3 && q[1] > b[1] - 3 && q[1] < b[1] + h + 3) sc += 1.5; if (used.some(u => hit(u, b))) sc += 5000; if (!best || sc < best.sc) best = {sc, b}; }
            if (!best || best.sc >= 5000) return null; used.push(best.b); return {px, py, b: best.b, t: m.t}; })};
        }
        S.mk.at.forEach(m => { if (!m) return; const [bx, by, w, h] = m.b, up = by + h / 2 < m.py, ex = Math.max(bx + 6, Math.min(bx + w - 6, m.px)), ey = up ? by + h : by;
          ctx.strokeStyle = 'rgba(232,232,238,.65)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex, (ey + m.py) / 2, m.px, m.py + (up ? -5 : 5)); ctx.stroke();
          ctx.beginPath(); ctx.arc(m.px, m.py, 4, 0, 6.2832); ctx.fillStyle = '#121216'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.strokeStyle = 'rgba(14,14,18,.9)'; ctx.lineWidth = 5; ctx.strokeText(m.t, bx + 4, by + h / 2); ctx.fillStyle = '#fff'; ctx.fillText(m.t, bx + 4, by + h / 2); });
      }
      ctx.restore();
      // lane labels
      lanes.forEach((L, k) => {
        const s = spec.series.find(q => q.lane === k); if (!s) return;
        const iEnd = S.hover != null ? nearest(s.x, S.hover) : Math.min(s.x.length - 1, lb(s.x, x1 + 1)); let v = null; for (let i = iEnd; i >= 0 && v == null; i--) if (s.y[i] != null) v = s.y[i];
        ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = '600 12.5px Inter, system-ui, sans-serif';
        const lbl = L.name, tw = ctx.measureText(lbl).width;
        ctx.fillStyle = 'rgba(14,14,18,.85)'; ctx.fillRect(pl + 4, L.t + 2, tw + 60, 17);
        ctx.fillStyle = s.color; ctx.fillRect(pl + 8, L.t + 7, 8, 8);
        ctx.fillStyle = '#e8e8ee'; ctx.fillText(lbl, pl + 22, L.t + 11);
        if (v != null){ ctx.fillStyle = v >= 85 ? '#ff7a7a' : v <= 15 ? '#6cb6ff' : '#b8b8c2'; ctx.font = '700 12.5px Inter, system-ui, sans-serif'; ctx.fillText(v.toFixed(0), pl + 30 + tw, L.t + 11); }
        ctx.font = '10px Inter, system-ui, sans-serif'; ctx.fillStyle = '#6e6e78'; ctx.textAlign = 'right';
        ctx.fillText('100', pl - 6, L.y(100)); ctx.fillText('50', pl - 6, L.y(50)); ctx.fillText('0', pl - 6, L.y(0));
      });
      // credit, top left of the plot area (beside the first lane label on lane charts)
      if (!spec.noCredit && !off){
        let cx = pl + 8, cy = pt + 10;
        // step down past any reference-line label drawn at the left edge (text spans y-15..y-3)
        // refBoxes holds the vertical centre of each reference label (about 12px tall)
        for (let k = 0; k < 6 && refBoxes.some(m => Math.abs(cy - m) < 14); k++) cy = Math.max(...refBoxes.filter(m => Math.abs(cy - m) < 14)) + 15;
        if (lanes.length){ ctx.font = '600 12.5px Inter, system-ui, sans-serif'; cx = pl + 4 + ctx.measureText(lanes[0].name).width + 72; cy = lanes[0].t + 11; }
        ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 ${small ? 10.5 : 11.5}px Inter, system-ui, sans-serif`; ctx.lineJoin = 'round';
        const a = 'Charts by ', b = 'Keys and Bones', aw = ctx.measureText(a).width;
        ctx.strokeStyle = 'rgba(14,14,18,.85)'; ctx.lineWidth = 4; ctx.strokeText(a + b, cx, cy);
        ctx.fillStyle = 'rgba(232,232,238,.62)'; ctx.fillText(a, cx, cy); ctx.fillStyle = 'rgba(247,147,26,.9)'; ctx.fillText(b, cx + aw, cy);
        ctx.restore();
      }
      // axis titles
      ctx.fillStyle = '#8a8a94'; ctx.font = '11px Inter, system-ui, sans-serif';
      const vt = (t, x) => { ctx.save(); ctx.translate(x, pt + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0); ctx.restore(); };
      if (spec.left && spec.left.label && !small && !spec.lanes) vt(spec.left.label, 10);
      if (spec.right && spec.right.label && !small) vt(spec.right.label, pl + pw + pr - (spec.colorbar ? 44 : 8));
      if (spec.xLabel && !small){ ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(spec.xLabel, pl + pw / 2, H - 1); }
      // color bar
      if (spec.colorbar){ const bx = W - 22, g = ctx.createLinearGradient(0, pt + ph, 0, pt); STOPS.forEach(([p]) => g.addColorStop(p, ramp(p))); ctx.fillStyle = g; ctx.fillRect(bx, pt, 10, ph); ctx.fillStyle = '#8a8a94'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.font = '10px Inter, system-ui, sans-serif'; [0, 50, 100].forEach(p => ctx.fillText(p, bx - 3, pt + ph * (1 - p / 100))); }
    }

    function showTip(e){
      if (!S.geo) return;
      SYM = spec.ccySym || '$';
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, g = S.geo;
      if (mx < g.pl || mx > g.pl + g.pw){ hide(); return; }
      const xv = g.x0 + (mx - g.pl) / g.pw * (g.x1 - g.x0);
      const i = nearest(X, xv); S.hover = X[i]; draw();
      const head = spec.xType === 'num' ? `${spec.xName || 'Day'} ${spec.xName === 'Year' ? X[i] : fmt(X[i])}` : (() => { const d = new Date(X[i]); return spec.xFmt ? spec.xFmt(d) : `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; })();
      const rows = spec.series.filter(s => s.name && s.type !== 'events' && s.type !== 'band' && !s.noTip).map(s => {
        const j = s.x === X ? i : nearest(s.x, X[i]); if (s.x !== X && Math.abs(s.x[j] - X[i]) > (spec.xType === 'num' ? 1 : 3 * DAY)) return '';
        const v = s.type === 'candles' ? s.c[j] : s.y[j]; if (v == null || !isFinite(v)) return '';
        const sp = spec[s.axis || 'left'], col = s.type === 'dots' && s.colorBy ? ramp(s._pc[j]) : s.type === 'bars' ? (v >= (s.base || 0) ? s.up || s.color : s.down || s.color) : s.color;
        return `<div><i style="background:${col}"></i>${s.name}<b>${fmtFull(v, s.fmt || sp.fmt)}</b></div>`;
      }).join('') + (spec.tipExtra ? spec.tipExtra(i) : '');
      tip.innerHTML = `<span class="h">${head}</span>${rows}`; tip.hidden = false;
      const tw = tip.offsetWidth, left = mx + 16 + tw > r.width ? mx - tw - 16 : mx + 16;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = '10px';
    }
    function hide(){ S.hover = null; tip.hidden = true; draw(); }
    // ---- zoom: drag across on a computer, pinch on a touch screen, or use the buttons ----
    const first = Math.max(X[0], spec.xMin != null ? spec.xMin : -Infinity), last = X[X.length - 1];
    const minSpan = Math.min((last - first) / 2, spec.xType === 'num' ? 12 : 14 * DAY);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const win = () => [Math.max(S.from, first), Math.min(S.to, last)];
    let anim = 0;
    function clampWin(a, b){
      if (b - a < minSpan){ const m = (a + b) / 2; a = m - minSpan / 2; b = m + minSpan / 2; }
      if (a < first){ b += first - a; a = first; } if (b > last){ a -= b - last; b = last; }
      return [Math.max(a, first), Math.min(b, last)];
    }
    function zoomTo(a, b, now){
      [a, b] = clampWin(a, b); cancelAnimationFrame(anim); S.zoomed = true; S.hover = null; tip.hidden = true;
      const [a0, b0] = win(), t0 = performance.now(), end = () => { S.from = a; S.to = b; draw(); paintTools(); if (spec.onZoom) spec.onZoom(a, b); };
      if (now || calm || !cv.clientWidth) return end();
      (function step(t){ const p = Math.min(1, Math.max(0, t - t0) / 340), e = 1 - Math.pow(1 - p, 3);
        if (p >= 1) return end(); S.from = a0 + (a - a0) * e; S.to = b0 + (b - b0) * e; draw(); anim = requestAnimationFrame(step); })(t0);
      paintTools();
    }
    function reset(){
      const [ba, bb] = S.base; zoomTo(Math.max(ba, first), Math.min(bb, last));
      const done = () => { S.from = ba; S.to = bb; S.zoomed = false; draw(); paintTools(); if (spec.onZoom) spec.onZoom(null); };
      calm ? done() : setTimeout(() => { if (S.zoomed) done(); }, 360);
    }
    const by = k => { const [a, b] = win(), m = (a + b) / 2, h = (b - a) / 2 * k; zoomTo(m - h, m + h); };
    const lab = v => { if (spec.xType === 'num') return (spec.xName || 'Day') + ' ' + Math.round(v); const d = new Date(v); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
    const span = () => { const g = S.geo; return g ? `${lab(g.x0)} to ${lab(g.x1)}` : ''; };

    const tools = wrap.querySelector('.bwc-tools');
    tools.innerHTML = `<span class="bwc-hint"></span><div class="bwc-z" role="group" aria-label="Zoom"><button type="button" data-z="out" aria-label="Zoom out" title="Zoom out">−</button><button type="button" data-z="in" aria-label="Zoom in" title="Zoom in">+</button><button type="button" data-z="reset" hidden>Reset</button></div>${rainS ? `<button type="button" data-z="rain" class="bwc-img bwc-rain" aria-pressed="${!!S.rain}" title="Color the price line by this indicator"><i></i><span>Color price</span></button>` : ''}<button type="button" data-z="img" class="bwc-img"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/></svg><span>Image</span></button>`;
    const hint = tools.querySelector('.bwc-hint'), rBtn = tools.querySelector('[data-z="reset"]'), touch = matchMedia('(hover: none)').matches;
    function paintTools(){
      const [a, b] = win(), full = a <= first && b >= last;
      const mini = v => spec.xType === 'num' || b - a < 400 * DAY ? lab(v) : MON[new Date(v).getUTCMonth()] + ' ' + new Date(v).getUTCFullYear();
      hint.textContent = S.zoomed ? (S.from > -Infinity ? `${mini(a)} to ${mini(b)}` : '') : touch ? 'Pinch to zoom' : 'Drag to zoom'; hint.classList.toggle('on', S.zoomed);
      rBtn.hidden = !S.zoomed; tools.querySelector('[data-z="out"]').disabled = full; tools.querySelector('[data-z="in"]').disabled = b - a <= minSpan * 1.02;
    }
    tools.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const k = t.dataset.z;
      if (k === 'in') by(.5); else if (k === 'out') by(2); else if (k === 'reset') reset(); else if (k === 'rain'){ setRain(!S.rain); store('bw-rainbow', S.rain ? '1' : '0'); t.setAttribute('aria-pressed', S.rain); draw(); } else if (k === 'img') saveFrom(t, () => image(api, spec.image || {})); });

    const xAt = px => { const g = S.geo; return g.x0 + (Math.max(g.pl, Math.min(g.pl + g.pw, px)) - g.pl) / g.pw * (g.x1 - g.x0); };
    const pts = new Map(); let drag = null, pinch = null;
    const px = e => e.clientX - cv.getBoundingClientRect().left;
    cv.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, px(e));
      if (e.pointerType !== 'touch' && e.button === 0 && S.geo){ const x = px(e), g = S.geo; if (x >= g.pl && x <= g.pl + g.pw){ drag = {x}; cv.setPointerCapture(e.pointerId); } }
      if (e.pointerType === 'touch' && pts.size === 2 && S.geo){ const v = [...pts.values()]; pinch = {ids: [...pts.keys()], d: v.map(xAt)}; S.hover = null; tip.hidden = true; return; }
      if (!pinch) showTip(e);
    });
    cv.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, px(e));
      if (pinch && pts.size >= 2){ // keep the two dates that were touched under the two fingers
        const g = S.geo, [p0, p1] = pinch.ids.map(i => pts.get(i)); if (p0 == null || p1 == null || Math.abs(p1 - p0) < 24 || (p1 - p0) * (pinch.d[1] - pinch.d[0]) <= 0) return;
        const k = (pinch.d[1] - pinch.d[0]) / (p1 - p0), a = pinch.d[0] - (p0 - g.pl) * k; zoomTo(a, a + g.pw * k, true); return; }
      if (drag){ const x = px(e); if (drag.on || Math.abs(x - drag.x) > 8){ drag.on = true; const g = S.geo, c = v => Math.max(g.pl, Math.min(g.pl + g.pw, v)); S.sel = [c(drag.x), c(x)]; S.hover = null; tip.hidden = true; draw(); return; } }
      showTip(e);
    });
    const up = e => { pts.delete(e.pointerId); if (pinch && pts.size < 2) pinch = null;
      if (drag){ const s = S.sel; drag = null; S.sel = null; if (s && e.type === 'pointerup' && Math.abs(s[1] - s[0]) > 8) zoomTo(xAt(Math.min(...s)), xAt(Math.max(...s))); else if (s) draw(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { up(e); hide(); });
    cv.addEventListener('pointerleave', e => { if (!drag){ pts.delete(e.pointerId); hide(); } });
    cv.addEventListener('dblclick', () => { if (S.zoomed) reset(); });
    new ResizeObserver(() => draw()).observe(cv);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { S.mk = null; draw(); });
    const api = {legendFor, draw: () => draw(), drawTo: draw, wrap, span, zoomTo, reset, setRange(from, to){ cancelAnimationFrame(anim); S.from = from; S.to = to == null ? Infinity : to; S.base = [S.from, S.to]; S.zoomed = false; draw(); paintTools(); }, state: S};
    paintTools();
    return api;
  }

  // ---- saved images: title, legend, the chart as shown (zoom included), logo and address ----
  const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const clean = t => (t || '').replace(/\s+/g, ' ').trim();
  async function frame(o){
    // o: {title, sub, legend: [{name, color, colors}], h, url, file, paint(ctx, w, h)}
    try { await Promise.all(['800 30px Archivo', '600 13px Inter', '400 13px Inter'].map(f => document.fonts.load(f))); } catch(e){}
    const logo = await loadImg('/assets/wordmark.webp'), W = 1080, P = 28, k = 2, m = document.createElement('canvas').getContext('2d');
    m.font = '800 30px Archivo, Inter, sans-serif'; const lines = [''];
    clean(o.title).split(' ').forEach(w => { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (m.measureText(t).width > W - 2 * P && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
    m.font = '500 13px Inter, system-ui, sans-serif'; const items = []; let x = P, row = 0;
    (o.legend || []).forEach(l => { const w = m.measureText(l.name).width + 42; if (x + w > W - P && x > P){ x = P; row++; } items.push({...l, x, row}); x += w; });
    const top = 30 + lines.length * 36 + (o.sub ? 24 : 0), lh = items.length ? (row + 1) * 22 + 8 : 10, ch = o.h || 500, H = top + lh + ch + 62;
    const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k; const g = cv.getContext('2d'); g.scale(k, k);
    g.fillStyle = '#0e0e10'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7931a'; g.fillRect(0, 0, W, 5);
    g.fillStyle = '#fff'; g.font = '800 30px Archivo, Inter, sans-serif'; g.textBaseline = 'alphabetic'; lines.forEach((t, i) => g.fillText(t, P, 50 + i * 36));
    if (o.sub){ g.fillStyle = '#a3a3ad'; g.font = '400 14px Inter, system-ui, sans-serif'; g.fillText(o.sub, P, top - 6); }
    items.forEach(l => { const y = top + 16 + l.row * 22; if (l.colors){ const q = g.createLinearGradient(l.x, 0, l.x + 16, 0); l.colors.forEach((c, i) => q.addColorStop(i / (l.colors.length - 1), c)); g.fillStyle = q; } else g.fillStyle = l.color; l.line ? g.fillRect(l.x, y - 1, 16, 3) : g.fillRect(l.x, y - 6, 12, 12); g.fillStyle = '#c9c9d1'; g.font = '500 13px Inter, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(l.name, l.x + 22, y + .5); });
    g.save(); g.translate(P - 8, top + lh); o.paint(g, W - 2 * P + 16, ch); g.restore();
    if (logo){ const h = 32; g.drawImage(logo, P, H - 46, logo.width / logo.height * h, h); }
    g.fillStyle = '#a3a3ad'; g.font = '600 14px Inter, system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(o.url || 'keysandbones.com', W - P, H - (o.source ? 39 : 29));
    if (o.source){ g.font = '400 12px Inter, system-ui, sans-serif'; g.fillStyle = '#8a8a94'; g.fillText('Source: ' + o.source, W - P, H - 19); }
    return {cv, file: o.file};
  }
  function image(ch, o){
    const sp = ch.state.spec, own = ch.wrap.closest('section, .or-sec, .hc-frame, .cmain, main, body');
    const near = own && own.querySelector('h1, h2, h3'), title = clean(o.title || (near && near.textContent) || document.title.split('|')[0]);
    const legend = ch.legendFor(1040).map(s => s.type === 'dots' ? {name: s.name, colors: s.colorBy ? [ramp(0), ramp(.25), ramp(.5), ramp(.75), ramp(1)] : [s.color, s.color]} : {name: s.name, color: s.type === 'band' ? s.fill.replace(/([\d.]+)\)$/, (m, v) => Math.max(+v, .3) + ')') : s.up || s.color, line: s.type === 'line'});
    // the finding is about today, so it heads the picture only when the picture runs to today
    const g0 = ch.state.geo, find = o.find && g0 && (sp.xType === 'num' || g0.x1 >= sp.X[sp.X.length - 1] - 2 * DAY) ? o.find : '';
    return frame({title: find || title, source: o.source, sub: [find ? title : '', o.sub, ch.span()].filter(Boolean).join(' · '), legend, h: sp.lanes ? 860 : 500, url: o.url || 'keysandbones.com' + (/^\/(index\.html|embed\.html)?$/.test(location.pathname) ? '' : location.pathname.replace(/index\.html$/, '')), file: o.file || title, paint: (c, w, h) => ch.drawTo({ctx: c, w, h})});
  }
  // phones get the share sheet (save to photos, send, post); computers download the file
  async function saveFrom(btn, make){
    const t = btn.querySelector('span') || btn, was = t.textContent; if (btn.disabled) return; btn.disabled = true; t.textContent = 'Saving…';
    let done = 'Saved';
    try {
      const {cv, file} = await make(), blob = await new Promise(ok => cv.toBlob(ok, 'image/png')), name = 'keys-and-bones-' + file.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.png';
      const f = new File([blob], name, {type: 'image/png'});
      let shared = false;
      if (matchMedia('(hover: none)').matches && navigator.canShare && navigator.canShare({files: [f]})){ try { await navigator.share({files: [f]}); shared = true; } catch(e){ if (e.name === 'AbortError'){ shared = true; done = was; } } }
      if (!shared){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
    } catch(e){ console.error(e); done = 'Try again'; }
    t.textContent = done; btn.disabled = false; setTimeout(() => { t.textContent = was; }, 1800);
  }
  return {create, fmt, fmtFull, brief, setSym: s => { SYM = s || '$'; }, ramp, percentiles, DAY, MON, frame, image, saveFrom};
})();
