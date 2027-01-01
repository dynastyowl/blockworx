/* Live bitcoin price page (pages/bitcoin-price.html). The chart is drawn on a canvas; the live dot, price tag,
   numbered hours and tooltip are HTML on top of it. Prices: js/feeds.js (Coinbase) and data/btc-daily.json. */
(function(){
const $ = i => document.getElementById(i), F = window.BWFeed, cv = $('bpCv'), box = $('bpBox'); if (!cv || !F) return;
const cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, DAY = 864e5, OR = '#f7931a';
const NAME = {EUR: 'Euro', GBP: 'British pound', JPY: 'Japanese yen', CAD: 'Canadian dollar', CHF: 'Swiss franc', AUD: 'Australian dollar'}, SPAN = {'1h': [60, 1], '1d': [300, 24], '7d': [3600, 168]};
let D = null, px = 0, stat = null, key = '1d', pts = [], vol = [], geo = null, moves = [], cur = null, was = null, t0a = 0, raf = 0, hot = null, drag = null, first = true;
const isI = k => k in SPAN, close = n => D.c[D.c.length - 1 - n], date = (t, o) => new Date(t).toLocaleDateString('en-US', {timeZone: 'UTC', ...o}), dir = c => c >= 0 ? 'up' : 'dn';
const roll = (el, t) => window.BWRoll ? BWRoll(el, t) : el.textContent = t, set = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };

/* ---------- numbers under the chart ---------- */
$('pxCubes').innerHTML = Array.from({length: 21}, (_, i) => `<i style="--k:${i};--f:0"></i>`).join('');
function facts(){ if (!px) return; const h = F.height(), s = F.supply(h), m = s / 1e6, day = 50 / 2 ** Math.floor(h / 210000) * 144;
  [...$('pxCubes').children].forEach((e, i) => e.style.setProperty('--f', Math.max(0, Math.min(1, m - i)).toFixed(3)));
  $('pxCubes').setAttribute('aria-label', `${m.toFixed(2)} of 21 million coins exist`); set('pxCoinH', `${(m / .21).toFixed(1)}% of all bitcoin already exists`);
  $('pxCoinT').textContent = `Each block is a million coins. ${F.n0(s)} are out, and miners add about ${F.n0(day)} a day.`;
  if (D){ const ath = Math.max(px, ...D.h.filter(Boolean)), ai = D.h.indexOf(ath), off = 1 - px / ath; set('pxAthH', off < .005 ? 'At a record high' : `${Math.round(off * 100)}% below its record`); set('pxAth', F.usd(ath)); set('pxAthNow', F.usd(px));
    if (seen.has($('pxTower'))) $('pxTower').style.setProperty('--f', px / ath);
    $('pxAthT').textContent = off < .005 ? 'Bitcoin has never closed a day higher than this.' : `Set ${ai < 0 ? 'today' : 'on ' + date(D.t0 + ai * DAY, {month: 'long', day: 'numeric', year: 'numeric'})}. It would need to rise ${Math.round((ath / px - 1) * 100)}% to get back.`; }
  $('bpFacts').innerHTML = [['Market cap', F.big(px * s), 'every coin at today’s price'], ['One dollar buys', F.n0(1e8 / px) + ' sats', '100,000,000 sats make one bitcoin'], stat ? ['Traded in 24 hours', F.big(stat.volume * px), 'on Coinbase alone'] : null].filter(Boolean).map(([l, v, n]) => `<div><dt>${l}</dt><dd>${v}<small>${n}</small></dd></div>`).join('');
  if (stat){ const lo = Math.min(stat.low, px), hi = Math.max(stat.high, px), d = $('bpDay'); if (!d.firstChild) d.innerHTML = '<span>24-hour low <b></b></span><div><i style="left:50%"></i></div><span>24-hour high <b></b></span>'; const b = d.querySelectorAll('b'); b[0].textContent = F.usd(lo); b[1].textContent = F.usd(hi); d.querySelector('i').style.left = ((px - lo) / (hi - lo || 1) * 100).toFixed(1) + '%'; } }
function perf(){ if (!D || !px) return; const R = [['1 week', 7, '7d'], ['1 month', 30, '1m'], ['3 months', 90, '3m'], ['1 year', 365, '1y'], ['4 years', 1461, '4y'], ['10 years', 3653, '10y']].map(([l, n, k]) => ({l, n, k, w: close(n - 1)})), g = R.map(r => Math.log10(px / r.w)), up = Math.max(0, ...g), dn = Math.max(0, ...g.map(x => -x)), W = 100 / (up + dn || 1), z = dn * W;
  // room for the label of the longest fall on the left and the longest rise on the right
  const sm = innerWidth < 760, L = sm ? 34 : 10, S = (100 - L - (sm ? 30 : 10)) / 100, zero = L + z * S;
  const el = $('bpPerf'), rows = R.map((r, i) => { const c = (px / r.w - 1) * 100, w = Math.max(.6, Math.abs(g[i]) * W * S), v = 100 * px / r.w, u = c >= 0; return [dir(c), `<i style="--k:${i};--w:${w.toFixed(2)};--o:${u ? '0%' : '100%'};left:${(u ? zero : zero - w).toFixed(2)}%"></i><em style="${u ? `left:${(zero + w).toFixed(2)}%` : `right:${(100 - zero + w).toFixed(2)}%`}">${c >= 1000 ? F.n0(px / r.w) + 'x' : F.pc(c)}</em>`, v >= 1000 ? '$' + F.n0(v) : '$' + v.toFixed(0)]; });
  if (!el.firstChild){ el.innerHTML = R.map((r, i) => `<li><button type="button" data-k="${r.k}" style="--k:${i}"><span class="p">${r.l}<small>from ${F.usd(r.w)}</small></span><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="${mini(r.n)}"/></svg><span class="b"></span><span class="v"></span></button></li>`).join(''); mark(); }
  rows.forEach(([d, h, v], i) => { const b = el.children[i].firstChild; b.className = d; b.children[2].className = 'b ' + d; b.children[2].innerHTML = h; b.children[3].textContent = v; }); }
// a small line of the closes in one stretch, on a log scale when it is long
function mini(n){ const a = D.c.slice(-n), st = Math.max(1, Math.floor(n / 70)), v = a.filter((_, i) => i % st === 0 || i === a.length - 1).map(x => n > 1400 ? Math.log(x) : x), lo = Math.min(...v), hi = Math.max(...v); return v.map((x, i) => (i ? 'L' : 'M') + (i / (v.length - 1) * 100).toFixed(1) + ' ' + (38 - (x - lo) / (hi - lo || 1) * 36).toFixed(1)).join(''); }
const mark = () => $('bpPerf').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === key));
$('bpPerf').onclick = e => { const b = e.target.closest('button'); if (!b) return; const r = $('bpRng').querySelector(`[data-k="${b.dataset.k}"]`); if (r) r.click(); else { $('bpRng').querySelectorAll('[data-k]').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', false); }); show(b.dataset.k); } $('chart').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); };
// how far the price is from the levels people watch
let ladder = ''; function levels(){ if (!D || !px) return; const n = D.c.length, mx = k => Math.max(...D.h.slice(-k).filter(Boolean)), mn = k => Math.min(...D.l.slice(-k).filter(Boolean)), avg = k => D.c.slice(-k).reduce((a, b) => a + b, 0) / k, on = (A, v) => date(D.t0 + A.lastIndexOf(v) * DAY, {month: 'short', day: 'numeric', year: 'numeric'}), ath = mx(n), y1 = mx(365), y0 = mn(365), m1 = mx(30), m0 = mn(30);
  const R = [['Record high', ath, on(D.h, ath)], y1 < ath * .995 && ['One-year high', y1, on(D.h, y1)], m1 < y1 * .995 && ['30-day high', m1, on(D.h, m1)], ['200-day average', avg(200), 'a common dividing line between trends'], ['200-week average', avg(1400), 'the average close of about four years'], m0 > y0 * 1.005 && ['30-day low', m0, on(D.l, m0)], ['One-year low', y0, on(D.l, y0)]].filter(Boolean).map(r => [...r, (r[1] / px - 1) * 100]).sort((a, b) => b[1] - a[1]), top = Math.max(...R.map(r => Math.abs(r[3]))), i = R.findIndex(r => r[1] < px), z = i < 0 ? R.length : i;
  const row = (r, k) => `<li class="${r[3] >= 0 ? 'up' : 'dn'}"><span class="n">${r[0]}<small>${r[2]}</small></span><b>${F.usd(r[1])}</b><span class="g"><i style="--w:${Math.max(1, Math.abs(r[3]) / top * 100).toFixed(1)}%;--k:${Math.abs(k - z)}"></i></span><em>${F.pc(r[3])}</em></li>`, h = R.slice(0, z).map(row).join('') + `<li class="now"><span class="n">Bitcoin now</span><b>${F.usd(px)}</b></li>` + R.slice(z).map((r, k) => row(r, k + z + 1)).join(''); if (h !== ladder){ ladder = h; $('bpLad').innerHTML = h; } }
function world(){ const C = window.BWCcy, n = parseFloat($('bpAmt').value.replace(/[, ]/g, '')), q = n > 0 ? n : 0; $('bpAmt').style.width = Math.max(1, $('bpAmt').value.length) + 1.6 + 'ch'; const f = v => v >= 100 || !v ? F.n0(v) : v.toFixed(2); if (px && C) C.ready.then(j => { if (j) $('bpWorld').innerHTML = (q === 1 ? '' : `<div><dt>US dollar</dt><dd>$${f(q * px)}</dd></div>`) + Object.entries(NAME).filter(([k]) => j.r[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${C.LIST[k]}${f(q * px * j.r[k])}</dd></div>`).join(''); }); }
const gap = d => d < 60 ? `${d} days` : d < 700 ? `${Math.round(d / 30.4)} months` : `${(d / 365.25).toFixed(1).replace('.0', '')} years`;
function miles(){ let pi = null; $('bpMile').innerHTML = [1, 10, 100, 1000, 1e4, 1e5, 1e6].map((v, n) => { const i = D.c.findIndex(c => c >= v), st = `<div class="px-st" aria-hidden="true">${Array.from({length: n + 1}, (_, k) => `<i style="--c:${n};--k:${k}"></i>`).join('')}</div>`, t = '$' + (v === 1e6 ? '1 million' : v.toLocaleString('en-US'));
  if (i < 0) return `<li class="no"><b>${t}</b><span>Not yet</span><em>${pi != null ? gap(D.c.length - 1 - pi) + ' and counting' : ''}</em>${st}</li>`;
  const r = `<li><b>${t}</b><span>${date(D.t0 + i * DAY, {month: 'short', day: 'numeric', year: 'numeric'})}</span><em>${pi == null ? 'The start' : gap(i - pi) + ' later'}</em>${st}</li>`; pi = i; return r; }).join(''); }

/* ---------- chart data ---------- */
const memo = {};
const intra = k => { const m = memo[k]; if (m && Date.now() - m.t < 55e3) return m.p; const p = F.candles(...SPAN[k]); memo[k] = {t: Date.now(), p}; p.catch(() => { delete memo[k]; }); return p; };
async function series(k){ if (isI(k)){ const a = await intra(k); return {p: a.map(r => [r[0], r[4]]), v: a.map(r => [r[0], r[5], r[4] >= r[3]])}; }
  const t = BWRange.from(k, D.t0, Date.now()), i0 = Math.max(0, Math.floor((t - D.t0) / DAY)), n = D.c.length - i0, st = n > 1500 ? 3 : 1, o = []; for (let i = i0; i < D.c.length; i++) if ((i - i0) % st === 0 || i === D.c.length - 1) o.push([D.t0 + (i + 1) * DAY, D.c[i]]); return {p: o, v: []}; }
let job = 0;
async function show(k){ key = k; mark(); const me = ++job; hot = drag = null; tip(); try { const s = await series(k); if (me !== job) return; if (!s.p.length) throw 0; pts = s.p; vol = s.v; $('bpNote').textContent = ''; build(true); } catch(e){ if (me === job) $('bpNote').textContent = 'Short-range prices aren’t reachable right now. Try a longer range.'; } }

/* ---------- chart geometry ---------- */
const N = 320, AX = () => innerWidth < 760 ? 62 : 84;
function build(move){ if (!pts.length) return; const W = box.clientWidth, H = box.clientHeight; if (!W) return; const dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = Date.now(), P = px ? [...pts.filter(p => p[0] < now), [now, px]] : pts, a = P[0][0], b = P[P.length - 1][0], v = P.map(p => p[1]), log = b - a > 730 * DAY, f = x => log ? Math.log10(x) : x, R = W - AX(), T = 62, B = H - 34;
  let lo = f(Math.min(...v)), hi = f(Math.max(...v)); const pad = (hi - lo || 1); lo -= pad * (vol.length ? .2 : .08); hi += pad * .05;
  const X = t => (t - a) / (b - a) * R, Y = x => T + (hi - f(x)) / (hi - lo) * (B - T), ty = [];
  if (log){ for (let e = Math.floor(lo); e <= hi; e++) for (const m of hi - lo < 1.6 ? [1, 2, 5] : [1]){ const q = m * 10 ** e; if (f(q) >= lo && f(q) <= hi) ty.push(q); } } else { const raw = (hi - lo) / 5, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= raw); for (let q = Math.ceil(lo / st) * st; q <= hi; q += st) ty.push(q); }
  const step = ty.length > 1 ? ty[1] - ty[0] : ty[0], lab = q => q >= 1000 ? '$' + (q / 1000).toFixed(log ? 0 : step < 100 ? 2 : step < 1000 ? 1 : 0) + 'K' : '$' + +q.toPrecision(3);
  const xt = key === '1h' ? [45, 30, 15].map(m => [b - m * 6e4, new Date(b - m * 6e4).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})]) : BWRange.ticks(a, b, W < 760), ends = [v.indexOf(Math.max(...v)), v.indexOf(Math.min(...v))];
  geo = {P, X, Y, W, H, R, T, B, a, b, ty, xt, lab, ends, log};
  const to = new Float32Array(N); let j = 0; for (let i = 0; i < N; i++){ const t = a + (b - a) * i / (N - 1); while (j < P.length - 2 && P[j + 1][0] < t) j++; const p = P[j], q = P[j + 1] || p, k = q[0] === p[0] ? 0 : Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))); to[i] = Y(p[1] + (q[1] - p[1]) * k); }
  if (move && !calm){ was = cur || new Float32Array(N).fill(B); cur = to; t0a = performance.now(); } else { cur = to; if (!t0a) was = null; }
  head(); pins(); go(); }
function head(){ const v = geo.P, one = v[0][1], last = v[v.length - 1][1], base = key === '1d' && stat && px ? stat.open : one, c = (last / base - 1) * 100, name = key === '1h' ? 'the last hour' : key === 'all' ? 'July 2010' : BWRange.label(key, geo.a);
  $('bpChg').innerHTML = `<b class="${dir(c)}">${c > 1000 ? F.n0(last / base) + ' times higher' : F.pc(c)}</b> ${key === 'all' ? 'since ' + name : name.startsWith('since') ? name : `(${last >= base ? '+' : '−'}${F.usd(Math.abs(last - base))}) in ${name}`}`;
  cv.setAttribute('aria-label', `Bitcoin price: ${F.pc(c)}, ${name.startsWith('since') ? name : 'over ' + name}. Use the arrow keys to read prices.`);
  $('bpNote').textContent = (isI(key) ? 'Coinbase prices, in your time zone.' + (vol.length ? ' Bars show how much was traded.' : '') : 'Daily closes plus the live price.' + (geo.log ? ' Log scale: each step up is the same percentage.' : '')) + (matchMedia('(hover:hover)').matches ? ' Drag across the chart to measure a move.' : ''); }
function pins(){ const show = key === '1d' ? moves.filter(m => m.t >= geo.a - 36e5) : [], el = $('bpPins'), id = show.map(m => m.t).join(); if (el.dataset.k !== id){ el.dataset.k = id; el.innerHTML = show.map((m, i) => `<button type="button" aria-label="Biggest hour ${i + 1}, ${F.pc(m.c)}. See the headlines"><span style="animation-delay:${.7 + i * .15}s">${i + 1}</span></button>`).join(''); }
  [...el.children].forEach((b, i) => { b.style.left = Math.max(22, geo.X(show[i].t + 18e5)) + 'px'; }); }
$('bpPins').onclick = e => { if (e.target.closest('button')) $('why').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); };

/* ---------- drawing ---------- */
const go = () => { if (!raf) raf = requestAnimationFrame(paint); };
function paint(now){ raf = 0; if (!geo) return; const {P, X, Y, W, H, R, T, B, a, ty, xt, lab, ends} = geo, k0 = t0a && was ? Math.min(1, (now - t0a) / (first ? 1500 : 750)) : 1, k = k0 < 1 ? 1 - (1 - k0) ** 3 : 1;
  cx.clearRect(0, 0, W, H); cx.font = '500 13px Inter, sans-serif'; cx.textBaseline = 'middle';
  // hours that moved most
  if (key === '1d') for (const m of moves){ const x = Math.max(0, X(m.t)), w = X(m.t + 36e5) - x; if (w > 0){ const g = cx.createLinearGradient(0, 30, 0, B), c = m.c >= 0 ? '61,220,132' : '255,123,123'; g.addColorStop(0, `rgba(${c},${.26 * k})`); g.addColorStop(1, `rgba(${c},0)`); cx.fillStyle = g; cx.fillRect(x, 30, Math.min(w, R - x), B - 30); } }
  cx.globalAlpha = k; cx.textAlign = 'left'; for (const q of ty){ const y = Y(q); cx.strokeStyle = '#212127'; cx.beginPath(); cx.moveTo(0, y); cx.lineTo(R, y); cx.stroke(); if (Math.abs(y - Y(P[P.length - 1][1])) > 22){ cx.fillStyle = '#a3a3ad'; cx.fillText(lab(q), R + 12, y); } }
  cx.font = '600 12px Inter, sans-serif'; cx.fillStyle = '#75757f'; cx.fillText('Charts by ', 14, 18); const cw = cx.measureText('Charts by ').width; cx.fillStyle = '#b86d14'; cx.fillText('Keys and Bones', 14 + cw, 18); cx.font = '500 13px Inter, sans-serif'; cx.fillStyle = '#a3a3ad';
  cx.textAlign = 'center'; for (const [t, l] of xt){ const x = X(t); if (x > 24 && x < R - 20) cx.fillText(l, x, H - 13); }
  if (vol.length){ const mx = Math.max(...vol.map(v => v[1])), w = Math.max(1, R / vol.length - 1.5); for (const v of vol){ const h = Math.sqrt(v[1] / mx) * 56 * k, x = X(v[0]); if (x < 0 || x > R - w) continue; cx.fillStyle = v[2] ? 'rgba(61,220,132,.24)' : 'rgba(255,123,123,.24)'; cx.fillRect(x, B - h, w, h); } }
  cx.globalAlpha = 1;
  // the price line: in between ranges the old shape bends into the new one, then the exact points are drawn
  const wide = first ? k * R : R, L = new Path2D(); if (k < 1) for (let i = 0; i < N; i++){ const x = i / (N - 1) * R, y = was[i] + (cur[i] - was[i]) * k; i ? L.lineTo(x, y) : L.moveTo(x, y); } else P.forEach((p, i) => i ? L.lineTo(X(p[0]), Y(p[1])) : L.moveTo(X(p[0]), Y(p[1])));
  cx.save(); cx.beginPath(); cx.rect(0, 0, wide + 2, H); cx.clip(); const A = new Path2D(L); A.lineTo(R, B); A.lineTo(0, B); A.closePath(); const g = cx.createLinearGradient(0, T, 0, B); g.addColorStop(0, 'rgba(247,147,26,.42)'); g.addColorStop(.6, 'rgba(247,147,26,.1)'); g.addColorStop(1, 'rgba(247,147,26,0)'); cx.fillStyle = g; cx.fill(A);
  cx.lineJoin = 'round'; cx.strokeStyle = OR; cx.lineWidth = 2.6; cx.shadowColor = OR; cx.shadowBlur = 16; cx.stroke(L); cx.shadowBlur = 0; cx.restore();
  if (k === 1 && !drag) ends.forEach((i, n) => { const x = X(P[i][0]), y = Y(P[i][1]), t = `${n ? 'Low' : 'High'} ${F.usd(P[i][1])}`, w = cx.measureText(t).width; if (i === P.length - 1) return; cx.fillStyle = '#f1f1f3'; cx.beginPath(); cx.arc(x, y, 3.5, 0, 7); cx.fill(); cx.textAlign = 'left'; const lx = Math.max(6, Math.min(R - w - 8, x - w / 2)); cx.lineWidth = 4; cx.strokeStyle = '#0b0b0d'; const ly = n ? y + 18 : y - 16; cx.strokeText(t, lx, ly); cx.fillText(t, lx, ly); });
  const e = P[P.length - 1], ey = k < 1 ? was[N - 1] + (cur[N - 1] - was[N - 1]) * k : Y(e[1]); cx.setLineDash([3, 5]); cx.lineWidth = 1; cx.strokeStyle = 'rgba(247,147,26,.55)'; cx.beginPath(); cx.moveTo(0, ey); cx.lineTo(R, ey); cx.stroke(); cx.setLineDash([]);
  const dot = $('bpDot'), tag = $('bpTag'); dot.hidden = tag.hidden = first && k < 1; dot.style.left = R + 'px'; dot.style.top = tag.style.top = ey + 'px'; tag.textContent = F.usd(e[1]);
  if (drag && drag.b){ const [p, q] = drag.a[0] < drag.b[0] ? [drag.a, drag.b] : [drag.b, drag.a], up = q[1] >= p[1], x = X(p[0]), x2 = X(q[0]); cx.fillStyle = up ? 'rgba(61,220,132,.16)' : 'rgba(255,123,123,.16)'; cx.fillRect(x, 0, x2 - x, B); [p, q].forEach(z => { cx.strokeStyle = '#f1f1f3'; cx.beginPath(); cx.moveTo(X(z[0]), 0); cx.lineTo(X(z[0]), B); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(X(z[0]), Y(z[1]), 5, 0, 7); cx.fill(); }); }
  else if (hot){ const x = X(hot[0]), y = Y(hot[1]); cx.strokeStyle = '#8a8a94'; cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, B); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 5.5, 0, 7); cx.fill(); }
  if (k < 1) go(); else { first = false; was = null; } }

/* ---------- reading and measuring ---------- */
const when = t => isI(key) ? new Date(t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : date(t - 1, {month: 'short', day: 'numeric', year: 'numeric'});
const span = ms => ms < 36e5 ? Math.round(ms / 6e4) + ' min' : ms < 2 * DAY ? +(ms / 36e5).toFixed(1) + ' hours' : ms < 90 * DAY ? Math.round(ms / DAY) + ' days' : gap(Math.round(ms / DAY));
function tip(){ const t = $('bpTip'), d = drag && drag.b && drag.a !== drag.b; if (!d && !hot){ t.hidden = true; return go(); } t.hidden = false; let x, y;
  if (d){ const [p, q] = drag.a[0] < drag.b[0] ? [drag.a, drag.b] : [drag.b, drag.a], c = (q[1] / p[1] - 1) * 100; t.innerHTML = `<b class="${dir(c)}">${c > 1000 ? F.n0(q[1] / p[1]) + 'x' : F.pc(c)}</b><span>${F.usd(p[1])} to ${F.usd(q[1])} in ${span(q[0] - p[0])}</span>`; x = (geo.X(p[0]) + geo.X(q[0])) / 2; y = Math.min(geo.Y(p[1]), geo.Y(q[1])); }
  else { t.innerHTML = `<b>${F.usd(hot[1])}</b><span>${when(hot[0])}</span>`; x = geo.X(hot[0]); y = geo.Y(hot[1]); }
  t.style.left = Math.max(8, Math.min(geo.W - t.offsetWidth - 8, x - t.offsetWidth / 2)) + 'px'; t.style.top = (y - t.offsetHeight - 18 < 0 ? Math.min(geo.B - t.offsetHeight, y + 18) : y - t.offsetHeight - 18) + 'px'; go(); }
const at = e => { const m = e.clientX - cv.getBoundingClientRect().left; let b = geo.P[0], d = 1e9; for (const p of geo.P){ const q = Math.abs(geo.X(p[0]) - m); if (q < d){ d = q; b = p; } } return b; };
cv.addEventListener('pointerdown', e => { if (!geo) return; if (e.pointerType === 'mouse' && e.button === 0){ drag = {a: at(e), b: null}; cv.setPointerCapture(e.pointerId); } hot = at(e); tip(); });
cv.addEventListener('pointermove', e => { if (!geo) return; if (drag && e.buttons) drag.b = at(e); else hot = at(e); tip(); });
cv.addEventListener('pointerup', () => { if (drag && !drag.b) drag = null; }); cv.addEventListener('pointerleave', () => { hot = drag = null; tip(); });
cv.addEventListener('keydown', e => { if (!geo || !['ArrowLeft', 'ArrowRight', 'Escape'].includes(e.key)) return; e.preventDefault(); if (e.key === 'Escape') hot = null; else { const i = hot ? geo.P.findIndex(p => p[0] === hot[0]) : geo.P.length - 1; hot = geo.P[Math.max(0, Math.min(geo.P.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1) * Math.max(1, Math.round(geo.P.length / 100))))]; } tip(); }); cv.addEventListener('blur', () => { hot = null; tip(); });

/* ---------- sections that build themselves when reached ---------- */
const seen = new Set(), parts = [$('pxCubes'), $('pxTower'), $('bpLad'), $('bpPerf'), $('bpMile')], hit = e => { seen.add(e); e.classList.add('in'); if (e === $('pxTower')) facts(); };
if (calm || !window.IntersectionObserver) parts.forEach(hit); else { document.documentElement.classList.add('px-js'); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ hit(e.target); io.unobserve(e.target); } }), {threshold: .3}); setTimeout(() => parts.forEach(e => io.observe(e)), 150); }

/* ---------- live ---------- */
function price(p){ const d = p - px; if (px && d) $('bpDot').style.setProperty('--p', d > 0 ? '#3ddc84' : '#ff7b7b'); px = p; roll($('bpNow'), F.usd(p)); }
const stats = () => F.get(F.CB + 'stats').then(s => { stat = {open: +s.open, high: +s.high, low: +s.low, volume: +s.volume}; facts(); if (geo) head(); }).catch(() => {});
F.daily().then(d => { D = d; if (!px) price((window.BWLive && BWLive.price) || close(0)); facts(); levels(); perf(); world(); miles();
  BWRange.mount($('bpRng'), {first: D.t0, last: Date.now(), value: '1d', intraday: true, hour: true, onChange: (f, k) => show(k)}); show('1d').then(() => { if (!pts.length) $('bpRng').querySelector('[data-k="1y"]').click(); }); });
stats(); setInterval(() => { if (document.hidden) return; stats(); if (isI(key)) series(key).then(s => { pts = s.p; vol = s.v; if (!drag) build(); }).catch(() => {}); }, 6e4);
addEventListener('bw:moves', e => { moves = e.detail; if (geo){ pins(); go(); } });
let last = 0; addEventListener('bw:price', e => { const p = e.detail || (window.BWLive && BWLive.price); if (!p) return; price(p); if (!drag && !(t0a && performance.now() - t0a < 1600)) build(); if (Date.now() - last < 5000) return; last = Date.now(); facts(); levels(); perf(); if (document.activeElement !== $('bpAmt')) world(); });
$('bpAmt').oninput = world; addEventListener('bw:block', facts);
new ResizeObserver(() => build()).observe(box);
})();
