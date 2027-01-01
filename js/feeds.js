/* Shared live-data helpers for the price, whale watch, liquidations and network pages, the "Why did bitcoin move?"
   box and the 1H/24H/7D chart ranges. Everything runs in the visitor's browser; nothing is stored by Keys and Bones. */
window.BWFeed = (function(){
  const CB = 'https://api.exchange.coinbase.com/products/BTC-USD/', MP = 'https://mempool.space/api';
  const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(r.status); return r.json(); };
  // Coinbase candles, oldest first: [ms, low, high, open, close, volume]
  const again = async (f, waits) => { for (const w of waits){ try { return await f(); } catch(e){ await new Promise(r => setTimeout(r, w)); } } return f(); };
  const candles = (g, hours) => { const e = Date.now(); return again(() => get(`${CB}candles?granularity=${g}&start=${new Date(e - hours * 36e5).toISOString()}&end=${new Date(e).toISOString()}`), [1200, 3000]).then(a => a.map(r => [r[0] * 1e3, +r[1], +r[2], +r[3], +r[4], +r[5]]).filter(r => r[4] > 0).sort((x, y) => x[0] - y[0])); };
  const SPAN = {'1h': [60, 1], '1d': [300, 24], '7d': [3600, 168]}, memo = {};
  // price line for a short range: [[ms, price], ...]; asked for again after two minutes
  const intra = k => { const m = memo[k]; if (m && Date.now() - m.t < 12e4) return m.p; const p = candles(...SPAN[k]).then(a => a.map(r => [r[0], r[4]])); memo[k] = {t: Date.now(), p}; p.catch(() => { delete memo[k]; }); return p; };
  // a socket that reconnects by itself and sleeps while the tab is hidden
  function sock(o){ let s = null, wait = 1000, pt = 0, n = 0;
    const open = () => { if (s || document.hidden) return; let w; try { w = new WebSocket(o.urls[n++ % o.urls.length]); } catch(e){ return; } s = w;
      w.onopen = () => { w.send(JSON.stringify(o.hello)); if (o.ping) pt = setInterval(() => w.readyState === 1 && w.send(o.ping), 2e4); };
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch(x){ return; } if (o.on(m)){ wait = 1000; o.state && o.state(true); } };
      w.onclose = () => { clearInterval(pt); if (s === w) s = null; o.state && o.state(false); wait = Math.min(wait * 2, 6e4); setTimeout(open, wait); }; w.onerror = () => w.close(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden){ const w = s; s = null; if (w) w.close(); } else open(); }); open(); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n0 = v => Math.round(v).toLocaleString('en-US'), usd = v => '$' + (Math.abs(v) >= 1000 ? n0(v) : v >= 1 ? v.toFixed(2) : v.toPrecision(2));
  const big = v => v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(v < 1e10 ? 2 : 1) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + n0(v / 1e3) + 'K' : '$' + n0(v);
  const ago = ms => { const m = Math.max(0, (Date.now() - ms) / 6e4); return m < 1 ? 'just now' : m < 60 ? Math.round(m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' hr ago' : Math.round(m / 1440) + ' days ago'; };
  // every coin issued up to a block height
  const supply = h => { let left = h + 1, r = 50, s = 0; while (left > 0 && r > 0){ const k = Math.min(left, 210000); s += k * r; left -= k; r /= 2; } return s; };
  const height = () => (window.BWLive && BWLive.height) || Math.round(980076 + (Date.now() - Date.UTC(2026, 11, 13)) / 6e5);
  const daily = () => memo.d || (memo.d = get('/data/btc-daily.json').then(j => ({t0: Date.parse(j.start + 'T00:00:00Z'), c: j.c, h: j.h, l: j.l})));
  const pc = v => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 10 ? 2 : 1)}%`;
  return {get, candles, intra, sock, esc, n0, usd, big, ago, supply, height, daily, pc, MP, CB};
})();
