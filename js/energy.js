// Energy page: cost to mine, Production Cost Multiple and its test, below-cost stretches, shutdown prices
// and network power, from data/energy-page.json (built daily by scripts/energy.js).
(function(){
const $ = id => document.getElementById(id); if (!$('enKpis')) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const ms = s => Date.parse(s + 'T00:00:00Z');
const usd = v => v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US');
const pc = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';
const kfmt = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1000 ? '$' + +(v / 1000).toFixed(1) + 'K' : '$' + v;
const INK = 'currentColor', draws = [];
const SC = {'Antminer S9': '#8a8a94', 'Antminer S19 Pro': '#ff5c5c', 'Antminer S19 XP': '#e0b400', 'Antminer S21': '#2fbf71', 'Antminer S21 XP': '#4da3ff', 'Antminer S23': '#a07cf0'};
fetch('/data/energy-page.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(D => {
  const n = D.now, T = D.d.map(ms), L = D.d.length - 1;
  $('enKpis').innerHTML = [
    ['Cost to mine one bitcoin', usd(n.cost[1]), `electricity at 5¢/kWh (3¢: ${usd(n.cost[0])}, 7¢: ${usd(n.cost[2])})`],
    ['Production Cost Multiple', n.pcm.toFixed(2) + '×', `price ${usd(n.price)}; lower than ${Math.round(100 - n.pcmPct * 100)}% of days since 2016`],
    ['Network power', n.gw.toFixed(1) + ' GW', `about ${n.twh} TWh a year`],
    ['Energy per bitcoin', Math.round(n.kwhPerBtc / 1000).toLocaleString('en-US') + ',000 kWh', `average machine ${n.eff.toFixed(1)} J/TH; as of ${nice(n.d)}`]
  ].map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');

  function chart(id, o){
    let range = o.range || 'all', G = null;
    if (o.btns){ $(o.btns).innerHTML = [['all', 'All'], ['4y', '4Y'], ['1y', '1Y']].map(([k, l]) => `<button type="button" data-r="${k}" aria-pressed="${k === range}">${l}</button>`).join('');
      $(o.btns).onclick = e => { const b = e.target.closest('button'); if (!b) return; range = b.dataset.r; $(o.btns).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }; }
    const draw = () => {
      const svg = $(id), W = svg.clientWidth || 900, H = o.h ? o.h(W) : (W < 600 ? 300 : 400), pl = W < 600 ? 50 : 60, pr = 12, pt = 10, pb = 26;
      const t1 = T[L], t0 = Math.max(o.from ? ms(o.from) : T[0], range === '4y' ? t1 - 4 * 365.25 * 864e5 : range === '1y' ? t1 - 365.25 * 864e5 : -Infinity);
      const i0 = T.findIndex(t => t >= t0);
      let lo = Infinity, hi = -Infinity;
      o.series.map(x => x.y).concat(o.band || []).forEach(a => a.forEach((v, i) => { if (i < i0 || v == null || (o.log && v <= 0)) return; lo = Math.min(lo, v); hi = Math.max(hi, v); }));
      if (o.min != null) lo = Math.min(lo, o.min);
      const f = o.log ? Math.log10 : v => v, flo = o.log ? f(lo) - 0.05 : lo - (hi - lo) * .04, fhi = o.log ? f(hi) + 0.05 : hi + (hi - lo) * .04;
      const X = t => pl + (t - t0) / (t1 - t0) * (W - pl - pr), Y = v => pt + (1 - (f(v) - flo) / (fhi - flo)) * (H - pt - pb);
      let s = '';
      (o.zones || []).forEach(z => { const a = Y(Math.min(z[1], o.log ? 10 ** fhi : fhi)), b = Y(Math.max(z[0], o.log ? 10 ** flo : flo)); if (b > a) s += `<rect x="${pl}" y="${a}" width="${W - pl - pr}" height="${b - a}" fill="${z[2]}"/>`; });
      const ticks = [];
      if (o.log){ for (let e = Math.floor(flo); e <= fhi; e++) for (const m of (fhi - flo > 2.2 ? [1] : [1, 2, 5])){ const v = m * 10 ** e; if (f(v) >= flo && f(v) <= fhi) ticks.push(v); } }
      else { const sp = fhi - flo, st = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 50].find(x => sp / x <= 6) || 100; for (let v = Math.ceil(flo / st) * st; v <= fhi; v += st) ticks.push(+v.toFixed(6)); }
      ticks.forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${o.yf(v)}</text>`);
      const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear(), span = (t1 - t0) / 864e5;
      if (span > 800){ const st = Math.max(1, Math.ceil((y1 - y0) / (W < 600 ? 4 : 10))); for (let y = y0 + 1; y <= y1; y++) if (y % st === 0) s += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
      else { const d = new Date(t0); for (let m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); m.getTime() <= t1; m.setUTCMonth(m.getUTCMonth() + (span > 400 || W < 600 ? 3 : 2))) s += `<text x="${X(m.getTime())}" y="${H - 6}" text-anchor="middle">${m.getUTCMonth() === 0 ? m.getUTCFullYear() : MON[m.getUTCMonth()]}</text>`; }
      (o.refs || []).forEach(r => { if (f(r.v) < flo || f(r.v) > fhi) return; s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="currentColor" stroke-opacity=".6" stroke-dasharray="4 4"/><text x="${pl + 6}" y="${Y(r.v) - 5}">${r.l}</text>`; });
      if (o.band){ const [a, b] = o.band; let p = ''; for (let i = i0; i <= L; i++) if (a[i] != null) p += (p ? 'L' : 'M') + X(T[i]).toFixed(1) + ' ' + Y(b[i]).toFixed(1); for (let i = L; i >= i0; i--) if (a[i] != null) p += 'L' + X(T[i]).toFixed(1) + ' ' + Y(a[i]).toFixed(1); s += `<path d="${p}Z" fill="rgba(247,147,26,.22)"/>`; }
      o.series.forEach(se => { let p = '', on = false; for (let i = i0; i <= L; i++){ const v = se.y[i]; if (v == null || (o.log && v <= 0)){ on = false; continue; } p += (on ? 'L' : 'M') + X(T[i]).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; } s += `<path d="${p}" fill="none" stroke="${se.c}" stroke-width="${se.w || 1.8}" ${se.dash ? 'stroke-dasharray="5 4" stroke-opacity=".7"' : ''} stroke-linejoin="round"/>`; });
      s += `<line id="${id}H" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="currentColor" stroke-opacity=".35" visibility="hidden"/>`;
      if (!o.noCredit) s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Blockworx</tspan></text>`;
      svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
      G = {X, t0, t1, pl, pr, W, i0};
    };
    if (o.tip){
      const svg = $(id), tip = $(id + 'Tip');
      const out = () => { tip.hidden = true; const h = $(id + 'H'); if (h) h.setAttribute('visibility', 'hidden'); };
      const move = e => { if (!G) return; const r = svg.getBoundingClientRect(), mx = e.clientX - r.left; if (mx < G.pl || mx > G.W - G.pr){ out(); return; }
        const t = G.t0 + (mx - G.pl) / (G.W - G.pl - G.pr) * (G.t1 - G.t0); let i = G.i0; while (i < L && T[i + 1] <= t) i++; if (i < L && t - T[i] > T[i + 1] - t) i++;
        const h = $(id + 'H'); h.setAttribute('x1', G.X(T[i])); h.setAttribute('x2', G.X(T[i])); h.setAttribute('visibility', 'visible');
        tip.innerHTML = `<span class="h">${nice(D.d[i])}</span>` + o.tip(i); tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.max(0, mx + 16 + tw > r.width ? mx - tw - 16 : mx + 16) + 'px'; };
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', out);
    }
    draws.push(draw); draw();
  }
  const row = (c, l, v) => `<div><i style="background:${c}"></i>${l}<b>${v}</b></div>`;
  chart('enCost', {btns: 'enCRng', log: true, yf: kfmt, band: [D.cost[0], D.cost[2]], series: [{y: D.cost[1], c: '#f7931a', w: 2}, {y: D.price, c: INK, w: 1.5}],
    tip: i => row('var(--ink)', 'Price', usd(D.price[i])) + row('#f7931a', 'Cost at 5¢', usd(D.cost[1][i])) + row('rgba(247,147,26,.5)', '3¢ to 7¢', usd(D.cost[0][i]) + '–' + usd(D.cost[2][i]))});
  chart('enPcm', {btns: 'enPRng', log: true, yf: v => v + '×', min: 0.6, zones: [[0, 1, 'rgba(77,163,255,.16)'], [3, 99, 'rgba(255,92,92,.12)']], refs: [{v: 1, l: 'Price = cost'}],
    series: [{y: D.pcm, c: '#f7931a', w: 1.8}], tip: i => row('#f7931a', 'Multiple', D.pcm[i].toFixed(2) + '×') + row('var(--ink)', 'Price', usd(D.price[i]))});

  const recentBelow = D.pcm.slice(-12).some(v => v < 1), lastEp = D.episodes[D.episodes.length - 1];
  $('enCostV').innerHTML = `<b>Latest reading:</b> bitcoin at ${usd(n.price)} is ${n.price >= n.cost[1] ? 'above' : 'below'} the estimated 5-cent cost to mine (${usd(n.cost[1])}) and ${n.price >= n.cost[2] ? 'above' : 'below'} the 7-cent cost (${usd(n.cost[2])}).${recentBelow && lastEp && lastEp.after == null ? ` It dipped under the 5-cent line in ${MON[+lastEp.from.slice(5, 7) - 1]} ${lastEp.from.slice(0, 4)}, the first time since ${D.episodes.length > 1 ? D.episodes[D.episodes.length - 2].from.slice(0, 4) : 'the data began'}.` : ''} A miner paying 7 cents is ${n.price >= n.cost[2] ? 'still covering its power bill' : 'losing money on power alone'}.`;

  const cell = c => c.n ? `<span class="${c.med >= 0 ? 'en-pos' : 'en-neg'}">${pc(c.med)}</span> · ${Math.round(c.up * 100)}% higher <span class="src">(${c.days})</span>` : `<span class="src">— (${c.days} days)</span>`;
  $('enTest').innerHTML = D.test.map(t => `<tr><td><b>${t.name}</b></td>${t.cols.map(c => `<td class="r">${cell(c)}</td>`).join('')}</tr>`).join('') +
    `<tr class="en-base"><td>Any day (for comparison)</td>${D.base.map(b => `<td class="r">${pc(b.med)} · ${Math.round(b.up * 100)}% higher</td>`).join('')}</tr>`;
  const a1 = D.test[1].cols, a3 = D.test[3].cols, ord = [0, 1].every(h => [1, 2, 3].every(k => D.test[k].cols[h].med == null || D.test[k - 1].cols[h].med == null || D.test[k].cols[h].med <= D.test[k - 1].cols[h].med));
  $('enTestV').innerHTML = `<b>${ord ? 'It passes the split test.' : 'The pattern is mixed.'}</b> ${ord ? 'In both halves, the lower the multiple, the better the following year.' : 'The ordering doesn’t hold in both halves.'} Between 1 and 1.5, bitcoin was higher a year later ${Math.round(a1[2].up * 100)}% of the time (median ${pc(a1[2].med)}); above 3, only ${Math.round(a3[2].up * 100)}% of the time (median ${pc(a3[2].med)}). Two warnings keep this from being a trading signal. It rests on about three cycle bottoms, and neighbouring days share most of their next year, so the day counts overstate the evidence. And the cost line rises slowly and steadily, so the multiple behaves a lot like other “price against a slow baseline” measures such as the Mayer Multiple.`;

  $('enEps').innerHTML = D.episodes.slice().reverse().map(e => { const live = e.after == null; return `<div class="en-card ${live ? 'on' : ''}"><span>${nice(e.from)} – ${nice(e.to)}</span><b>${e.days} day${e.days === 1 ? '' : 's'} below cost</b><p>Lowest close ${usd(e.low)}; multiple down to ${e.minPcm.toFixed(2)}×.<br>${live ? 'Too recent to score.' : `A year after it began: <span class="en-pos">${pc(e.after)}</span>`}</p></div>`; }).join('');

  $('enShutCards').innerHTML = n.shut.filter(s => s.p != null && s.n !== 'Antminer S9').map(s => { const ok = n.price >= s.p; return `<div class="en-card ${ok ? 'on' : 'off'}"><span>${s.n} · ${s.e} J/TH</span><b>${usd(s.p)}</b><p>shutdown price at 5¢/kWh</p><span class="en-pill ${ok ? 'g' : 'r'}">${ok ? 'Covers its power bill' : 'Losing money on power'}</span></div>`; }).join('');
  const SH = Object.keys(D.shut).filter(k => k !== 'Antminer S9');
  $('enShutLeg').innerHTML = `<span><i class="ink"></i>Bitcoin price</span>` + SH.map(k => `<span><i style="background:${SC[k] || '#888'}"></i>${k.replace('Antminer ', '')}</span>`).join('');
  chart('enShut', {from: '2020-05-01', log: true, yf: kfmt, series: SH.map(k => ({y: D.shut[k], c: SC[k] || '#888', w: 1.6})).concat([{y: D.price, c: INK, w: 1.5}]),
    tip: i => row('var(--ink)', 'Price', usd(D.price[i])) + SH.filter(k => D.shut[k][i] != null).map(k => row(SC[k] || '#888', k.replace('Antminer ', ''), usd(D.shut[k][i]))).join('')});

  chart('enGw', {h: W => W < 600 ? 240 : 280, yf: v => v + ' GW', min: 0, series: [{y: D.gw, c: '#3ddc84', w: 2}]});
  chart('enEff', {h: W => W < 600 ? 240 : 280, log: true, yf: v => String(v), series: [{y: D.front, c: INK, w: 1.3, dash: true}, {y: D.eff, c: '#4da3ff', w: 2}]});
  $('enChk1').textContent = D.check['2024-06-30']; $('enChk2').textContent = D.check['2025-12-15'];
  const i20 = D.d.findIndex(x => x >= '2020-01-01'), pk = D.peak;
  $('enNetV').innerHTML = `Power use has roughly ${n.gw / D.gw[i20] >= 2.5 ? 'tripled' : n.gw / D.gw[i20] >= 1.6 ? 'doubled' : 'grown ' + Math.round((n.gw / D.gw[i20] - 1) * 100) + '%'} since 2020 while the average machine got about ${Math.round(D.eff[i20] / n.eff)} times more efficient. The network draws about ${n.gw.toFixed(1)} GW${pk.d < n.d && pk.gw > n.gw * 1.05 ? `, down from a peak of ${pk.gw.toFixed(1)} GW in ${MON[+pk.d.slice(5, 7) - 1]} ${pk.d.slice(0, 4)}. When price falls toward the shutdown lines, the least efficient machines switch off and hashrate stops growing` : ', near its highest yet'}.`;
  $('enFront').innerHTML = D.front_table.filter(r => r[0] >= '2016').map(([d, m, e]) => `<tr><td>${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}</td><td>${m}</td><td class="r">${e} J/TH</td></tr>`).join('');
  new ResizeObserver(() => draws.forEach(f => f())).observe(document.body);
}).catch(e => { console.error(e); $('enKpis').innerHTML = '<p class="src">The energy data could not load. Please try again later.</p>'; });
})();
