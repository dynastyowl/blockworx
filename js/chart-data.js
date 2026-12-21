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

// Attach the extra data files a chart needs (by name, in the same order as needs) to the price data D, as the
// accessor functions chart definitions use: D.m (on-chain), D.x (macro), D.o (originals), D.J (raw files) and so on.
BWData.attach = function(D, needs, extra){
    const align = (start, v, ff) => { const off = Math.round((Date.parse(start + 'T00:00:00Z') - D.T[0]) / 864e5), o = new Array(D.n).fill(null); let last = null; for (let i = 0; i < D.n; i++){ const j = i - off, x = j >= 0 && j < v.length ? v[j] : null; if (x != null) last = x; o[i] = x != null ? x : (ff && j >= 0 && last != null ? last : null); } return o; };
    needs.forEach((k, n) => { const j = extra[n]; if (!j) return; D.J = D.J || {}; D.J[k] = j; if (k === 'liquidity') D.lq = id => { const s = j.s[id], o = new Array(D.n).fill(null); if (!s) return o; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); let q = -1; for (let i = 0; i < D.n; i++){ while (q + 1 < ts.length && ts[q + 1] <= D.T[i]) q++; o[i] = q < 0 ? null : s.v[q]; } return o; }; if (k === 'derivs') D.fund = () => { const o = new Array(D.n).fill(null), m = {}; j.funding.d.forEach((d, q) => m[d] = j.funding.v[q]); for (let i = 0; i < D.n; i++){ const d = new Date(D.T[i]).toISOString().slice(0, 10); if (m[d] != null) o[i] = m[d]; } return o; }; if (k === 'gold') D.au = () => { const o = new Array(D.n).fill(null), m = {}; j.d.forEach((d, q) => m[d] = j.v[q]); let last = null; for (let i = 0; i < D.n; i++){ const d = new Date(D.T[i]).toISOString().slice(0, 10); if (m[d] != null) last = m[d]; o[i] = d >= j.d[0] ? last : null; } return o; }; if (k === 'energy') D.en = key => { const a = key.startsWith('shut.') ? j.shut[key.slice(5)] : j[key]; return a ? align(j.start, a, false) : new Array(D.n).fill(null); }; if (k === 'consensus') D.cs = key => align(j.start, j[key], false); if (k === 'froth') D.fr = key => align(j.start, j[key], false); if (k === 'risk') D.rk = key => align(j.start, (key.startsWith('p.') ? (j.parts || {})[key.slice(2)] : j[key]) || [], false); if (k === 'originals') D.o = key => { const a = key.includes('.') ? j[key.split('.')[0]][key.split('.')[1]] : j[key]; return align(j.start, a, false); }; if (k === 'onchain') D.m = (name, ff) => { const s = j.m[name]; return s ? align(s.start, s.v, ff) : new Array(D.n).fill(null); }; if (k === 'fng') D.fg = () => align(j.start, j.v, false);
      if (k === 'macro'){ const sparse = (id, ff) => { const s = j.s[id], o = new Array(D.n).fill(null); if (!s) return o; let k2 = 0, last = null; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); for (let i = 0; i < D.n; i++){ let hit = null; while (k2 < ts.length && ts[k2] <= D.T[i]){ last = s.v[k2]; if (ts[k2] === D.T[i]) hit = s.v[k2]; k2++; } o[i] = ff ? (ts.length && D.T[i] >= ts[0] ? last : null) : hit; } return o; };
        D.x = id => sparse(id, true); D.xRaw = id => sparse(id, false); } });
  return D;
};
