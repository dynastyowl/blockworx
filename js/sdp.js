// Savings Deposit Program vs. bitcoin. Mounts into #sdpApp.
(function(){
const root = document.getElementById('sdpApp'); if (!root) return;
const $ = s => root.querySelector(s);
const usd = (v, c) => '$' + (+v).toLocaleString('en-US', {minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0});
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addM = (k, n) => { const d = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const lab = k => MON[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
const KEY = 'bw-sdp';
let S = {start: '2019-03', months: 9, monthly: 1000, lump: 0, tax: 12};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
let B = null, last = null;
root.innerHTML = `
<form class="calc2" onsubmit="return false">
  <label><span>Deployment starts</span><input type="month" data-k="start" min="2011-01" value="${S.start}"></label>
  <label><span>Months deployed</span><input type="number" data-k="months" min="1" max="24" step="1" value="${S.months}"><small>Must be 30+ consecutive days in a qualifying area.</small></label>
  <label><span>Monthly deposit</span><div class="money"><b>$</b><input type="number" data-k="monthly" min="0" step="50" value="${S.monthly}"></div><small>Can't exceed your monthly net pay and allowances.</small></label>
  <label><span>One-time deposit at the start</span><div class="money"><b>$</b><input type="number" data-k="lump" min="0" step="100" value="${S.lump}"></div></label>
  <label><span>Federal tax bracket</span><select data-k="tax">${[0, 10, 12, 22, 24, 32].map(t => `<option value="${t}"${+S.tax === t ? ' selected' : ''}>${t}%</option>`).join('')}</select><small>SDP interest is taxable.</small></label>
</form>
<div class="res3 two" id="res"></div>
<div class="steps" id="steps"></div>
<p class="src" id="note"></p>`;
fetch('data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(b => {
  const t0 = Date.parse(b.start + 'T00:00:00Z'), acc = {};
  b.c.forEach((v, i) => { const k = new Date(t0 + i * 864e5).toISOString().slice(0, 7); (acc[k] = acc[k] || [0, 0])[0] += v; acc[k][1]++; });
  B = {}; Object.keys(acc).forEach(k => B[k] = acc[k][0] / acc[k][1]); last = b.c[b.c.length - 1];
  calc();
}).catch(() => { B = {}; calc(); });
function calc(){
  const n = Math.max(1, Math.min(24, +S.months || 1)), dep = Math.max(0, +S.monthly || 0), lump = Math.max(0, +S.lump || 0);
  // Deposits: lump at start + monthly each month deployed; only the first $10,000 earns interest.
  const flows = []; for (let i = 0; i < n; i++) flows.push([addM(S.start, i), dep + (i ? 0 : lump)]);
  const put = flows.reduce((a, f) => a + f[1], 0);
  // Interest: 10% a year, compounded quarterly, until 90 days (3 months) after leaving. Approximated monthly within quarters.
  const end = addM(S.start, n + 3); let bal = 0, interestBase = 0, interest = 0, accrued = 0;
  for (let k = S.start, m = 0; k < end; k = addM(k, 1), m++){
    const f = flows.find(x => x[0] === k); if (f){ bal += f[1]; }
    const earning = Math.min(bal + interest, 10000 + interest);
    accrued += earning * 0.10 / 12;
    if ((m + 1) % 3 === 0){ interest += accrued; accrued = 0; }
  }
  interest += accrued;
  const sdpEnd = put + interest, taxOn = interest * (+S.tax || 0) / 100;
  let html = `<div class="a"><span>Savings Deposit Program</span><b>${usd(sdpEnd)}</b><small>Paid out around ${lab(end)}</small><div class="kv"><span>You deposited</span><b>${usd(put)}</b><span>Interest earned</span><b class="pos">+${usd(interest)}</b><span>Tax on interest (est.)</span><b class="neg">−${usd(taxOn)}</b><span>After tax</span><b>${usd(sdpEnd - taxOn)}</b></div></div>`;
  if (B && B[S.start] && flows.every(f => B[f[0]])){
    const sats = flows.reduce((a, f) => a + f[1] / B[f[0]], 0);
    const atEnd = B[end] ? sats * B[end] : null, now = sats * last;
    html += `<div class="z"><span>Same deposits in bitcoin</span><b>${atEnd != null ? usd(atEnd) : usd(now)}</b><small>${atEnd != null ? 'Value on the same payout date, ' + lab(end) : 'Value today'}</small><div class="kv"><span>You bought</span><b>${Math.round(sats * 1e8).toLocaleString()} sats</b><span>Gain or loss at payout</span><b class="${atEnd == null || atEnd >= put ? 'pos' : 'neg'}">${atEnd != null ? (atEnd >= put ? '+' : '−') + usd(Math.abs(atEnd - put)) : 'n/a'}</b><span>Worth today</span><b>${usd(now)}</b><span>If you held instead</span><b class="${now >= sdpEnd ? 'pos' : 'neg'}">${now >= sdpEnd ? '+' : '−'}${usd(Math.abs(now - sdpEnd))} vs. SDP</b></div></div>`;
  } else html += `<div class="z"><span>Same deposits in bitcoin</span><b>—</b><small>Pick a deployment that has already happened (2011 or later) to compare with real bitcoin prices.</small></div>`;
  $('#res').innerHTML = html;
  $('#steps').innerHTML = `<div><b>10%</b><span>Guaranteed yearly rate, compounded quarterly</span></div><div><b>$10,000</b><span>Most that earns interest per deployment</span></div><div><b>90 days</b><span>Interest keeps running after you leave the area</span></div><div><b>$0</b><span>Chance of losing principal</span></div>`;
  $('#note').innerHTML = `Simplified estimate: monthly deposits made at the start of each month, interest accrued monthly and credited quarterly. Bitcoin uses that month's average price. Real SDP statements from DFAS will differ slightly. Past bitcoin returns don't predict future ones: the same deposits made at a different time can show a large loss.`;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
}
root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.value; calc(); });
})();
