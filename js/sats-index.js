// "Everything gets cheaper in sats": everyday prices measured in bitcoin. Mounts into #satsIndex.
(function(){
const root = document.getElementById('satsIndex');
if (!root) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day = new Date().toISOString().slice(0, 10);
const whenNear = (el, fn) => { if (!('IntersectionObserver' in window)) return fn(); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); fn(); } }, {rootMargin: '800px'}); io.observe(el); };
const ITEMS = [
  {id: 'gas', name: 'Gallon of gas', cat: 'energy', src: 'm:GASREGW', from: 'EIA weekly US regular gasoline'},
  {id: 'oil', name: 'Barrel of oil', cat: 'energy', src: 'm:DCOILWTICO', from: 'WTI crude, EIA via FRED'},
  {id: 'power', name: '1,000 kWh of electricity', cat: 'energy', src: 'm:APU000072610', mult: 1000, from: 'BLS average price per kWh × 1,000 (about a month for a typical home)'},
  {id: 'eggs', name: 'Dozen eggs', cat: 'food', src: 'm:APU0000708111', from: 'BLS average price, grade A large'},
  {id: 'milk', name: 'Gallon of milk', cat: 'food', src: 'm:APU0000709112', from: 'BLS average price, whole milk'},
  {id: 'bread', name: 'Pound of bread', cat: 'food', src: 'm:APU0000702111', from: 'BLS average price, white bread'},
  {id: 'beef', name: 'Pound of ground beef', cat: 'food', src: 'm:APU0000703112', from: 'BLS average price, 100% beef'},
  {id: 'chicken', name: 'Pound of chicken', cat: 'food', src: 'm:APU0000706111', from: 'BLS average price, whole chicken'},
  {id: 'coffee', name: 'Pound of coffee', cat: 'food', src: 'm:APU0000717311', from: 'BLS average price, ground coffee'},
  {id: 'bigmac', name: 'Big Mac', cat: 'food', src: 'p:bigmac', from: 'The Economist Big Mac index, US price'},
  {id: 'home', name: 'Median US home', cat: 'life', src: 'm:MSPUS', from: 'Census median sales price, quarterly'},
  {id: 'hour', name: 'An hour of work', cat: 'life', src: 'm:CES0500000003', from: 'BLS average hourly earnings, private-sector workers'},
  {id: 'income', name: 'A year of household income', cat: 'life', src: 'm:MEHOINUSA646N', from: 'Census median household income, annual'},
  {id: 'gold', name: 'Ounce of gold', cat: 'assets', src: 'p:gold', from: 'Monthly gold price (World Bank and historical records)'}
];
const CATS = [['all', 'Everything'], ['food', 'Groceries'], ['energy', 'Energy'], ['life', 'Home and work'], ['assets', 'Gold']];
const SINCE = [2013, 2015, 2017, 2019, 2021, 2023];
const KEY = 'bw-satsidx';
let st = {item: 'gas', cat: 'all', since: 2015};
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){} };

// ---------- formatting ----------
const n0 = n => Math.round(n).toLocaleString('en-US');
const usd = v => v >= 1000 ? '$' + n0(v) : '$' + v.toFixed(2);
const satsFull = s => s >= 1e8 ? (s / 1e8).toLocaleString('en-US', {maximumFractionDigits: s >= 1e9 ? 1 : 2}) + ' BTC' : n0(s) + ' sats';
const satsShort = s => s >= 1e8 ? (s / 1e8).toFixed(s >= 1e9 ? 1 : 2) + ' BTC' : s >= 1e6 ? (s / 1e6).toFixed(s >= 1e7 ? 1 : 2) + 'M sats' : s >= 1e4 ? (s / 1e3).toFixed(s >= 1e5 ? 0 : 1) + 'K sats' : n0(s) + ' sats';
const pct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(x <= -0.9 ? 1 : 0) + '%';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mLabel = m => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);

// ---------- data ----------
let M = null; // {months, btc[], items: {id: {usd[], sats[], last: {m, v}}}}
const get = u => fetch(u + '?d=' + day).then(r => r.ok ? r.json() : null).catch(() => null);
const start = () => Promise.all([get('data/btc-daily.json'), get('data/everyday.json'), get('data/prices.json')]).then(([b, m, p]) => {
  if (!b || !b.c){ root.innerHTML = '<p class="note">Price history is unavailable right now.</p>'; return; }
  const t0 = Date.parse(b.start + 'T00:00:00Z'), acc = {};
  b.c.forEach((v, i) => { const k = new Date(t0 + i * 864e5).toISOString().slice(0, 7); (acc[k] = acc[k] || [0, 0])[0] += v; acc[k][1]++; });
  const months = Object.keys(acc).filter(k => k >= '2011-01').sort();
  const btc = months.map(k => acc[k][0] / acc[k][1]);
  M = {months, btc, lastClose: b.c[b.c.length - 1], items: {}};
  ITEMS.forEach(it => {
    const [kind, id] = it.src.split(':'), s = kind === 'm' ? (m && m.s && m.s[id]) : (p && p.s && p.s[id]);
    if (!s || !s.d || !s.d.length) return;
    const per = {};
    s.d.forEach((d, i) => { const k = d.slice(0, 7); (per[k] = per[k] || [0, 0])[0] += s.v[i]; per[k][1]++; });
    let last = null, firstK = s.d[0].slice(0, 7);
    const u = months.map(k => { if (per[k]) last = per[k][0] / per[k][1] * (it.mult || 1); return k >= firstK ? last : null; });
    const lk = s.d[s.d.length - 1];
    M.items[it.id] = {usd: u, sats: u.map((v, i) => v == null ? null : v / btc[i] * 1e8), last: {m: lk.slice(0, 7), v: s.v[s.v.length - 1] * (it.mult || 1)}};
  });
  if (!M.items[st.item]) st.item = 'gas';
  draw();
});
whenNear(root, start);
const live = () => (window.BWLive && window.BWLive.price) || (M && M.lastClose);
const avail = () => ITEMS.filter(it => M.items[it.id]);
// average for a calendar year (dollar and sats)
function yearAvg(id, y){
  const d = M.items[id]; let su = 0, ss = 0, n = 0;
  M.months.forEach((k, i) => { if (k.startsWith(y) && d.usd[i] != null){ su += d.usd[i]; ss += d.sats[i]; n++; } });
  return n ? {usd: su / n, sats: ss / n} : null;
}
const nowOf = id => { const d = M.items[id], px = live(); return {usd: d.last.v, sats: d.last.v / px * 1e8, asOf: d.last.m}; };

// ---------- sparkline + charts ----------
function spark(vals){
  const v = vals.filter(x => x != null && x > 0).map(Math.log); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), w = 120, h = 34;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 3 - (x - lo) / (hi - lo || 1) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`;
}
function chart(el, xs, ys, {log, color, fmt, label}){
  const W = el.clientWidth || 420, H = 220, pl = 8, pr = 8, pt = 34, pb = 26;
  const pts = xs.map((x, i) => [x, ys[i]]).filter(p => p[1] != null && p[1] > 0);
  if (pts.length < 2){ el.innerHTML = ''; return; }
  const f = log ? Math.log10 : (v => v), fv = pts.map(p => f(p[1]));
  let lo = Math.min(...fv), hi = Math.max(...fv); if (!log){ lo = Math.min(lo, 0); } const pad = (hi - lo) * 0.08 || 1; hi += pad; if (log) lo -= pad;
  const X = i => pl + i / (pts.length - 1) * (W - pl - pr), Y = v => pt + (1 - (f(v) - lo) / (hi - lo)) * (H - pt - pb);
  const line = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const area = `${X(0)},${H - pb} ${line} ${X(pts.length - 1)},${H - pb}`;
  const yrs = []; pts.forEach((p, i) => { if (p[0].endsWith('-01') && (+p[0].slice(0, 4)) % (pts.length > 100 ? 3 : pts.length > 50 ? 2 : 1) === 0) yrs.push(i); });
  const a = pts[0], z = pts[pts.length - 1];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="g${color.slice(1)}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${yrs.map(i => `<line x1="${X(i)}" x2="${X(i)}" y1="${pt - 6}" y2="${H - pb}" class="gl"/><text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${pts[i][0].slice(0, 4)}</text>`).join('')}
    <polygon points="${area}" fill="url(#g${color.slice(1)})"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="${X(0)}" cy="${Y(a[1])}" r="4" fill="${color}"/><circle cx="${X(pts.length - 1)}" cy="${Y(z[1])}" r="5" fill="${color}" stroke="var(--card)" stroke-width="2"/>
    <text x="${X(0) + 2}" y="${Math.max(14, Y(a[1]) - 10)}" class="lb">${esc(fmt(a[1]))}</text>
    <text x="${X(pts.length - 1) - 2}" y="${Math.max(14, Y(z[1]) - 12)}" text-anchor="end" class="lb strong">${esc(fmt(z[1]))}</text>
    ${`<text class="bw-credit" x="${pl + 6}" y="${Math.max(14, Y(a[1]) - 10) < pt + 30 ? H - pb - 10 : 16}">Charts by <tspan>Keys and Bones</tspan></text>`}
    <g class="hv" visibility="hidden"><line y1="${pt - 6}" y2="${H - pb}" class="hl"/><circle r="4.5" fill="${color}"/></g>
  </svg><div class="si-tip" hidden></div>`;
  el._pts = pts; el._X = X; el._Y = Y; el._fmt = fmt;
}
function hover(i){
  root.querySelectorAll('.si-ch').forEach(el => {
    const g = el.querySelector('.hv'), tip = el.querySelector('.si-tip'); if (!g || !el._pts) return;
    if (i == null || i >= el._pts.length){ g.setAttribute('visibility', 'hidden'); tip.hidden = true; return; }
    const [m, v] = el._pts[i], x = el._X(i), y = el._Y(v);
    g.setAttribute('visibility', 'visible'); g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x);
    g.querySelector('circle').setAttribute('cx', x); g.querySelector('circle').setAttribute('cy', y);
    tip.hidden = false; tip.innerHTML = `<span>${esc(mLabel(m))}</span><b>${esc(el._fmt(v))}</b>`;
    tip.style.left = Math.min(Math.max(x - 60, 0), el.clientWidth - 124) + 'px';
  });
}

// ---------- render ----------
function draw(){
  if (!M) return;
  const its = avail(), y = st.since;
  const tiles = its.filter(it => st.cat === 'all' || it.cat === st.cat);
  if (!tiles.some(t => t.id === st.item) && tiles.length) st.item = tiles[0].id;
  const it = ITEMS.find(x => x.id === st.item), d = M.items[it.id];
  const then = yearAvg(it.id, y), now = nowOf(it.id);
  const i0 = M.months.findIndex(k => k >= y + '-01'), xs = M.months.slice(i0);
  // tiles
  const tileHtml = tiles.map(t => {
    const a = yearAvg(t.id, y), b = nowOf(t.id), ch = a ? b.sats / a.sats - 1 : null, s = M.items[t.id].sats.slice(i0);
    return `<button type="button" class="si-tile${t.id === st.item ? ' sel' : ''}" data-item="${t.id}" aria-pressed="${t.id === st.item}">
      <span class="nm">${esc(t.name)}</span><b>${esc(satsShort(b.sats))}</b>
      <span class="ch ${ch == null ? '' : ch < 0 ? 'dn' : 'up'}">${ch == null ? 'No ' + y + ' data' : pct(ch) + ' since ' + y}</span>${spark(s)}</button>`;
  }).join('');
  let story = '', pills = '';
  if (then){
    const du = now.usd / then.usd - 1, ds = now.sats / then.sats - 1, ratio = then.sats / now.sats;
    pills = `<span class="si-pill ${du > 0 ? 'bad' : 'good'}">${du > 0 ? '▲' : '▼'} Dollar price ${pct(du)}</span><span class="si-pill ${ds < 0 ? 'good' : 'bad'}">${ds < 0 ? '▼' : '▲'} Sats price ${pct(ds)}</span>`;
    const nm = it.name.replace(/^(A|An) /, '').toLowerCase();
    story = ratio >= 1.5
      ? `The sats that bought <b>one ${esc(nm)}</b> in ${y} buy about <b>${ratio >= 10 ? n0(ratio) : ratio.toFixed(1)}</b> today.`
      : ratio <= 0.67 ? `Measured in sats, ${esc(nm)} costs <b>${(1 / ratio).toFixed(1)}×</b> more than in ${y}. Bitcoin’s price swings both ways over short periods.`
      : `Measured in sats, ${esc(nm)} costs about the same as in ${y}.`;
  }
  root.innerHTML = `
  <div class="si-bar">
    <div class="si-cats" role="group" aria-label="Category">${CATS.filter(([k]) => k === 'all' || its.some(i => i.cat === k)).map(([k, t]) => `<button type="button" data-cat="${k}" class="${st.cat === k ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
    <label class="si-since"><span>Compare with</span><select id="siSince">${SINCE.map(v => `<option value="${v}"${v === y ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
  </div>
  <div class="si-tiles">${tileHtml}</div>
  <div class="si-detail">
    <div class="si-head">
      <div><h3>${esc(it.name)}</h3><p class="si-src">${esc(it.from)}. Latest price: ${esc(mLabel(now.asOf))}.</p></div>
      <div class="si-pills">${pills}</div>
    </div>
    <div class="si-cmp">
      <div class="si-then"><span>${y} average</span><b>${then ? esc(satsFull(then.sats)) : '–'}</b><small>${then ? esc(usd(then.usd)) : 'No data for this year'}</small></div>
      <div class="si-arrow" aria-hidden="true">→</div>
      <div class="si-now"><span>Today</span><b>${esc(satsFull(now.sats))}</b><small>${esc(usd(now.usd))} at a bitcoin price of ${esc('$' + n0(live()))}</small></div>
    </div>
    ${story ? `<p class="si-story">${story}</p>` : ''}
    <div class="si-charts">
      <figure><figcaption><i class="usd"></i>Price in dollars</figcaption><div class="si-ch" id="siUsd"></div></figure>
      <figure><figcaption><i class="sat"></i>Price in sats <small>log scale</small></figcaption><div class="si-ch" id="siSat"></div></figure>
    </div>
  </div>
  <p class="si-note">Monthly averages. The sats price uses that month’s average bitcoin price; “today” uses the live price and the latest published item price. Sources: FRED (BLS, EIA, Census), The Economist Big Mac index, World Bank gold prices, Bitstamp and Coinbase.</p>`;
  const nowM = M.months[M.months.length - 1];
  chart(root.querySelector('#siUsd'), xs, d.usd.slice(i0), {log: false, color: '#8fa8ff', fmt: usd, label: it.name + ' in dollars'});
  const satsSeries = d.sats.slice(i0); satsSeries[satsSeries.length - 1] = now.sats; // current month uses live price
  chart(root.querySelector('#siSat'), xs, satsSeries, {log: true, color: '#f7931a', fmt: satsShort, label: it.name + ' in sats'});
}
root.addEventListener('click', e => {
  const t = e.target.closest('[data-item]'); if (t){ st.item = t.dataset.item; save(); draw(); root.querySelector(`[data-item="${st.item}"]`).focus(); return; }
  const c = e.target.closest('[data-cat]'); if (c){ st.cat = c.dataset.cat; save(); draw(); }
});
root.addEventListener('change', e => { if (e.target.id === 'siSince'){ st.since = +e.target.value; save(); draw(); } });
root.addEventListener('pointermove', e => {
  const el = e.target.closest('.si-ch'); if (!el || !el._pts) return;
  const r = el.getBoundingClientRect(), n = el._pts.length, x = e.clientX - r.left;
  hover(Math.max(0, Math.min(n - 1, Math.round((x - 8) / (r.width - 16) * (n - 1)))));
});
root.addEventListener('pointerleave', () => hover(null), true);
let lastLive = 0;
window.addEventListener('bw:price', () => { if (Date.now() - lastLive > 20000){ lastLive = Date.now(); draw(); } });
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
})();
