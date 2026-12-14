// Live fee estimator from mempool.space. Mounts into #feeApp.
(function(){
const root = document.getElementById('feeApp'); if (!root) return;
const $ = s => root.querySelector(s);
const API = 'https://mempool.space/api';
const SIZES = {taproot: ['Taproot (bc1p)', 111], segwit: ['Native SegWit (bc1q)', 141], nested: ['Nested SegWit (3…)', 167], legacy: ['Legacy (1…)', 226]};
let S = {type: 'segwit', ins: 1, outs: 2}, F = null, price = null;
root.innerHTML = `
<div class="feecards" id="cards"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>
<form class="calc2" onsubmit="return false">
  <label><span>Wallet address type</span><select data-k="type">${Object.entries(SIZES).map(([k, v]) => `<option value="${k}"${k === S.type ? ' selected' : ''}>${v[0]}</option>`).join('')}</select><small>Check the start of your receiving address.</small></label>
  <label><span>Inputs (coins spent)</span><input type="number" data-k="ins" min="1" max="50" value="${S.ins}"><small>More if you're combining many small deposits.</small></label>
  <label><span>Outputs</span><input type="number" data-k="outs" min="1" max="20" value="${S.outs}"><small>Usually 2: the payment plus your change.</small></label>
</form>
<p class="feesize" id="size"></p>
<div class="chartbox"><div class="mixh"><span><b>Cheapest times to send</b> · median fee by hour, past week, your time zone</span><b id="best"></b></div><div id="hours"></div></div>
<div class="feemeta" id="meta"></div>
<p class="src">Live data from <a href="https://mempool.space" rel="noopener">mempool.space</a>, refreshed every 60 seconds. Estimates only: your wallet sets the final fee.</p>`;
function vbytes(){ // approximate per-input / per-output sizes
  const IN = {taproot: 57.5, segwit: 68, nested: 91, legacy: 148}, OUT = {taproot: 43, segwit: 31, nested: 32, legacy: 34};
  return Math.round(10.5 + IN[S.type] * Math.max(1, +S.ins || 1) + OUT[S.type] * Math.max(1, +S.outs || 1));
}
const money = v => v < 0.01 ? '<$0.01' : '$' + v.toFixed(v < 10 ? 2 : 0);
function draw(){
  if (!F) return;
  const vb = vbytes();
  $('#size').innerHTML = `Estimated size: <b>${vb} vB</b>. Fee = fee rate × size.`;
  const tiers = [['Next block', F.fastestFee, '~10 minutes'], ['Within 30 min', F.halfHourFee, '~3 blocks'], ['Within 1 hour', F.hourFee, '~6 blocks'], ['No rush', F.economyFee, 'Hours to a day']];
  $('#cards').innerHTML = tiers.map(([t, r, s], i) => { const sats = Math.round(r * vb); return `<div class="${i ? '' : 'top'}"><span>${t}</span><b>${price ? money(sats / 1e8 * price) : sats.toLocaleString() + ' sats'}</b><small>${r} sat/vB · ${sats.toLocaleString()} sats</small><em>${s}</em></div>`; }).join('');
}
async function j(u){ const r = await fetch(API + u); if (!r.ok) throw r.status; return r.json(); }
async function live(){
  try {
    const [f, p, m] = await Promise.all([j('/v1/fees/recommended'), j('/v1/prices').catch(() => null), j('/mempool').catch(() => null)]);
    F = f; if (p && p.USD) price = p.USD; draw();
    if (m) $('#meta').innerHTML = `<div><b>${m.count.toLocaleString()}</b><span>transactions waiting</span></div><div><b>${(m.vsize / 1e6).toFixed(1)} MvB</b><span>in the mempool (≈${Math.ceil(m.vsize / 1e6)} blocks)</span></div><div><b>${price ? '$' + Math.round(price).toLocaleString() : '—'}</b><span>bitcoin price</span></div>`;
  } catch(e){ $('#cards').innerHTML = '<p class="src">Live fees are unavailable right now. Try again in a minute, or check mempool.space directly.</p>'; }
}
async function hours(){
  try {
    const rows = await j('/v1/mining/blocks/fee-rates/1w'), by = Array.from({length: 24}, () => []);
    rows.forEach(r => by[new Date(r.timestamp * 1000).getHours()].push(r.avgFee_50));
    const med = by.map(a => { if (!a.length) return null; a.sort((x, y) => x - y); return a[a.length >> 1]; });
    const ok = med.filter(v => v != null), mx = Math.max(...ok), mn = Math.min(...ok), best = med.indexOf(mn);
    const h12 = h => ((h + 11) % 12 + 1) + (h < 12 ? 'a' : 'p');
    $('#best').textContent = `Cheapest around ${h12(best)}–${h12((best + 2) % 24)}`;
    $('#hours').innerHTML = `<div class="hbars">${med.map((v, h) => `<div title="${h12(h)}: ${v == null ? 'no data' : v.toFixed(1) + ' sat/vB'}"><i style="height:${v == null ? 0 : Math.max(4, v / mx * 100)}%" class="${v === mn ? 'lo' : ''}"></i><span>${h % 3 ? '' : h12(h)}</span></div>`).join('')}</div>`;
  } catch(e){ $('#hours').innerHTML = '<p class="src">Hourly history is unavailable right now.</p>'; }
}
root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.value; draw(); });
live(); hours(); setInterval(() => { if (!document.hidden) live(); }, 60000);
})();
