// Battle of the Blocks (battle.html): the live bitcoin order book as two walls of blocks.
// Everything on screen is real market data, read straight from public feeds in the visitor's browser (no keys):
//   Coinbase Exchange  matches (trades) and ticker (best bid and ask) on one socket, level2_batch (order book) on another
//   Kraken             book, 1,000 levels a side, and trades. The walls add both books together; either one alone is enough
//   Kraken Futures     trade feed, type "liquidation"      OKX  liquidation-orders (perpetual swaps)
//   Coinbase candles   one-minute prices for the last 24 hours, replayed into past rounds
//   mempool.space      new blocks, through js/live.js ('bw:block')
// The service branch battlefields (battle.html#army, #navy, #marines, #air, #space, #coast) draw this same battle: see setField() below.
// The scene is drawn with three.js r160 (js/vendor/three.min.js, MIT). Without WebGL a 2D view of the same battle is drawn instead.
{
// The homepage shows a small version (data-mini on the stage): same engine, fewer parts. Parts a page leaves out get a stand-in, so nothing here has to check.
const spare = {}, $ = i => document.getElementById(i) || (spare[i] = spare[i] || document.createElement('div'));
// Phones on the homepage skip the 3D library and draw the 2D view, so without it every 3D object is a do-nothing stand-in.
const blank = () => new Proxy(function () {}, {get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k !== 'name' && k !== 'length' && k in t && k !== 'prototype' ? t[k] : blank(), apply: blank, construct: blank}), T = window.THREE || blank();
const ownSrc = document.currentScript ? document.currentScript.src : '';
// Battlefields: J is the one on show, if any. Its words and colors differ, so text goes through these.
let J = null, jetsOn = false;
const cB = () => jetsOn ? '#6bb0ff' : '#3ddc84', nm = s => jetsOn ? s > 0 ? 'Blue' : 'Red' : s > 0 ? 'Buyers' : 'Sellers', low = s => jetsOn ? nm(s) : nm(s).toLowerCase(), are = () => jetsOn ? 'is' : 'are', es = () => jetsOn ? 's' : '';
const mini = document.getElementById('btStage').dataset.mini !== undefined;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const big = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
const btcT = v => v >= 10 ? String(Math.round(v)) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
const rnd = (a, b) => a + Math.random() * (b - a), wall = () => performance.now() / 1000;
const HALF = 25, N = HALF * 2, ROW = 8, LAYERS = 13, CAP = ROW * LAYERS;

/* ---------- order book, grouped into price steps ---------- */
let STEP = 5, UNIT = .25, mid = 0, center = 0, front = 0, ready = false, over = 0, now = 0, wins = [0, 0], stepFor = 0;
const books = {Coinbase: {buy: new Map(), sell: new Map(), on: false}, Kraken: {buy: new Map(), sell: new Map(), on: false}}, bins = new Map(), sides = {buy: new Map(), sell: new Map()}, tape = [];
const plan = document.createElement('canvas'); plan.className = 'bt-view'; plan.setAttribute('aria-hidden', 'true');
const binOf = p => Math.floor(p / STEP + 1e-7);
const Q = b => Math.max(0, bins.get(b) || 0);
function level(bk, side, p, s) {
  const m = bk[side], old = m.get(p) || 0; if (s > 0) m.set(p, s); else m.delete(p);
  const b = binOf(p), o = sides[side]; bins.set(b, (bins.get(b) || 0) + s - old); o.set(b, (o.get(b) || 0) + s - old);
}
function regroup() { bins.clear(); for (const n of ['buy', 'sell']) { const o = sides[n]; o.clear(); for (const k in books) for (const [p, z] of books[k][n]) { const b = binOf(p); bins.set(b, (bins.get(b) || 0) + z); o.set(b, (o.get(b) || 0) + z); } } }
const median = () => { const a = []; for (let b = center - HALF; b < center + HALF; b++) a.push(Q(b)); a.sort((x, y) => x - y); return a[HALF]; };
function setRound() {               // price step and block size follow the market, so the walls stay readable at any price
  const s = stepFor || (mid < 25e3 ? 2 : mid < 75e3 ? 5 : mid < 15e4 ? 10 : mid < 4e5 ? 25 : 50);
  if (s !== STEP) { STEP = s; regroup(); }
  walled.clear(); if (J) J.round(); round = {t: wall(), big: 0, bigSide: 1, buy: 0, sell: 0, smashed: 0, pulled: 0, locked: false}; if (days && dayStep !== STEP) recount();
  front = center = Math.round(mid / STEP);
  const want = median() / 14; UNIT = [.01, .02, .05, .1, .25, .5, 1, 2, 5].reduce((a, u) => Math.abs(Math.log(u / want)) < Math.abs(Math.log(a / want)) ? u : a, .25);
  $('btUnit').textContent = UNIT === 1 ? '1 bitcoin' : UNIT + ' bitcoin'; $('btRange').textContent = $('btRange2').textContent = usd(HALF * STEP);
}
function setMid(p) {
  if (!(p > 0)) return; mid = p; if (!ready || !center) return;
  front = Math.round(mid / STEP); if (!over && Math.abs(mid / STEP - center) >= HALF) win(mid / STEP > center ? 1 : -1);
}

/* ---------- sockets: each one reconnects on its own ---------- */
let asleep = false, pend = null, firstBook = 0;
const socks = [], names = () => Object.keys(books).filter(k => books[k].on);
function sock(o) {                  // o: {urls, hello, on(message), lost(), quiet (seconds of silence before redialing), ping}
  let s = null, i = 0, wait = 1000, t = 0, pt = 0, last = 0;
  o.open = () => {
    clearTimeout(t); if (asleep || s) return;
    let w, ok = false; try { w = new WebSocket(o.urls[i % o.urls.length]); } catch (e) { return; } s = w; last = wall();
    w.onopen = () => { ok = true; for (const h of [].concat(o.hello)) w.send(JSON.stringify(h)); if (o.ping) pt = setInterval(() => w.readyState === 1 && w.send(o.ping), 25000); };
    w.onmessage = e => { if (w !== s) return; last = wall(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (o.on(m)) wait = 1000; };
    w.onerror = () => w.close();
    w.onclose = () => { if (w !== s) return; s = null; clearInterval(pt); if (o.lost) o.lost(); if (asleep) return; if (!ok) i++; wait = Math.min(wait * 2, 6e4); t = setTimeout(o.open, wait); };
  };
  o.close = () => { const w = s; s = null; clearTimeout(t); clearInterval(pt); if (w) w.close(); if (o.lost) o.lost(); };
  if (o.quiet) setInterval(() => { if (s && !asleep && wall() - last > o.quiet) { o.close(); o.open(); } }, 5000);
  socks.push(o); return o;
}
function status() { const n = names(); ready = !!(n.length && mid); $('btState').textContent = ready ? 'Live from ' + n.join(' and ') : center ? 'Reconnecting' : 'Connecting to the exchanges'; $('btDot').className = ready ? 'on' : ''; }
function loaded(k, bids, asks) {    // a full book arrived: bids and asks as [price, size] pairs
  const b = books[k]; b.buy.clear(); b.sell.clear(); if (!bids.length || !asks.length) return false;
  const m = (+bids[0][0] + +asks[0][0]) / 2; if (!mid) mid = m;
  for (const [p, z] of bids) if (+p > m * .8) b.buy.set(+p, +z);
  for (const [p, z] of asks) if (+p < m * 1.2) b.sell.set(+p, +z);
  b.on = true; walled.clear(); regroup(); status(); begin(); return true;
}
function begin() {                  // give the second book a moment to arrive, so the block size suits both
  if (center || !ready) return; if (!firstBook) { firstBook = wall(); setTimeout(begin, 2500); }
  if ((names().length < 2 || !days) && wall() - firstBook < 2.4) return;
  setRound(); resume(); labels(); drawPick(); $('btWait').hidden = true;
}
const lost = k => () => { const b = books[k]; b.on = false; b.buy.clear(); b.sell.clear(); walled.clear(); regroup(); status(); };
sock({urls: ['wss://ws-feed.exchange.coinbase.com'], hello: {type: 'subscribe', product_ids: ['BTC-USD'], channels: ['matches', 'ticker']}, quiet: 25, on(m) {
  if (m.type === 'match') onMatch(m); else if (m.type === 'ticker') { const a = +m.best_bid, b = +m.best_ask, was = mid; setMid(a && b ? (a + b) / 2 : +m.price); if (!was) { status(); begin(); } return true; } }});
if (!(navigator.connection && navigator.connection.saveData) && !(mini && !window.THREE)) sock({urls: ['wss://ws-feed.exchange.coinbase.com'], hello: {type: 'subscribe', product_ids: ['BTC-USD'], channels: ['level2_batch']}, quiet: 25, lost: lost('Coinbase'), on(m) {
  if (m.type === 'l2update') { if (books.Coinbase.on) for (const [side, p, z] of m.changes) level(books.Coinbase, side, +p, +z); }
  else if (m.type === 'snapshot') return loaded('Coinbase', m.bids, m.asks); }});
sock({urls: ['wss://ws.kraken.com/v2'], hello: [{method: 'subscribe', params: {channel: 'book', symbol: ['BTC/USD'], depth: 1000}}, {method: 'subscribe', params: {channel: 'trade', symbol: ['BTC/USD'], snapshot: false}}], quiet: 25, lost: lost('Kraken'), on(m) {
  if (m.channel === 'trade' && m.type === 'update' && m.data) return krakenTrades(m.data);
  if (m.channel !== 'book' || !m.data) return; const d = m.data[0], b = books.Kraken;
  if (m.type === 'snapshot') return loaded('Kraken', d.bids.map(x => [x.price, x.qty]), d.asks.map(x => [x.price, x.qty]));
  if (b.on) { for (const x of d.bids) level(b, 'buy', x.price, x.qty); for (const x of d.asks) level(b, 'sell', x.price, x.qty); } }});
// Kraken stops updating levels that fall outside the best 1,000, so drop them. The regroup also clears any rounding drift.
setInterval(() => { const b = books.Kraken; if (!b.on) return; for (const [m, d] of [[b.buy, -1], [b.sell, 1]]) if (m.size > 1000) [...m.keys()].sort((x, y) => d * (x - y)).slice(1000).forEach(p => { m.delete(p); walled.delete(binOf(p)); }); regroup(); }, 5000);
setTimeout(() => { if (!center) $('btWait').textContent = 'The live order book isn’t reachable from here right now. This page keeps trying.'; }, 12000);
// One order often fills in many small pieces; add them back together before throwing a block.
function onMatch(m) {
  const side = m.side === 'sell' ? 1 : -1, z = +m.size; if (books.Coinbase.on) touched(+m.price, side, z);      // "side" is the resting order: a sell means a buyer came to take it
  if (pend && pend.id === m.taker_order_id) { pend.z += z; return; }
  flush(); pend = {id: m.taker_order_id, side, z, p: +m.price}; setTimeout(flush, 120, pend);
}
function flush(x) { if (!pend || (x && x !== pend)) return; const {side, z, p} = pend; pend = null; trade(side, z, p); }
function krakenTrades(list) {         // here "side" is the one in a hurry. Pieces of one order arrive together with the same time
  const orders = new Map();
  for (const x of list) { const side = x.side === 'buy' ? 1 : -1, k = side + x.timestamp, o = orders.get(k) || {side, z: 0, p: x.price}; o.z += x.qty; orders.set(k, o); touched(x.price, side, x.qty); }
  if (center) for (const o of orders.values()) trade(o.side, o.z, o.p);
}
function trade(side, btc, p) {
  tape.push([wall(), side, btc]); const v = btc * p;
  if (!over && round.t) { round[side > 0 ? 'buy' : 'sell'] += btc; if (btc > round.big) { round.big = btc; round.bigSide = side; } }
  if (v >= 1e6) whale(side, btc, v); else if (v >= 5) throwBlock(side, btc);
  if (v >= 1e5) feed(side > 0 ? 'Big buy' : 'Big sell', `${btcT(btc)} BTC, ${big(v)}`, side > 0 ? cB() : '#ff5c5c'); if (jetsOn && !over) J.trade(side, v);
}

/* ---------- whales: any single order of $1M or more gets slow motion and its own camera shot ---------- */
let slowT = 0, slow = 1, callT = 0;
function whale(side, btc, v) {
  if (over || !center) return; if (!mini) slowT = 1.5; cutTo('whale', 3.2, side); callout(`${big(v)} ${side > 0 ? 'buy' : 'sell'}`, 'A whale just stepped in', side);
  throwBlock(side, btc, 'whale', () => { shake = still ? 0 : 1.3; thump(1); });
}
function callout(a, b, side) { $('btCallT').textContent = a; $('btCallS').textContent = b; $('btCall').style.setProperty('--c', side > 0 ? cB() : '#ff5c5c'); $('btCall').classList.add('on'); clearTimeout(callT); callT = setTimeout(() => $('btCall').classList.remove('on'), 2600); }

/* ---------- walls: spotted in the order book, then judged by how they end ----------
   A wall is a price step holding at least four times the usual amount and $300K. Its end is judged by comparing what
   left the book from the start of its final fall with the trades that hit that price in the same moments (same two exchanges).
   At least half traded = smashed. Otherwise = pulled. Walls that stood under eight seconds are ignored, and so is a wall
   that only moved: one of much the same size showing up on the same side at the moment this one left. */
const walled = new Map(), fates = {smashed: 0, pulled: 0}; let round = {};
const sideQ = (side, b) => Math.max(0, sides[side > 0 ? 'sell' : 'buy'].get(b) || 0);
function touched(p, side, z) { const w = walled.get(binOf(p)); if (w && w.side === side) w.hits.push([wall(), z]); }
function judge() {
  if (over || !center || !ready) return; const t = wall(), need = Math.max(median() * 4, 3e5 / mid);
  for (let b = center - HALF; b < center + HALF; b++) { const s = b >= front ? 1 : -1, q = sideQ(s, b); if (!walled.has(b) && q > need) walled.set(b, {b, side: s, peak: q, q, t0: t, from: q, seen: t, born: t, low: 0, hits: []}); }
  for (const [b, w] of walled) {
    const q = w.q = sideQ(w.side, b); w.peak = Math.max(w.peak, q);
    if (q >= w.peak * .7) { w.t0 = t; w.from = q; w.hits = w.hits.filter(h => h[0] > t - 1); }
    if (q > w.peak * .3) { w.low = 0; continue; }
    if (!w.low) w.low = t; if (t - w.low < .7) continue;      // trades and book changes travel on separate sockets, so give the slower one time
    walled.delete(b);
    let eaten = 0; for (const h of w.hits) if (h[0] > w.t0 - .3) eaten += h[1];
    const share = Math.min(1, eaten / Math.max(1e-9, w.from - q));
    if (share < .5) { let to = null; for (const o of walled.values()) if (o.side === w.side && Math.abs(o.born - w.low) < 1.5 && Math.abs(o.peak / w.peak - 1) < .25) to = o; if (to) { to.seen = Math.min(to.seen, w.seen); continue; } }
    if (w.low - w.seen >= 8) end(w, share);
  }
}
function end(w, share) {
  const kind = w.side > 0 ? 'sell' : 'buy', name = `${btcT(w.peak)} BTC ${kind} wall`, i = Math.max(0, Math.min(N - 1, w.b - center + HALF)), pct = Math.round(share * 100); if (jetsOn) J.wallEnd(w, share >= .5);
  if (share >= .5) { fates.smashed++; round.smashed++; feed('Wall smashed', `${name}, ${pct}% traded`, '#ffb347'); verdict(w, 'Smashed', '#ffb347'); shake = still ? 0 : 1.1; thump(.9);
    if (L && !flat2 && !jetsOn) L.burst(i - HALF + .5, w.side);
    if (!still && !flat2) for (let k = 0; k < 150; k++) debris(i - HALF + rnd(-.5, 1.5), rnd(.5, 11), rnd(-4, 4), w.side > 0 ? cR : cG, 1.3); }
  else { fates.pulled++; round.pulled++; feed('Wall pulled', pct < 3 ? `${name}, never touched` : `${name}, only ${pct}% traded`, '#b9c4ff'); verdict(w, 'Pulled', '#b9c4ff'); whoosh();
    if (!still) { const n = Math.min(CAP, w.peak / UNIT | 0); for (let k = 0; k < n; k++) ghosts.push({x: i - HALF + .5, y: Math.floor(k / ROW) * .94 + .46, z: (k % ROW - 3.5) * 1.02, l: 1.9 + rnd(0, .5), v: rnd(1.2, 3), w: rnd(-.5, .5)}); } }
  $('btSm').textContent = fates.smashed; $('btPu').textContent = fates.pulled;
}


/* ---------- liquidations: Kraken Futures and OKX. Either one may be blocked where the visitor is ---------- */
function liquidated(side, btc, p, where) {          // side 1 = shorts forced to buy, -1 = longs forced to sell
  const v = btc * p; if (!(v >= 1000) || !ready) return;
  throwBlock(side, btc, 'liq'); if (jetsOn) J.liq(side, v);
  if (v >= 1e4) feed(side > 0 ? 'Shorts liquidated' : 'Longs liquidated', `${big(v)} on ${where}`, '#ffad4d');
}
sock({urls: ['wss://futures.kraken.com/ws/v1'], hello: {event: 'subscribe', feed: 'trade', product_ids: ['PF_XBTUSD']}, on(m) {
  if (m.feed === 'trade' && m.type === 'liquidation' && m.product_id === 'PF_XBTUSD') liquidated(m.side === 'buy' ? 1 : -1, +m.qty, +m.price, 'Kraken'); return m.event === 'subscribed'; }});
sock({urls: ['wss://ws.okx.com/ws/v5/public', 'wss://wsus.okx.com/ws/v5/public'], hello: {op: 'subscribe', args: [{channel: 'liquidation-orders', instType: 'SWAP'}]}, ping: 'ping', on(m) {
  if (m.event === 'subscribe') return true; if (!m.data || !m.arg || m.arg.channel !== 'liquidation-orders') return;
  for (const d of m.data) { const lin = d.instId === 'BTC-USDT-SWAP', inv = d.instId === 'BTC-USD-SWAP'; if (!lin && !inv) continue;   // contracts are 0.01 BTC and $100
    for (const x of d.details || []) { const p = +x.bkPx; if (p > 0) liquidated(x.side === 'buy' ? 1 : -1, lin ? x.sz * .01 : x.sz * 100 / p, p, 'OKX'); } } }});

/* ---------- rounds, the last 24 hours, and your call ---------- */
let past = [], push = 0, beat = 0, days = null, dayStep = 0, dayAt = 0;
function replay(c, d) {              // c: one-minute candles as [seconds, low, high, open, close], oldest first
  // Each minute is walked once along its likeliest path: a rising minute as open, low, high, close, a falling one as open, high, low, close.
  const out = []; let from = c[0][3];
  for (const [t, lo, hi, o, cl] of c) for (const p of cl >= o ? [o, lo, hi, cl] : [o, hi, lo, cl]) {
    while (p >= from + d) { from += d; out.push({s: 1, t}); }
    while (p <= from - d) { from -= d; out.push({s: -1, t}); }
  }
  return out;
}
function recount() { dayStep = STEP; const at = days[days.length - 1][0]; past = replay(days, HALF * STEP).concat(past.filter(r => r.live && r.t > at)); tally(); }
async function loadDay() {           // Coinbase gives 300 candles a call, so the day takes five
  const end = Math.floor(Date.now() / 6e4) * 60; dayAt = Date.now();
  try {
    const parts = await Promise.all([0, 1, 2, 3, 4].map(async k => { const b = end - k * 288 * 60, r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=${new Date((b - 287 * 60) * 1e3).toISOString()}&end=${new Date(b * 1e3).toISOString()}`); if (!r.ok) throw r.status; return r.json(); }));
    const c = parts.flat().filter(x => x.length > 4 && x[1] > 0).sort((a, b) => a[0] - b[0]); if (c.length < 600) throw 0; const first = !days; days = c;
    // Round length: aim for a goal the price tends to reach in about ten minutes, going by the last day. Quiet days get closer goals.
    if (first) { let v = 0; for (let i = 1; i < c.length; i++) v += (c[i][4] - c[i - 1][4]) ** 2; const want = Math.sqrt(v / c.length * 10) / HALF; stepFor = [1, 2, 3, 4, 5, 8, 10, 15, 20, 25, 40, 50, 100].reduce((a, u) => Math.abs(Math.log(u / want)) < Math.abs(Math.log(a / want)) ? u : a, 5); }
    if (first && center && !pick && !over && stepFor !== STEP) { setRound(); labels(); drawPick(); } else if (center) recount();
  } catch (e) { if (!days) { $('btLead').textContent = 'The last 24 hours aren’t reachable right now'; $('btScoreT').textContent = 'Rounds won this visit'; setTimeout(loadDay, 9e4); } }
}
function tally() {
  const nowS = Date.now() / 1e3; past = past.filter(r => r.t > nowS - 86400);
  wins = [past.filter(r => r.s > 0).length, past.filter(r => r.s < 0).length]; $('btB').textContent = wins[0]; $('btS').textContent = wins[1];
  let n = 0; const s = past.length ? past[past.length - 1].s : 0; for (let i = past.length - 1; i >= 0 && past[i].s === s; i--) n++;
  const who = nm(s), lead = wins[0] === wins[1] ? 'All square' : `${nm(wins[0] - wins[1])} lead${es()}`;
  $('btStreak').textContent = n > 1 ? `${who} on a ${n}-round streak` : `${who} won the last round`; if (!past.length) $('btStreak').textContent = ''; $('btLead').textContent = `${lead}, ${Math.max(...wins)} to ${Math.min(...wins)}`;
  $('btScoreT').textContent = days ? 'Rounds won, last 24 hours' : 'Rounds won this visit';
  $('btDay').replaceChildren(...past.slice(-48).map((r, i, a) => { const e = document.createElement('i'), m = Math.round((nowS - r.t) / 60), h = Math.floor(m / 60); e.className = (r.s > 0 ? 'b' : 's') + (r.live && nowS - r.t < 5 && i === a.length - 1 ? ' new' : ''); e.title = `${nm(r.s)} won, ${h ? h + ' h' : m + ' min'} ago`; return e; }));
}
let me = {streak: 0, best: 0, right: 0, total: 0}, pick = 0, queued = 0;
try { me = {...me, ...JSON.parse(localStorage.getItem('bw-battle') || '{}')}; } catch (e) {}
function choose(s) { if (!center) return; if (over || round.locked) queued = queued === s ? 0 : s; else pick = s; drawPick(); }
function drawPick() {
  if (!center) return;
  if (!round.locked && Math.abs(mid / STEP - center) > HALF * .3) round.locked = true;
  const nx = over || round.locked, shown = nx ? queued : pick, name = s => jetsOn ? nm(s) : 'the ' + low(s);
  $('btQ').textContent = !nx ? pick ? `You're with ${name(pick)}` : 'Who wins this round?' : pick && !over ? `Locked in with ${name(pick)}. Next round?` : 'Call the next round';
  $('btPickB').classList.toggle('on', shown > 0); $('btPickS').classList.toggle('on', shown < 0); $('btPickB').setAttribute('aria-pressed', shown > 0); $('btPickS').setAttribute('aria-pressed', shown < 0);
  $('btMe').textContent = me.total ? `Your streak ${me.streak}, best ${me.best}. ${me.right} of ${me.total} right.` : 'Calls lock once the price is a third of the way there.';
}
function win(side) {
  if (over) return; push = 0; over = now + (mini ? 4 : 7); forget(); const col = side > 0 ? cB() : '#ff5c5c', s = Math.round(wall() - round.t);
  past.push({s: side, t: Date.now() / 1e3, live: true}); tally(); stage.classList.remove('push');
  $('btWinT').textContent = `${nm(side)} win${es()}`; log(`${nm(side)} won the round`, `at ${usd((center + side * HALF) * STEP)}`, col); $('btWinT').style.color = col; $('btWinS').textContent = `They pushed bitcoin through ${usd((center + side * HALF) * STEP)}`;
  const facts = [['Time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`], ['Biggest trade', `${btcT(round.big)} BTC ${round.bigSide > 0 ? 'buy' : 'sell'}`], ['Bought', btcT(round.buy) + ' BTC'], ['Sold', btcT(round.sell) + ' BTC'], ['Walls smashed', round.smashed], ['Walls pulled', round.pulled]]; if (jetsOn) facts.splice(2, 2, [field === 'air' ? 'Blue jets lost' : 'Blue losses', J.down()[0]], [field === 'air' ? 'Red jets lost' : 'Red losses', J.down()[1]]);
  $('btRecap').replaceChildren(...facts.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
  $('btYou').textContent = '';
  if (pick) { const ok = pick === side; me.total++; if (ok) { me.right++; me.streak++; me.best = Math.max(me.best, me.streak); } else me.streak = 0;
    $('btYou').textContent = ok ? `You called it. Streak: ${me.streak}` : 'Not your round. Your streak starts over.'; try { localStorage.setItem('bw-battle', JSON.stringify(me)); } catch (e) {} }
  $('btCall').classList.remove('on'); $('btWin').classList.add('on'); shake = still ? 0 : 1.2; thump(1); pick = 0;
  if (!still && !flat2) for (let k = 0; k < 160; k++) debris(rnd(-HALF, HALF), rnd(1, 7), rnd(-4, 4), side > 0 ? cR : cG, 1.5);
}
function nextRound() { over = 0; setRound(); pick = queued; queued = 0; sc.fill(0); shots.length = 0; $('btWin').classList.remove('on'); labels(); drawPick(); }
function finalPush(dt) {               // the last fifth of the way to a goal
  if (!center) return;
  const g = (mid / STEP - center), s = g > 0 ? 1 : -1, left = HALF - Math.abs(g);
  if (!over && !push && left <= HALF / 5) { push = s; stage.style.setProperty('--p', s > 0 ? cB() : '#ff5c5c'); stage.classList.add('push'); }
  else if (push && (over || left > 8 || s !== push)) { push = 0; stage.classList.remove('push'); }
  if (push) { beat -= dt; if (beat < 0) { beat = .35 + left * .09; thump(.25); } }
  for (const k of [-1, 1]) goals[k].emissiveIntensity = push === k ? 1.6 + (still ? 0 : Math.sin(now * 9) * 1.1) : .8;
}

/* ---------- keep a round going from the homepage to the full page, or through a refresh ---------- */
const KEEP = 'bw-battle-round';
function forget() { try { sessionStorage.removeItem(KEEP); } catch (e) {} }
function remember() { if (!center || over || !(pick || queued)) return; try { sessionStorage.setItem(KEEP, JSON.stringify({at: Date.now(), step: STEP, center, pick, queued, age: wall() - round.t, r: round})); } catch (e) {} }
function resume() {
  let k = null; try { k = JSON.parse(sessionStorage.getItem(KEEP)); } catch (e) {} if (!k || !(Date.now() - k.at < 3e5) || !(k.step > 0) || Math.abs(mid / k.step - k.center) >= HALF) return forget();
  if (k.step !== STEP) { STEP = k.step; regroup(); if (days) recount(); $('btRange').textContent = $('btRange2').textContent = usd(HALF * STEP); }
  center = k.center; front = Math.round(mid / STEP); pick = k.pick; queued = k.queued; round = {...k.r, t: wall() - k.age - (Date.now() - k.at) / 1e3};
}

/* ---------- action camera: cuts to the moment, then gives your view back ---------- */
let action = !mini, handsOn = -99, shot = null;
function cutTo(kind, secs, side) { shot = {kind, side, end: wall() + secs}; }
function shotCam() {
  if (!action || still || wall() - handsOn < 6) return aim;
  if (shot && wall() < shot.end) return [shot.side * -.95, 1.28, cam.aspect < 1.15 ? .85 : .55, 1];
  if (push) return [push * .5, 1.22, cam.aspect < 1.15 ? .85 : .6, 1];
  return aim;
}

/* ---------- 3D scene ---------- */
const stage = $('btStage'); let ren = null;
if (window.THREE) try { ren = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'}); } catch (e) {  }
const view = ren ? ren.domElement : document.createElement('canvas'); let flat2 = !ren; view.className = 'bt-view'; view.setAttribute('aria-hidden', 'true');
if (ren) { ren.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2)); ren.shadowMap.enabled = !coarse; ren.shadowMap.type = T.PCFSoftShadowMap; }
stage.prepend(view);
const scene = new T.Scene(); scene.background = new T.Color('#0b0b0d'); scene.fog = new T.Fog('#0b0b0d', 55, 125);
const cam = new T.PerspectiveCamera(38, 1, .1, 300);
const hemi = new T.HemisphereLight('#dfe4ff', '#2a1a08', 1.5); scene.add(hemi);
let L = null;                          // the cinematic look (js/battle-look.js), once it has loaded
const sun = new T.DirectionalLight('#fff1dd', 2.6); sun.position.set(-14, 34, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -36, right: 36, top: 26, bottom: -26, near: 1, far: 90}); sun.shadow.bias = -.0006; scene.add(sun);
const glow = new T.PointLight('#f7931a', 160, 26, 1.8); scene.add(glow);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
const floor = mesh(new T.PlaneGeometry(300, 160), new T.MeshStandardMaterial({color: '#17171b', roughness: .95})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
const flat = c => new T.MeshBasicMaterial({color: c, transparent: true, opacity: .16, depthWrite: false});
const landG = mesh(new T.PlaneGeometry(1, 11), flat('#3ddc84')), landR = mesh(new T.PlaneGeometry(1, 11), flat('#ff5c5c'));
landG.rotation.x = landR.rotation.x = -Math.PI / 2; landG.position.y = landR.position.y = .02;
const pane = mesh(new T.PlaneGeometry(11, 9), new T.MeshBasicMaterial({color: '#f7931a', transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false})); pane.rotation.y = Math.PI / 2;
const line = mesh(new T.BoxGeometry(.16, .1, 13), new T.MeshBasicMaterial({color: '#ffb347'}));
const edge = mesh(new T.BoxGeometry(.12, .12, 11), new T.MeshBasicMaterial({color: '#ffb347'}));
const goals = {};
for (const s of [-1, 1]) { const m = goals[s] = new T.MeshStandardMaterial({color: s > 0 ? '#3ddc84' : '#ff5c5c', emissive: s > 0 ? '#1f9455' : '#a83232', emissiveIntensity: .8});
  for (const z of [-5.6, 5.6]) mesh(new T.BoxGeometry(.4, 7, .4), m, s * HALF, 3.5, z); mesh(new T.BoxGeometry(.4, .4, 11.6), m, s * HALF, 7, 0); }

function label(txt, color, size) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), f = '800 64px Archivo, Arial, sans-serif'; x.font = f;
  c.width = Math.ceil(x.measureText(txt).width) + 24; c.height = 84; x.font = f; x.textBaseline = 'middle'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = '#0b0b0d'; x.strokeText(txt, 12, 44); x.fillStyle = color; x.fillText(txt, 12, 44);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({map: t, depthTest: false, transparent: true, fog: false})); s.scale.set(size * c.width / 84, size, 1); return s;
}
const drop = o => { o.material.map.dispose(); o.material.dispose(); o.parent.remove(o); };
const marks = new T.Group(); scene.add(marks);
function labels() {
  [...marks.children].forEach(drop);
  if (!center) return;
  const every = coarse ? 10 : 5; for (let b = Math.ceil((center - HALF + 2) / every) * every; b <= center + HALF - 2; b += every) { const l = label(usd(b * STEP), '#c9c9d1', 1.05); l.position.set(b - center, .3, 7.6); marks.add(l); }
  const a = label(usd((center + HALF) * STEP), '#3ddc84', 1.5), b = label(usd((center - HALF) * STEP), '#ff5c5c', 1.5);
  a.position.set(HALF, 8.6, 0); b.position.set(-HALF, 8.6, 0); marks.add(a, b);
}

/* walls */
const box = new T.BoxGeometry(.9, .9, .9), M = new T.Matrix4(), V = new T.Vector3(), E = new T.Euler(), QQ = new T.Quaternion(), S = new T.Vector3(), C = new T.Color();
const inst = (n, o = {}) => { const m = new T.InstancedMesh(box, new T.MeshStandardMaterial({roughness: .5, metalness: .05, ...o}), n); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); m.setColorAt(0, C.set('#fff')); return m; };
const walls = inst(N * CAP), sc = new Float32Array(N * CAP), tint = Float32Array.from({length: N * CAP}, () => rnd(.72, 1.12)), hot = new Float32Array(N), blend = new Float32Array(N);
const cG = new T.Color('#2fc873'), cR = new T.Color('#f04c4c'), cO = new T.Color('#f7931a'), cW = new T.Color('#ffffff');
for (let i = 0; i < N; i++) blend[i] = i < HALF ? 0 : 1;
const heightAt = i => Math.min(LAYERS, Math.ceil(Q(center - HALF + i) / UNIT / ROW)) * .94;
function drawWalls(dt) {
  let n = 0;
  for (let i = 0; i < N; i++) {
    const b = center - HALF + i, want = over || !center ? 0 : Math.min(CAP, Q(b) / UNIT); hot[i] = Math.max(0, hot[i] - dt * 2.6); blend[i] += ((b >= front ? 1 : 0) - blend[i]) * Math.min(1, dt * 7);
    for (let k = 0; k < CAP; k++) {
      const j = i * CAP + k, t = k < want ? Math.min(1, want - k + .25) : 0; if (!t && sc[j] < .02) { sc[j] = 0; continue; }
      sc[j] += (t - sc[j]) * Math.min(1, dt * (t ? 5 - k * .02 : 12)); const s = sc[j], y = Math.floor(k / ROW);
      V.set(i - HALF + .5, y * .94 + .46 + (t ? (1 - s) * 2.6 : 0), (k % ROW - 3.5) * 1.02); S.setScalar(Math.max(.001, s)); M.compose(V, QQ.identity(), S); walls.setMatrixAt(n, M);
      C.copy(cG).lerp(cR, blend[i]).multiplyScalar(tint[j]).lerp(cW, hot[i] * .7); walls.setColorAt(n++, C);
    }
  }
  walls.count = n; walls.instanceMatrix.needsUpdate = true; walls.instanceColor.needsUpdate = true;
}

/* thrown blocks and debris */
const shots = [], bits = [], shotM = inst(80, {emissive: '#ffffff', emissiveIntensity: .12}), bitM = inst(700);
let shake = 0;
function throwBlock(side, btc, kind, done) {
  const size = Math.min(3.4, .42 + Math.cbrt(btc) * .72), liq = kind === 'liq', x = front - center;
  if (over || !center) return;
  if (still) { if (done) done(); hot[Math.max(0, Math.min(N - 1, (side > 0 ? front : front - 1) - center + HALF))] = 1; return; }
  if (!done && shots.length > (btc < .05 ? 30 : 70)) return;
  const back = side > 0 ? -1 : 1;
  shots.push({side, btc, liq, size, done, t: 0, d: done ? 1.25 : liq ? 1.05 : .62 + size * .13, z0: rnd(-3, 3), z1: rnd(-2.6, 2.6), x0: liq ? x - back * rnd(1, 4) : x + back * rnd(6, 13), y0: liq ? 30 : 3, arc: liq ? 0 : 3.5 + size * 2.2, r: rnd(-6, 6)});
}
function debris(x, y, z, col, f = 1) { if (bits.length < 700) bits.push({x, y, z, vx: rnd(-6, 6) * f, vy: rnd(3, 11) * f, vz: rnd(-6, 7) * f, s: rnd(.14, .5), l: rnd(.8, 1.9), r: rnd(-8, 8), c: col, k: rnd(.7, 1.15)}); }
function drawShots(dt) {
  let n = 0;
  for (let i = shots.length - 1; i >= 0; i--) {
    const p = shots[i]; p.t += dt / p.d; const side = p.side, bin = side > 0 ? front : front - 1, col = Math.max(0, Math.min(N - 1, bin - center + HALF)), x1 = col - HALF + .5, y1 = Math.max(.5, heightAt(col) * .8);
    if (p.t >= 1) {
      shots.splice(i, 1); if (over) continue; if (p.done) p.done();
      if (flat2) { hot[col] = 1; continue; }
      const k = Math.min(110, 5 + p.btc * 6 | 0); for (let m = 0; m < k; m++) debris(x1, y1 * Math.random() + .4, p.z1 + rnd(-1, 1) * p.size, p.liq && m % 3 === 0 ? cO : side > 0 ? cR : cG, .6 + p.size * .22);
      if (L && !jetsOn) L.hit(x1, y1, p.z1, p.btc, side, p.liq); hot[col] = 1; if (p.size > 1.4) for (const d of [-1, 1]) if (hot[col + d] !== undefined) hot[col + d] = .6;
      if (p.btc > 2) { shake = Math.min(1.3, shake + p.btc * .035); thump(Math.min(1, p.btc / 14)); }
      continue;
    }
    const t = p.liq ? p.t * p.t : p.t;
    V.set(p.x0 + (x1 - p.x0) * t, p.y0 + (y1 - p.y0) * t + Math.sin(Math.PI * p.t) * p.arc, p.z0 + (p.z1 - p.z0) * t); (p.at = p.at || new T.Vector3()).copy(V); E.set(p.r * p.t, p.r * p.t * .7, 0); QQ.setFromEuler(E); S.setScalar(p.size); M.compose(V, QQ, S);
    shotM.setMatrixAt(n, M); shotM.setColorAt(n++, p.liq ? C.set('#ffd9a0') : side > 0 ? C.set('#6bf5a6') : C.set('#ff7d7d'));
    if (p.liq && Math.random() < dt * 60) bits.push({x: V.x, y: V.y, z: V.z, vx: rnd(-1, 1), vy: rnd(2, 5), vz: rnd(-1, 1), s: rnd(.15, .5), l: .6, r: 4, c: cO, k: 1.2});
  }
  shotM.count = n; shotM.instanceMatrix.needsUpdate = true; shotM.instanceColor.needsUpdate = true; n = 0;
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.l -= dt; if (b.l <= 0) { bits.splice(i, 1); continue; }
    b.vy -= 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.s / 2) { b.y = b.s / 2; b.vy *= -.35; b.vx *= .7; b.vz *= .7; }
    if (n >= 700) continue; V.set(b.x, b.y, b.z); E.set(b.r * b.l, b.r * b.l, 0); QQ.setFromEuler(E); S.setScalar(b.s * Math.min(1, b.l * 3)); M.compose(V, QQ, S); bitM.setMatrixAt(n, M); bitM.setColorAt(n++, C.copy(b.c).multiplyScalar(b.k));
  }
  bitM.count = n; bitM.instanceMatrix.needsUpdate = true; bitM.instanceColor.needsUpdate = true;
}

/* the chain at the back */
const chain = new T.Group(); chain.position.set(0, 0, -14); scene.add(chain);
const cbox = new T.BoxGeometry(4.4, 4.4, 4.4), cmat = new T.MeshStandardMaterial({color: '#f7931a', roughness: .45, emissive: '#7a3e06', emissiveIntensity: .35}), lmat = new T.MeshStandardMaterial({color: '#6e6e78', roughness: .4, metalness: .6});
const links = []; let topH = 0;
function tag(g, h) { if (g.userData.l) drop(g.userData.l); const l = label('#' + h.toLocaleString('en-US'), '#ffc06b', 1); l.position.set(0, 5.4, 0); g.add(l); g.userData.l = l; }
function addBlock(fall) { const m = new T.Mesh(cbox, cmat); m.castShadow = !coarse; m.receiveShadow = true; const g = new T.Group(); const l = new T.Mesh(new T.BoxGeometry(2, .7, .7), lmat); l.position.set(-3.2, 2.2, 0); g.add(m, l); m.position.y = 2.2; g.position.set(24, fall ? 34 : 0, 0); g.userData = {vy: 0, m}; chain.add(g); links.push(g); if (links.length > 9) chain.remove(links.shift()); }
for (let k = 0; k < 8; k++) addBlock(false); links.forEach((g, i) => g.position.x = 24 - (links.length - 1 - i) * 6.4);
function onBlock(b) {
  const h = b && +b.height; if (!h || h <= topH) return; const first = !topH, n = Math.min(8, h - topH); topH = h;
  if (first) { links.forEach((g, i) => tag(g, h - (links.length - 1 - i))); return; }
  for (let k = n - 1; k >= 0; k--) { addBlock(!k && !still); tag(links[links.length - 1], h - k); }
  const pool = b.extras && b.extras.pool && b.extras.pool.name; feed('Block ' + h.toLocaleString('en-US'), pool ? 'mined by ' + pool : 'added to the chain', '#f7931a');
  lastSay = [wall(), `Block ${h.toLocaleString('en-US')} just landed on the chain.`];
}
function drawChain(dt) { links.forEach((g, i) => { const x = 24 - (links.length - 1 - i) * 6.4; g.position.x += (x - g.position.x) * Math.min(1, dt * 4); if (g.position.y > 0) { g.userData.vy += 55 * dt; g.position.y = Math.max(0, g.position.y - g.userData.vy * dt); if (!g.position.y) { shake = Math.max(shake, still ? 0 : .8); thump(1); if (L) L.land(g.position.x); for (let k = 0; k < 50; k++) debris(g.position.x + rnd(-2, 2), .5, -14 + rnd(-2, 3), cO, 1); } } }); }

/* camera */
const CAMS = {wide: [-.16, 1.13, 1, .35], front: [-.62, 1.2, .55, 1], top: [0, .35, 1.02, .3]};
let az = -.16, pol = 1.13, zoom = 1, fol = .35, aim = [...CAMS.wide], tx = 0, W = 1, H = 1;
function size() { W = view.clientWidth || 1; H = view.clientHeight || 1; if (ren) ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const d2 = Math.min(2, devicePixelRatio || 1); plan.width = Math.round(W * d2); plan.height = Math.round(H * d2); depthChart(); }
function moveCam(dt, t) {
  const k = Math.min(1, dt * 3.5), aim = shotCam(); az += (aim[0] - az) * k; pol += (aim[1] - pol) * k; zoom += (aim[2] - zoom) * k; fol += (aim[3] - fol) * k;
  const narrow = cam.aspect < 1.15; tx += (pos() * (narrow ? 1 : mini ? .1 : fol) - tx) * Math.min(1, dt * 2);
  const d = (narrow ? 43 : Math.min(80, 50 * Math.max(1, 1.95 / cam.aspect))) * zoom * (mini ? .9 : 1), a = az + (still ? 0 : Math.sin(t * .12) * .07);
  shake = Math.max(0, shake - dt * 2.4); const j = still ? 0 : shake * shake * .5;
  cam.position.set(tx + Math.sin(a) * Math.sin(pol) * d + rnd(-j, j), 2 + Math.cos(pol) * d + rnd(-j, j), Math.cos(a) * Math.sin(pol) * d); cam.lookAt(tx, narrow ? 3.6 : mini ? 4 : 1, -1);
}
stage.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => { aim = [...CAMS[b.dataset.cam]]; if (ren) setFlat(false); if (J) J.view(b.dataset.cam); stage.querySelectorAll('[data-cam]').forEach(x => x.classList.toggle('on', x === b)); });
let dragX = null, dragY = 0;
view.addEventListener('pointerdown', e => { dragX = e.clientX; dragY = e.clientY; handsOn = wall(); view.setPointerCapture(e.pointerId); stage.classList.add('drag'); });
view.addEventListener('pointermove', e => { if (dragX === null) return; handsOn = wall(); aim[0] = Math.max(-1.35, Math.min(1.35, aim[0] - (e.clientX - dragX) * .006)); if (e.pointerType === 'mouse') aim[1] = Math.max(.2, Math.min(1.42, aim[1] - (e.clientY - dragY) * .005)); dragX = e.clientX; dragY = e.clientY; });
for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, () => { dragX = null; stage.classList.remove('drag'); });

/* sound: made in the browser, off until asked */
let ac = null, sndOn = false;
$('btSnd').onclick = () => { sndOn = !sndOn; if (sndOn) { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {}); } $('btSnd').textContent = sndOn ? 'Sound on' : 'Sound off'; $('btSnd').setAttribute('aria-pressed', sndOn); $('btSnd').classList.toggle('on', sndOn); if (sndOn) thump(.5); };
function thump(v) { if (!sndOn || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130 - v * 50, t); o.frequency.exponentialRampToValueAtTime(34, t + .28); g.gain.setValueAtTime(.12 + v * .4, t); g.gain.exponentialRampToValueAtTime(.001, t + .35 + v * .3); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .8); }

/* ---------- readouts ---------- */
const pos = () => center ? Math.max(-HALF - 1, Math.min(HALF + 1, mid / STEP - center)) : 0;
function log(a, b, c) {               // the full list beside the Blue vs Red view
  if (mini) return; const li = document.createElement('li'), t = document.createElement('time'), s = document.createElement('b'); t.textContent = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit', second: '2-digit'}); s.textContent = a; s.style.color = c; if (c === '#3ddc84' || c === '#6bb0ff') s.className = 'buy'; li.append(t, s, ' ' + b); $('btLog').prepend(li); while ($('btLog').children.length > 40) $('btLog').lastChild.remove();
}
function feed(a, b, c) { log(a, b, c);  const li = document.createElement('li'), s = document.createElement('b'); s.textContent = a; s.style.setProperty('--c', c); if (c === '#3ddc84' || c === '#6bb0ff') s.className = 'buy'; li.append(s, ' ' + b); $('btFeed').prepend(li); while ($('btFeed').children.length > 5) $('btFeed').lastChild.remove(); }
let lastP = 0, lastSay = [-99, ''], sumB = 0, sumA = 0;
function depthChart() {
  const c = $('btDepth'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !center) return; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
  const run = s => { let a = 0, o = []; for (let k = 0; k < HALF; k++) { a += Q(s > 0 ? front + k : front - 1 - k); o.push(a); } return o; }, B = run(-1), A = run(1), mx = Math.max(B[HALF - 1], A[HALF - 1]) || 1;
  sumB = B[HALF - 1]; sumA = A[HALF - 1];
  for (const [o, s, col] of [[B, -1, jetsOn ? '107,176,255' : '61,220,132'], [A, 1, '255,92,92']]) { x.beginPath(); x.moveTo(w / 2, h); o.forEach((v, k) => { const y = h - v / mx * (h - 6); x.lineTo(w / 2 + s * k / HALF * w / 2, y); x.lineTo(w / 2 + s * (k + 1) / HALF * w / 2, y); }); x.lineTo(w / 2 + s * w / 2, h); x.closePath(); x.fillStyle = `rgba(${col},.28)`; x.fill(); x.strokeStyle = `rgb(${col})`; x.lineWidth = 1.5; x.stroke(); }
  x.fillStyle = '#f7931a'; x.fillRect(w / 2 - 1, 0, 2, h);
}
function say(vb, vs) {
  if (wall() - lastSay[0] < 5) return lastSay[1];
  if (!(vb + vs)) return 'Waiting for the next trade.';
  const lean = (vb - vs) / (vb + vs), s = lean >= 0 ? 1 : -1; if (Math.abs(lean) < .08) return `${nm(1)} and ${low(-1)} are evenly matched right now.`;
  const who = nm(s), left = Math.abs((center + s * HALF) * STEP - mid); let best = 0, at = 0;
  for (let k = 0; k < 10; k++) { const b = s > 0 ? front + k : front - 1 - k; if (Q(b) > best) { best = Q(b); at = b; } }
  if (left <= STEP * 7) return `${who} need${es()} ${usd(left)} more to win the round.`;
  if (best > median() * 3.5) return `${who} ${are()} trading harder, with ${/^(8|11(\D|$)|18(\D|$))/.test(btcT(best)) ? 'an' : 'a'} ${btcT(best)} BTC ${s > 0 ? 'sell' : 'buy'} wall ${at === front || at === front - 1 ? 'right in front of them' : 'ahead'} at ${usd(at * STEP)}.`;
  return `${who} ${are()} trading harder, with no big wall close by.`;
}
function readouts() {
  const t = wall(); while (tape.length && tape[0][0] < t - 60) tape.shift(); if (!center) return;
  const el = $('btPrice'), p = Math.round(mid); if (p !== lastP) { el.textContent = usd(p); el.className = lastP ? p > lastP ? 'up' : 'dn' : ''; lastP = p; } else el.className = '';
  $('btRound').textContent = `Round started at ${usd(center * STEP)}`;
  let b = 0, s = 0; for (const x of tape) x[1] > 0 ? b += x[2] : s += x[2]; const pc = b + s ? Math.round(b / (b + s) * 100) : 50;
  $('btPB').textContent = `${nm(1)} ${pc}%`; $('btPS').textContent = `${100 - pc}% ${nm(-1)}`; $('btPBar').style.width = pc + '%';
  depthChart(); $('btDTxt').textContent = `Within ${usd(HALF * STEP)}: ${btcT(sumB)} BTC to buy, ${btcT(sumA)} BTC to sell`; $('btSay').textContent = over ? '' : push ? `Final push: ${low(push)} ${are()} ${usd(Math.max(1, HALF * STEP - Math.abs(mid - center * STEP)))} from winning.` : say(b, s); drawPick(); remember();
  if (mini) {                        // the homepage's range card shows the nearest big walls and this sentence
    const top = s => { let best = 0, at = 0; for (let b = s > 0 ? front : front - 1, n = 0; n < 60; n++, b += s) if (sideQ(s, b) > best) { best = sideQ(s, b); at = b; } return best ? {btc: btcT(best), p: at * STEP} : null; };
    if (over) $('btSay').textContent = `${$('btWinT').textContent.replace('win', 'won')} the round. ${$('btYou').textContent}`;
    window.dispatchEvent(new CustomEvent('bw:battle', {detail: {price: mid, sell: top(1), buy: top(-1)}}));
  }
}


/* ---------- wall name tags, verdicts and ghosts ---------- */
const ghosts = [], ghostM = new T.InstancedMesh(box, new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false}), 420);
ghostM.frustumCulled = false; ghostM.count = 0; scene.add(ghostM); ghostM.setColorAt(0, C.set('#fff'));
function drawGhosts(dt) {
  let n = 0; for (let i = ghosts.length - 1; i >= 0; i--) { const g = ghosts[i]; g.l -= dt; if (g.l <= 0) { ghosts.splice(i, 1); continue; } g.y += g.v * dt; g.x += g.w * dt; if (n >= 420) continue;
    V.set(g.x, g.y, g.z); S.setScalar(1); M.compose(V, QQ.identity(), S); ghostM.setMatrixAt(n, M); ghostM.setColorAt(n++, C.set('#8f9dff').multiplyScalar(Math.min(1, g.l / 1.6) * .2)); }
  ghostM.count = n; ghostM.instanceMatrix.needsUpdate = true; ghostM.instanceColor.needsUpdate = true;
}
function place(b, y) {                             // screen position of a price step
  if (jetsOn) return J.at(b);
  if (flat2) { const g = grid(); return [g.x0 + (b - center + HALF + .5) * g.w, g.y0 - y / .94 * g.h]; }
  V.set(b - center + .5, y, 0).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H];
}
const topOf = b => Math.min(LAYERS, Math.ceil(Q(b) / UNIT / ROW)) * .94;
function put(e, b, y) { const hw = e.offsetWidth / 2 + 8, [px, py] = place(b, y), top = mini ? 104 : W < 700 ? 190 : 140; e.style.transform = `translate(${Math.max(hw, Math.min(W - hw, px))}px,${Math.max(top, Math.min(H - (mini ? 20 : 60), py - 8))}px) translate(-50%,-100%)`; }
const said = [];
function verdict(w, txt, col) { const e = document.createElement('div'); e.className = 'bt-verdict'; e.style.setProperty('--c', col); const b = document.createElement('b'); b.textContent = txt; e.append(b, `${btcT(w.peak)} BTC ${w.side > 0 ? 'sell' : 'buy'} wall`); $('btTags').append(e); said.push({e, b: w.b, y: Math.min(11, w.peak / UNIT / ROW * .94), end: now + 2.6}); }
function drawTags() {
  for (const s of [1, -1]) {
    const e = $(s > 0 ? 'btBossS' : 'btBossB'); let w = null; if (!over && !jetsOn) for (const o of walled.values()) if (o.side === s && (!w || o.peak > w.peak)) w = o;
    if (w && said.some(o => Math.abs(o.b - w.b) < 9)) w = null; e.hidden = !w; if (!w) continue; const hp = Math.max(0, Math.min(1, w.q / w.peak));
    const name = `${btcT(w.q)} BTC ${s > 0 ? 'sell' : 'buy'} wall`; if (e.firstChild.textContent !== name) e.firstChild.textContent = name; e.lastChild.firstChild.style.width = hp * 100 + '%'; put(e, w.b, topOf(w.b) + .6);
  }
  const a = $('btBossS'), b = $('btBossB'); if (!a.hidden && !b.hidden) { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); if (p.left < q.right + 6 && q.left < p.right + 6 && p.top < q.bottom + 4 && q.top < p.bottom + 4) b.style.transform += ` translateY(${Math.ceil(q.bottom - p.top + 6) * -1}px)`; }
  for (let i = said.length - 1; i >= 0; i--) { const o = said[i]; if (now > o.end || over) { o.e.remove(); said.splice(i, 1); } else put(o.e, o.b, o.y + 1.4 + (2.6 - (o.end - now)) * .7); }
}

/* ---------- 2D view: the same battle for browsers that can't draw 3D ---------- */
function grid() { const pad = W < 700 ? 10 : 40, w = (W - pad * 2) / N, y0 = mini ? H - 34 : H * (W < 700 ? .9 : .62); return {x0: pad, w, y0, h: Math.min(w * (mini ? 2 : 1.15), (y0 - (mini ? 108 : W < 700 ? 180 : 140)) / LAYERS)}; }
function draw2d(dt) {
  const c = plan.getContext('2d'), k = plan.width / W, g = grid(); c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, W, H); if (!center) return;
  const fx = g.x0 + (pos() + HALF) * g.w, end = g.x0 + N * g.w, top = g.y0 - LAYERS * g.h - 8;
  c.fillStyle = '#3ddc8414'; c.fillRect(g.x0, top, Math.max(0, fx - g.x0), g.y0 - top); c.fillStyle = '#ff5c5c14'; c.fillRect(fx, top, Math.max(0, end - fx), g.y0 - top);
  for (let i = 0; i < N; i++) {
    const b = center - HALF + i, rows = over ? 0 : Math.min(LAYERS, Q(b) / UNIT / ROW); sc[i] += (rows - sc[i]) * Math.min(1, dt * 9); hot[i] = Math.max(0, hot[i] - dt * 2.6);
    c.fillStyle = b >= front ? '#f04c4c' : '#2fc873'; for (let r = 0; r < sc[i]; r++) { const f = Math.min(1, sc[i] - r); c.globalAlpha = .72 + (i * 7 + r * 3) % 5 * .07; c.fillRect(g.x0 + i * g.w + 1, g.y0 - (r + f) * g.h + 1, g.w - 2, g.h * f - 1.5); if (hot[i]) { c.save(); c.globalAlpha = hot[i] * .6; c.fillStyle = '#fff'; c.fillRect(g.x0 + i * g.w + 1, g.y0 - (r + f) * g.h + 1, g.w - 2, g.h * f - 1.5); c.restore(); } }
  }
  c.globalAlpha = 1; c.fillStyle = '#c9c9d1'; c.font = '600 13px Inter, sans-serif'; c.textAlign = 'center'; const ev = W < 700 ? 10 : 5; for (let b = Math.ceil((center - HALF + 2) / ev) * ev; b <= center + HALF - 2; b += ev) c.fillText(usd(b * STEP), g.x0 + (b - center + HALF) * g.w, g.y0 + 20);
  for (const p of shots) { const t = p.t, sx = g.x0 + (p.x0 + HALF) * g.w, ex = fx, s = 5 + p.size * 7, y = p.liq ? top + (g.y0 - top) * .6 * t * t : g.y0 - 60 - Math.sin(Math.PI * t) * 110; c.fillStyle = p.liq ? '#ffd9a0' : p.side > 0 ? '#6bf5a6' : '#ff7d7d'; c.fillRect(sx + (ex - sx) * t - s / 2, y - s / 2, s, s); }
  for (let i = ghosts.length - 1; i >= 0; i--) { const o = ghosts[i]; if (Math.abs(o.z) > .6) continue; c.globalAlpha = Math.min(1, o.l / 1.6) * .5; c.fillStyle = '#b9c4ff'; c.fillRect(g.x0 + (o.x + HALF - .5) * g.w + 1, g.y0 - (o.y + .47) / .94 * g.h, g.w - 2, g.h - 2); }
  c.globalAlpha = 1; c.fillStyle = '#f7931a'; c.fillRect(fx - 1.5, top - 6, 3, g.y0 - top + 6);
  for (const s of [-1, 1]) { c.fillStyle = s > 0 ? '#3ddc84' : '#ff5c5c'; c.globalAlpha = push === s && !still ? .6 + Math.sin(now * 9) * .4 : .8; c.fillRect(s > 0 ? end : g.x0 - 4, top, 4, g.y0 - top); } c.globalAlpha = 1;
}
function setFlat(v) { if (flat2 !== v) sc.fill(0); flat2 = v; plan.style.visibility = v ? 'visible' : 'hidden'; $('bt2d').classList.toggle('on', v); $('bt2d').setAttribute('aria-pressed', v); if (v) stage.querySelectorAll('[data-cam]').forEach(b => b.classList.remove('on')); }
view.after(plan); if (!ren) { stage.querySelectorAll('[data-cam]').forEach(b => b.hidden = true); $('btAct').hidden = true; } setFlat(!ren);
$('bt2d').onclick = () => { if (ren && flat2) stage.querySelector('[data-cam=wide]').click(); else setFlat(true); };
$('btAct').onclick = () => { action = !action; $('btAct').textContent = action ? 'Action cam on' : 'Action cam off'; $('btAct').setAttribute('aria-pressed', action); $('btAct').classList.toggle('on', action); };
$('btPickB').onclick = () => choose(1); $('btPickS').onclick = () => choose(-1);
function whoosh() { if (!sndOn || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(720, t + .7); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.09, t + .2); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1); }

/* ---------- battlefields: the same live battle, drawn for each service branch. The Air Force view is js/battle-jets.js; the other five
   share js/battle-forces.js (models in battle-models.js, film look in battle-cine.js, words in battle-branches.js). Each loads the first time it's picked ---------- */
const SEEN = 'bw-battle-view', FIELDS = ['army', 'navy', 'marines', 'air', 'space', 'coast'], fields = new Map(); let wantField = '', field = '';
const fetchJs = n => new Promise((ok, no) => { const e = document.createElement('script'); e.src = ownSrc.replace('battle.js', n); e.onload = ok; e.onerror = no; document.head.append(e); });
const feedOf = () => ({HALF, still, usd, btcT, pos, Q, median, front: () => front, center: () => center, mid: () => mid, step: () => STEP, over: () => !!over, walls: () => over ? [] : [...walled.values()], wins: () => wins, day: () => !!days, log,
  share: () => { let b = 0, a = 0; for (const x of tape) { a += x[2]; if (x[1] > 0) b += x[2]; } return a ? b / a : .5; }, view: () => ({W, H, az: aim[0] + .16, pitch: Math.max(.15, Math.min(1.35, 1.63 - aim[1]))})});
/* time of day follows the visitor's clock unless they pick one; the weather follows the market (BWSky.read in js/battle-sky.js) */
const TIMES = {auto: 'Time: my clock', day: 'Time: day', dusk: 'Time: sunset', night: 'Time: night'}, TKEY = 'bw-battle-time', clockPick = () => { try { const v = localStorage.getItem(TKEY); return TIMES[v] ? v : 'auto'; } catch (e) { return 'auto'; } };
const showTime = () => { const b = $('btNite'), v = window.BWSky ? BWSky.time : clockPick(); b.textContent = TIMES[v]; b.classList.toggle('on', v !== 'auto'); };
if (!mini) { showTime(); $('btNite').onclick = () => { if (!window.BWSky) return; const k = Object.keys(TIMES), v = BWSky.time = k[(k.indexOf(BWSky.time) + 1) % k.length]; try { localStorage.setItem(TKEY, v); } catch (e) {} showTime(); }; }
let fresh = [], sky = null, castAt = 0;
async function forecast() {                  // once a minute while a battlefield is on screen: the newest candles, added to the day already loaded
  castAt = wall(); if (!days) return; const old = days[days.length - 1][0], end = Math.floor(Date.now() / 6e4) * 60, from = Math.max(old, end - 290 * 60) - 120;
  try { const r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=${new Date(from * 1e3).toISOString()}&end=${new Date(end * 1e3).toISOString()}`); if (!r.ok) throw r.status; const c = (await r.json()).filter(x => x.length > 5 && x[1] > 0); if (c.length) { const m = new Map(fresh.concat(c).map(x => [x[0], x])); fresh = [...m.values()]; } } catch (e) {}
  const m = new Map(days.concat(fresh).map(x => [x[0], x])), now60 = Date.now() / 1e3, c = [...m.values()].filter(x => x[0] > now60 - 86400 && x[0] <= now60 - 60).sort((a, b) => a[0] - b[0]); fresh = fresh.filter(x => x[0] > now60 - 86400); if (!c.length || c[c.length - 1][0] < now60 - 600) { sky = null; BWSky.weather = 'clear'; showSky(); return; }      // too old to call it weather
  const was = sky, w = BWSky.read(c); if (!w) return; const LV = {fog: 0, clear: 0, rain: 1, storm: 2}; if (was && was.kind !== w.kind && LV[w.kind] <= LV[was.kind] && (was.hold = (was.hold || 0) + 1) < 3) { was.swing = w.swing; was.volume = w.volume; showSky(); return; }      // eases off only after three calmer readings in a row
  sky = w; BWSky.weather = w.kind; showSky(); if (was && was.kind !== w.kind && jetsOn) log(field === 'space' ? w.kind === 'storm' ? 'Auroras light up' : 'Space weather settles' : {storm: 'A storm rolls in', rain: 'Rain moves in', fog: 'Fog settles in', clear: 'The sky clears'}[w.kind], why(w), '#c3c9ea');
}
const times = x => x >= 9.95 ? 'about ' + Math.round(x) + ' times' : x.toFixed(1) + ' times', why = w => w.kind === 'fog' ? `Trading is at ${Math.round(w.volume * 100)}% of its usual pace` : w.kind === 'clear' ? 'Price swings are about normal' : `Price swings are ${times(w.swing)} the usual`;
function showSky() { const e = $('btWx'); if (!e) return; const t = sky && jetsOn ? field === 'space' ? sky.kind === 'storm' ? `Auroras. ${why(sky)}` : '' : `${{storm: 'Storm', rain: 'Rain', fog: 'Fog', clear: 'Clear'}[sky.kind]}. ${why(sky)}` : ''; if (e.textContent !== t) e.textContent = t; }
async function openField(v) {
  if (!window.BWSky) await fetchJs('battle-sky.js'); if (!window.BWExtras) await fetchJs('battle-extras.js'); if (!fields.size) { BWSky.time = clockPick(); forecast(); }
  if (v === 'air') { if (!window.BWJets) await fetchJs('battle-jets.js'); const g = window.BWJets(feedOf()); return {g, sym: $('btSym').onclick, on: true}; }
  if (!window.BWForces || !window.BWBranches) { await Promise.all(['battle-models.js', 'battle-cine.js', 'battle-branches.js'].map(fetchJs)); await fetchJs('battle-forces.js'); }
  const tags = document.createElement('div'); tags.className = 'bf-tags'; $('btTags').append(tags);
  try { const g = window.BWForces({...feedOf(), ren, tags, assets: new URL('../assets/earth/', ownSrc).href}, v), o = {g, tags, on: true}; o.sym = () => { const on = g.symbols(); $('btSym').classList.toggle('on', on); $('btSym').setAttribute('aria-pressed', on); }; return o; } catch (e) { tags.remove(); throw e; }
}
async function setField(v, quiet) {          // v: '' for the plain blocks, or one of FIELDS
  wantField = v = ren && !mini && FIELDS.includes(v) ? v : ''; const btn = k => stage.ownerDocument.querySelector(`#btMode [data-field="${k}"]`);
  if (v && !fields.has(v)) {
    const b = btn(v); b.classList.add('wait'); b.setAttribute('aria-busy', 'true'); await new Promise(r => setTimeout(r, 30));
    try { if (!fields.has(v)) fields.set(v, await openField(v)); } catch (e) { feed(b.textContent, 'didn’t load. Try again in a moment', '#ffb347'); v = field; if (wantField !== v && fields.has(wantField)) v = wantField; wantField = v; }
    b.classList.remove('wait'); b.removeAttribute('aria-busy'); if (v !== wantField) return;
  }
  const was = fields.get(field); if (was) was.on = $('btSym').classList.contains('on'); field = v; const o = fields.get(v); J = o ? o.g : null; jetsOn = !!o;
  for (const [k, x] of fields) { if (x.tags) x.tags.hidden = k !== v; if (k !== v && k !== 'air' && v && v !== 'air') { x.g.close(); x.tags.remove(); fields.delete(k); } }      // keep one of the five in memory at a time
  if (v) { setFlat(false); document.documentElement.dataset.jets = v; } else delete document.documentElement.dataset.jets;
  for (const b of $('btMode').querySelectorAll('button')) { const on = b.dataset.field === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('btPickB').textContent = v ? 'Blue (buyers)' : 'Buyers'; $('btPickS').textContent = v ? 'Red (sellers)' : 'Sellers'; const c = stage.querySelector('[data-cam=front]'); if (c) c.textContent = v ? v === 'air' ? 'Follow a jet' : BWBranches.all[v].follow : 'Front line';
  if (v) { $('btSym').onclick = o.sym; $('btSym').classList.toggle('on', o.on); $('btSym').setAttribute('aria-pressed', o.on); if (v !== 'air') BWBranches.write(v); J.open(); $('btFly').textContent = J.pause(still) ? 'Play' : 'Pause'; } if (ren) stage.querySelector('[data-cam=wide]').click(); size(); tally(); drawPick(); if (center) readouts();
  showSky(); if (!quiet) { try { localStorage.setItem(SEEN, v || 'blocks'); } catch (e) {} history.replaceState(null, '', v ? '#' + v : location.pathname + location.search); }
}
const fromHash = () => { const h = location.hash.slice(1); return h === 'jets' ? 'air' : FIELDS.includes(h) ? h : ''; };      // #jets is the old link to the air battle
if (!mini) {
  $('btMode').hidden = !ren; $('btMode').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.field !== field) setField(b.dataset.field); }; $('btFly').onclick = () => { if (J) $('btFly').textContent = J.pause() ? 'Play' : 'Pause'; };
  addEventListener('hashchange', () => { const h = fromHash(); if (h && h !== field) setField(h, true); });
}

/* ---------- loop: rests off screen, and the feeds hang up after two minutes in a hidden tab ---------- */
let vis = true, last = performance.now(), rT = 0, jT = 0, raf = 0, napT = 0;
function frame(t) {
  raf = 0; const real = Math.min(.05, Math.max(0, t - last) / 1000); last = t; slowT = Math.max(0, slowT - real); slow += ((slowT && !still ? .38 : 1) - slow) * Math.min(1, real * 9); const dt = real * slow; now += dt;
  if (over && now > over && ready) nextRound();
  if (t - jT > 120) { jT = t; judge(); } finalPush(dt); drawShots(dt);
  if (jetsOn && days && wall() - castAt > (sky ? 60 : 8)) forecast();
  if (jetsOn) { J.frame(dt, real); shake = 0; J.render(ren); }
  else if (flat2) { for (let i = ghosts.length - 1; i >= 0; i--) { const g = ghosts[i]; g.l -= dt; g.y += g.v * dt; if (g.l <= 0) ghosts.splice(i, 1); } draw2d(dt); }
  else {
    drawWalls(dt); drawGhosts(dt); drawChain(dt);
    const px = pos(), gw = Math.max(.01, px + HALF), rw = Math.max(.01, HALF - px);
    pane.position.set(px, 4.5, 0); line.position.set(px, .07, 0); edge.position.set(px, 9, 0); glow.position.set(px, 3, 5);
    landG.scale.x = gw; landG.position.x = -HALF + gw / 2; landR.scale.x = rw; landR.position.x = HALF - rw / 2;
    moveCam(real, now); if (L) L.draw(ren, dt, real); else ren.render(scene, cam);
  }
  drawTags();
  if (t - rT > 220) { rT = t; readouts(); }
  if (vis && !document.hidden) raf = requestAnimationFrame(frame);
}
const wake = () => { if (!raf && vis && !document.hidden) { walled.clear(); last = performance.now(); if (days && Date.now() - dayAt > 6e5) loadDay(); raf = requestAnimationFrame(frame); } };
new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; wake(); }).observe(stage);
document.addEventListener('visibilitychange', () => {
  clearTimeout(napT);
  if (document.hidden) napT = setTimeout(() => { asleep = true; socks.forEach(o => o.close()); }, 12e4);
  else { if (asleep) { asleep = false; socks.forEach(o => o.open()); } wake(); }
});
new ResizeObserver(size).observe(view);
if (document.fonts) document.fonts.load('800 64px Archivo').then(() => { labels(); links.forEach((g, i) => topH && tag(g, topH - (links.length - 1 - i))); }).catch(() => {});
window.addEventListener('bw:block', e => onBlock(e.detail)); if (window.BWLive && BWLive.block) onBlock(BWLive.block);
function dimmer() {                   // "Lights down" on the battle page; the choice is saved in the browser
  const KEY = 'bw-battle-dim', b = $('btDim'), put = v => { L.set('night', v); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }; let on = false; try { on = localStorage.getItem(KEY) === '1'; } catch (e) {}
  put(on); b.hidden = false; b.onclick = () => { put(on = !on); try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} };
}
if (ren && ownSrc) { const e = document.createElement('script'); e.src = ownSrc.replace('battle.js', 'battle-look.js'); e.onload = () => { try { L = window.BWLook({T, scene, cam, HALF, coarse, still, mini, walls, shotM, bitM, floor, sun, hemi, glow, pane, goals, links, shots, cG, cR}); if (!mini) dimmer(); } catch (x) { L = null; } }; document.head.append(e); }
size(); wake(); loadDay(); socks.forEach(o => o.open());
if (!mini) { let v = fromHash(); try { v = v || (localStorage.getItem(SEEN) || '').replace('jets', 'air'); } catch (e) {} if (v) setField(v, true); }
}
