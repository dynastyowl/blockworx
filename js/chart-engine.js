// Blockworx chart engine: canvas time-series charts with dual axes, log scales,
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
    if (o.money) return SYM + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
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
  const lb = (arr, x) => { let lo = 0, hi = arr.length - 1; while (lo < hi){ const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
  const nearest = (arr, x) => { const i = lb(arr, x); return i > 0 && Math.abs(arr[i - 1] - x) <= Math.abs(arr[i] - x) ? i - 1 : i; };

  function create(wrap, spec){
    wrap.innerHTML = '<div class="bwc-legend"></div><div class="bwc-plot"><canvas></canvas><div class="bwc-tip" hidden></div></div>';
    const cv = wrap.querySelector('canvas'), tip = wrap.querySelector('.bwc-tip'), ctx = cv.getContext('2d');
    const legend = wrap.querySelector('.bwc-legend');
    const S = {spec, from: -Infinity, to: Infinity, hover: null, geo: null};
    const X = spec.X;
    if (spec.height){ const setH = () => { cv.style.height = (window.innerWidth < 900 ? spec.height[1] : spec.height[0]) + 'px'; }; setH(); window.addEventListener('resize', setH); }
    if (spec.lanes) legend.style.display = 'none';
    spec.series.forEach(s => { s.x = s.x || X; if (s.colorBy && !s._pc) s._pc = percentiles(s.colorBy); });
    legend.innerHTML = spec.series.filter(s => s.name && !s.noLegend).map(s => {
      const sw = s.type === 'dots' ? `<i style="background:linear-gradient(90deg,${ramp(0)},${ramp(.5)},${ramp(1)})"></i>` : s.type === 'bars' ? `<i style="background:${s.up || s.color}"></i>` : s.type === 'band' ? `<i style="background:${s.fill}"></i>` : `<i class="ln" style="border-color:${s.color}${s.dash ? ';border-top-style:dashed' : ''}"></i>`;
      return `<span>${sw}${s.name}</span>`;
    }).join('');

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
      if (sp.log){ lo = Math.max(lo, 1e-9); return [lo / 1.15, hi * 1.15]; }
      if (sp.growth){ const g = v => (1 + v / 100); lo = Math.max(lo, -99); return [(g(lo) / 1.15 - 1) * 100, (g(hi) * 1.15 - 1) * 100]; }
      const pad = (hi - lo) * 0.05 || Math.abs(hi) * 0.1 || 1;
      return [sp.min != null ? lo : lo - pad, sp.max != null ? hi : hi + pad];
    }

    function draw(){
      SYM = spec.ccySym || '$';
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const small = W < 560;
      const pl = (small ? 46 : 64) + (spec.left && spec.left.growth ? (small ? 6 : 8) : 0), pr = spec.right ? (small ? 50 : 70) + (spec.colorbar ? 34 : 0) : 16 + (spec.colorbar ? 34 : 0), pt = (spec.vmarks || []).some(m => m.label) ? 32 : 14, pb = 34;   // labelled marks get their own strip above the plot
      const pw = W - pl - pr, ph = H - pt - pb;
      const xs = X.filter(x => x >= S.from && x <= S.to);
      const x0 = Math.max(spec.xMin != null ? spec.xMin : -Infinity, xs.length ? xs[0] : X[0]), x1 = xs.length ? xs[xs.length - 1] : X[X.length - 1];
      const sx = x => pl + (x - x0) / (x1 - x0 || 1) * pw;
      const ax = {};
      for (const a of ['left', 'right']){
        const sp = spec[a]; if (!sp) continue;
        const [lo, hi] = extent(a);
        const f = sp.log ? Math.log10 : sp.growth ? v => Math.log10(Math.max(1 + v / 100, 1e-4)) : v => v, flo = f(lo), fhi = f(hi);
        ax[a] = {sp, lo, hi, y: v => pt + (1 - (f(Math.max(v, sp.log ? 1e-12 : -Infinity)) - flo) / (fhi - flo || 1)) * ph};
      }
      // lanes: each series with lane:k gets its own 0-100 strip stacked top to bottom
      const lanes = [];
      if (spec.lanes){
        const gap = small ? 8 : 12, wsum = spec.lanes.reduce((a, l) => a + (l.weight || 1), 0), avail = ph - gap * (spec.lanes.length - 1);
        let top = pt;
        spec.lanes.forEach(l => { const h = avail * (l.weight || 1) / wsum, t = top, ih = h - 22; lanes.push({...l, t, h, y: v => t + 20 + (1 - Math.max(0, Math.min(100, v)) / 100) * ih}); top += h + gap; });
      }
      S.geo = {sx, ax, pl, pt, pw, ph, x0, x1};
      ctx.font = '12px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      // zones
      if (!spec.lanes) (spec.zones || []).forEach(z => { const A = ax[z.axis || 'left']; const ya = A.y(Math.min(z.to, A.hi)), yb = A.y(Math.max(z.from, A.lo)); ctx.fillStyle = z.color; ctx.fillRect(pl, ya, pw, yb - ya); });
      // y grid + labels
      for (const a of ['left', 'right']){
        const A = ax[a]; if (!A || spec.lanes) continue;
        let ticks = A.sp.ticks ? A.sp.ticks.filter(v => v >= A.lo && v <= A.hi) : A.sp.log ? (A.hi / A.lo < 4 ? niceTicks(A.lo, A.hi, small ? 4 : 6).filter(v => v > 0) : logTicks(A.lo, A.hi, small ? 6 : 9)) : niceTicks(A.lo, A.hi, small ? 5 : 7);
        if (A.sp.ticks && small && ticks.length > 6) ticks = ticks.filter((v, i) => v === 0 || i % 2 === 0);
        ctx.fillStyle = '#8a8a94'; ctx.textAlign = a === 'left' ? 'right' : 'left';
        ticks.forEach(v => {
          const y = A.y(v); if (y < pt - 1 || y > pt + ph + 1) return;
          if (a === 'left' || !ax.left){ ctx.strokeStyle = '#24242b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + pw, y); ctx.stroke(); }
          ctx.fillText(fmt(v, small && A.sp.growth ? Object.assign({}, A.sp.fmt, {compact: true}) : A.sp.fmt), a === 'left' ? pl - 8 : pl + pw + 8, y);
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
          const n = Math.max(1, i1 - i0), bw = Math.max(1, pw / n * (s.widthK || 1)), base = s.base != null ? s.base : 0, yb = A.y(base);
          for (let i = i0; i <= i1; i++){ const v = s.y[i]; if (v == null || !isFinite(v)) continue; const y = A.y(v); ctx.fillStyle = s.colorBy ? ramp(s._pc[i]) : v >= base ? (s.up || s.color) : (s.down || s.color); ctx.fillRect(sx(s.x[i]) - bw / 2, Math.min(y, yb), bw, Math.max(1, Math.abs(yb - y))); }
        } else if (s.type === 'candles'){
          const n = Math.max(1, i1 - i0 + 1), bw = Math.max(3, pw / n * 0.6);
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
      // hover
      if (S.hover != null){ const x = sx(S.hover); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + ph); ctx.stroke(); }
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
      if (!spec.noCredit){
        let cx = pl + 8, cy = pt + 10;
        // step down past any reference-line label drawn at the left edge (text spans y-15..y-3)
        // refBoxes holds the vertical centre of each reference label (about 12px tall)
        for (let k = 0; k < 6 && refBoxes.some(m => Math.abs(cy - m) < 14); k++) cy = Math.max(...refBoxes.filter(m => Math.abs(cy - m) < 14)) + 15;
        if (lanes.length){ ctx.font = '600 12.5px Inter, system-ui, sans-serif'; cx = pl + 4 + ctx.measureText(lanes[0].name).width + 72; cy = lanes[0].t + 11; }
        ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 ${small ? 10.5 : 11.5}px Inter, system-ui, sans-serif`; ctx.lineJoin = 'round';
        const a = 'Charts by ', b = 'Blockworx', aw = ctx.measureText(a).width;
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
    cv.addEventListener('pointermove', showTip); cv.addEventListener('pointerdown', showTip); cv.addEventListener('pointerleave', hide);
    new ResizeObserver(draw).observe(cv);
    return {draw, setRange(from, to){ S.from = from; S.to = to == null ? Infinity : to; draw(); }, state: S};
  }
  return {create, fmt, fmtFull, ramp, percentiles, DAY, MON};
})();
