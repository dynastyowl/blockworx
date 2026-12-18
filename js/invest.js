// "If you had invested $X in bitcoin on DATE": lump sum on real daily closes (data/btc-daily.json), plus the same money
// spread into monthly buys over the same stretch for comparison. Mounts into #ivApp. Inputs live in the address so a
// result can be shared: ?amt=1000&d=2017-12-17&end=2026-12-17
(function(){
const root = document.getElementById('ivApp'); if (!root) return;
const $ = s => root.querySelector(s), DAY = 864e5;
const iso = t => new Date(t).toISOString().slice(0, 10);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const usd = v => '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}));
const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1}) + '%';
root.innerHTML = `<p class="t2-note" style="margin:0 0 12px">Loading bitcoin's price history…</p>`;
fetch('/data/btc-daily.json').then(r => r.json()).then(J => {
  const t0 = Date.parse(J.start + 'T00:00:00Z'), C = J.c, n = C.length, T = C.map((_, i) => t0 + i * DAY);
  const idx = s => Math.max(0, Math.min(n - 1, Math.round((Date.parse(s + 'T00:00:00Z') - t0) / DAY)));
  let q = null; try { q = new URLSearchParams(location.search); } catch(e){}
  const qd = k => q && /^\d{4}-\d{2}-\d{2}$/.test(q.get(k) || '') ? q.get(k) : null;
  const S = {amt: q && +q.get('amt') > 0 ? +q.get('amt') : 1000, d: qd('d') || iso(T[n - 1] - 5 * 365 * DAY), end: qd('end') || iso(T[n - 1])};
  root.innerHTML = `
<form class="t2-form" onsubmit="return false">
  <label><span>Amount invested (USD)</span><input id="ivAmt" type="number" min="1" step="any" inputmode="decimal" value="${S.amt}"></label>
  <label><span>Bought on</span><input id="ivD" type="date" min="${J.start}" max="${J.end}" value="${S.d}"><small>Any day since ${nice(T[0])}</small></label>
  <label><span>Valued on</span><input id="ivEnd" type="date" min="${J.start}" max="${J.end}" value="${S.end}"><small>Defaults to the latest close</small></label>
</form>
<div class="t2-quick" id="ivQuick" aria-label="Famous dates">${[['10 years ago', 10], ['5 years ago', 5], ['3 years ago', 3], ['1 year ago', 1]].map(([l, y]) => `<button type="button" data-y="${y}">${l}</button>`).join('')}<button type="button" data-d="2017-12-17">2017 peak</button><button type="button" data-d="2018-12-15">2018 low</button><button type="button" data-d="2020-03-12">COVID crash</button><button type="button" data-d="2021-11-08">2021 peak</button><button type="button" data-d="2022-11-21">FTX low</button></div>
<div class="t2-big" id="ivBig"></div>
<div class="kpis" id="ivK"></div>
<div id="ivShare"></div>
<div class="kpis" id="ivDca"></div>
<div class="t2-chart"><div class="cbox" id="ivChart"></div></div>
<p class="t2-note">Real daily closing prices (UTC) from ${J.source.split(' daily')[0]}. Fees, spreads and taxes are left out, and a buy is assumed at that day's close. Historical results, not a forecast.</p>`;
  function run(){
    S.amt = Math.max(0, +$('#ivAmt').value || 0); S.d = $('#ivD').value || S.d; S.end = $('#ivEnd').value || S.end;
    let a = idx(S.d), b = idx(S.end); if (b < a) [a, b] = [b, a];
    const btc = S.amt / C[a], val = btc * C[b], g = (val / S.amt - 1) * 100, yrs = (b - a) / 365.25;
    let peak = 0, pk = a, dd = 0, ddAt = a, top = 0, topAt = a;
    for (let i = a; i <= b; i++){ const v = btc * C[i]; if (v > peak){ peak = v; pk = i; } const x = 1 - v / peak; if (x > dd){ dd = x; ddAt = i; } if (v > top){ top = v; topAt = i; } }
    $('#ivBig').innerHTML = `<b class="${val >= S.amt ? '' : 'neg'}">${usd(val)}</b><span>${usd(S.amt)} of bitcoin bought ${nice(T[a])} was worth this on ${nice(T[b])}</span>`;
    $('#ivK').innerHTML = [['Bitcoin bought', (+btc.toFixed(8)).toLocaleString('en-US', {maximumFractionDigits: 8}) + ' BTC'], ['Price paid', usd(C[a])], ['Gain or loss', pct(g), g >= 0 ? 'pos' : 'neg'], ['Multiple', (val / S.amt).toLocaleString('en-US', {maximumFractionDigits: val / S.amt >= 10 ? 1 : 2}) + '×'],
      ...(yrs >= 1 ? [['Yearly return (CAGR)', pct((Math.pow(val / S.amt, 1 / yrs) - 1) * 100), val >= S.amt ? 'pos' : 'neg']] : []),
      ['Worth the most', `${usd(top)} on ${nice(T[topAt])}`], ['Deepest fall along the way', '−' + (dd * 100).toFixed(1) + '%', dd > 0 ? 'neg' : '']]
      .map(([l, v, c]) => `<div><span>${l}</span><b class="${c || ''}">${v}</b></div>`).join('');
    // the same money, spread into equal monthly buys over the same stretch
    const months = Math.max(1, Math.floor((b - a) / 30.44) + 1), per = S.amt / months; let dB = 0, k = 0; const dcaV = new Array(n).fill(null), lump = new Array(n).fill(null);
    for (let i = a; i <= b; i++){ while (k < months && a + Math.round(k * 30.44) <= i){ dB += per / C[a + Math.round(k * 30.44)]; k++; } dcaV[i] = dB * C[i] + (months - k) * per; lump[i] = btc * C[i]; }
    const dv = dcaV[b];
    $('#ivDca').innerHTML = months > 1 ? `<div><span>Same ${usd(S.amt)} spread over ${months} monthly buys</span><b class="${dv >= S.amt ? 'pos' : 'neg'}">${usd(dv)}</b></div><div><span>Better choice for this stretch</span><b>${val >= dv ? 'All at once' : 'Spreading it out'} by ${usd(Math.abs(val - dv))}</b></div>` : '';
    try { const u = new URL(location.href); u.search = ''; u.searchParams.set('amt', S.amt); u.searchParams.set('d', iso(T[a])); if (b !== n - 1) u.searchParams.set('end', iso(T[b])); history.replaceState(null, '', u); } catch(e){}
    if (window.BWChart){
      $('#ivChart').innerHTML = '';
      const ch = BWChart.create($('#ivChart'), {X: T, xMin: T[a], left: {label: 'US dollars', fmt: {money: true}, log: b - a > 900},
        series: [{type: 'line', name: 'Bought all at once', y: lump, color: '#f7931a', width: 2, fmt: {money: true}}, ...(months > 1 ? [{type: 'line', name: 'Monthly buys', y: dcaV, color: '#4da3ff', width: 1.6, fmt: {money: true}}] : [])],
        refs: [{v: S.amt, label: 'Amount invested'}]});
      if (ch && ch.setRange) ch.setRange(T[a], T[b]);
    }
  }
  root.addEventListener('input', run);
  $('#ivQuick').addEventListener('click', e => { const bt = e.target.closest('button'); if (!bt) return; $('#ivD').value = bt.dataset.d || iso(T[n - 1] - (+bt.dataset.y) * 365.25 * DAY); $('#ivEnd').value = iso(T[n - 1]); run(); });
  if (window.BWShare) $('#ivShare').appendChild(BWShare.bar({text: () => `${usd(S.amt)} of bitcoin bought on ${nice(T[idx(S.d)])} would be worth ${($('#ivBig b') || {}).textContent} on ${nice(T[idx(S.end)])}.`}));
  run();
}).catch(e => { root.innerHTML = '<p class="t2-err">Bitcoin\'s price history couldn\'t load. Please refresh in a minute.</p>'; console.error(e); });
})();
