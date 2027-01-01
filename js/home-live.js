// "The market right now" on the homepage: a small Battle of the Blocks beside the next hour's expected range.
// Nothing here loads until the section is close to the screen. Phones get the 2D battle, so they never download the 3D library.
{
const sec = document.getElementById('live-market'), $ = i => document.getElementById(i), V = (document.currentScript.src.match(/\?v=\w+/) || [''])[0];
const usd = v => '$' + Math.round(v).toLocaleString('en-US'), clock = t => new Date(t * 1e3).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'});
const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + V; s.onload = ok; s.onerror = no; document.head.append(s); });
let model = null, range = null, hi = 0, lo = Infinity, price = 0, walls = {}, wait = 0;

/* the range: the same frozen model as market.html, from hourly highs and lows */
async function hour() {
  clearTimeout(wait);
  try {
    const now = Date.now() / 1e3, cur = Math.floor(now / 3600) * 3600, r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${new Date((now - 298 * 3600) * 1e3).toISOString()}&end=${new Date(now * 1e3).toISOString()}`); if (!r.ok) throw r.status;
    const m = new Map((await r.json()).map(x => [x[0], x])), t0 = Math.min(...m.keys()), hrs = {t0, h: [], l: [], c: []}; let c = m.get(t0)[4];
    if (!m.has(cur - 3600)) throw 0;                      // the hour just closed and isn't published yet
    for (let t = t0; t < cur; t += 3600) { const x = m.get(t); hrs.h.push(x ? x[2] : c); hrs.l.push(x ? x[1] : c); hrs.c.push(c = x ? x[4] : c); }
    range = window.BWRangeModel.range(model, hrs, hrs.c.length, 1); const q = m.get(cur); hi = q ? q[2] : 0; lo = q ? q[1] : Infinity; if (!price) price = q ? q[4] : c; draw();
    wait = setTimeout(hour, (cur + 3612) * 1e3 - Date.now());
  } catch (e) { if (!range || Date.now() / 1e3 > range.t1 + 60) $('lvN').textContent = 'Price history isn’t reachable right now. This keeps trying.'; wait = setTimeout(hour, 15000); }
}
function draw() {
  if (range) {
    hi = Math.max(hi, price); lo = Math.min(lo, price); const out = hi > range.hi || lo < range.lo, at = p => Math.max(0, Math.min(100, (p - range.lo) / (range.hi - range.lo) * 100)) + '%';
    $('lvT').textContent = `Expected range until ${clock(range.t1)}`; $('lvV').textContent = `${usd(range.lo)} to ${usd(range.hi)}`;
    $('lvN').textContent = out ? `Bitcoin broke out of this one, ${hi > range.hi ? 'to the upside' : 'to the downside'}.` : '80% chance the price stays inside.';
    $('lvBar').hidden = $('lvE').hidden = false; $('lvP').style.left = at(price); $('lvLo').textContent = usd(range.lo); $('lvHi').textContent = usd(range.hi);
    for (const [id, w] of [['lvBS', walls.sell], ['lvBB', walls.buy]]) { const e = $(id), on = w && w.p > range.lo && w.p < range.hi; e.style.display = on ? '' : 'none'; if (on) e.style.left = at(w.p); }
  }
  for (const [id, w] of [['lvS', walls.sell], ['lvB', walls.buy]]) if (w) $(id).textContent = `${w.btc} BTC at ${usd(w.p)}`;
}
let drawn = 0;
window.addEventListener('bw:battle', e => { price = e.detail.price; walls = e.detail; if (range) { hi = Math.max(hi, price); lo = Math.min(lo, price); } if (Date.now() - drawn > 1000) { drawn = Date.now(); draw(); } });
window.addEventListener('bw:price', e => { price = +e.detail || price; draw(); });

const near = new IntersectionObserver(async e => {
  if (!e.some(x => x.isIntersecting)) return; near.disconnect();
  Promise.all([fetch('/data/market-model.json').then(r => r.json()), add('/js/range-model.js')]).then(([m]) => { model = m; hour(); }).catch(() => { $('lvN').textContent = 'The range couldn’t load. Please refresh.'; });
  try { if (!matchMedia('(max-width:760px)').matches) await add('/js/vendor/three.min.js').catch(() => {}); await add('/js/battle.js'); } catch (x) { $('btWait').textContent = 'The live order book couldn’t load. Please refresh.'; }
}, {rootMargin: '0px 0px -12% 0px'});
near.observe(sec);
}
