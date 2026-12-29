// Battle of the Blocks (battle.html): the live bitcoin order book as two walls of blocks.
// Everything on screen is real market data, read straight from public feeds in the visitor's browser (no keys):
//   Coinbase Exchange  matches (trades) and ticker (best bid and ask) on one socket, level2_batch (order book) on another
//   Kraken             book, 1,000 levels a side. The walls add both books together; either one alone is enough
//   Kraken Futures     trade feed, type "liquidation"      OKX  liquidation-orders (perpetual swaps)
//   mempool.space      new blocks, through js/live.js ('bw:block')
// The scene is drawn with three.js r160 (js/vendor/three.min.js, MIT). Without WebGL the readouts still run.
{
const $ = i => document.getElementById(i), T = window.THREE;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const big = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
const btcT = v => v >= 10 ? String(Math.round(v)) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
const rnd = (a, b) => a + Math.random() * (b - a), wall = () => performance.now() / 1000;
const HALF = 25, N = HALF * 2, ROW = 8, LAYERS = 13, CAP = ROW * LAYERS;

/* ---------- order book, grouped into price steps ---------- */
let STEP = 5, UNIT = .25, mid = 0, center = 0, front = 0, ready = false, over = 0, now = 0, wins = [0, 0];
const books = {Coinbase: {buy: new Map(), sell: new Map(), on: false}, Kraken: {buy: new Map(), sell: new Map(), on: false}}, bins = new Map(), tape = [];
const binOf = p => Math.floor(p / STEP + 1e-7);
const Q = b => Math.max(0, bins.get(b) || 0);
function level(bk, side, p, s) {
  const m = bk[side], old = m.get(p) || 0; if (s > 0) m.set(p, s); else m.delete(p);
  const b = binOf(p); bins.set(b, (bins.get(b) || 0) + s - old);
}
function regroup() { bins.clear(); for (const k in books) for (const m of [books[k].buy, books[k].sell]) for (const [p, s] of m) { const b = binOf(p); bins.set(b, (bins.get(b) || 0) + s); } }
const median = () => { const a = []; for (let b = center - HALF; b < center + HALF; b++) a.push(Q(b)); a.sort((x, y) => x - y); return a[HALF]; };
function setRound() {               // price step and block size follow the market, so the walls stay readable at any price
  const s = mid < 25e3 ? 2 : mid < 75e3 ? 5 : mid < 15e4 ? 10 : mid < 4e5 ? 25 : 50;
  if (s !== STEP) { STEP = s; regroup(); }
  front = center = Math.round(mid / STEP);
  const want = median() / 14; UNIT = [.01, .02, .05, .1, .25, .5, 1, 2, 5].reduce((a, u) => Math.abs(Math.log(u / want)) < Math.abs(Math.log(a / want)) ? u : a, .25);
  $('btUnit').textContent = UNIT === 1 ? '1 bitcoin' : UNIT + ' bitcoin'; $('btRange').textContent = usd(HALF * STEP);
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
    w.onopen = () => { ok = true; w.send(JSON.stringify(o.hello)); if (o.ping) pt = setInterval(() => w.readyState === 1 && w.send(o.ping), 25000); };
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
  b.on = true; regroup(); status(); begin(); return true;
}
function begin() {                  // give the second book a moment to arrive, so the block size suits both
  if (center || !ready) return; if (!firstBook) { firstBook = wall(); setTimeout(begin, 2500); }
  if (names().length < 2 && wall() - firstBook < 2.4) return;
  setRound(); labels(); $('btWait').hidden = true;
}
const lost = k => () => { const b = books[k]; b.on = false; b.buy.clear(); b.sell.clear(); regroup(); status(); };
sock({urls: ['wss://ws-feed.exchange.coinbase.com'], hello: {type: 'subscribe', product_ids: ['BTC-USD'], channels: ['matches', 'ticker']}, quiet: 25, on(m) {
  if (m.type === 'match') onMatch(m); else if (m.type === 'ticker') { const a = +m.best_bid, b = +m.best_ask, was = mid; setMid(a && b ? (a + b) / 2 : +m.price); if (!was) { status(); begin(); } return true; } }});
if (!(navigator.connection && navigator.connection.saveData)) sock({urls: ['wss://ws-feed.exchange.coinbase.com'], hello: {type: 'subscribe', product_ids: ['BTC-USD'], channels: ['level2_batch']}, quiet: 25, lost: lost('Coinbase'), on(m) {
  if (m.type === 'l2update') { if (books.Coinbase.on) for (const [side, p, z] of m.changes) level(books.Coinbase, side, +p, +z); }
  else if (m.type === 'snapshot') return loaded('Coinbase', m.bids, m.asks); }});
sock({urls: ['wss://ws.kraken.com/v2'], hello: {method: 'subscribe', params: {channel: 'book', symbol: ['BTC/USD'], depth: 1000}}, quiet: 25, lost: lost('Kraken'), on(m) {
  if (m.channel !== 'book' || !m.data) return; const d = m.data[0], b = books.Kraken;
  if (m.type === 'snapshot') return loaded('Kraken', d.bids.map(x => [x.price, x.qty]), d.asks.map(x => [x.price, x.qty]));
  if (b.on) { for (const x of d.bids) level(b, 'buy', x.price, x.qty); for (const x of d.asks) level(b, 'sell', x.price, x.qty); } }});
// Kraken stops updating levels that fall outside the best 1,000, so drop them. The regroup also clears any rounding drift.
setInterval(() => { const b = books.Kraken; if (!b.on) return; for (const [m, d] of [[b.buy, -1], [b.sell, 1]]) if (m.size > 1000) [...m.keys()].sort((x, y) => d * (x - y)).slice(1000).forEach(p => m.delete(p)); regroup(); }, 5000);
setTimeout(() => { if (!center) $('btWait').textContent = 'The live order book isn’t reachable from here right now. This page keeps trying.'; }, 12000);
// One order often fills in many small pieces; add them back together before throwing a block.
function onMatch(m) {
  const side = m.side === 'sell' ? 1 : -1, z = +m.size;      // "side" is the resting order: a sell means a buyer came to take it
  if (pend && pend.id === m.taker_order_id) { pend.z += z; return; }
  flush(); pend = {id: m.taker_order_id, side, z, p: +m.price}; setTimeout(flush, 120, pend);
}
function flush(x) { if (!pend || (x && x !== pend)) return; const {side, z, p} = pend; pend = null; trade(side, z, p); }
function trade(side, btc, p) {
  tape.push([wall(), side, btc]); const v = btc * p;
  if (v >= 5) throwBlock(side, btc);
  if (v >= 1e5) feed(side > 0 ? 'Big buy' : 'Big sell', `${btcT(btc)} BTC, ${big(v)}`, side > 0 ? '#3ddc84' : '#ff5c5c');
}

/* ---------- liquidations: Kraken Futures and OKX. Either one may be blocked where the visitor is ---------- */
function liquidated(side, btc, p, where) {          // side 1 = shorts forced to buy, -1 = longs forced to sell
  const v = btc * p; if (!(v >= 1000) || !ready) return;
  throwBlock(side, btc, 'liq');
  if (v >= 1e4) feed(side > 0 ? 'Shorts liquidated' : 'Longs liquidated', `${big(v)} on ${where}`, '#ffad4d');
}
sock({urls: ['wss://futures.kraken.com/ws/v1'], hello: {event: 'subscribe', feed: 'trade', product_ids: ['PF_XBTUSD']}, on(m) {
  if (m.feed === 'trade' && m.type === 'liquidation' && m.product_id === 'PF_XBTUSD') liquidated(m.side === 'buy' ? 1 : -1, +m.qty, +m.price, 'Kraken'); return m.event === 'subscribed'; }});
sock({urls: ['wss://ws.okx.com/ws/v5/public', 'wss://wsus.okx.com/ws/v5/public'], hello: {op: 'subscribe', args: [{channel: 'liquidation-orders', instType: 'SWAP'}]}, ping: 'ping', on(m) {
  if (m.event === 'subscribe') return true; if (!m.data || !m.arg || m.arg.channel !== 'liquidation-orders') return;
  for (const d of m.data) { const lin = d.instId === 'BTC-USDT-SWAP', inv = d.instId === 'BTC-USD-SWAP'; if (!lin && !inv) continue;   // contracts are 0.01 BTC and $100
    for (const x of d.details || []) { const p = +x.bkPx; if (p > 0) liquidated(x.side === 'buy' ? 1 : -1, lin ? x.sz * .01 : x.sz * 100 / p, p, 'OKX'); } } }});

/* ---------- rounds ---------- */
function win(side) {
  over = now + 4.2; wins[side > 0 ? 0 : 1]++; const at = usd((center + side * HALF) * STEP), col = side > 0 ? '#3ddc84' : '#ff5c5c';
  $('btB').textContent = wins[0]; $('btS').textContent = wins[1];
  $('btWinT').textContent = side > 0 ? 'Buyers win' : 'Sellers win'; $('btWinT').style.color = col;
  $('btWinS').textContent = `They pushed bitcoin through ${at}`; $('btWin').classList.add('on');
  feed(side > 0 ? 'Buyers win the round' : 'Sellers win the round', at, col); shake = 1.2; thump(1);
  if (!still) for (let k = 0; k < 160; k++) debris(rnd(-HALF, HALF), rnd(1, 7), rnd(-4, 4), side > 0 ? cR : cG, 1.5);
}
function nextRound() { over = 0; setRound(); sc.fill(0); shots.length = 0; $('btWin').classList.remove('on'); labels(); }

/* ---------- 3D scene ---------- */
const stage = $('btStage'); let ren = null;
try { ren = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'}); } catch (e) { $('btNo3d').hidden = false; }
const view = ren ? ren.domElement : document.createElement('canvas'); view.className = 'bt-view'; view.setAttribute('aria-hidden', 'true');
if (ren) { ren.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2)); ren.shadowMap.enabled = !coarse; ren.shadowMap.type = T.PCFSoftShadowMap; }
stage.prepend(view);
const scene = new T.Scene(); scene.background = new T.Color('#0b0b0d'); scene.fog = new T.Fog('#0b0b0d', 55, 125);
const cam = new T.PerspectiveCamera(38, 1, .1, 300);
scene.add(new T.HemisphereLight('#dfe4ff', '#2a1a08', 1.5));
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
for (const s of [-1, 1]) { const m = new T.MeshStandardMaterial({color: s > 0 ? '#3ddc84' : '#ff5c5c', emissive: s > 0 ? '#1f9455' : '#a83232', emissiveIntensity: .8});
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
function throwBlock(side, btc, kind) {
  const size = Math.min(3.4, .42 + Math.cbrt(btc) * .72), liq = kind === 'liq', x = front - center;
  if (!raf || over || !center) return;
  if (still) { hot[Math.max(0, Math.min(N - 1, (side > 0 ? front : front - 1) - center + HALF))] = 1; return; }
  if (shots.length > (btc < .05 ? 30 : 76)) return;
  const back = side > 0 ? -1 : 1;
  shots.push({side, btc, liq, size, t: 0, d: liq ? 1.05 : .62 + size * .13, z0: rnd(-3, 3), z1: rnd(-2.6, 2.6), x0: liq ? x - back * rnd(1, 4) : x + back * rnd(6, 13), y0: liq ? 30 : 3, arc: liq ? 0 : 3.5 + size * 2.2, r: rnd(-6, 6)});
}
function debris(x, y, z, col, f = 1) { if (bits.length < 700) bits.push({x, y, z, vx: rnd(-6, 6) * f, vy: rnd(3, 11) * f, vz: rnd(-6, 7) * f, s: rnd(.14, .5), l: rnd(.8, 1.9), r: rnd(-8, 8), c: col, k: rnd(.7, 1.15)}); }
function drawShots(dt) {
  let n = 0;
  for (let i = shots.length - 1; i >= 0; i--) {
    const p = shots[i]; p.t += dt / p.d; const side = p.side, bin = side > 0 ? front : front - 1, col = Math.max(0, Math.min(N - 1, bin - center + HALF)), x1 = col - HALF + .5, y1 = Math.max(.5, heightAt(col) * .8);
    if (p.t >= 1) {
      shots.splice(i, 1); if (over) continue;
      const k = Math.min(110, 5 + p.btc * 6 | 0); for (let m = 0; m < k; m++) debris(x1, y1 * Math.random() + .4, p.z1 + rnd(-1, 1) * p.size, p.liq && m % 3 === 0 ? cO : side > 0 ? cR : cG, .6 + p.size * .22);
      hot[col] = 1; if (p.size > 1.4) for (const d of [-1, 1]) if (hot[col + d] !== undefined) hot[col + d] = .6;
      if (p.btc > 2) { shake = Math.min(1.3, shake + p.btc * .035); thump(Math.min(1, p.btc / 14)); }
      continue;
    }
    const t = p.liq ? p.t * p.t : p.t;
    V.set(p.x0 + (x1 - p.x0) * t, p.y0 + (y1 - p.y0) * t + Math.sin(Math.PI * p.t) * p.arc, p.z0 + (p.z1 - p.z0) * t); E.set(p.r * p.t, p.r * p.t * .7, 0); QQ.setFromEuler(E); S.setScalar(p.size); M.compose(V, QQ, S);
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
function drawChain(dt) { links.forEach((g, i) => { const x = 24 - (links.length - 1 - i) * 6.4; g.position.x += (x - g.position.x) * Math.min(1, dt * 4); if (g.position.y > 0) { g.userData.vy += 55 * dt; g.position.y = Math.max(0, g.position.y - g.userData.vy * dt); if (!g.position.y) { shake = Math.max(shake, still ? 0 : .8); thump(1); for (let k = 0; k < 50; k++) debris(g.position.x + rnd(-2, 2), .5, -14 + rnd(-2, 3), cO, 1); } } }); }

/* camera */
const CAMS = {wide: [-.16, 1.13, 1, .35], front: [-.62, 1.2, .55, 1], top: [0, .35, 1.02, .3]};
let az = -.16, pol = 1.13, zoom = 1, fol = .35, aim = [...CAMS.wide], tx = 0, W = 1, H = 1;
function size() { W = view.clientWidth || 1; H = view.clientHeight || 1; if (ren) ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); depthChart(); }
function moveCam(dt, t) {
  const k = Math.min(1, dt * 3.5); az += (aim[0] - az) * k; pol += (aim[1] - pol) * k; zoom += (aim[2] - zoom) * k; fol += (aim[3] - fol) * k;
  const narrow = cam.aspect < 1.15; tx += (pos() * (narrow ? 1 : fol) - tx) * Math.min(1, dt * 2);
  const d = (narrow ? 43 : Math.min(80, 50 * Math.max(1, 1.95 / cam.aspect))) * zoom, a = az + (still ? 0 : Math.sin(t * .12) * .07);
  shake = Math.max(0, shake - dt * 2.4); const j = still ? 0 : shake * shake * .5;
  cam.position.set(tx + Math.sin(a) * Math.sin(pol) * d + rnd(-j, j), 2 + Math.cos(pol) * d + rnd(-j, j), Math.cos(a) * Math.sin(pol) * d); cam.lookAt(tx, narrow ? 3.6 : 1, -1);
}
stage.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => { aim = [...CAMS[b.dataset.cam]]; stage.querySelectorAll('[data-cam]').forEach(x => x.classList.toggle('on', x === b)); });
let dragX = null, dragY = 0;
view.addEventListener('pointerdown', e => { dragX = e.clientX; dragY = e.clientY; view.setPointerCapture(e.pointerId); stage.classList.add('drag'); });
view.addEventListener('pointermove', e => { if (dragX === null) return; aim[0] = Math.max(-1.35, Math.min(1.35, aim[0] - (e.clientX - dragX) * .006)); if (e.pointerType === 'mouse') aim[1] = Math.max(.2, Math.min(1.42, aim[1] - (e.clientY - dragY) * .005)); dragX = e.clientX; dragY = e.clientY; });
for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, () => { dragX = null; stage.classList.remove('drag'); });

/* sound: made in the browser, off until asked */
let ac = null, sndOn = false;
$('btSnd').onclick = () => { sndOn = !sndOn; if (sndOn) { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {}); } $('btSnd').textContent = sndOn ? 'Sound on' : 'Sound off'; $('btSnd').setAttribute('aria-pressed', sndOn); $('btSnd').classList.toggle('on', sndOn); if (sndOn) thump(.5); };
function thump(v) { if (!sndOn || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130 - v * 50, t); o.frequency.exponentialRampToValueAtTime(34, t + .28); g.gain.setValueAtTime(.12 + v * .4, t); g.gain.exponentialRampToValueAtTime(.001, t + .35 + v * .3); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .8); }

/* ---------- readouts ---------- */
const pos = () => center ? Math.max(-HALF - 1, Math.min(HALF + 1, mid / STEP - center)) : 0;
function feed(a, b, c) { const li = document.createElement('li'), s = document.createElement('b'); s.textContent = a; s.style.setProperty('--c', c); li.append(s, ' ' + b); $('btFeed').prepend(li); while ($('btFeed').children.length > 5) $('btFeed').lastChild.remove(); }
let lastP = 0, lastSay = [-99, ''], sumB = 0, sumA = 0;
function depthChart() {
  const c = $('btDepth'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !center) return; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
  const run = s => { let a = 0, o = []; for (let k = 0; k < HALF; k++) { a += Q(s > 0 ? front + k : front - 1 - k); o.push(a); } return o; }, B = run(-1), A = run(1), mx = Math.max(B[HALF - 1], A[HALF - 1]) || 1;
  sumB = B[HALF - 1]; sumA = A[HALF - 1];
  for (const [o, s, col] of [[B, -1, '61,220,132'], [A, 1, '255,92,92']]) { x.beginPath(); x.moveTo(w / 2, h); o.forEach((v, k) => { const y = h - v / mx * (h - 6); x.lineTo(w / 2 + s * k / HALF * w / 2, y); x.lineTo(w / 2 + s * (k + 1) / HALF * w / 2, y); }); x.lineTo(w / 2 + s * w / 2, h); x.closePath(); x.fillStyle = `rgba(${col},.28)`; x.fill(); x.strokeStyle = `rgb(${col})`; x.lineWidth = 1.5; x.stroke(); }
  x.fillStyle = '#f7931a'; x.fillRect(w / 2 - 1, 0, 2, h);
}
function say(vb, vs) {
  if (wall() - lastSay[0] < 5) return lastSay[1];
  if (!(vb + vs)) return 'Waiting for the next trade.';
  const lean = (vb - vs) / (vb + vs), s = lean >= 0 ? 1 : -1; if (Math.abs(lean) < .08) return 'Buyers and sellers are evenly matched right now.';
  const who = s > 0 ? 'Buyers' : 'Sellers', left = Math.abs((center + s * HALF) * STEP - mid); let best = 0, at = 0;
  for (let k = 0; k < 10; k++) { const b = s > 0 ? front + k : front - 1 - k; if (Q(b) > best) { best = Q(b); at = b; } }
  if (left <= STEP * 7) return `${who} need ${usd(left)} more to win the round.`;
  if (best > median() * 3.5) return `${who} are trading harder, with ${/^(8|11(\D|$)|18(\D|$))/.test(btcT(best)) ? 'an' : 'a'} ${btcT(best)} BTC ${s > 0 ? 'sell' : 'buy'} wall ${at === front || at === front - 1 ? 'right in front of them' : 'ahead'} at ${usd(at * STEP)}.`;
  return `${who} are trading harder, with no big wall close by.`;
}
function readouts() {
  const t = wall(); while (tape.length && tape[0][0] < t - 60) tape.shift(); if (!center) return;
  const el = $('btPrice'), p = Math.round(mid); if (p !== lastP) { el.textContent = usd(p); el.className = lastP ? p > lastP ? 'up' : 'dn' : ''; lastP = p; } else el.className = '';
  $('btRound').textContent = `Round ${wins[0] + wins[1] + (over ? 0 : 1)}, started at ${usd(center * STEP)}`;
  let b = 0, s = 0; for (const x of tape) x[1] > 0 ? b += x[2] : s += x[2]; const pc = b + s ? Math.round(b / (b + s) * 100) : 50;
  $('btPB').textContent = `Buyers ${pc}%`; $('btPS').textContent = `${100 - pc}% Sellers`; $('btPBar').style.width = pc + '%';
  depthChart(); $('btDTxt').textContent = `Within ${usd(HALF * STEP)}: ${btcT(sumB)} BTC to buy, ${btcT(sumA)} BTC to sell`; $('btSay').textContent = over ? '' : say(b, s);
}

/* ---------- loop: rests off screen, and the feeds hang up after two minutes in a hidden tab ---------- */
let vis = true, last = performance.now(), rT = 0, raf = 0, napT = 0;
function frame(t) {
  raf = 0; const dt = Math.min(.05, Math.max(0, t - last) / 1000); last = t; now += dt;
  if (over && now > over && ready) nextRound();
  if (ren) {
    drawShots(dt); drawWalls(dt); drawChain(dt);
    const px = pos(), gw = Math.max(.01, px + HALF), rw = Math.max(.01, HALF - px);
    pane.position.set(px, 4.5, 0); line.position.set(px, .07, 0); edge.position.set(px, 9, 0); glow.position.set(px, 3, 5);
    landG.scale.x = gw; landG.position.x = -HALF + gw / 2; landR.scale.x = rw; landR.position.x = HALF - rw / 2;
    moveCam(dt, now); ren.render(scene, cam);
  }
  if (t - rT > 220) { rT = t; readouts(); }
  if (vis && !document.hidden) raf = requestAnimationFrame(frame);
}
const wake = () => { if (!raf && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; wake(); }).observe(stage);
document.addEventListener('visibilitychange', () => {
  clearTimeout(napT);
  if (document.hidden) napT = setTimeout(() => { asleep = true; socks.forEach(o => o.close()); }, 12e4);
  else { if (asleep) { asleep = false; socks.forEach(o => o.open()); } wake(); }
});
new ResizeObserver(size).observe(view);
if (document.fonts) document.fonts.load('800 64px Archivo').then(() => { labels(); links.forEach((g, i) => topH && tag(g, topH - (links.length - 1 - i))); }).catch(() => {});
window.addEventListener('bw:block', e => onBlock(e.detail)); if (window.BWLive && BWLive.block) onBlock(BWLive.block);
size(); wake(); socks.forEach(o => o.open());
}
