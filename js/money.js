
// Money vs bitcoin page: report card, lead/lag bars, overlays, share of M2 and the Fed table, from data/money.json.
(function(){
const $ = id => document.getElementById(id); if (!$('mnKpis')) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const ms = s => Date.parse(s + 'T00:00:00Z');
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const pc = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + '%';
const tr = v => v >= 1000 ? '$' + (v / 1000).toFixed(2) + 'T' : '$' + Math.round(v).toLocaleString('en-US') + 'B';
let D; const draws = [];
const COL = {'us-m2': '#f7931a', 'global-m2': '#4da3ff', 'net-liquidity': '#3ddc84', 'stablecoins': '#22b8aa', 'real-yield': '#ff6b6b', 'nfci': '#b18cff', 'gold': '#ffd23f'};
fetch('/data/money.json').then(r => r.json()).then(d => {
  D = d; const n = d.now, T = Object.fromEntries(d.tests.map(t => [t.id, t]));
  const lastFed = d.fedEvents[d.fedEvents.length - 1];
  $('mnKpis').innerHTML = [
    ['Global M2', tr(n.gm2), `${pc(n.yoy.gm2)} over the past year`],
    ['Fed net liquidity', tr(n.netliq), `${pc(n.yoy.netliq)} over the past year`],
    ['Stablecoin supply', tr(n.stables), `${pc(n.yoy.stables)} over the past year`],
    ['Fed target rate', `${(n.fed - 0.25).toFixed(2)}–${n.fed.toFixed(2)}%`, `last move: ${lastFed.dir} on ${nice(lastFed.date)}`]
  ].map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');
  const chip = v => `<span class="mn-chip ${v.startsWith('Leads') || v.startsWith('Moves') ? 'mn-lead' : v.startsWith('Weak') ? 'mn-weak' : 'mn-none'}">${v}</span>`;
  const today = id => ({'us-m2': tr(n.usM2) + ` (${pc(n.yoy.usM2)} yr)`, 'global-m2': tr(n.gm2) + ` (${pc(n.yoy.gm2)} yr)`, 'net-liquidity': tr(n.netliq) + ` (${pc(n.yoy.netliq)} yr)`, 'stablecoins': tr(n.stables) + ` (${pc(n.yoy.stables)} yr)`, 'real-yield': n.real.toFixed(2) + '%', 'nfci': n.nfci.toFixed(2) + (n.nfci < 0 ? ' (looser than average)' : ' (tighter than average)'), 'gold': '—'})[id];
  $('mnRc').innerHTML = d.tests.map(t => `<tr><td><b>${t.name}</b><br><small>${t.src}</small></td><td>${chip(t.v)}</td><td class="r">${t.lag ? t.lag + ' weeks' : 'same time'}</td><td class="r"><b>${t.r == null ? '—' : t.r.toFixed(2)}</b></td><td class="r">${t.sp[0] ?? '—'}</td><td class="r">${t.sp[1] ?? '—'}</td><td>${today(t.id)}</td></tr>`).join('');
  $('mnRcV').innerHTML = `<b>What it says:</b> None of the money-supply measures led bitcoin strongly enough to clear the bar. The popular “M2 leads bitcoin by 10–12 weeks” claim doesn’t show up in US M2 (its best head start, ${T['us-m2'].lag} weeks, gives only ${T['us-m2'].r.toFixed(2)}). Global M2 and net liquidity have lined up more closely since 2020 (about ${T['global-m2'].sp[1]} and ${T['net-liquidity'].sp[1]}), which is likely why the idea became popular, but the link was weak before. Stablecoin supply is the one measure that cleared the bar, leading by about ${T.stablecoins.lag} weeks, though mostly because of its early years. Tighter financial conditions lined up with weaker bitcoin about ${Math.abs(T.nfci.lag)} weeks later in both halves of history: weak, but steady.`;
  // lead-lag
  let sel = 'global-m2';
  $('mnLlBtns').innerHTML = d.tests.map(t => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === sel}">${t.name.replace(' (US, euro area, Japan, UK)', '')}</button>`).join('');
  $('mnLlBtns').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.t; $('mnLlBtns').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawLL(); };
  const drawLL = () => {
    const t = T[sel], svg = $('mnLl'), W = svg.clientWidth || 800, H = 280, pl = 44, pr = 10, pt = 14, pb = 28, mx = 0.6;
    const X = L => pl + (L + 0.5) / 27 * (W - pl - pr), Y = v => pt + (1 - (v + mx) / (2 * mx)) * (H - pt - pb), bw = (W - pl - pr) / 27 * 0.7;
    let s = ''; [-0.6, -0.3, 0, 0.3, 0.6].forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`);
    [t.crit, -t.crit].forEach(v => s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" stroke-opacity=".45" stroke-dasharray="5 4"/>`);
    t.ll.forEach(o => { if (o.r == null) return; const big = Math.abs(o.r) >= t.crit; s += `<rect x="${X(o.L) - bw / 2}" y="${Math.min(Y(o.r), Y(0))}" width="${bw}" height="${Math.abs(Y(o.r) - Y(0))}" fill="${COL[sel]}" opacity="${big ? 1 : .45}" rx="2"><title>${o.L} weeks: ${o.r}</title></rect>`; });
    for (let L = 0; L <= 26; L += 2) s += `<text x="${X(L)}" y="${H - 8}" text-anchor="middle">${L}</text>`;
    s += `<text x="${W - pr}" y="${pt + 10}" text-anchor="end" style="font-weight:600">weeks of head start →</text>`;
    s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
    $('mnLlNote').textContent = `${t.name}: ${t.v.toLowerCase()}. Best head start ${t.lag ? t.lag + ' weeks' : 'none'} (correlation ${t.r}); 2012–2019 ${t.sp[0]}, 2020–2026 ${t.sp[1]}. Data from ${nice(t.first)}.`;
  };
  draws.push(drawLL); drawLL();
  const mkRange = (svgId, redraw) => { const host = document.createElement('div'); host.className = 'rp-wrap'; $(svgId).before(host); const F = ms(d.wt[0]), L1 = ms(d.wt[d.wt.length - 1]); let key = 'all';
    BWRange.mount(host, {first: F, last: L1, value: key, onChange: (f, k) => { key = k; redraw(); }}); return () => BWRange.from(key, F, L1); };
  const xTicks = (t0, t1, X, W, H) => { const span = (t1 - t0) / 864e5; if (span < 1100) return BWRange.ticks(t0, t1, W < 600).map(([t, l]) => `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${l}</text>`).join('');
    let o = ''; const y0 = new Date(t0).getUTCFullYear() + 1, y1 = new Date(t1).getUTCFullYear(), st = Math.max(1, Math.ceil((y1 - y0 + 1) / (W < 600 ? 5 : 8))); for (let y = y0; y <= y1; y += st) o += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${y}</text>`; return o; };
  // overlay
  const OV = [['global-m2', 'Global M2', 'gm2', v => tr(v), true], ['us-m2', 'US M2', 'usM2', v => tr(v), true], ['net-liquidity', 'Net liquidity', 'netliq', v => tr(v), false], ['stablecoins', 'Stablecoins', 'stables', v => tr(v), true], ['real-yield', 'Real yield', 'real', v => v.toFixed(1) + '%', false], ['nfci', 'Financial conditions', 'nfci', v => v.toFixed(2), false]];
  let ov = 'global-m2';
  $('mnOvBtns').innerHTML = OV.map(([id, l]) => `<button type="button" data-o="${id}" aria-pressed="${id === ov}">${l}</button>`).join('');
  $('mnOvBtns').onclick = e => { const b = e.target.closest('button'); if (!b) return; ov = b.dataset.o; $('mnOvBtns').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawOv(); };
  const drawOv = () => {
    const [id, lab, key, f, log] = OV.find(o => o[0] === ov), svg = $('mnOv'), W = svg.clientWidth || 900, H = W < 600 ? 300 : 360, pl = 52, pr = 62, pt = 10, pb = 24;
    const t0 = ovFrom(), t1 = ms(d.wt[d.wt.length - 1]), k0 = Math.max(0, d.wt.findIndex(w => ms(w) >= t0)), X = t => pl + (t - t0) / (t1 - t0) * (W - pl - pr);
    const b = d.btc.map((v, k) => k < k0 ? null : v), bv = b.filter(v => v > 0), lo = Math.log10(Math.min(...bv)) - .02, hi = Math.log10(Math.max(...bv)) + .02, Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
    const m = d[key].map((v, k) => k < k0 ? null : v), mv = m.filter(v => v != null), tf = v => log ? Math.log10(v) : v, mlo = tf(Math.min(...mv)), mhi = tf(Math.max(...mv)), Y2 = v => pt + (1 - (tf(v) - mlo) / (mhi - mlo || 1)) * (H - pt - pb);
    const lt = []; for (let e = Math.floor(lo); e <= hi; e++) for (const k of (hi - lo < 1.2 ? [1, 2, 5] : [1])){ const v = k * 10 ** e; if (Math.log10(v) >= lo && Math.log10(v) <= hi) lt.push(v); }
    let s = ''; lt.forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? '$' + v / 1000 + 'K' : '$' + v}</text>`);
    [Math.min(...mv), Math.max(...mv)].forEach(v => s += `<text x="${W - pr + 6}" y="${Y2(v) + 4}" style="fill:${COL[id]}">${f(v)}</text>`);
    s += xTicks(t0, t1, X, W, H);
    const path = (a, yf) => { let p = '', on = false; a.forEach((v, k) => { if (v == null){ on = false; return; } p += (on ? 'L' : 'M') + X(ms(d.wt[k])).toFixed(1) + ' ' + yf(v).toFixed(1); on = true; }); return p; };
    s += `<path d="${path(m, Y2)}" fill="none" stroke="${COL[id]}" stroke-width="2"/><path d="${path(b, Y)}" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".8"/>`;
    s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

    svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
    $('mnOvLeg').innerHTML = `<span><i style="background:currentColor"></i>Bitcoin (left, log)</span><span><i style="background:${COL[id]}"></i>${lab} (right${log ? ', log' : ''})</span>`;
  };
  const ovFrom = mkRange('mnOv', () => drawOv());
  draws.push(drawOv); drawOv();
  // share of M2
  const pk = a => { let m = 0, k = 0; a.forEach((v, i) => { if (v != null && v > m){ m = v; k = i; } }); return [m, d.wt[k]]; };
  const [pm, pmd] = pk(d.capPctM2), [pg, pgd] = pk(d.capPctG);
  $('mnShare').innerHTML = `<div class="card"><span>Bitcoin vs US M2</span><b>${n.pctM2.toFixed(1)}%</b><p>Peak ${pm.toFixed(1)}% in ${MON[+pmd.slice(5, 7) - 1]} ${pmd.slice(0, 4)}</p></div><div class="card"><span>Bitcoin vs global M2</span><b>${n.pctG.toFixed(1)}%</b><p>Peak ${pg.toFixed(1)}% in ${MON[+pgd.slice(5, 7) - 1]} ${pgd.slice(0, 4)}</p></div>`;
  const drawSh = () => {
    const svg = $('mnSh'), W = svg.clientWidth || 900, H = 320, pl = 52, pr = 10, pt = 10, pb = 24;
    const t0 = shFrom(), t1 = ms(d.wt[d.wt.length - 1]), k0 = Math.max(0, d.wt.findIndex(w => ms(w) >= t0));
    const all = d.capPctM2.slice(k0).concat(d.capPctG.slice(k0)).filter(v => v > 0), lo = Math.log10(Math.min(...all)) - .02, hi = Math.log10(Math.max(...all)) + .02;
    const X = t => pl + (t - t0) / (t1 - t0) * (W - pl - pr), Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
    const lt = []; for (let e = Math.floor(lo); e <= hi; e++) for (const k of (hi - lo < 1.2 ? [1, 2, 5] : [1])){ const v = k * 10 ** e; if (Math.log10(v) >= lo && Math.log10(v) <= hi) lt.push(+v.toPrecision(2)); }
    let s = ''; lt.forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`);
    s += xTicks(t0, t1, X, W, H);
    [[d.capPctM2, '#f7931a'], [d.capPctG, '#4da3ff']].forEach(([a, c]) => { let p = '', on = false; a.forEach((v, k) => { if (k < k0 || !(v > 0)){ on = false; return; } p += (on ? 'L' : 'M') + X(ms(d.wt[k])).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; }); s += `<path d="${p}" fill="none" stroke="${c}" stroke-width="2"/>`; });
    s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
  };
  const shFrom = mkRange('mnSh', () => drawSh());
  draws.push(drawSh); drawSh();
  // Fed
  const fs = Object.fromEntries(d.fedSum.map(x => [x.dir, x]));
  $('mnFedCards').innerHTML = `<div class="card"><span>After rate hikes (${fs.hike.n})</span><b>${pc(fs.hike.r12)}</b><p>median 12-month return; higher ${fs.hike.up12}% of the time</p></div><div class="card"><span>After rate cuts (${fs.cut.n})</span><b>${pc(fs.cut.r12)}</b><p>median 12-month return; higher ${fs.cut.up12}% of the time</p></div><div class="card"><span>Any day since 2015</span><b>${pc(d.base12)}</b><p>median 12-month return, for comparison</p></div>`;
  $('mnFedT').innerHTML = d.fedEvents.slice().reverse().map(e => `<tr class="${e.first ? 'mn-first' : ''}"><td>${nice(e.date)}</td><td>${e.dir === 'hike' ? '<span class="neg">Hike</span>' : '<span class="pos">Cut</span>'} ${e.size > 0 ? '+' : '−'}${Math.abs(e.size).toFixed(2)}${e.first ? ' <span class="mn-chip mn-weak">first ' + e.dir + '</span>' : ''}</td><td class="r">${(e.to - 0.25).toFixed(2)}–${e.to.toFixed(2)}%</td><td class="r">${usd(e.price)}</td>${[e.r3, e.r6, e.r12].map(v => `<td class="r ${v == null ? '' : v >= 0 ? 'pos' : 'neg'}">${v == null ? '—' : pc(v)}</td>`).join('')}</tr>`).join('');
  $('mnFedV').innerHTML = `<b>What it says:</b> The common belief is that rate cuts pump bitcoin. In this data, the opposite showed up: the year after a hike was better (median ${pc(fs.hike.r12)}) than the year after a cut (${pc(fs.cut.r12)}). That’s mostly timing, not cause: the Fed hiked into the 2016–2017 and 2018 rallies and cut into the 2019 slump and the 2020 crash. With only ${fs.hike.n + fs.cut.n} moves across a few cycles, the Fed’s direction alone has told you little about bitcoin’s next year.`;
  new ResizeObserver(() => draws.forEach(f => f())).observe(document.body);
}).catch(e => { console.error(e); $('mnKpis').innerHTML = '<p>The analysis is unavailable right now.</p>'; });
})();
