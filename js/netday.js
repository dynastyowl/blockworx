/* The last 24 hours on the network (network.html): adds up every block found in the past day, from mempool.space. */
(function(){
const el = document.getElementById('ndBox'), F = window.BWFeed; if (!el || !F) return;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, KEY = 'bw-netday';
async function blocks(){ try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.t < 6e5) return c.b; } catch(e){}
  let b = [], h = ''; const cut = Date.now() / 1e3 - 86400;
  for (let i = 0; i < 16; i++){ const a = await F.get(`${F.MP}/v1/blocks${h}`); if (!a.length) break; b.push(...a.map(x => ({h: x.height, t: x.timestamp, n: x.tx_count, x: x.extras || {}}))); if (a[a.length - 1].timestamp < cut) break; h = '/' + (a[a.length - 1].height - 1); await new Promise(r => setTimeout(r, 180)); }
  b = b.filter(x => x.t >= cut).map(({h, t, n, x}) => ({h, t, n, out: x.totalOutputAmt || 0, fee: x.totalFees || 0, rew: x.reward || 0, mf: x.medianFeeAmt, pool: x.pool && x.pool.name})); try { sessionStorage.setItem(KEY, JSON.stringify({t: Date.now(), b})); } catch(e){} return b; }
Promise.all([blocks(), F.get('/data/onchain/TxCnt.json').catch(() => null)]).then(([b, tc]) => {
  if (!b.length) throw 0; const S = k => b.reduce((s, x) => s + (x[k] || 0), 0), px = () => (window.BWLive && BWLive.price) || 0, tx = S('n'), fee = S('fee') / 1e8, rew = S('rew') / 1e8, out = S('out') / 1e8, mf = med(b.map(x => x.mf).filter(v => v != null)) / 1e8;
  const avg = tc ? (a => a.reduce((s, v) => s + v, 0) / a.length)(tc.v.filter(v => v).slice(-30)) : 0, pools = {}; b.forEach(x => { if (x.pool) pools[x.pool] = (pools[x.pool] || 0) + 1; }); const top = Object.entries(pools).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const draw = () => { const p = px(), $$ = v => p ? F.big(v * p) : '', c = v => p ? F.usd(v * p) : '—';
    el.innerHTML = `<div class="nd-g">${[['Blocks found', b.length, `${b.length >= 144 ? 'on or ahead of' : 'behind'} the usual 144`], ['Transactions', F.n0(tx), avg ? `${F.pc((tx / avg - 1) * 100)} vs the 30-day average` : ''], ['Bitcoin moved', F.n0(out), `${$$(out)}, change included`], ['Average fee', c((fee) / Math.max(1, tx - b.length)), 'per transaction'], ['Typical fee', c(mf), 'about half cost less'], ['Paid to miners', p ? $$(rew) : F.n0(rew) + ' BTC', `${(fee / rew * 100).toFixed(1)}% of it from fees`]].map(([l, v, s]) => `<div><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('')}</div>
    <div class="nd-p"><h3>Who found the blocks</h3>${top.map(([n, k]) => `<div><span>${F.esc(n)}</span><i><i style="width:${(k / top[0][1] * 100).toFixed(1)}%"></i></i><b>${(k / b.length * 100).toFixed(0)}%</b></div>`).join('')}</div>`; };
  draw(); if (!px()) addEventListener('bw:price', draw, {once: true});
}).catch(() => { el.innerHTML = '<p class="note">The last day’s blocks aren’t reachable right now.</p>'; });
})();
