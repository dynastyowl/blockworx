// Bitcoin price on any date: daily close, high and low from data/btc-daily.json, with a year-by-year table.
// Mounts into #pdApp. The chosen date lives in the address (?d=2017-12-17) so a lookup can be shared.
(function(){
const root = document.getElementById('pdApp'); if (!root) return;
const $ = s => root.querySelector(s), DAY = 864e5;
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = t => new Date(t).toISOString().slice(0, 10);
const nice = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toFixed(4));
const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1}) + '%';
root.innerHTML = '<p class="t2-note">Loading bitcoin\'s price history…</p>';
fetch('/data/btc-daily.json').then(r => r.json()).then(J => {
  const t0 = Date.parse(J.start + 'T00:00:00Z'), C = J.c, H = J.h, L = J.l, n = C.length, T = i => t0 + i * DAY;
  let q0 = null; try { q0 = new URLSearchParams(location.search).get('d'); } catch(e){}
  const start = /^\d{4}-\d{2}-\d{2}$/.test(q0 || '') ? q0 : '2020-01-01';
  root.innerHTML = `
<form class="t2-form" onsubmit="return false"><label><span>Date</span><input id="pdD" type="date" min="${J.start}" max="${J.end}" value="${start}"><small>Any day from ${nice(t0)} to ${nice(T(n - 1))}</small></label></form>
<div class="t2-quick" id="pdQuick">${[['First day of data', '2010-07-18'], ['Jan 1, 2013', '2013-01-01'], ['2017 peak', '2017-12-17'], ['COVID crash', '2020-03-12'], ['2021 peak', '2021-11-08'], ['ETFs launch', '2024-01-11'], ['Latest close', J.end]].map(([l, d]) => `<button type="button" data-d="${d}">${l}</button>`).join('')}</div>
<div class="t2-big" id="pdBig"></div>
<div class="kpis" id="pdK"></div>
<div id="pdShare"></div>
<div class="t2-wrap" style="margin-top:18px"><table class="t2-tbl" id="pdY"></table></div>
<p class="t2-note">Daily closes, highs and lows in US dollars (UTC days) from ${J.source.split(' daily')[0]}. A day's open is the previous day's close. Bitcoin traded on only a few small exchanges before 2013, so early prices are thin.</p>`;
  function run(){
    const v = $('#pdD').value; if (!v) return;
    const i = Math.max(0, Math.min(n - 1, Math.round((Date.parse(v + 'T00:00:00Z') - t0) / DAY))), now = C[n - 1];
    $('#pdBig').innerHTML = `<b>${usd(C[i])}</b><span>bitcoin's closing price on ${nice(T(i))}</span>`;
    const back = k => i - k >= 0 ? C[i - k] : null, ch = (a, b) => a && b ? pct((b / a - 1) * 100) : '–';
    $('#pdK').innerHTML = [['Day\'s high', usd(H[i])], ['Day\'s low', usd(L[i])], ['Change that day', ch(back(1), C[i])], ['Over the 30 days before', ch(back(30), C[i])], ['Over the year before', ch(back(365), C[i])],
      ['From then to the latest close', ch(C[i], now), now >= C[i] ? 'pos' : 'neg'], ['Sats per dollar that day', Math.round(1e8 / C[i]).toLocaleString('en-US')]]
      .map(([l, x, c]) => `<div><span>${l}</span><b class="${c || ''}">${x}</b></div>`).join('');
    try { const u = new URL(location.href); u.search = ''; u.searchParams.set('d', iso(T(i))); history.replaceState(null, '', u); } catch(e){}
  }
  // year by year: first and last close, high and low close, change
  const Y = {}; for (let i = 0; i < n; i++){ const y = new Date(T(i)).getUTCFullYear(); const r = Y[y] || (Y[y] = {o: C[i], hi: i, lo: i}); r.c = C[i]; r.ci = i; if (C[i] > C[r.hi]) r.hi = i; if (C[i] < C[r.lo]) r.lo = i; }
  $('#pdY').innerHTML = `<caption>Bitcoin's price by year</caption><thead><tr><th>Year</th><th>First close</th><th>Highest close</th><th>Lowest close</th><th>Last close</th><th>Change</th></tr></thead><tbody>` +
    Object.keys(Y).sort((a, b) => b - a).map(y => { const r = Y[y], g = (r.c / r.o - 1) * 100;
      return `<tr><td><b>${y}</b>${r.ci === n - 1 ? ' <small>so far</small>' : ''}</td><td>${usd(r.o)}</td><td>${usd(C[r.hi])}<br><small>${nice(T(r.hi)).replace(/, \d+$/, '')}</small></td><td>${usd(C[r.lo])}<br><small>${nice(T(r.lo)).replace(/, \d+$/, '')}</small></td><td>${usd(r.c)}</td><td class="${g >= 0 ? 'pos' : 'neg'}">${pct(g)}</td></tr>`; }).join('') + '</tbody>';
  root.addEventListener('input', run);
  $('#pdQuick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#pdD').value = b.dataset.d; run(); });
  if (window.BWShare) $('#pdShare').appendChild(BWShare.bar({label: 'Share this date', text: () => `Bitcoin closed at ${($('#pdBig b') || {}).textContent} on ${nice(Date.parse($('#pdD').value + 'T00:00:00Z'))}.`}));
  run();
}).catch(e => { root.innerHTML = '<p class="t2-err">Bitcoin\'s price history couldn\'t load. Please refresh in a minute.</p>'; console.error(e); });
})();
