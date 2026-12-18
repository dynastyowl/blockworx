// Sats / bitcoin / currency converter at the live price. Mounts into #cvApp.
// Price: the live Coinbase feed (js/live.js, 'bw:price'), falling back to today's close in data/today.json.
// Other currencies use the daily rates behind BWCcy (data/fx-latest.json).
(function(){
const root = document.getElementById('cvApp'); if (!root) return;
const $ = s => root.querySelector(s);
const SAT = 1e8;
let usd = null, live = false, last = 'sats', ccy = (window.BWCcy && BWCcy.wanted) || 'USD';
const CC = window.BWCcy ? BWCcy.LIST : {USD: '$'};
root.innerHTML = `
<p class="t2-live" id="cvPrice">Loading the bitcoin price…</p>
<form class="t2-form" onsubmit="return false">
  <label><span>Sats</span><input id="cvSats" inputmode="decimal" autocomplete="off" value="100000"><small>1 bitcoin = 100,000,000 sats</small></label>
  <label><span>Bitcoin (BTC)</span><input id="cvBtc" inputmode="decimal" autocomplete="off"><small>Up to 8 decimal places</small></label>
  <label><span>Money</span><span class="t2-fiat"><select id="cvCcy" aria-label="Currency">${Object.keys(CC).map(k => `<option${k === ccy ? ' selected' : ''}>${k}</option>`).join('')}</select><input id="cvFiat" inputmode="decimal" autocomplete="off" aria-label="Amount of money"></span><small id="cvRate"></small></label>
</form>
<div class="t2-quick" id="cvQuick" aria-label="Quick amounts"></div>
<div id="cvShare"></div>
<div class="t2-grid2"><div class="t2-wrap"><table class="t2-tbl" id="cvT1"></table></div><div class="t2-wrap"><table class="t2-tbl" id="cvT2"></table></div></div>
<p class="t2-note">Live price from Coinbase when your browser can reach it, otherwise the last daily close. Other currencies use the day's exchange rates. For information only.</p>`;
const num = s => { const v = parseFloat(String(s).replace(/[, _]/g, '')); return isFinite(v) && v >= 0 ? v : null; };
let fxr = {USD: 1};
const rate = () => ccy === 'USD' ? 1 : fxr[ccy] || null;
const price = () => usd == null || !rate() ? null : usd * rate();
const sym = () => (CC[ccy] || '') ;
const money = (v, d) => { const p = Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 1 ? 2 : Math.abs(v) >= 0.01 ? 4 : 6; return sym() + v.toLocaleString('en-US', {minimumFractionDigits: d == null ? Math.min(p, 2) : d, maximumFractionDigits: d == null ? p : d}); };
const satsS = v => Math.round(v).toLocaleString('en-US');
const btcS = v => (+v.toFixed(8)).toLocaleString('en-US', {maximumFractionDigits: 8});
function fill(from){
  const p = price(); if (from) last = from;
  let sats = null;
  if (last === 'sats') sats = num($('#cvSats').value);
  if (last === 'btc'){ const b = num($('#cvBtc').value); sats = b == null ? null : b * SAT; }
  if (last === 'fiat'){ const f = num($('#cvFiat').value); sats = f == null || !p ? null : f / p * SAT; }
  if (sats == null) return tables();
  if (last !== 'sats') $('#cvSats').value = sats >= 1 ? satsS(sats) : (+sats.toFixed(3)).toString();
  if (last !== 'btc') $('#cvBtc').value = btcS(sats / SAT);
  if (last !== 'fiat' && p) $('#cvFiat').value = (sats / SAT * p).toLocaleString('en-US', {maximumFractionDigits: sats / SAT * p >= 1 ? 2 : 6});
  try { const u = new URL(location.href); u.search = ''; u.searchParams.set('sats', Math.round(sats)); if (ccy !== 'USD') u.searchParams.set('ccy', ccy); history.replaceState(null, '', u); } catch(e){}
  tables();
}
function tables(){
  const p = price();
  $('#cvRate').textContent = p ? `1 BTC = ${money(p, 0)} · 1 sat = ${money(p / SAT, p / SAT >= 0.01 ? 4 : 6)}` : '';
  $('#cvPrice').innerHTML = p ? `<span class="t2-dot" style="background:${live ? '#3ddc84' : '#8a8a94'}"></span>Bitcoin <b>${money(p, 0)}</b> ${live ? 'live' : '(last daily close)'} · <b>${satsS(SAT / p)}</b> sats per ${ccy === 'USD' ? 'dollar' : '1 ' + ccy}` : 'Loading the bitcoin price…';
  if (!p) return;
  $('#cvT1').innerHTML = `<caption>Sats to ${ccy}</caption><thead><tr><th>Sats</th><th>Bitcoin</th><th>${ccy}</th></tr></thead><tbody>` +
    [1, 10, 100, 1000, 10000, 100000, 1000000, 10000000, 100000000].map(s => `<tr><td>${satsS(s)}</td><td>${btcS(s / SAT)}</td><td>${money(s / SAT * p)}</td></tr>`).join('') + '</tbody>';
  $('#cvT2').innerHTML = `<caption>${ccy} to sats</caption><thead><tr><th>${ccy}</th><th>Sats</th><th>Bitcoin</th></tr></thead><tbody>` +
    [1, 5, 10, 20, 50, 100, 500, 1000, 10000].map(f => `<tr><td>${money(f, 0)}</td><td>${satsS(f / p * SAT)}</td><td>${btcS(f / p)}</td></tr>`).join('') + '</tbody>';
}
$('#cvQuick').innerHTML = [['1,000 sats', 1e3], ['10,000 sats', 1e4], ['100,000 sats', 1e5], ['1 million sats', 1e6], ['0.01 BTC', 1e6], ['0.1 BTC', 1e7], ['1 BTC', 1e8]].map(([l, s]) => `<button type="button" data-s="${s}">${l}</button>`).join('');
$('#cvQuick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#cvSats').value = satsS(+b.dataset.s); fill('sats'); });
$('#cvSats').addEventListener('input', () => fill('sats'));
$('#cvBtc').addEventListener('input', () => fill('btc'));
$('#cvFiat').addEventListener('input', () => fill('fiat'));
$('#cvCcy').addEventListener('change', e => { ccy = e.target.value; fill(last === 'fiat' ? 'sats' : last); });
if (window.BWShare) $('#cvShare').appendChild(BWShare.bar({label: 'Share this conversion', text: () => `${$('#cvSats').value} sats = ${sym()}${$('#cvFiat').value} ${ccy} right now.`}));
try { const q = new URLSearchParams(location.search); if (q.get('sats') && num(q.get('sats')) != null) $('#cvSats').value = satsS(num(q.get('sats'))); if (q.get('ccy') && CC[q.get('ccy')]) { ccy = q.get('ccy'); $('#cvCcy').value = ccy; } } catch(e){}
fetch('/data/fx-latest.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : null).then(j => { if (j && j.r) fxr = Object.assign({USD: 1}, j.r); fill(); }).catch(() => {});
const setUsd = (v, isLive) => { if (!v) return; usd = v; live = isLive; fill(); };
if (window.BWLive && BWLive.price) setUsd(BWLive.price, true);
window.addEventListener('bw:price', e => setUsd(e.detail, true));
(window.BWToday || Promise.resolve(null)).then(t => { if (t && t.price && usd == null) setUsd(t.price, false); });
fill();
})();
