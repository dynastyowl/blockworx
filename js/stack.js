// Stack tracker: the visitor's own buys, kept in localStorage only.
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'bw-stack', DAY = 864e5;
  const n0 = v => Math.round(v).toLocaleString('en-US');
  const usd = v => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0});
  const btc = v => v.toLocaleString('en-US', {maximumFractionDigits: 8});
  const today = new Date().toISOString().slice(0, 10);
  let D = null, G = null, MV = null, chart = null, rp = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch(e){ return []; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch(e){ alert('This browser won’t let the page save data (private mode?). Your entries will be lost when you leave.'); return false; } };
  let E = read();
  const idx = d => Math.round((Date.parse(d + 'T00:00:00Z') - D.T[0]) / DAY);
  const close = d => { const i = Math.min(idx(d), D.n - 1); return i >= 0 ? D.c[i] : null; };
  const gauge = d => { if (!G) return null; const i = Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(G.start + 'T00:00:00Z')) / DAY); return i >= 0 && i < G.gauge.length ? G.gauge[i] : null; };
  const zone = g => g == null ? null : g < 30 ? 'cold' : g > 70 ? 'hot' : 'mid';

  function totals(list){
    let held = 0, cost = 0, invested = 0, realized = 0;
    [...list].sort((a, b) => a.d.localeCompare(b.d)).forEach(e => {
      if (e.t === 'buy'){ held += e.b; cost += e.u; invested += e.u; }
      else { const avg = held ? cost / held : 0, q = Math.min(e.b, held); held -= q; cost -= avg * q; realized += e.u - avg * q; }
    });
    return {held, cost, invested, realized, basis: held ? cost / held : 0};
  }
  function render(){
    E.sort((a, b) => a.d.localeCompare(b.d));
    const price = D.c[D.n - 1], T = totals(E), value = T.held * price, pnl = value - T.cost;
    const rpz = MV ? price / MV : null;
    $('skKpis').innerHTML = E.length ? [
      ['Bitcoin held', btc(T.held), `${n0(T.held * 1e8)} sats`],
      ['Value now', usd(value), `at ${usd(price)}`],
      ['Your cost basis', usd(T.basis), `${usd(T.cost)} in what you still hold`],
      ['Profit if sold now', usd(pnl), T.cost ? `${pnl >= 0 ? '+' : '−'}${Math.abs(pnl / T.cost * 100).toFixed(1)}%${T.realized ? ` · ${usd(T.realized)} already taken` : ''}` : ''],
      rpz ? ['Market’s cost basis', usd(rpz), T.basis ? (T.basis < rpz ? `yours is ${((1 - T.basis / rpz) * 100).toFixed(0)}% lower` : `yours is ${((T.basis / rpz - 1) * 100).toFixed(0)}% higher`) : 'realized price'] : null,
    ].filter(Boolean).map(([k, v, s]) => `<div><span>${k}</span><b>${v}</b><small>${s}</small></div>`).join('') : '<p class="note">Add your first buy above, or try the sample buys below.</p>';
    // buys by cycle zone
    const Z = {cold: [0, 0, 0], mid: [0, 0, 0], hot: [0, 0, 0]};
    E.filter(e => e.t === 'buy').forEach(e => { const z = zone(gauge(e.d)); if (z){ Z[z][0] += e.u; Z[z][1] += e.b; Z[z][2]++; } });
    const anyZ = Object.values(Z).some(z => z[2]);
    $('skZones').innerHTML = anyZ ? `<h2 class="sk-h">How your buys timed the cycle</h2><div class="sk-zg">${[['cold', 'Cold (gauge under 30)', 'Historically the cheapest part of the cycle'], ['mid', 'Middle (30 to 70)', ''], ['hot', 'Hot (over 70)', 'Historically near tops']].map(([k, l, s]) => `<div class="sk-z ${k}"><span>${l}</span><b>${Z[k][2]} buy${Z[k][2] === 1 ? '' : 's'}</b><small>${Z[k][2] ? `${usd(Z[k][0])} for ${btc(+Z[k][1].toFixed(8))} BTC, average ${usd(Z[k][0] / Z[k][1])}` : s}</small></div>`).join('')}</div>` : '';
    $('skTbl').querySelector('tbody').innerHTML = E.map((e, k) => { const g = gauge(e.d); return `<tr><td>${e.d}</td><td>${e.t === 'buy' ? 'Buy' : 'Sell'}</td><td class="r">${usd(e.u)}</td><td class="r">${btc(e.b)}</td><td class="r">${usd(e.u / e.b)}</td><td class="r">${g == null ? '–' : `<span class="sk-g ${zone(g)}">${Math.round(g)}</span>`}</td><td class="r"><button type="button" class="sk-del" data-k="${k}" aria-label="Delete this entry">✕</button></td></tr>`; }).join('');
    drawChart();
    $('skShare').hidden = !E.some(e => e.t === 'buy');
    if (!$('skCard').hidden) card();
  }
  // ---- shareable summary card, drawn on this device only ----
  function card(){
    const c = $('skCard'), g = c.getContext('2d'), W = 1200, H = 630, show = $('skShowAmt').checked;
    const price = D.c[D.n - 1], T = totals(E), value = T.held * price, pnl = value - T.cost, rpz = MV ? price / MV : null;
    const buys = E.filter(e => e.t === 'buy'), first = buys[0] && buys[0].d, cold = buys.filter(e => zone(gauge(e.d)) === 'cold').reduce((s, e) => s + e.u, 0), all = buys.reduce((s, e) => s + e.u, 0);
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], md = d => `${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
    const F = (w, s) => `${w} ${s}px Archivo, Inter, system-ui, sans-serif`;
    g.fillStyle = '#0e0e10'; g.fillRect(0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, 'rgba(247,147,26,.16)'); grd.addColorStop(.6, 'rgba(247,147,26,0)'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f7931a'; g.fillRect(0, 0, W, 8);
    g.fillStyle = '#a3a3ad'; g.font = F('600', 26); g.fillText('My bitcoin stack', 64, 92);
    const pct = T.cost ? pnl / T.cost * 100 : 0;
    g.fillStyle = pct >= 0 ? '#3ddc84' : '#ff7b7b'; g.font = F('800', 124); g.fillText(`${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(0)}%`, 58, 222);
    g.fillStyle = '#a3a3ad'; g.font = F('500', 26); g.fillText('return on what I still hold', 64, 266);
    const rows = [
      ['My average cost', `${usd(T.basis)} per bitcoin`],
      rpz ? ['The market’s average cost', `${usd(rpz)} · mine is ${T.basis < rpz ? ((1 - T.basis / rpz) * 100).toFixed(0) + '% lower' : ((T.basis / rpz - 1) * 100).toFixed(0) + '% higher'}`] : null,
      first ? ['Stacking since', `${md(first)} · ${buys.length} buy${buys.length === 1 ? '' : 's'}`] : null,
      all && G ? ['Bought when the Cycle Gauge was cold', `${(cold / all * 100).toFixed(0)}% of my dollars`] : null,
      show ? ['Holding', `${btc(+T.held.toFixed(8))} BTC · ${usd(value)}`] : null,
    ].filter(Boolean);
    rows.forEach(([k, v], i) => { const y = 322 + i * 48; g.fillStyle = '#8a8a94'; g.font = F('500', 22); g.fillText(k, 64, y); g.fillStyle = '#f1f1f3'; g.font = F('700', 28); g.fillText(v, 520, y); });
    g.fillStyle = '#2a2a30'; g.fillRect(64, H - 84, W - 128, 1);
    g.fillStyle = '#a3a3ad'; g.font = F('500', 22); g.fillText('Track yours privately at keysandbones.com/stack', 64, H - 40);
    const logo = new Image(); logo.onload = () => { const w = 200, h = w * logo.height / logo.width; g.drawImage(logo, W - 64 - w, 46, w, h); }; logo.src = '/assets/wordmark.webp';
    c.hidden = false; $('skDl').hidden = false;
    $('skSend').hidden = !(navigator.canShare && window.File);
  }
  $('skMake').onclick = () => { if (D) card(); };
  $('skShowAmt').onchange = () => { if (!$('skCard').hidden) card(); };
  const blob = () => new Promise(r => $('skCard').toBlob(r, 'image/png'));
  $('skDl').onclick = () => blob().then(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-bitcoin-stack.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); });
  $('skSend').onclick = () => blob().then(b => { const f = new File([b], 'my-bitcoin-stack.png', {type: 'image/png'}); if (navigator.canShare && navigator.canShare({files: [f]})) navigator.share({files: [f], title: 'My bitcoin stack', text: 'Tracked privately on keysandbones.com'}).catch(() => {}); else $('skDl').click(); });
  function drawChart(){
    if (!E.length){ $('skChart').innerHTML = '<p class="note sk-empty">Your stack’s value and what you put in will chart here.</p>'; $('rng').innerHTML = ''; return; }
    const i0 = Math.max(0, idx(E[0].d)), val = new Array(D.n).fill(null), inv = new Array(D.n).fill(null), sats = new Array(D.n).fill(null);
    let k = 0, held = 0, cost = 0;
    for (let i = i0; i < D.n; i++){
      while (k < E.length && idx(E[k].d) <= i){ const e = E[k++]; if (e.t === 'buy'){ held += e.b; cost += e.u; } else { const avg = held ? cost / held : 0, q = Math.min(e.b, held); held -= q; cost -= avg * q; } }
      val[i] = held * D.c[i]; inv[i] = cost; sats[i] = held * 1e8;
    }
    const spec = {X: D.T, xMin: D.T[i0], left: {label: 'US dollars', fmt: {money: true}}, right: {label: 'Sats held', fmt: {}},
      series: [{type: 'line', name: 'Value of your bitcoin', y: val, color: '#f7931a', width: 2, fmt: {money: true}}, {type: 'line', name: 'Cost of what you hold', y: inv, color: '#e9e9ee', width: 1.4, fmt: {money: true}}, {type: 'line', axis: 'right', name: 'Sats held', y: sats, color: '#4da3ff', width: 1.2, fmt: {dec: 0}}]};
    chart = BWChart.create($('skChart'), spec);
    rp = BWRange.mount($('rng'), {first: D.T[i0], last: D.T[D.n - 1], value: rp ? rp.key : 'all', onChange: f => chart.setRange(f, null)});
    chart.setRange(rp.from(), null);
  }
  const save = () => { write(E); render(); };

  $('skDate').value = today; $('skDate').max = today;
  $('skForm').onsubmit = ev => {
    ev.preventDefault();
    const d = $('skDate').value, u = +$('skUsd').value, t = $('skType').value;
    if (!d || !(u > 0)) return;
    if (d < '2010-07-17'){ alert('Price history starts on July 17, 2010.'); return; }
    let b = +$('skBtc').value;
    if (!(b > 0)){ const p = close(d); if (!p){ alert('No price for that date.'); return; } b = +(u / p).toFixed(8); }
    if (t === 'sell' && b > totals(E).held + 1e-9){ alert('That sells more bitcoin than the entries above add up to.'); return; }
    E.push({d, t, u, b}); $('skUsd').value = ''; $('skBtc').value = ''; save();
  };
  $('skTbl').addEventListener('click', e => { if (e.target.classList.contains('sk-del')){ E.splice(+e.target.dataset.k, 1); save(); } });
  $('skClear').onclick = () => { if (E.length && confirm('Delete every entry? Export a backup first if you want to keep them.')){ E = []; save(); } };
  $('skExport').onclick = () => { const csv = ['date,type,usd,btc', ...E.map(e => `${e.d},${e.t},${e.u},${e.b}`)].join('\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = `keys-and-bones-stack-${today}.csv`; a.click(); };
  $('skImport').onchange = ev => { const f = ev.target.files[0]; if (!f) return; f.text().then(txt => {
    const rows = txt.trim().split(/\r?\n/).filter(l => /^\d{4}-\d{2}-\d{2},/.test(l)).map(l => { const [d, t, u, b] = l.split(','); return {d, t: t === 'sell' ? 'sell' : 'buy', u: +u, b: +b || +(+u / close(d)).toFixed(8)}; }).filter(e => e.u > 0 && e.b > 0);
    if (!rows.length){ alert('No entries found. The format is date,type,usd,btc.'); return; }
    if (E.length && !confirm(`Add ${rows.length} entries to the ${E.length} you have?`)) return;
    E = E.concat(rows); save(); }); ev.target.value = ''; };
  $('skDemo').onclick = () => {
    if (E.length && !confirm('Replace your entries with sample buys? Export first if you want to keep yours.')) return;
    const demo = []; for (let y = 2019; y <= 2026; y++) for (const m of ['01', '04', '07', '10']){ const d = `${y}-${m}-15`; if (d <= today){ const p = close(d); if (p) demo.push({d, t: 'buy', u: 500, b: +(500 / p).toFixed(8)}); } }
    E = demo; save();
  };

  Promise.all([BWData.load(), fetch('/data/originals/gauge.json?d=' + today).then(r => r.json()).then(s => ({start: s.start, gauge: s.v})).catch(() => null), fetch('/data/onchain/CapMVRVCur.json?d=' + today).then(r => r.json()).then(s => ({m: {CapMVRVCur: s}})).catch(() => null)]).then(([d, o, oc]) => {
    D = d; G = o;
    try { const m = oc.m.CapMVRVCur; for (let i = m.v.length - 1; i >= 0; i--) if (m.v[i]){ MV = m.v[i]; break; } } catch(e){}
    render();
  });
})();
