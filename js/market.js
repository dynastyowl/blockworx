// Live bitcoin market (market.html): expected range, order walls, big trades and touch odds.
// Everything is read from public feeds in the visitor's browser (no keys, nothing stored):
//   Coinbase Exchange  REST candles (history) and recent trades; sockets: matches (trades), level2_batch (order book)
//   Kraken             sockets: book (1,000 levels a side) and trade
// The range and the odds come from js/range-model.js with the frozen coefficients in data/market-model.json.
{
const $ = i => document.getElementById(i), still = matchMedia('(prefers-reduced-motion:reduce)').matches, R = window.BWRangeModel;
const HN = {1: 'hour', 4: '4 hours', 24: '24 hours', 168: '7 days'}, API = 'https://api.exchange.coinbase.com/products/BTC-USD/';
const usd = v => '$' + Math.round(v).toLocaleString('en-US'), big = v => v >= 999500 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
const time = t => new Date(t * 1e3).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}), day = t => new Date(t * 1e3).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
const set = (i, s) => { const e = $(i); if (e.textContent !== s) e.textContent = s; };
const st = {H: 1, W: 24, M: 5e4, C: 1, K: null, typed: false};
let model = null, skew = 0, price = 0; const clock = () => Date.now() / 1e3 + skew;

/* ---------- price history: hourly for 12 days, 5-minute for a day, 1-minute for 10 hours, then kept up by live trades ---------- */
const HR = new Map(), M5 = new Map(), M1 = new Map(); let loaded = false, line = [], hrs = null, dirty = true, memo = {}, boxOk = {};
const GAPS = [[60, M1], [300, M5], [3600, HR]];
async function pull(g, map, back = 0){
  const end = clock() - back * g, r = await fetch(`${API}candles?granularity=${g}&start=${new Date((end - 298 * g) * 1e3).toISOString()}&end=${new Date(end * 1e3).toISOString()}`); if (!r.ok) throw new Error(r.status);
  const cur = Math.floor(clock() / g) * g;
  for (const [t, l, h, o, c, v] of await r.json()){
    if (t < cur) map.set(t, {o, h, l, c, v});
    else if (g === 60){ const q = M1.get(t); if (q){ q.o = o; q.h = Math.max(q.h, h); q.l = Math.min(q.l, l); q.v = Math.max(q.v, v); } else M1.set(t, {o, h, l, c, v}); }
  }
  dirty = true; memo = {}; boxOk = {};
}
let trying = 0;
async function history(){
  clearTimeout(trying); const all = !loaded, jobs = [pull(3600, HR), pull(60, M1)]; if (all) jobs.push(pull(60, M1, 298), pull(300, M5));
  const r = await Promise.allSettled(jobs); if (r[0].status === 'fulfilled' && r[1].status === 'fulfilled'){ loaded = true; $('mkMsg').hidden = true; const last = Math.max(...M1.keys()); if (!price) price = M1.get(last).c; panel(); draw(); }
  else if (!loaded){ $('mkMsg').textContent = 'Price history isn’t reachable from here right now. This page keeps trying.'; trying = setTimeout(history, 15000); }
}
function onPrice(p, z, t){              // one Coinbase trade: move the price and the current minute
  price = p; const k = Math.floor(t / 60) * 60, q = M1.get(k);
  if (q){ q.h = Math.max(q.h, p); q.l = Math.min(q.l, p); q.c = p; q.v += z; } else { const b = M1.get(k - 60); M1.set(k, {o: b ? b.c : p, h: p, l: p, c: p, v: z}); dirty = true; }
}
function rebuild(){                     // one price line [end time, close, high, low], and whole hours for the model
  if (!dirty) return; dirty = false; const now = clock(), m0 = M1.size ? Math.min(...M1.keys()) : now, f0 = M5.size ? Math.min(...M5.keys()) : m0; line = [];
  const add = (map, g, a, b) => [...map.keys()].filter(t => t >= a && t + g <= b).sort((x, y) => x - y).forEach(t => { const q = map.get(t); line.push([t + g, q.c, q.h, q.l, g]); });
  add(HR, 3600, 0, f0); add(M5, 300, f0, m0); [...M1.keys()].sort((a, b) => a - b).forEach(t => { const q = M1.get(t); line.push([t + 60, q.c, q.h, q.l, 60, q]); });
  const h1 = Math.floor(now / 3600), ks = [...HR.keys()]; if (!ks.length) return; const h0 = Math.min(...ks) / 3600; hrs = {t0: h0 * 3600, h: [], l: [], c: []}; let last = null;
  for (let h = h0; h < h1; h++){ let q = HR.get(h * 3600);
    if (!q){ const m = []; for (let k = 0; k < 60; k++){ const x = M1.get(h * 3600 + k * 60); if (x) m.push(x); } if (m.length) q = {h: Math.max(...m.map(x => x.h)), l: Math.min(...m.map(x => x.l)), c: m.at(-1).c}; else q = {h: last, l: last, c: last}; }
    hrs.h.push(q.h); hrs.l.push(q.l); hrs.c.push(q.c); last = q.c; }
  for (const [k] of M1) if (k < now - 11 * 3600) M1.delete(k);
}
const live = () => model && hrs && hrs.c.length >= 168;
const eNow = () => Math.min(hrs.c.length, Math.floor(clock() / 3600) - hrs.t0 / 3600);
function rangeAt(e, H){ const id = e + '|' + H; return memo[id] || (memo[id] = R.range(model, hrs, e, H)); }
const sig = H => { const r = rangeAt(eNow(), H); return r.w / model[H].q80; };
const swing = (a, b) => { let hi = -Infinity, lo = Infinity; for (const q of line) if (q[0] > a && q[0] - q[4] < b){ hi = Math.max(hi, q[5] ? q[5].h : q[2]); lo = Math.min(lo, q[5] ? q[5].l : q[3]); } return [hi, lo]; };
const broke = b => { const [hi, lo] = swing(b.t0, b.t1); return hi > b.hi || lo < b.lo; };
let hourSeen = 0;
setInterval(() => { const h = Math.floor(clock() / 3600); if (h !== hourSeen){ if (hourSeen){ dirty = true; memo = {}; setTimeout(history, 9000); } hourSeen = h; } }, 1000);
setInterval(() => { if (!asleep) history(); }, 3e5);

/* ---------- sockets: each one reconnects on its own ---------- */
let asleep = false; const socks = [], wall = () => performance.now() / 1000;
function sock(o){
  let s = null, wait = 1000, t = 0, last = 0;
  o.open = () => { clearTimeout(t); if (asleep || s) return; let w; try { w = new WebSocket(o.url); } catch (e) { return; } s = w; last = wall();
    w.onopen = () => o.hello.forEach(h => w.send(JSON.stringify(h)));
    w.onmessage = e => { if (w !== s) return; last = wall(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } wait = 1000; o.on(m); };
    w.onerror = () => w.close(); w.onclose = () => { if (w !== s) return; s = null; if (o.lost) o.lost(); if (!asleep){ wait = Math.min(wait * 2, 6e4); t = setTimeout(o.open, wait); } }; };
  o.close = () => { const w = s; s = null; clearTimeout(t); if (w) w.close(); if (o.lost) o.lost(); };
  setInterval(() => { if (s && !asleep && wall() - last > 25){ o.close(); o.open(); } }, 5000); socks.push(o); o.open(); return o;
}

/* ---------- trades ---------- */
const trades = [], tape = []; let since = 0, pend = null, first = 0, kSeen = false;
function took(buy, btc, p, t){          // buy: the side in a hurry
  const v = btc * p; if (!since || t < since) since = t; const b = tape.at(-1); if (b && t - b.t < 5 && t >= b.t) b[buy ? 'b' : 's'] += v; else tape.push({t, b: buy ? v : 0, s: buy ? 0 : v});
  if (v >= 5e4){ trades.push({t, buy, usd: v, px: p}); if (trades.length > 1 && trades.at(-2).t > t) trades.sort((a, b) => a.t - b.t); if (trades.length > 1500) trades.shift(); }
}
function flush(x){ if (!pend || (x && x !== pend)) return; const q = pend; pend = null; took(q.buy, q.z, q.p, q.t); }
function onMatch(m){                    // one order often fills in many pieces: add them back together
  const t = Date.parse(m.time) / 1e3, off = t - Date.now() / 1e3; if (Math.abs(off - skew) > 3) skew = Math.abs(off) > 3 ? off : 0; if (!first) first = t;
  const z = +m.size, p = +m.price; onPrice(p, z, t);
  if (pend && pend.id === m.taker_order_id){ pend.z += z; return; } flush(); pend = {id: m.taker_order_id, buy: m.side === 'sell', z, p, t}; setTimeout(flush, 150, pend);
}
fetch(API + 'trades?limit=1000').then(r => r.ok ? r.json() : []).then(L => { let g = null; const out = [];
  for (const x of L.reverse()){ const t = Date.parse(x.time) / 1e3; if (first && t >= first) continue; if (g && g.k === x.time.slice(0, 22) + x.side) g.z += +x.size; else out.push(g = {k: x.time.slice(0, 22) + x.side, buy: x.side === 'sell', z: +x.size, p: +x.price, t}); }
  out.forEach(q => took(q.buy, q.z, q.p, q.t)); tape.sort((a, b) => a.t - b.t); }).catch(() => {});

/* ---------- order books and walls ---------- */
const books = {Coinbase: {buy: new Map(), sell: new Map(), on: false}, Kraken: {buy: new Map(), sell: new Map(), on: false}}, walls = [], act = new Map();
const names = () => Object.keys(books).filter(k => books[k].on);
function status(){ const n = names(); $('mkDot').className = price && seen ? 'on' : ''; set('mkState', price && seen ? n.length ? 'Live from ' + n.join(' and ') : 'Live prices from Coinbase. Order book still loading' : 'Connecting to the exchanges'); }
let seen = false;
const put = (m, p, s) => { if (s > 0) m.set(p, s); else m.delete(p); };
function book(k, bids, asks){ const b = books[k]; b.buy.clear(); b.sell.clear(); if (!bids.length || !asks.length) return; const m = (+bids[0][0] + +asks[0][0]) / 2;
  for (const [p, z] of bids) if (+p > m * .9) b.buy.set(+p, +z); for (const [p, z] of asks) if (+p < m * 1.1) b.sell.set(+p, +z); b.on = true; if (!price) price = m; status(); }
const lost = k => () => { const b = books[k]; b.on = false; b.buy.clear(); b.sell.clear(); for (const w of act.values()) end(w, false); status(); };
function end(w, hit){ act.delete(w.id); w.e = clock(); w.hit = hit; if (w.e - w.a < 20) walls.splice(walls.indexOf(w), 1); }
function scan(){                        // every 2 seconds: group both books into price steps and find the unusually big ones
  if (!price || !names().length) return; const now = clock(), S = price < 25e3 ? 10 : price < 75e3 ? 25 : price < 15e4 ? 50 : 100, span = .022, bins = new Map();
  for (const n of names()) for (const side of ['buy', 'sell']) for (const [p, z] of books[n][side]){ if (Math.abs(p / price - 1) > span) continue; const id = side + Math.round(p / S), q = bins.get(id); if (q){ q.z += z; if (z > q.top){ q.top = z; q.K = p; } } else bins.set(id, {id, buy: side === 'buy', z, top: z, K: p}); }
  const s = [...bins.values()].map(q => q.z).sort((a, b) => a - b), need = Math.max(.5, 1.8 * (s[s.length >> 1] || 1)), [hi, lo] = swing(now - 60, now);
  for (const w of [...act.values()]){ const q = bins.get(w.id); if (!q || q.z < Math.min(need, w.top) * .5) end(w, w.buy ? lo <= w.K : hi >= w.K); else { w.z = q.z; w.K = q.K; w.top = Math.max(w.top, q.z); } }
  for (const side of [true, false]) [...bins.values()].filter(q => q.buy === side).sort((a, b) => b.z - a.z).filter((q, i) => i < 4 || (i < 12 && q.z >= need)).forEach(q => { if (!act.has(q.id)){ const w = {id: q.id, buy: side, K: q.K, z: q.z, top: q.z, a: now, e: null}; act.set(q.id, w); walls.push(w); } });
  while (walls.length > 900) walls.shift(); while (tape.length && tape[0].t < now - 900) tape.shift();
}
setInterval(scan, 2000);
sock({url: 'wss://ws-feed.exchange.coinbase.com', hello: [{type: 'subscribe', product_ids: ['BTC-USD'], channels: ['matches', 'heartbeat']}], lost(){ seen = false; status(); }, on(m){ if (m.type === 'match'){ onMatch(m); if (!seen){ seen = true; status(); } } }});
if (!(navigator.connection && navigator.connection.saveData)) sock({url: 'wss://ws-feed.exchange.coinbase.com', hello: [{type: 'subscribe', product_ids: ['BTC-USD'], channels: ['level2_batch']}], lost: lost('Coinbase'), on(m){
  if (m.type === 'l2update'){ if (books.Coinbase.on) for (const [side, p, z] of m.changes) put(books.Coinbase[side], +p, +z); } else if (m.type === 'snapshot') book('Coinbase', m.bids, m.asks); }});
sock({url: 'wss://ws.kraken.com/v2', hello: [{method: 'subscribe', params: {channel: 'book', symbol: ['BTC/USD'], depth: 1000}}, {method: 'subscribe', params: {channel: 'trade', symbol: ['BTC/USD'], snapshot: true}}], lost: lost('Kraken'), on(m){
  if (!m.data) return;
  if (m.channel === 'book'){ const d = m.data[0], b = books.Kraken; if (m.type === 'snapshot') return book('Kraken', d.bids.map(x => [x.price, x.qty]), d.asks.map(x => [x.price, x.qty])); if (b.on){ for (const x of d.bids) put(b.buy, x.price, x.qty); for (const x of d.asks) put(b.sell, x.price, x.qty); } }
  else if (m.channel === 'trade'){ if (m.type === 'snapshot'){ if (kSeen) return; kSeen = true; } let g = null; const out = []; for (const x of m.data){ const t = Date.parse(x.timestamp) / 1e3; if (g && g.buy === (x.side === 'buy') && t - g.t < .05) g.z += x.qty; else out.push(g = {buy: x.side === 'buy', z: x.qty, p: x.price, t}); } const s0 = since; out.forEach(q => took(q.buy, q.z, q.p, q.t)); if (m.type === 'snapshot' && s0) since = s0; } }});
// Kraken stops updating levels outside the best 1,000, so drop them.
setInterval(() => { const b = books.Kraken; if (b.on) for (const [m, d] of [[b.buy, -1], [b.sell, 1]]) if (m.size > 1000) [...m.keys()].sort((x, y) => d * (x - y)).slice(1000).forEach(p => m.delete(p)); }, 5000);
let nap = 0; document.addEventListener('visibilitychange', () => { clearTimeout(nap); if (document.hidden) nap = setTimeout(() => { asleep = true; socks.forEach(s => s.close()); }, 6e4); else if (asleep){ asleep = false; socks.forEach(s => s.open()); history(); } });

/* ---------- chart ---------- */
const cv = $('mkCv'), g = cv.getContext('2d'); let cw = 0, ch = 0, dom = null, hover = null;
new ResizeObserver(() => { const r = devicePixelRatio || 1; cw = cv.clientWidth; ch = cv.clientHeight; cv.width = cw * r; cv.height = ch * r; g.setTransform(r, 0, 0, r, 0, 0); draw(); }).observe(cv);
function draw(){
  if (!cw || !loaded || !price) return; rebuild(); const now = clock(), p = price, H = st.H, small = cw < 560, ok = live(), cur = ok ? rangeAt(eNow(), H) : null;
  const past = {1: small ? 2 : 3.4, 4: small ? 6 : 9, 24: small ? 16 : 24, 168: small ? 60 : 120}[H], x0 = now - past * 3600, x1 = Math.max(now + H * (small ? 1.1 : .62) * 3600, cur ? cur.t1 + H * 220 : 0), PR = 64, W = cw - PR, Hh = ch - 28, X = t => (t - x0) / (x1 - x0) * W;
  const boxes = []; if (cur){ boxes.push(cur); if (H <= 4) for (let e = eNow() - H; hrs.t0 + (e + H) * 3600 > x0 && e >= 168; e -= H) boxes.push(rangeAt(e, H)); }
  const vis = line.filter(q => q[0] >= x0 - 3600 && q[0] - q[4] <= now); let lo = p, hi = p; for (const q of vis){ if (q[0] < x0) continue; lo = Math.min(lo, q[5] ? q[5].l : q[3]); hi = Math.max(hi, q[5] ? q[5].h : q[2]); } for (const b of boxes){ lo = Math.min(lo, b.lo); hi = Math.max(hi, b.hi); }
  const pad = (hi - lo) * .09; lo -= pad; hi += pad; if (!dom || dom.H !== H || still) dom = {lo, hi, H}; else { dom.lo += (lo - dom.lo) * .15; dom.hi += (hi - dom.hi) * .15; }
  const Y = v => Hh - (v - dom.lo) / (dom.hi - dom.lo) * Hh;
  g.clearRect(0, 0, cw, ch); g.font = '500 13px Inter,sans-serif'; g.textBaseline = 'middle';
  const raw = (dom.hi - dom.lo) / 6, mg = 10 ** Math.floor(Math.log10(raw)), stp = [1, 2, 2.5, 5, 10].find(k => k * mg >= raw) * mg;
  g.textAlign = 'left'; for (let v = Math.ceil(dom.lo / stp) * stp; v < dom.hi; v += stp){ const y = Y(v); if (y < 10 || y > Hh - 6) continue; g.fillStyle = '#1c1c21'; g.fillRect(0, y, W, 1); if (Math.abs(y - Y(p)) > 18){ g.fillStyle = '#8d8d97'; g.fillText(Math.round(v).toLocaleString('en-US'), W + 9, y); } }
  const ts = {1: 1800, 4: 7200, 24: 21600, 168: 172800}[H] * (small ? 2 : 1), off = new Date(now * 1e3).getTimezoneOffset() * 60; g.textAlign = 'center'; g.fillStyle = '#8d8d97'; for (let t = Math.ceil((x0 - off) / ts) * ts + off; t < x1; t += ts){ const x = X(t); if (x > 30 && x < W - 24) g.fillText(H >= 168 ? day(t) : time(t), x, Hh + 15); }
  g.save(); g.beginPath(); g.rect(0, 0, W, Hh); g.clip();
  boxes.forEach((b, i) => { const a = X(b.t0), w = X(b.t1) - a, y = Y(b.hi), h = Y(b.lo) - y;
    if (!i){ const gr = g.createLinearGradient(a, 0, a + w, 0); gr.addColorStop(0, '#f7931a30'); gr.addColorStop(1, '#f7931a14'); g.fillStyle = gr; g.fillRect(a, y, w, h); g.fillStyle = '#f7931a'; g.fillRect(a, y - 1, w, 2); g.fillRect(a, y + h - 1, w, 2); return; }
    const id = b.t0 + '|' + H, held = id in boxOk ? boxOk[id] : (boxOk[id] = !broke(b)); g.fillStyle = held ? '#ffffff0a' : '#ff6b6b1c'; g.fillRect(a + 1, y, w - 2, h); g.fillStyle = held ? '#ffffff38' : '#ff6b6b'; g.fillRect(a + 1, y, w - 2, 1); g.fillRect(a + 1, y + h, w - 2, 1);
    if (w > 46 && a > -w / 2 + 20){ g.textAlign = 'center'; g.font = '600 13px Inter,sans-serif'; g.fillStyle = held ? '#9d9da8' : '#ff8f8f'; g.fillText(held ? 'held' : 'broke', Math.max(24, a + w / 2), Math.min(Hh - 10, y + h + 13)); } });
  const xn = X(now), layers = H <= 4;
  if (layers){ const on = [], top = Math.max(1, ...[...act.values()].map(w => w.z));
    for (const w of walls){ const e = w.e || now, y = Y(w.K); if (X(e) < 0 || y < 0 || y > Hh) continue; const f = Math.min(1, w.z / top), th = 2 + f * 8, a = Math.max(0, X(w.a)); g.globalAlpha = (w.e ? .32 : .8) * (.45 + .55 * f); g.fillStyle = w.buy ? '#3ddc84' : '#ff6b6b'; g.fillRect(a, y - th / 2, Math.max(1, X(e) - a), th);
      if (!w.e){ const len = 10 + f * (small ? 34 : 64); g.fillRect(xn, y - th / 2, len, th); on.push([w, y, len]); } else if (w.hit){ g.globalAlpha = .9; g.beginPath(); g.arc(X(e), y, 3, 0, 7); g.fill(); } }
    g.globalAlpha = 1; on.sort((a, b) => b[0].z - a[0].z); const used = [Y(p)]; let k = 0; g.textAlign = 'left'; g.font = '600 13px Inter,sans-serif';
    for (const [w, y, len] of on){ if (k >= 8 || used.some(u => Math.abs(u - y) < 17)) continue; used.push(y); k++; const s = (w.z >= 10 ? Math.round(w.z) : w.z.toFixed(1)) + ' BTC', x = xn + len + 6, tw = g.measureText(s).width; g.fillStyle = '#101013d9'; g.fillRect(x - 3, y - 9, tw + 6, 18); g.fillStyle = w.buy ? '#3ddc84' : '#ff8585'; g.fillText(s, x, y); } }
  g.beginPath(); let f = 1; for (const q of vis){ const x = Math.min(xn, X(q[0])), y = Y(q[5] ? q[5].c : q[1]); if (f) g.moveTo(x, y); else g.lineTo(x, y); f = 0; } g.lineTo(xn, Y(p)); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  if (layers) for (const q of trades){ if (q.usd < st.M) continue; const x = X(q.t); if (x < -20) continue; g.beginPath(); g.arc(Math.min(x, xn), Y(q.px), Math.min(20, 2.4 + Math.sqrt(q.usd / 1e5) * 2), 0, 7); g.fillStyle = q.buy ? '#3ddc8466' : '#ff6b6b66'; g.fill(); g.strokeStyle = q.buy ? '#3ddc84' : '#ff6b6b'; g.lineWidth = 1; g.stroke(); }
  g.fillStyle = '#f7931a33'; g.beginPath(); g.arc(xn, Y(p), 10, 0, 7); g.fill(); g.fillStyle = '#f7931a'; g.beginPath(); g.arc(xn, Y(p), 5, 0, 7); g.fill(); g.restore();
  g.fillStyle = '#f7931a'; g.beginPath(); g.roundRect(W + 2, Y(p) - 12, PR - 4, 24, 6); g.fill(); g.fillStyle = '#141416'; g.font = '700 13px Inter,sans-serif'; g.textAlign = 'center'; g.fillText(Math.round(p).toLocaleString('en-US'), W + PR / 2, Y(p) + 1);
  if (hover != null && hover < xn && vis.length){ const t = x0 + hover / W * (x1 - x0), q = vis.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), x = Math.min(xn, X(q[0])), s = (H >= 24 ? day(q[0]) + ', ' : '') + time(q[0]) + '   ' + usd(q[5] ? q[5].c : q[1]); g.fillStyle = '#ffffff40'; g.fillRect(x, 0, 1, Hh); g.font = '600 13px Inter,sans-serif'; const tw = g.measureText(s).width + 18, bx = Math.max(4, Math.min(W - tw - 4, x - tw / 2)); g.fillStyle = '#f3f3f6'; g.beginPath(); g.roundRect(bx, 8, tw, 26, 8); g.fill(); g.fillStyle = '#141416'; g.fillText(s, bx + tw / 2, 22); }
}
cv.addEventListener('pointermove', e => { hover = e.offsetX; }); cv.addEventListener('pointerleave', () => { hover = null; });

/* ---------- words and numbers ---------- */
function words(){
  const m = Math.floor(clock() / 60) * 60, ago = n => { for (let k = 0; k < 6; k++){ const q = M1.get(m - (n + k) * 60); if (q) return q.c; } }, a = price / ago(60) - 1, b = price / ago(15) - 1, P = x => (Math.abs(x) * 100).toFixed(1) + '%'; if (!isFinite(a) || !isFinite(b)) return '';
  const vol = (n, o) => { let s = 0; for (let k = o; k < o + n; k++) s += (M1.get(m - k * 60) || {v: 0}).v; return s / n; }, pace = vol(15, 1) / vol(540, 1);
  let s = Math.abs(a) < .0015 ? `Quiet hour: within ${P(Math.max(Math.abs(a), .001))} of where it was an hour ago` : `${a > 0 ? 'Up' : 'Down'} ${P(a)} in an hour`;
  if (Math.abs(a) >= .0015){ if (a * b > 0 && Math.abs(b) > .6 * Math.abs(a)) s += ', most of it in the last 15 minutes'; else if (a * b < 0 && Math.abs(b) > .001) s += `, but ${b > 0 ? 'climbing' : 'slipping'} in the last 15 minutes`; }
  return s + '. ' + (pace > 1.4 ? `Trading is ${pace.toFixed(1)}× normal.` : pace < .6 ? 'Trading is light.' : 'Trading is normal.');
}
function panel(){
  if (!price) return; set('mkPx', usd(price)); rebuild(); const now = clock(); if (loaded) set('mkSay', words());
  if (live()){ const r = rangeAt(eNow(), st.H), out = broke(r); set('mkRgT', out ? `Broke out of its range set at ${time(r.t0)}` : `80% chance of staying inside until ${st.H >= 24 ? day(r.t1) + ', ' : ''}${time(r.t1)}`); set('mkRgV', `${usd(r.lo)} to ${usd(r.hi)}`); touch(); }
  let b = 0, s = 0; for (const q of tape) if (q.t > now - 900){ b += q.b; s += q.s; } if (b + s){ const f = Math.round(b / (b + s) * 100), n = Math.max(1, Math.min(15, Math.ceil((now - since) / 60))); $('mkPB').style.width = f + '%'; set('mkPU', `Buyers ${f}%`); set('mkPD', `${100 - f}% Sellers`); set('mkPT', `Who is pushing, last ${n === 1 ? 'minute' : n + ' minutes'}`); }
  const L = []; for (let i = trades.length - 1; i >= 0 && L.length < 8; i--) if (trades[i].usd >= st.M) L.push(trades[i]);
  const h = L.map(t => `<li><b class="${t.buy ? 'mk-up' : 'mk-dn'}">${big(t.usd)}</b>${t.buy ? 'bought' : 'sold'} <span>${usd(t.px)}, ${time(t.t).replace(/ [AP]M/, '')}</span></li>`).join('') || `<li class="none">None over ${big(st.M)} yet. New ones land here.</li>`; if ($('mkFeed').h !== h){ $('mkFeed').h = h; $('mkFeed').innerHTML = h; }
}
const pct = o => o < .01 ? '<1%' : o > .99 ? '>99%' : Math.round(o * 100) + '%', nice = v => [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000].find(k => k >= v) || 10000;
function touch(){
  const p = price, H = st.W, s0 = sig(H), w = model[H].q80 * s0 * p, s = nice(w * .32), od = K => R.odds(model, s0, p, K, H);
  if (st.K == null){ st.K = Math.round(p * (1 + w / p * .6) / s) * s; $('mkP').value = usd(st.K); }
  const o = od(st.K); set('mkOd', pct(o)); set('mkOdT', `chance bitcoin ${st.K >= p ? 'rises to' : 'falls to'} ${usd(st.K)} at some point in the next ${HN[H]}`);
  const c = model[H].cal.reduce((a, b) => Math.abs(b[0] - o * 100) < Math.abs(a[0] - o * 100) ? b : a); set('mkOdC', `In testing since 2019, when the odds were near ${Math.round(c[0])}%, it happened ${Math.round(c[1])}% of the time.`);
  const L = $('mkLad'), row = (K, c) => `<button type="button" class="${c}" data-k="${K}"><span>${usd(K)}</span><span></span><i></i><span></span></button>`, b0 = Math.ceil((p + s * .2) / s) * s, b1 = Math.floor((p - s * .2) / s) * s, id = [b0, b1, s, H].join();
  if (L.dataset.id !== id){ L.dataset.id = id; const up = [], dn = []; for (let k = 0; k < 5; k++){ up.unshift(b0 + k * s); dn.push(b1 - k * s); } L.innerHTML = up.map(k => row(k, 'u')).join('') + '<div class="now"></div>' + dn.map(k => row(k, 'd')).join(''); }
  L.querySelector('.now').textContent = 'Now ' + usd(p); L.querySelectorAll('button').forEach(e => { const K = +e.dataset.k, o = od(K), c = e.children; c[1].textContent = (K > p ? '+' : '−') + (Math.abs(K / p - 1) * 100).toFixed(1) + '%'; c[2].style.width = (o * 100).toFixed(1) + '%'; c[3].textContent = pct(o); });
}
const pick = K => { st.K = K; $('mkP').value = usd(K); if (live() && price) touch(); };
$('mkLad').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.k); };
$('mkP').oninput = () => { const v = +$('mkP').value.replace(/[^\d.]/g, ''); if (v > 0){ st.K = v; if (live() && price) touch(); } }; $('mkP').onblur = () => { if (st.K) $('mkP').value = usd(st.K); };
const bump = d => { if (!live() || !price) return; const s = nice(model[st.W].q80 * sig(st.W) * price * .16); pick(Math.max(s, (d > 0 ? Math.floor(st.K / s) + 1 : Math.ceil(st.K / s) - 1) * s)); }; $('mkMin').onclick = () => bump(-1); $('mkPlus').onclick = () => bump(1);

/* ---------- scorecard ---------- */
function score(){
  if (!model) return; const H = st.C, m = model[H], nm = {1: 'hourly', 4: '4-hour', 24: '24-hour', 168: '7-day'};
  $('mkScT').textContent = `The ${nm[H]} range held ${m.total[1]}% of the time in testing`; $('mkScP').textContent = `It is built to hold 80% of the time. Tested on ${m.total[0].toLocaleString('en-US')} separate ${{1: 'hours', 4: '4-hour windows', 24: 'days', 168: 'weeks'}[H]} from January 2019 to December 2026.` + (H === 168 ? ' With so few weeks to test, this one is the least certain, and it has run a little too wide.' : '');
  $('mkYrs').innerHTML = m.years.map(y => `<div class="mk-yr"><span>${y[0]}</span><div><i style="width:${y[2]}%"></i></div><b>${y[2].toFixed(1)}%</b></div>`).join('');
  const h = model[1].hours, bad = h.indexOf(Math.min(...h));
  $('mkFacts').innerHTML = `<div><b>±${m.years.at(-1)[3]}%</b>Typical size of the ${nm[H]} range in 2026. It tightens when bitcoin is calm and widens when it is wild.</div><div><b>${m.regs[2][0]}% vs ${m.regs[2][1]}%</b>In the wildest third of the time, how often this range held against one that never changes size.</div><div><b>${h[bad]}%</b>The weakest hour, starting at ${bad % 12 || 12} ${bad < 12 ? 'AM' : 'PM'} New York time. Hourly ranges break more often then.</div>`; cal();
}
function cal(){ const s = $('mkCal'), w = s.clientWidth, h = s.clientHeight; if (!w || !model) return; const l = 44, b = 40, X = v => l + v / 100 * (w - l - 14), Y = v => h - b - v / 100 * (h - b - 12); let o = '';
  for (const v of [0, 25, 50, 75, 100]) o += `<line x1="${l}" x2="${w - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}%</text><text x="${X(v)}" y="${h - b + 18}" text-anchor="${v === 100 ? 'end' : 'middle'}">${v}%</text>`;
  o += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(100)}" y2="${Y(100)}" stroke="var(--mut)" stroke-width="2" stroke-dasharray="5 5"/>`; for (const c of model[st.C].cal) o += `<circle cx="${X(c[0])}" cy="${Y(c[1])}" r="7" fill="var(--or)"><title>Said ${c[0]}%, happened ${c[1]}%</title></circle>`;
  s.innerHTML = o + `<text x="${l + 8}" y="24">Happened</text><text x="${w - 14}" y="${h - 3}" text-anchor="end">Odds we gave</text>`; }
new ResizeObserver(cal).observe($('mkCal'));
function record(D){ const any = Object.values(D.windows).some(w => w.n);
  $('mkRecP').textContent = 'Every range since December 31, 2026, checked once a day with the model frozen. ' + (any ? 'It takes a few hundred ranges before the percentage means much.' : 'The first results land after the next daily update.');
  $('mkRec').innerHTML = [[1, 'Hourly'], [4, '4-hour'], [24, '24-hour'], [168, '7-day']].map(([H, n]) => { const w = D.windows[H]; return `<div><span>${n} ranges</span><b>${w.n ? `${w.held.toLocaleString('en-US')} of ${w.n.toLocaleString('en-US')} held` : 'Not yet'}</b><span>${w.n ? (w.held / w.n * 100).toFixed(w.n > 99 ? 1 : 0) + '%' : 'Goal: 80%'}</span></div>`; }).join(''); }

/* ---------- controls ---------- */
function seg(id, key, opts, then){ const el = $(id), paint = () => el.querySelectorAll('button').forEach((b, i) => { const on = opts[i][0] === st[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); el.innerHTML = opts.map(o => `<button type="button">${o[1]}</button>`).join(''); el.querySelectorAll('button').forEach((b, i) => b.onclick = () => { st[key] = opts[i][0]; paint(); then(); }); paint(); }
const HS = [[1, '1 hour'], [4, '4 hours'], [24, '24 hours'], [168, '7 days']];
const keys = () => { $('mkKey').innerHTML = '<span><i style="background:#f7931a"></i>Expected range</span>' + (st.H <= 4 ? '<span><i style="background:#3ddc84"></i>Buy wall</span><span><i style="background:#ff6b6b"></i>Sell wall</span><span><i class="r" style="background:#3ddc8499"></i>Big buy</span><span><i class="r" style="background:#ff6b6b99"></i>Big sell</span>' : '<span>Walls and trades show on the 1-hour and 4-hour views</span>'); };
seg('mkH', 'H', HS, () => { keys(); panel(); draw(); }); seg('mkW', 'W', HS, () => { st.K = null; if (live() && price) touch(); }); seg('mkC', 'C', HS, score); seg('mkM', 'M', [[5e4, '$50K+'], [1e5, '$100K+'], [5e5, '$500K+']], () => { panel(); draw(); });
keys(); history();
fetch('/data/market-model.json').then(r => r.json()).then(j => { model = j; score(); panel(); }).catch(() => { $('mkScP').textContent = 'The scorecard couldn’t load. Please refresh.'; });
fetch('/data/market-live.json').then(r => r.json()).then(record).catch(() => { $('mkRecP').textContent = 'The live record couldn’t load. Please refresh.'; });
setInterval(panel, still ? 2000 : 500);
let last = 0; const loop = t => { if (t - last > (still ? 2000 : 80)){ last = t; draw(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
