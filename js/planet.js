// Is bitcoin bad for the planet? Energy mix: Cambridge Centre for Alternative Finance, Digital Mining Industry Report, April 2025.
// Update MIX, the figures in pages/is-bitcoin-bad-for-the-planet.html and the date there together when the next survey is published.
(() => {
  const {$, load, ctx, cube, loop, still, resize, toggle, seen, date, DAY, ms} = BWF;
  const MIX = [[['Low-carbon', 37.6, 37], ['Gas', 25, 25], ['Coal', 36.6, 37], ['Oil and other', .8, 1]], [['Low-carbon', 52.4, 52], ['Gas', 38.2, 38], ['Coal', 8.9, 9], ['Oil and other', .5, 1]]];
  const COL = [[[255, 179, 71], [226, 116, 26], [184, 86, 12]], [[190, 190, 200], [140, 140, 150], [104, 104, 114]], [[86, 86, 96], [58, 58, 66], [42, 42, 48]], [[128, 100, 84], [94, 72, 60], [70, 53, 44]]], HEX = ['#f7931a', '#a3a3ad', '#55555f', '#80644f'];
  const kinds = m => m.flatMap(([, , n], i) => Array(n).fill(i)); let cur = 1, from = kinds(MIX[1]), to = from, t0 = -1e9;
  const key = () => $('plK').innerHTML = MIX[cur].map(([n, v], i) => `<div><b>${v}%</b><span><i style="background:${HEX[i]}"></i>${n}</span></div>`).join('');
  const cv = $('plC'), born = performance.now();
  const paint = now => { const [g, w, h] = ctx(cv), s = Math.min(w / 18.4, (h - 20) / 13.6), cx = w / 2, top = (h - s * 11.4) / 2 + s * 1.1;
    // a 10 by 10 field of cubes, back row first; a change ripples across it
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++){ const n = r * 10 + c, d = (r + c) * 38, p = still ? 1 : Math.max(0, Math.min(1, (now - t0 - d) / 420)), q = still ? 1 : BWF.ease((now - born - d) / 700), a = COL[from[n]], b = COL[to[n]], hop = from[n] !== to[n] ? Math.sin(p * Math.PI) * s * .7 : 0;
      if (q <= 0) continue; g.globalAlpha = q; cube(g, cx + (c - r) * s * .9, top + (c + r) * s * .47 - hop - (1 - q) * s * 2, s * .84, a.map((f, k) => `rgb(${f.map((v, z) => Math.round(v + (b[k][z] - v) * p)).join()})`)); }
    g.globalAlpha = 1; return now - t0 < 1400 || now - born < 1700; };
  const L = still ? null : loop(cv, paint); if (still) paint(0); resize(cv, () => paint(performance.now() + 1e6)); key();
  toggle($('plT'), k => { from = to; cur = +k; to = kinds(MIX[cur]); t0 = performance.now(); key(); still ? paint(0) : L.wake(); });
  load('energy-latest').then(j => { $('plG').textContent = j.gw.toFixed(1) + ' GW'; const R = [['Bitcoin today', j.twh, 1], ['Data centers, 2024', 415], ['Data centers, 2030 forecast', 945]]; $('plB').innerHTML = R.map(([n, v, o], i) => `<li${o ? ' class="o"' : ''} style="--w:${(v / 945 * 100).toFixed(1)}%;--n:${i}"><span>${n}</span><i></i><b>${v} TWh a year</b></li>`).join(''); seen($('plB'), () => $('plB').classList.add('in')); }).catch(BWF.fail('plB', 'This comparison'));
  load('planet').then(j => { const n = j.twh.length, d0 = ms(j.start), at = i => d0 + i * j.step * DAY, e = j.twh.map(v => v / j.twh[0]), z = a => a[n - 1], hi = Math.max(...j.hash) * 1.6;
    $('plE').textContent = `Mining power grew ${Math.round(z(j.hash))}×. Electricity use grew ${Math.round(z(e))}×.`; const pk = Math.max(...j.twh), k = j.twh.indexOf(pk);
    $('plF').textContent = z(j.twh) < pk * .95 ? `Newer machines do more work with each unit of power. The network’s use peaked in ${new Date(at(k)).getUTCFullYear()} and has fallen ${Math.round((1 - z(j.twh) / pk) * 100)}% since, by our estimate.` : 'Newer machines do more work with each unit of power.';
    const yrs = []; for (let y = 2017; Date.UTC(y, 0, 1) < at(n - 1); y++) yrs.push([(Date.UTC(y, 0, 1) - d0) / DAY / j.step, y]);
    BWF.chart($('plL'), {x: [0, n - 1], y: [.8, hi], log: true, pad: sm => sm ? 54 : 70, yt: [[1, '1×'], [10, '10×'], [100, '100×'], [1000, '1,000×']].filter(v => v[0] < hi), xt: sm => sm ? yrs.filter((_, i) => i % 3 === 0) : yrs, snap: Math.round,
      lines: [{p: e.map((v, i) => [i, v]), c: 'var(--c1)', w: 2.6, t: Math.round(z(e)) + '×'}, {p: j.hash.map((v, i) => [i, v]), c: 'var(--or)', w: 4, t: Math.round(z(j.hash)) + '×'}], tip: i => `<b>${date(at(i))}</b>Mining power: ${j.hash[i] < 10 ? j.hash[i].toFixed(1) : Math.round(j.hash[i])}×<br>Electricity: ${e[i].toFixed(1)}×<br>${Math.round(j.twh[i])} TWh a year`}); }).catch(BWF.fail('plF', 'This chart'));
})();
