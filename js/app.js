{
const D = window.BW;
const Q = D.quarters;
const FALLBACK = Q[Q.length - 1];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 0});
const usd = n => '$' + fmt(n);
const sats = (u, p) => u / p * 1e8;
const qLabel = i => `Q${i % 4 + 1} ${D.firstQuarterYear + Math.floor(i / 4)}`;
const price = () => (window.BWLive && window.BWLive.price) || FALLBACK;
// log-scale bar width so a 100x drop still leaves every bar readable
const logW = (v, all) => { const lo = Math.log10(Math.min(...all)), hi = Math.log10(Math.max(...all)), span = Math.max(hi - lo, 0.001); return 8 + 92 * (Math.log10(v) - lo) / span; };
const isLive = () => !!(window.BWLive && window.BWLive.price);
const dark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); };

/* ---------- chart helper (log scale line) ---------- */
function line(svg, data, opt){
  const w = svg.clientWidth, h = svg.clientHeight, p = 28;
  if (!w) return;
  const lo = Math.log(opt.min || Math.min(...data)), hi = Math.log(opt.max || Math.max(...data));
  const n = opt.n || data.length;
  const x = i => p + i * (w - 2 * p) / Math.max(n - 1, 1);
  const y = v => h - p - (Math.log(v) - lo) / (hi - lo || 1) * (h - 2 * p);
  let g = '';
  (opt.ticks || []).forEach(t => { if (Math.log(t) >= lo && Math.log(t) <= hi) g += `<line x1="${p}" x2="${w - p}" y1="${y(t)}" y2="${y(t)}" stroke="${opt.grid}"/><text x="${p}" y="${y(t) - 5}" font-size="12" fill="${opt.lab}">${usd(t)}</text>`; });
  (opt.xl || []).forEach(([i, t]) => g += `<text x="${x(i)}" y="${h - 8}" font-size="12" fill="${opt.lab}" text-anchor="middle">${t}</text>`);
  const d = data.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
  const last = data.length - 1;
  svg.innerHTML = g + `<path d="${d}" fill="none" stroke="#f7931a" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(last)}" cy="${y(data[last])}" r="5" fill="#f7931a"/>`;
}
const XL = [[0, '2013'], [16, '2017'], [32, '2021'], [48, '2025']];

/* ---------- hero stats (ticker lives in ticker.js) ---------- */
function setText(id, t){ const el = $(id); if (el && el.textContent !== t){ el.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
function renderPrice(){
  const p = price();
  setText('sPrice', usd(p)); setText('sSats', fmt(sats(1, p)));
  $('sPriceLbl').textContent = isLive() ? 'BTC price, live' : 'BTC price, last saved';
}
function renderBlock(b){
  setText('sHeight', fmt(b.height)); $('sHeightLbl').textContent = 'Latest block, live';
  renderLatest(b);
}

const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TODAY = isoDay(new Date());
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const niceDate = iso => { const [y, m, d] = iso.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const money = n => n >= 1e6 ? '$' + (n / 1e6).toLocaleString('en-US', {maximumFractionDigits: 2}) + 'M' : usd(n);
let CANDLES = null; // [[isoDay, low, high, close], ...]

/* ---------- hero price chart ---------- */
const hero = $('heroChart'), tip = $('hcTip');
const QEND = ['03-31', '06-30', '09-30', '12-31'];
let HIST = D.early.concat(Q.map((p, i) => [`${D.firstQuarterYear + Math.floor(i / 4)}-${QEND[i % 4]}`, p])).concat(D.turns).map(([d, p]) => [Date.parse(d + 'T00:00:00Z'), p]).sort((a, b) => a[0] - b[0]);
let hRange = 'all', hPts = [], hGeom = null, HDAILY = false;
const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'K' : n >= 1 ? '$' + n.toFixed(n < 10 ? 2 : 0) : '$' + n.toFixed(2);
const hDate = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
function hSeries(){
  let pts = HIST.slice();
  if (CANDLES && CANDLES.length){
    const cStart = Date.parse(CANDLES[0][0]), step = hRange === '1y' ? 1 : 7;
    pts = pts.filter(p => p[0] < cStart);
    CANDLES.forEach((r, i, a) => { if (i % step === 0 || i === a.length - 1) pts.push([Date.parse(r[0]), r[3]]); });
  }
  if (isLive()) pts.push([Date.now(), price()]);
  const from = {all: 0, '5y': Date.now() - 5 * 365.25 * 864e5, '1y': Date.now() - 365.25 * 864e5}[hRange];
  const inR = pts.filter(p => p[0] >= from);
  const prev = pts.filter(p => p[0] < from).pop();
  return prev ? [prev, ...inR] : inR;
}
function niceStep(span){ const m = Math.pow(10, Math.floor(Math.log10(span / 4))); return [1, 2, 2.5, 5, 10].map(k => k * m).find(s => span / s <= 5); }
function drawHero(){
  const w = hero.clientWidth, h = hero.clientHeight; if (!w) return;
  const pts = hPts = hSeries(); if (pts.length < 2) return;
  const log = hRange !== '1y';
  const pl = 52, pr = 16, pt = 18, pb = 30;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  let lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  let ticks = [];
  if (log){ lo = Math.pow(10, Math.floor(Math.log10(lo))); hi = Math.pow(10, Math.ceil(Math.log10(hi))); for (let v = lo; v <= hi * 1.001; v *= 10) ticks.push(v); if (ticks.length <= 3) ticks = ticks.flatMap(v => [v, v * 2, v * 5]).filter(v => v <= hi * 1.001); }
  else { const st = niceStep(hi - lo); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st; for (let v = lo; v <= hi + st / 2; v += st) ticks.push(v); }
  const fy = v => log ? Math.log10(v) : v;
  const x = t => pl + (t - t0) / (t1 - t0 || 1) * (w - pl - pr);
  const y = v => pt + (1 - (fy(v) - fy(lo)) / (fy(hi) - fy(lo) || 1)) * (h - pt - pb);
  hGeom = {x, y, pts};
  let g = '';
  ticks.forEach(v => g += `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#26262d"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#8a8a94">${short(v)}</text>`);
  // x ticks
  const yrs = [], d0 = new Date(t0), d1 = new Date(t1);
  if (hRange === '1y'){ for (let d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)); d <= d1; d.setUTCMonth(d.getUTCMonth() + (w < 520 ? 3 : 2))) yrs.push([d.getTime(), MON[d.getUTCMonth()] + (d.getUTCMonth() === 0 ? ' ' + d.getUTCFullYear() : '')]); }
  else { const every = hRange === 'all' ? (w < 520 ? 4 : 2) : 1; for (let yy = d0.getUTCFullYear() + 1; yy <= d1.getUTCFullYear(); yy++) if ((yy - 2010) % every === 0) yrs.push([Date.UTC(yy, 0, 1), String(yy)]); }
  yrs.forEach(([t, l]) => g += `<text x="${x(t)}" y="${h - 8}" text-anchor="middle" font-size="12" fill="#8a8a94">${l}</text>`);
  // halvings
  if (log) D.halvings.forEach(([d, l]) => { const t = Date.parse(d); if (t < t0 || t > t1) return; const X = x(t); g += `<line x1="${X}" x2="${X}" y1="${pt}" y2="${h - pb}" stroke="#4a4a55" stroke-dasharray="3 4"/><text x="${X + 5}" y="${pt + 10}" font-size="11" fill="#8a8a94">${w < 520 ? 'H' + l[0] : l}</text>`; });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('');
  const area = line + `L${x(t1).toFixed(1)} ${h - pb}L${x(t0).toFixed(1)} ${h - pb}Z`;
  // all-time high in view
  let ath = pts[0]; pts.forEach(p => { if (p[1] > ath[1]) ath = p; });
  const ax = x(ath[0]), ay = y(ath[1]), right = ax > w - 150;
  const last = pts[pts.length - 1];
  hero.innerHTML = `<defs><linearGradient id="hcFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7931a" stop-opacity=".32"/><stop offset="1" stop-color="#f7931a" stop-opacity="0"/></linearGradient></defs>${g}
    <rect id="hcBand" y="${pt}" height="${h - pt - pb}" fill="#f7931a" fill-opacity=".14" visibility="hidden"/>
    <path d="${area}" fill="url(#hcFill)"/><path d="${line}" fill="none" stroke="#f7931a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${ax}" cy="${ay}" r="4" fill="#0e0e10" stroke="#fff" stroke-width="2"/><text x="${right ? ax - 8 : ax + 8}" y="${ay - 8}" text-anchor="${right ? 'end' : 'start'}" font-size="12" fill="#fff">High ${short(ath[1])}</text>
    <circle cx="${x(last[0])}" cy="${y(last[1])}" r="5" fill="#f7931a" stroke="#0e0e10" stroke-width="2"/>
    <line id="hcX" x1="0" x2="0" y1="${pt}" y2="${h - pb}" stroke="#fff" stroke-opacity=".35" visibility="hidden"/><circle id="hcDot" r="5" fill="#fff" visibility="hidden"/>
    <line id="hcSeg" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4" visibility="hidden"/><circle id="hcA" r="5" fill="#fff" stroke="#0e0e10" stroke-width="2" visibility="hidden"/><circle id="hcB" r="5" fill="#fff" stroke="#0e0e10" stroke-width="2" visibility="hidden"/>`;
  if (hSel) clearSel();
  const now = last[1], first = pts[0][1];
  $('hcNow').textContent = usd(now);
  const lbl = {all: 'since its first trade in July 2010', '5y': 'over 5 years', '1y': 'over 1 year'}[hRange];
  const ch = (now / first - 1) * 100;
  $('hcMult').className = 'hc-mult' + (now < first ? ' dn' : '');
  $('hcMult').textContent = hRange === 'all' ? `Up ${fmt(now / first)}× ${lbl}` : `${ch >= 0 ? 'Up' : 'Down'} ${Math.abs(ch).toFixed(0)}% ${lbl}`;
  $('hcNote').textContent = 'Press and drag across the chart to measure the change between any two dates. ' + (hRange === '1y' ? 'Daily closes, regular scale.' : 'Log scale, so equal percentage moves look the same size. Dashed lines mark halvings.') + ' ' + (HDAILY ? 'Daily closing prices since July 2010 (Bitstamp, Coin Metrics), plus Coinbase and the live price.' : 'Through 2025: approximate quarter-end prices plus each cycle\'s peak and low. Recent prices: Coinbase daily closes and the live price.') + '';
}
let hDrag = null, hSel = null;
function hNear(e){
  const r = hero.getBoundingClientRect(), mx = e.clientX - r.left;
  let best = hGeom.pts[0], bd = Infinity;
  hGeom.pts.forEach(p => { const d = Math.abs(hGeom.x(p[0]) - mx); if (d < bd){ bd = d; best = p; } });
  return best;
}
const pfmt = v => v < 10 ? '$' + v.toFixed(2) : usd(v);
const vis = (id, on) => { const el = $(id); if (el) el.setAttribute('visibility', on ? 'visible' : 'hidden'); };
function placeTip(cx, cy){
  const r = hero.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(cx - tw / 2, 0), r.width - tw) + 'px';
  tip.style.top = Math.max(cy - th - 12, 0) + 'px';
}
function showHover(p){
  const X = hGeom.x(p[0]), Y = hGeom.y(p[1]);
  const lx = $('hcX'), dt = $('hcDot');
  lx.setAttribute('x1', X); lx.setAttribute('x2', X); vis('hcX', 1);
  dt.setAttribute('cx', X); dt.setAttribute('cy', Y); vis('hcDot', 1);
  tip.className = 'tip'; tip.hidden = false;
  tip.innerHTML = `<b>${pfmt(p[1])}</b><span>${hDate(p[0])}</span>`;
  placeTip(X, Y);
}
function showSel(){
  let [a, b] = [hSel.a, hSel.b]; if (b[0] < a[0]) [a, b] = [b, a];
  const xa = hGeom.x(a[0]), xb = hGeom.x(b[0]), ya = hGeom.y(a[1]), yb = hGeom.y(b[1]);
  const band = $('hcBand'); band.setAttribute('x', xa); band.setAttribute('width', Math.max(xb - xa, 1)); vis('hcBand', 1);
  [['hcA', xa, ya], ['hcB', xb, yb]].forEach(([id, X, Y]) => { const c = $(id); c.setAttribute('cx', X); c.setAttribute('cy', Y); vis(id, 1); });
  const ln = $('hcSeg'); ln.setAttribute('x1', xa); ln.setAttribute('y1', ya); ln.setAttribute('x2', xb); ln.setAttribute('y2', yb);
  vis('hcX', 0); vis('hcDot', 0);
  const pc = (b[1] / a[1] - 1) * 100, days = Math.round((b[0] - a[0]) / 864e5);
  const pcTxt = Math.abs(pc) >= 10000 ? fmt(Math.abs(pc)) : Math.abs(pc).toFixed(Math.abs(pc) < 100 ? 2 : 1);
  tip.className = 'tip sel'; tip.hidden = false;
  tip.innerHTML = `<b class="${pc >= 0 ? 'up' : 'down'}">${pc >= 0 ? '+' : '−'}${pcTxt}%</b><span>${pfmt(a[1])} → ${pfmt(b[1])}</span><span>${hDate(a[0])} → ${hDate(b[0])}</span><span>${fmt(days)} days${pc >= 0 ? ', ' + (b[1] / a[1]).toFixed(b[1] / a[1] < 10 ? 2 : 0) + '× your money' : ''}</span>`;
  placeTip((xa + xb) / 2, Math.min(ya, yb));
}
function clearSel(){ hSel = null; ['hcBand', 'hcA', 'hcB', 'hcSeg'].forEach(id => vis(id, 0)); }
function hLeave(){ if (hSel || hDrag) return; tip.hidden = true; vis('hcX', 0); vis('hcDot', 0); }
hero.addEventListener('pointerdown', e => { if (!hGeom) return; hero.setPointerCapture(e.pointerId); clearSel(); hDrag = {a: hNear(e), moved: false}; showHover(hDrag.a); });
hero.addEventListener('pointermove', e => {
  if (!hGeom) return;
  if (hDrag){ const b = hNear(e); if (b !== hDrag.a){ hDrag.moved = true; hSel = {a: hDrag.a, b}; showSel(); } return; }
  if (!hSel) showHover(hNear(e));
});
const endDrag = () => { if (!hDrag) return; const moved = hDrag.moved; hDrag = null; if (!moved){ clearSel(); } };
hero.addEventListener('pointerup', endDrag); hero.addEventListener('pointercancel', () => { hDrag = null; });
hero.addEventListener('pointerleave', hLeave);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && hSel){ clearSel(); hLeave(); } });
$('hcRange').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; hRange = b.dataset.r; [...$('hcRange').children].forEach(x => x.classList.toggle('on', x === b)); hSel = null; hDrag = null; tip.hidden = true; drawHero(); });
const heroRO = new ResizeObserver(drawHero); heroRO.observe(hero);
// everyday prices from FRED (via the daily data job)
fetch('data/macro.json?d=' + isoDay(new Date())).then(r => r.ok ? r.json() : null).then(j => {
  if (!j || !j.s) return;
  const map = {'Gallon of gas': 'GASREGW', 'Dozen eggs': 'APU0000708111', 'Median US home': 'MSPUS'};
  D.itemNow = {};
  Object.entries(map).forEach(([k, id]) => { const s = j.s[id]; if (!s || !D.items[k]) return;
    D.items[k] = D.itemYears.map((y, n) => { const v = s.v.filter((_, i) => s.d[i].startsWith(String(y))); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : D.items[k][n]; });
    D.itemNow[k] = s.v[s.v.length - 1]; });
  D.itemSrc = true; idxDraw();
}).catch(() => {});
fetch('data/btc-daily.json?d=' + isoDay(new Date())).then(r => r.ok ? r.json() : null).then(j => {
  if (!j || !j.c || !j.c.length) return;
  const t0 = Date.parse(j.start + 'T00:00:00Z'), pts = [];
  j.c.forEach((p, i) => { if (i % 3 === 0 || i === j.c.length - 1) pts.push([t0 + i * 864e5, p]); });
  HIST = pts; HDAILY = true; drawHero();
  // real yearly average prices for the sats index and pay chart
  const sums = {}; j.c.forEach((p, i) => { const y = new Date(t0 + i * 864e5).getUTCFullYear(); (sums[y] = sums[y] || [0, 0])[0] += p; sums[y][1]++; });
  Object.keys(sums).forEach(y => { D.yearAvg[y] = sums[y][0] / sums[y][1]; });
  payDraw(); idxDraw();
}).catch(() => {});

/* ---------- service members ---------- */
const PAYY = [2015, 2017, 2019, 2021, 2023, 2025];
function payDraw(){
  const el = $('payBars'); if (!el) return;
  const pay = (window.BWPayCalc && window.BWPayCalc.net) || 0;
  if (!pay){ el.innerHTML = '<p class="note">Fill in the calculator to see this.</p>'; return; }
  const rows = PAYY.map(y => [String(y), sats(pay, D.yearAvg[y]), false]);
  rows.push(['Today', sats(pay, price()), true]);
  const all = rows.map(r => r[1]);
  el.innerHTML = rows.map(([y, v, now]) => `<div class="row"><span>${y}</span><div class="bar${now ? ' now' : ''}" style="width:${logW(v, all)}%"></div><span class="v">${fmt(v)}</span></div>`).join('') + `<p class="note">Sats per month on ${'$' + fmt(pay)} take-home. "Today" uses the live price. Log scale.</p>`;
}
window.addEventListener('bw:pay', payDraw);

let saved = {};
try { saved = JSON.parse(localStorage.getItem('bw-ck') || '{}'); } catch(e){}
function ckDraw(){
  $('check').innerHTML = D.checklist.map((t, i) => `<label class="ck"><input type="checkbox" data-i="${i}" ${saved[i] ? 'checked' : ''}>${esc(t)}</label>`).join('');
  $('checkCount').textContent = `${Object.values(saved).filter(Boolean).length} of ${D.checklist.length} done`;
}
$('check').addEventListener('change', e => { saved[e.target.dataset.i] = e.target.checked; try { localStorage.setItem('bw-ck', JSON.stringify(saved)); } catch(x){} ckDraw(); });

/* ---------- sats index ---------- */
let cur = Object.keys(D.items)[0];
function idxDraw(){
  $('items').innerHTML = Object.keys(D.items).map(k => `<button class="${k === cur ? 'on' : ''}" data-k="${esc(k)}">${esc(k)}</button>`).join('');
  const p = D.items[cur], ys = D.itemYears;
  const v = ys.map((y, i) => sats(p[i], D.yearAvg[y]));
  const nowP = (D.itemNow && D.itemNow[cur]) || p[p.length - 1], nowV = sats(nowP, price());
  const all = [...v, nowV], mx = Math.max(...all);
  const big = v[0] >= 1e8;
  const show = n => big ? (n / 1e8).toFixed(n / 1e8 < 10 ? 2 : 0) + ' BTC' : fmt(n) + ' sats';
  $('idxBars').innerHTML = ys.map((y, i) => `<div class="row"><span>${y}</span><div class="bar" style="width:${logW(v[i], all)}%"></div><span class="v">${show(v[i])}</span></div>`).join('')
    + `<div class="row"><span>Today</span><div class="bar now" style="width:${logW(nowV, all)}%"></div><span class="v">${show(nowV)}</span></div><p class="note" style="margin-bottom:0">Bar lengths use a log scale, so every year stays visible.</p>`;
  const drop = (1 - nowV / v[0]) * 100;
  $('idxDrop').textContent = (drop >= 0 ? '−' : '+') + Math.abs(drop).toFixed(1) + '%';
  $('idxText').textContent = `In dollars, ${cur.toLowerCase()} went from ${nowP < 100 ? '$' + p[0].toFixed(2) : usd(p[0])} in ${ys[0]} to about ${nowP < 100 ? '$' + nowP.toFixed(2) : usd(nowP)}. In sats it went from ${show(v[0])} to ${show(nowV)} today.`;
  const nt = $('idxNote'); if (nt) nt.textContent = D.itemSrc ? 'Gas, eggs and home prices: US averages from FRED (BLS, EIA, Census), yearly averages and the latest release. Big Mac: approximate menu prices.' : 'Item prices are approximate US national averages.';
}
$('items').addEventListener('click', e => { const b = e.target.closest('button'); if (b){ cur = b.dataset.k; idxDraw(); } });

/* ---------- HODL simulator ---------- */
const sim = $('simChart'); let st;
function reset(){ st = {i: 0, cash: 10000, btc: 0, trades: 0, done: false}; simDraw(); $('simMsg').textContent = 'The price history starts at an undisclosed quarter. Make your first move.'; }
function simDraw(){
  const p = Q[st.i];
  $('q').textContent = `${st.i + 1} of ${Q.length}`;
  $('cash').textContent = usd(st.cash);
  $('btc').textContent = st.btc.toFixed(4) + ' BTC';
  $('val').textContent = usd(st.cash + st.btc * p);
  const dk = dark();
  line(sim, Q.slice(0, st.i + 1), {n: Q.length, min: 60, max: 130000, grid: dk ? '#2a2a30' : '#e2e2e6', lab: dk ? '#a3a3ad' : '#5b5b63', ticks: [100, 1000, 10000, 100000], xl: st.done ? XL : []});
  ['bBuy', 'bSell', 'bHold'].forEach(b => $(b).disabled = st.done);
}
function step(a){
  if (st.done) return; const p = Q[st.i];
  if (a === 'buy' && st.cash > 0){ st.btc += st.cash / p; st.cash = 0; st.trades++; }
  if (a === 'sell' && st.btc > 0){ st.cash += st.btc * p; st.btc = 0; st.trades++; }
  if (st.i < Q.length - 1){ st.i++; $('simMsg').textContent = `Price this quarter: ${usd(Q[st.i])}.`; }
  else {
    st.done = true;
    const end = Q[Q.length - 1], you = st.cash + st.btc * end, hold = 10000 / Q[0] * end;
    $('simMsg').innerHTML = `<b>Game over.</b> The data ran from ${qLabel(0)} to ${qLabel(Q.length - 1)}. You finished with <b>${usd(you)}</b> after ${st.trades} trades. Buying on day one and holding finished with <b>${usd(hold)}</b>. ${you >= hold ? 'You beat the holder. That is rare.' : 'The holder wins, as usual.'}`;
  }
  simDraw();
}
$('bBuy').onclick = () => step('buy'); $('bSell').onclick = () => step('sell'); $('bHold').onclick = () => step('hold'); $('bReset').onclick = reset;
new ResizeObserver(simDraw).observe(sim);

/* ---------- predictions ---------- */

async function loadCandles(startISO){
  const KEY = 'bw-candles-v2';
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && c.start <= startISO && Date.now() - c.at < 6 * 3600e3) return c.rows; } catch(e){}
  const rows = [], DAY = 864e5;
  let from = new Date(startISO + 'T00:00:00Z').getTime(); const now = Date.now();
  while (from < now){
    const to = Math.min(from + 299 * DAY, now);
    const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start=${new Date(from).toISOString()}&end=${new Date(to).toISOString()}`;
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    for (const k of await r.json()) rows.push([new Date(k[0] * 1000).toISOString().slice(0, 10), +k[1], +k[2], +k[4]]);
    from = to + DAY;
  }
  try { localStorage.setItem(KEY, JSON.stringify({start: startISO, at: Date.now(), rows})); } catch(e){}
  return rows;
}
function grade(c){
  if (c.result) return {r: c.result, note: c.evidence || '', auto: false};
  const up = c.dir !== 'below';
  let best = null;
  const take = v => { if (v == null) return; best = best == null ? v : (up ? Math.max(best, v) : Math.min(best, v)); };
  if (up && c.made <= D.known.through) take(D.known.high);
  if (CANDLES) CANDLES.forEach(([d, lo, hi]) => { if (d >= c.made && d <= c.deadline) take(up ? hi : lo); });
  if (isLive() && TODAY <= c.deadline) take(price());
  const hit = best != null && (up ? best >= c.target : best <= c.target);
  if (hit) return {r: 'hit', note: `Reached ${money(best)}. Graded automatically.`, auto: true};
  if (TODAY > c.deadline) return {r: 'miss', note: best != null ? `${up ? 'Highest' : 'Lowest'} before the deadline: ${money(best)}. Graded automatically.` : 'Deadline passed. Graded automatically.', auto: true};
  const gap = best != null ? Math.abs(c.target / best - 1) * 100 : null;
  return {r: 'open', note: best != null ? `${up ? 'Highest' : 'Lowest'} since the call: ${money(best)}. Needs ${up ? '+' : '−'}${gap.toFixed(gap < 10 ? 1 : 0)}% more.` : 'Waiting for price data.', auto: true};
}
function callsDraw(){
  const rows = D.calls.map(c => ({c, g: grade(c)}));
  const order = {open: 0, hit: 1, miss: 2};
  rows.sort((a, b) => order[a.g.r] - order[b.g.r] || (a.g.r === 'open' ? a.c.deadline.localeCompare(b.c.deadline) : b.c.deadline.localeCompare(a.c.deadline)));
  const lbl = {hit: 'Hit', miss: 'Miss', open: 'Pending'};
  $('callRows').innerHTML = rows.map(({c, g}) => `<tr>
    <td><b>${esc(c.who)}</b></td>
    <td>${esc(c.claim)}<div class="note">${esc(g.note)} <a href="${esc(c.src)}" rel="noopener">Source: ${esc(c.srcName)}</a></div></td>
    <td>${esc(c.madeLabel || niceDate(c.made))}</td>
    <td>${esc(niceDate(c.deadline))}</td>
    <td><span class="tag ${g.r}">${lbl[g.r]}</span></td></tr>`).join('');
  const done = rows.filter(x => x.g.r !== 'open'), hits = done.filter(x => x.g.r === 'hit').length;
  $('callStats').innerHTML = [[D.calls.length, 'Calls tracked'], [done.length, 'Graded'], [done.length ? Math.round(hits / done.length * 100) + '%' : '0%', 'Hit rate'], [rows.length - done.length, 'Still open']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const sc = {};
  done.forEach(({c, g}) => { const k = c.who.replace(/ \(.*\)$/, ''); sc[k] = sc[k] || [0, 0]; sc[k][1]++; if (g.r === 'hit') sc[k][0]++; });
  $('board').innerHTML = Object.entries(sc).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][1] - a[1][1]).map(([k, [h, t]]) => `<div class="row" style="grid-template-columns:minmax(0,1fr) 5em 3em"><span>${esc(k)}</span><div class="bar" style="width:${Math.max(h / t * 100, 3)}%"></div><span class="v">${h}/${t}</span></div>`).join('');
}
async function refreshCalls(){
  const open = D.calls.filter(c => !c.result && c.deadline >= D.known.through);
  const yearAgo = isoDay(new Date(Date.now() - 366 * 864e5));
  const start = [D.known.through, yearAgo, ...open.map(c => c.made > D.known.through ? c.made : D.known.through)].sort()[0];
  try { CANDLES = (await loadCandles(start)).sort((a, b) => a[0].localeCompare(b[0])); callsDraw(); drawHero(); } catch(e){ /* keep static data */ }
}

/* ---------- blocks ---------- */
const B = D.blocks;
function feat(k){ const b = B[k]; $('feat').innerHTML = `<p class="note">Featured block</p><div class="num">#${fmt(b[0])}</div><h3 style="margin-top:14px;color:#fff">${esc(b[2])}</h3><p class="note" style="margin:0 0 8px">${esc(b[1])}</p><p style="margin:0">${esc(b[3])}</p>`; }
function renderLatest(b){
  const t = new Date(b.timestamp * 1000);
  const pool = b.extras && b.extras.pool ? b.extras.pool.name : null;
  $('latest').hidden = false;
  $('latest').innerHTML = `<p class="note" style="margin:0">Latest block, live</p><div class="big or" style="margin:6px 0">#${fmt(b.height)}</div><p style="margin:0">${fmt(b.tx_count)} transactions · mined ${t.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}${pool ? ' by ' + esc(pool) : ''}</p>`;
}
const now = new Date(), doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
$('tl').innerHTML = B.map((b, i) => `<button data-i="${i}"><b>#${fmt(b[0])}</b><span>${esc(b[2])} · <span class="note">${esc(b[1])}</span></span></button>`).join('');
$('tl').addEventListener('click', e => { const t = e.target.closest('button'); if (t) feat(+t.dataset.i); });

/* ---------- boot ---------- */
$('year').textContent = new Date().getFullYear();
renderPrice(); payDraw(); ckDraw(); idxDraw(); reset(); callsDraw(); feat(doy % B.length);
let hLiveAt = 0;
window.addEventListener('bw:price', () => { renderPrice(); payDraw(); idxDraw(); callsDraw(); if (Date.now() - hLiveAt > 15000){ hLiveAt = Date.now(); if (tip.hidden && !hSel && !hDrag) drawHero(); } });
refreshCalls();
window.addEventListener('bw:block', e => renderBlock(e.detail));
if (window.BWLive && window.BWLive.block) renderBlock(window.BWLive.block);
}
