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

/* ---------- ticker + hero stats ---------- */
function setText(id, t){ const el = $(id); if (el && el.textContent !== t){ el.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
function renderPrice(){
  const p = price();
  setText('tPrice', usd(p)); setText('sPrice', usd(p));
  setText('tSats', fmt(sats(1, p))); setText('sSats', fmt(sats(1, p)));
  $('tDot').className = 'dot' + (isLive() ? ' live' : '');
  $('tState').textContent = isLive() ? 'Live data' : 'Offline, last saved price';
  const o = window.BWLive && window.BWLive.open24, ch = $('tChg');
  if (isLive() && o){ const pc = (p / o - 1) * 100; ch.textContent = (pc >= 0 ? '+' : '−') + Math.abs(pc).toFixed(2) + '% 24h'; ch.className = 'chg ' + (pc >= 0 ? 'up' : 'down'); } else ch.textContent = '';
  $('sPriceLbl').textContent = isLive() ? 'BTC price, live' : 'BTC price, last saved';
}
function renderBlock(b){
  setText('tHeight', fmt(b.height));
  const left = D.nextHalving - b.height;
  setText('tHalving', left > 0 ? `${fmt(left)} blocks (~${Math.round(left * 10 / 1440)} days)` : 'Reached');
  setText('sHeight', fmt(b.height)); $('sHeightLbl').textContent = 'Latest block, live';
  renderLatest(b);
}
function renderFees(f){ setText('tFee', `${f.fastestFee} sat/vB`); }

const hero = $('heroChart');
const drawHero = () => line(hero, Q, {ticks: [100, 1000, 10000, 100000], grid: '#2a2a30', lab: '#8a8a94', xl: XL});
new ResizeObserver(drawHero).observe(hero);

/* ---------- service members ---------- */
const PAYY = [2015, 2017, 2019, 2021, 2023, 2025];
function payDraw(){
  const pay = +$('pay').value || 0;
  const rows = PAYY.map(y => [String(y), sats(pay, D.yearAvg[y]), false]);
  rows.push(['Today', sats(pay, price()), true]);
  const mx = Math.max(...rows.map(r => r[1])) || 1;
  $('payBars').innerHTML = rows.map(([y, v, now]) => `<div class="row"><span>${y}</span><div class="bar${now ? ' now' : ''}" style="width:${Math.max(v / mx * 100, 1)}%"></div><span class="v">${fmt(v)}</span></div>`).join('') + '<p class="note">Sats per month at each year\'s average price. "Today" uses the current price.</p>';
}
$('pay').addEventListener('input', payDraw);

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
  const nowV = sats(p[p.length - 1], price());
  const all = [...v, nowV], mx = Math.max(...all);
  const big = v[0] >= 1e8;
  const show = n => big ? (n / 1e8).toFixed(n / 1e8 < 10 ? 2 : 0) + ' BTC' : fmt(n) + ' sats';
  $('idxBars').innerHTML = ys.map((y, i) => `<div class="row"><span>${y}</span><div class="bar" style="width:${Math.max(v[i] / mx * 100, .8)}%"></div><span class="v">${show(v[i])}</span></div>`).join('')
    + `<div class="row"><span>Today</span><div class="bar now" style="width:${Math.max(nowV / mx * 100, .8)}%"></div><span class="v">${show(nowV)}</span></div>`;
  const drop = (1 - nowV / v[0]) * 100;
  $('idxDrop').textContent = (drop >= 0 ? '−' : '+') + Math.abs(drop).toFixed(1) + '%';
  $('idxText').textContent = `In dollars, ${cur.toLowerCase()} went from ${usd(p[0])} in ${ys[0]} to about ${usd(p[p.length - 1])}. In sats it went from ${show(v[0])} to ${show(nowV)} today.`;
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
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TODAY = isoDay(new Date());
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const niceDate = iso => { const [y, m, d] = iso.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const money = n => n >= 1e6 ? '$' + (n / 1e6).toLocaleString('en-US', {maximumFractionDigits: 2}) + 'M' : usd(n);
let CANDLES = null; // [[isoDay, low, high], ...]

async function loadCandles(startISO){
  const KEY = 'bw-candles-v1';
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && c.start <= startISO && Date.now() - c.at < 6 * 3600e3) return c.rows; } catch(e){}
  const rows = [], DAY = 864e5;
  let from = new Date(startISO + 'T00:00:00Z').getTime(); const now = Date.now();
  while (from < now){
    const to = Math.min(from + 299 * DAY, now);
    const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start=${new Date(from).toISOString()}&end=${new Date(to).toISOString()}`;
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    for (const k of await r.json()) rows.push([new Date(k[0] * 1000).toISOString().slice(0, 10), +k[1], +k[2]]);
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
  if (!open.length) return;
  const start = open.map(c => c.made > D.known.through ? c.made : D.known.through).sort()[0];
  try { CANDLES = await loadCandles(start); callsDraw(); } catch(e){ /* keep live-price grading */ }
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
window.addEventListener('bw:price', () => { renderPrice(); payDraw(); idxDraw(); callsDraw(); });
refreshCalls();
window.addEventListener('bw:block', e => renderBlock(e.detail));
window.addEventListener('bw:fees', e => renderFees(e.detail));
if (window.BWLive && window.BWLive.block) renderBlock(window.BWLive.block);
}
