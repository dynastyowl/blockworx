// Live record for the expected ranges on market.html. Runs daily: rebuilds each finished window's range from the prices
// that came before it (js/range-model.js, frozen coefficients), checks whether price stayed inside, and adds it to
// data/market-live.json. Prices: Coinbase hourly candles, the same ones the page uses. Never rewrites a graded window.
const fs = require('fs'), path = require('path'), R = require('../js/range-model.js');
const F = path.join(__dirname, '../data/market-live.json'), M = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/market-model.json')));
const START = Date.UTC(2026, 11, 31) / 1000, HZ = [1, 4, 24, 168];
let D; try { D = JSON.parse(fs.readFileSync(F)); } catch (e) { D = {start: START, windows: {}}; }
for (const H of HZ) D.windows[H] = D.windows[H] || {next: Math.ceil(START / 3600 / H) * H, n: 0, held: 0, recent: []};
async function candles(from, to){
  const out = new Map();
  for (let a = from; a < to; a += 299 * 3600){
    const b = Math.min(to, a + 298 * 3600), url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${new Date(a * 1e3).toISOString()}&end=${new Date(b * 1e3).toISOString()}`;
    let j = null; for (let k = 0; k < 3 && !j; k++){ try { const r = await fetch(url, {headers: {'User-Agent': 'keysandbones-data/1.1 (+https://keysandbones.com)'}}); if (r.ok) j = await r.json(); else throw new Error(r.status); } catch (e) { console.log('retry', String(e)); await new Promise(s => setTimeout(s, 2000 * (k + 1))); } }
    if (!j) throw new Error('Coinbase candles unavailable');
    for (const [t, l, h, , c] of j) out.set(t, [h, l, c]); await new Promise(s => setTimeout(s, 250));
  }
  return out;
}
(async () => {
  const nowH = Math.floor(Date.now() / 3600e3);
  const due = HZ.filter(H => D.windows[H].next + H <= nowH);
  if (due.length){
    const from = (Math.min(...due.map(H => D.windows[H].next)) - 170) * 3600, map = await candles(from, (nowH - 1) * 3600);
    const hrs = {t0: from, h: [], l: [], c: []}, real = []; let last = null;
    for (let t = from; t < nowH * 3600; t += 3600){ const q = map.get(t); real.push(!!q); if (q) last = q[2]; hrs.h.push(q ? q[0] : last); hrs.l.push(q ? q[1] : last); hrs.c.push(q ? q[2] : last); }
    for (const H of due){ const W = D.windows[H];
      while (W.next + H <= nowH){
        const e = W.next - from / 3600; W.next += H;
        const miss = real.slice(e - 168, e + H).filter(x => !x).length; if (miss > 3 || !real[e - 1]){ console.log('skipped a window with missing prices', H, W.next - H); continue; }
        const r = R.range(M, hrs, e, H), hi = Math.max(...hrs.h.slice(e, e + H)), lo = Math.min(...hrs.l.slice(e, e + H)), ok = hi <= r.hi && lo >= r.lo;
        W.n++; W.held += ok ? 1 : 0; W.recent.push([r.t0, Math.round(r.lo), Math.round(r.hi), ok ? 1 : 0]); W.recent = W.recent.slice(-48);
      }
    }
  }
  D.updated = new Date().toISOString().slice(0, 19) + 'Z'; fs.writeFileSync(F, JSON.stringify(D));
  console.log('market live', HZ.map(H => `${H}h ${D.windows[H].held}/${D.windows[H].n}`).join('  '));
})().catch(e => { console.log('market live failed:', e.message); process.exitCode = 1; });
