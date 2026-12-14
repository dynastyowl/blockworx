// Loads full daily BTC/USD history: the repo's data/btc-daily.json (built daily by a GitHub Action from Bitstamp),
// then fills any later days from Coinbase daily candles, then today's price from Coinbase stats.
window.BWData = (() => {
  const DAY = 864e5;
  const iso = t => new Date(t).toISOString().slice(0, 10);
  async function getJSON(u){ const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); }
  async function coinbase(fromMs, toMs){
    const rows = [];
    for (let a = fromMs; a <= toMs; a += 300 * DAY){
      const b = Math.min(a + 299 * DAY, toMs);
      const d = await getJSON(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start=${new Date(a).toISOString()}&end=${new Date(b).toISOString()}`);
      d.forEach(k => rows.push([k[0] * 1000, k[2], k[1], k[4]]));
    }
    return rows.sort((x, y) => x[0] - y[0]);
  }
  async function load(){
    const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    let T = [], c = [], h = [], l = [], source = [];
    try {
      const j = await getJSON('/data/btc-daily.json?d=' + iso(today));
      const t0 = Date.parse(j.start + 'T00:00:00Z');
      T = j.c.map((_, i) => t0 + i * DAY); c = j.c.slice(); h = j.h.slice(); l = j.l.slice();
      source.push(j.source.replace(/ daily BTC\/USD \(UTC\)/, '') + ' daily history');
    } catch(e){ console.warn('history file missing, using Coinbase only', e); }
    const from = T.length ? T[T.length - 1] + DAY : Date.UTC(2015, 6, 20);
    if (from < today){
      try { (await coinbase(from, today - DAY)).forEach(([t, hi, lo, cl]) => { if (t >= from && t < today && (!T.length || t > T[T.length - 1])){ T.push(t); h.push(hi); l.push(lo); c.push(cl); } }); source.push('Coinbase daily candles'); } catch(e){ console.warn(e); }
    }
    try { const s = await getJSON('https://api.exchange.coinbase.com/products/BTC-USD/stats'); const p = +s.last; if (p){ T.push(today); c.push(p); h.push(Math.max(p, +s.high || p)); l.push(Math.min(p, +s.low || p)); source.push('Coinbase live price'); } } catch(e){}
    if (!T.length) throw new Error('No price data available');
    return {T, c, h, l, n: T.length, source: source.join(' + ')};
  }
  return {load};
})();
