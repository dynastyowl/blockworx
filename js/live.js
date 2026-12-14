// Live data: BTC price from Coinbase's public WebSocket (no key),
// blocks, fees and halving data from mempool.space (no key).
// Every consumer listens for 'bw:price' and 'bw:block' events, so the
// page keeps working on static data if either feed is unreachable.
{
  const live = window.BWLive = {price: null, height: null, fees: null, block: null};
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, {detail}));

  // ---- Price: Coinbase Exchange ticker ----
  let lastEmit = 0, retry = 1000;
  function connectPrice(){
    let ws;
    try { ws = new WebSocket('wss://ws-feed.exchange.coinbase.com'); } catch(e){ return; }
    ws.onopen = () => { retry = 1000; ws.send(JSON.stringify({type:'subscribe', product_ids:['BTC-USD'], channels:['ticker']})); };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch(x){ return; }
      if (m.type !== 'ticker' || !m.price) return;
      live.price = +m.price;
      if (m.open_24h) live.open24 = +m.open_24h;
      const now = Date.now();
      if (now - lastEmit > 1500) { lastEmit = now; emit('bw:price', live.price); }
    };
    ws.onclose = () => { retry = Math.min(retry * 2, 60000); setTimeout(connectPrice, retry); };
    ws.onerror = () => ws.close();
  }

  // ---- Blocks and fees: mempool.space ----
  const MP = 'https://mempool.space/api';
  async function getJSON(url){ const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }
  async function refreshChain(){
    try {
      const [blocks, fees] = await Promise.all([getJSON(MP + '/v1/blocks'), getJSON(MP + '/v1/fees/recommended')]);
      live.fees = fees; emit('bw:fees', fees);
      if (blocks && blocks[0]) { live.block = blocks[0]; live.height = blocks[0].height; emit('bw:block', blocks[0]); }
      if (!live.price) {
        const p = await getJSON(MP + '/v1/prices').catch(() => null);
        if (p && p.USD) { live.price = p.USD; emit('bw:price', p.USD); }
      }
    } catch(e){ /* stay on static data */ }
  }
  let bretry = 2000;
  function connectBlocks(){
    let ws;
    try { ws = new WebSocket('wss://mempool.space/api/v1/ws'); } catch(e){ return; }
    ws.onopen = () => { bretry = 2000; ws.send(JSON.stringify({action:'want', data:['blocks']})); };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch(x){ return; }
      if (m.block) { live.block = m.block; live.height = m.block.height; emit('bw:block', m.block); refreshFees(); }
    };
    ws.onclose = () => { bretry = Math.min(bretry * 2, 120000); setTimeout(connectBlocks, bretry); };
    ws.onerror = () => ws.close();
  }
  async function refreshFees(){ try { live.fees = await getJSON(MP + '/v1/fees/recommended'); emit('bw:fees', live.fees); } catch(e){} }

  connectPrice();
  refreshChain();
  connectBlocks();
  setInterval(refreshFees, 120000);
}
