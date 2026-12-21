// Exit plan tester: sells part of a stack when the Cycle Gauge first reaches each chosen level, in every cycle since 2011.
// Data: data/regime.json (daily close c and Cycle Gauge g).
(function(){
const $ = id => document.getElementById(id); if (!$('exForm')) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAY = 864e5, KEY = 'bw-exit-plan';
const usd = v => v == null || !isFinite(v) ? '—' : '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const btc = v => v.toFixed(v >= 10 ? 2 : 3) + ' BTC';
const tword = g => g < 15 ? 'very cold' : g < 35 ? 'cold' : g < 65 ? 'neutral' : g < 85 ? 'warm' : 'hot';
const DEF = [{g: 70, p: 10}, {g: 80, p: 15}, {g: 90, p: 25}];
let lv, stack;
try { const s = JSON.parse(localStorage.getItem(KEY)); lv = Array.isArray(s.lv) && s.lv.length ? s.lv : DEF.map(x => ({...x})); stack = +s.stack || 1; } catch(e){ lv = DEF.map(x => ({...x})); stack = 1; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({lv, stack})); } catch(e){} };

fetch('/data/regime.json?d=' + new Date().toISOString().slice(0, 13)).then(r => r.json()).then(R => {
  const t0 = Date.parse(R.start + 'T00:00:00Z'), C = R.c, G = R.g, N = C.length, L = N - 1, T = C.map((_, i) => t0 + i * DAY);
  const iso = i => new Date(T[i]).toISOString().slice(0, 10);
  const nice = i => { const d = new Date(T[i]); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  const idx = d => Math.max(0, Math.min(L, Math.round((Date.parse(d + 'T00:00:00Z') - t0) / DAY)));
  const CYC = [['2013 cycle', '2011-11-18', '2015-01-14'], ['2017 cycle', '2015-01-14', '2018-12-15'], ['2021 cycle', '2018-12-15', '2022-11-21'], ['Current cycle', '2022-11-21', iso(L)]];
  let gNow = null; for (let i = L; i >= 0 && gNow == null; i--) gNow = G[i];
  let chart;

  function rows(){
    $('exLevels').innerHTML = lv.map((l, k) => `<div class="ex-lv"><input type="number" min="1" max="100" value="${l.g}" data-k="${k}" data-f="g" aria-label="Gauge level for step ${k + 1}"><input type="number" min="0" max="100" value="${l.p}" data-k="${k}" data-f="p" aria-label="Percent of the stack to sell at step ${k + 1}"><button type="button" data-x="${k}" aria-label="Remove step ${k + 1}">✕</button></div>`).join('');
    $('exAdd').disabled = lv.length >= 6;
  }
  function run(){
    const steps = lv.filter(l => l.g > 0 && l.p > 0).slice().sort((a, b) => a.g - b.g);
    const events = [], res = [];
    for (const [name, a, b] of CYC){
      const i0 = idx(a), i1 = idx(b), open = b === iso(L); let left = stack, cash = 0, sold = 0; const fired = new Set(), sells = [];
      let top = i0; for (let i = i0; i <= i1; i++) if (C[i] > C[top]) top = i;
      for (let i = i0; i <= i1; i++){ const g = G[i]; if (g == null) continue;
        steps.forEach((l, k) => { if (fired.has(k) || g < l.g) return; fired.add(k); const q = Math.min(left, stack * l.p / 100); if (q <= 0) return;
          left -= q; sold += q; cash += q * C[i]; sells.push({i, g, q}); events.push({x: T[i], y: C[i], color: '#ffffff'}); }); }
      let low = top; for (let i = top; i <= i1; i++) if (C[i] < C[low]) low = i;
      res.push({name, sells, sold, cash, avg: sold ? cash / sold : null, top, low, back: sold ? cash / C[low] : 0, open});
    }
    const tSold = res.reduce((s, r) => s + r.sold, 0), tCash = res.reduce((s, r) => s + r.cash, 0), closed = res.filter(r => r.sold && !r.open);
    const capt = closed.length ? closed.reduce((s, r) => s + r.avg / C[r.top], 0) / closed.length : null;
    const mult = closed.length ? closed.reduce((s, r) => s + r.back / r.sold, 0) / closed.length : null;
    $('exKpis').innerHTML = [
      ['Sold across 4 cycles', btc(tSold), `${Math.round(tSold / stack / 4 * 100)}% of each stack on average`],
      ['Cash raised', usd(tCash), 'Before tax and fees'],
      ['Average sale vs cycle top', capt == null ? '—' : Math.round(capt * 100) + '%', 'Finished cycles, against the exact top'],
      ['Buy-back multiple', mult == null ? '—' : mult.toFixed(1) + '×', 'Coins the cash rebuys at the low, per coin sold'],
    ].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    $('exTable').innerHTML = '<thead><tr><th>Cycle</th><th>Sells (date · gauge · BTC · price)</th><th class="r">Average sale</th><th class="r">Cycle top</th><th class="r">Low after the top</th><th class="r">Buy-back</th></tr></thead><tbody>' +
      res.map(r => `<tr><td><b>${r.name}</b></td><td>${r.sells.length ? r.sells.map(s => `${nice(s.i)} · ${Math.round(s.g)} · ${s.q.toFixed(3)} · ${usd(C[s.i])}`).join('<br>') : 'No step reached'}</td>` +
        `<td class="r">${r.avg ? usd(r.avg) + `<br><small class="hot">${Math.round(r.avg / C[r.top] * 100)}% of the top</small>` : '—'}</td><td class="r">${usd(C[r.top])}<br><small>${nice(r.top)}</small></td>` +
        `<td class="r">${usd(C[r.low])}<br><small>${nice(r.low)}${r.open ? ', so far' : ''}</small></td>` +
        `<td class="r">${r.sold ? `<b class="${r.back >= r.sold ? 'good' : 'bad'}">${(r.back / r.sold).toFixed(1)}×</b><br><small>${r.sold.toFixed(3)} sold, ${r.back.toFixed(3)} back</small>` : '—'}</td></tr>`).join('') + '</tbody>';
    const nx = steps.find(l => l.g > gNow), kept = Math.max(0, 1 - steps.reduce((s, l) => s + l.p, 0) / 100);
    $('exNow').innerHTML = `<p>The Cycle Gauge reads <b>${Math.round(gNow)}</b> (${tword(gNow)}). ${nx ? `No sales due. Your next step is at <b>${nx.g}</b>, ${Math.round(nx.g - gNow)} points away.` : steps.length ? 'Every step in your plan has been reached.' : 'Add a step to build a plan.'}</p>` +
      `<table class="ex-now"><tbody>${steps.map(l => `<tr><td>At ${l.g}</td><td>sell ${btc(stack * l.p / 100)}</td></tr>`).join('')}<tr><td>Never sold</td><td>${btc(stack * kept)}</td></tr></tbody></table>`;
    if (!chart){
      chart = BWChart.create($('exChart'), {X: T, xMin: Date.UTC(2011, 10, 1), left: {log: true, label: 'Price (USD)', fmt: {money: true}}, colorbar: true,
        series: [{type: 'dots', name: 'BTC price, colored by the Cycle Gauge', y: C, colorBy: G, fmt: {money: true}}, {type: 'events', name: 'Your sales', color: '#fff', events}],
        vmarks: CYC.slice(1).map(c => ({x: T[idx(c[1])]}))});
      new ResizeObserver(() => chart.draw()).observe($('exChart'));
    } else { chart.state.spec.series[1].events = events; chart.draw(); }
    save();
  }
  $('exStack').value = stack;
  $('exLevels').addEventListener('input', e => { const t = e.target; if (t.dataset.k == null) return; lv[+t.dataset.k][t.dataset.f] = Math.max(0, Math.min(100, +t.value || 0)); run(); });
  $('exLevels').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; lv.splice(+b.dataset.x, 1); rows(); run(); });
  $('exAdd').addEventListener('click', () => { lv.push({g: Math.min(99, (lv.length ? Math.max(...lv.map(l => l.g)) : 60) + 5), p: 10}); rows(); run(); });
  $('exReset').addEventListener('click', () => { lv = DEF.map(x => ({...x})); stack = 1; $('exStack').value = 1; rows(); run(); });
  $('exStack').addEventListener('input', () => { stack = Math.max(0.0001, +$('exStack').value || 1); run(); });
  rows(); run();
}).catch(e => { console.error(e); $('exNow').innerHTML = '<p>The price history is unavailable right now.</p>'; });
})();
