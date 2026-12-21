// "The story so far" on the History page: a sticky price chart that follows the reader through twelve moments.
// Prices in every caption come from data/btc-daily.json, so they stay in step with the rest of the site.
(function(){
const svg = document.getElementById('syChart'), steps = document.getElementById('sySteps'); if (!svg || !steps) return;
const DAY = 864e5, MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
fetch('/data/btc-daily.json').then(r => r.json()).then(J => {
  const t0 = Date.parse(J.start + 'T00:00:00Z'), C = J.c, L = C.length - 1, idx = d => Math.max(0, Math.min(L, Math.round((Date.parse(d + 'T00:00:00Z') - t0) / DAY)));
  let top = 0; C.forEach((v, i) => { if (v > C[top]) top = i; });
  const pct = (a, b) => Math.round((1 - a / b) * 100), mo = i => { const d = new Date(t0 + i * DAY); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const ST = [
    ['2012-11-28', '2011-10-01', '2013-04-01', 'The first halving', i => `The reward per block drops from 50 to 25 BTC. Bitcoin closes the day at ${usd(C[i])}.`],
    ['2013-12-04', '2013-01-01', '2014-03-01', 'The first big bubble', i => `Price runs past $1,000 for the first time and tops out at ${usd(C[i])}.`],
    ['2015-01-14', '2014-01-01', '2015-06-01', 'The long unwind', i => `Over the next year the bubble deflates ${pct(C[i], C[idx('2013-12-04')])}% to ${usd(C[i])}, the cycle low.`],
    ['2016-07-09', '2016-01-01', '2017-01-01', 'The second halving', i => `The reward drops to 12.5 BTC with bitcoin at ${usd(C[i])}.`],
    ['2017-12-16', '2017-01-01', '2018-02-01', 'The retail mania', i => `Bitcoin peaks at ${usd(C[i])}, ${Math.round(C[i] / C[idx('2015-01-14')])} times its 2015 low.`],
    ['2018-12-15', '2018-01-01', '2019-04-01', 'Crypto winter', i => `A year-long slide of ${pct(C[i], C[idx('2017-12-16')])}% ends at ${usd(C[i])}.`],
    ['2020-03-12', '2020-01-01', '2020-06-01', 'The COVID crash', i => `Bitcoin falls ${pct(C[i], C[i - 1])}% in a day, closing at ${usd(C[i])}. Two months later the third halving cuts the reward to 6.25 BTC.`],
    ['2021-11-08', '2020-10-01', '2022-01-01', 'The institutional top', i => `Companies and funds pile in, and bitcoin closes at a then-record ${usd(C[i])}.`],
    ['2022-11-21', '2022-05-01', '2023-02-01', 'The FTX collapse', i => `A major exchange fails and bitcoin bottoms at ${usd(C[i])}, ${pct(C[i], C[idx('2021-11-08')])}% below the high.`],
    ['2024-01-11', '2023-10-01', '2024-06-01', 'Spot ETFs arrive', i => `US spot bitcoin ETFs start trading with bitcoin at ${usd(C[i])}. The fourth halving follows in April.`],
    [new Date(t0 + top * DAY).toISOString().slice(0, 10), null, null, 'The record', i => `Bitcoin sets its record close at ${usd(C[i])}.`],
    [null, null, null, 'Where we are now', i => `Bitcoin is at ${usd(C[i])}, ${pct(C[i], C[top])}% below the record.`]];
  const W = 640, H = 380, ml = 54, mr = 14, mt = 16, mb = 30, lo = Math.log10(0.05), hi = Math.log10(Math.max(...C) * 1.6);
  const X = i => ml + i / L * (W - ml - mr), Y = v => mt + (1 - (Math.log10(Math.max(v, .05)) - lo) / (hi - lo)) * (H - mt - mb);
  let d = ''; for (let i = 0; i <= L; i += 2) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(C[i]).toFixed(1);
  const yt = [0.1, 1, 10, 100, 1000, 10000, 100000].map(v => `<line x1="${ml}" x2="${W - mr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)"/><text x="${ml - 6}" y="${(Y(v) + 4).toFixed(1)}" fill="var(--mut)" font-size="11" text-anchor="end">${v >= 1000 ? '$' + v / 1000 + 'K' : '$' + v}</text>`).join('');
  const xt = [2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026].filter(y => idx(y + '-01-01') < L).map(y => `<text x="${X(idx(y + '-01-01')).toFixed(1)}" y="${H - 8}" fill="var(--mut)" font-size="11" text-anchor="middle">${y}</text>`).join('');
  svg.innerHTML = `${yt}${xt}<rect id="syBand" y="${mt}" height="${H - mt - mb}" fill="#f7931a" opacity=".1" rx="4"/><path d="${d}" fill="none" stroke="var(--mut)" stroke-opacity=".7" stroke-width="1.3"/><path id="syHl" fill="none" stroke="#f7931a" stroke-width="2.4"/><g id="syMk"><circle r="8" fill="#f7931a" opacity=".3"/><circle r="4.5" fill="var(--ink)"/></g><text id="syLab" font-size="13" font-weight="700" fill="var(--ink)"></text>`;
  const R = ST.map(([dt, a, b, h, f]) => { const i = dt ? idx(dt) : L; return {i, a: a ? idx(a) : Math.max(0, i - 200), b: b ? idx(b) : Math.min(L, i + 60), h, when: dt ? mo(i) : 'Today', p: f(i)}; });
  steps.innerHTML = R.map((r, k) => `<div class="sy-st" data-k="${k}"><b>${r.when}</b><h3>${r.h}</h3><p>${r.p}</p></div>`).join('');
  const band = document.getElementById('syBand'), hl = document.getElementById('syHl'), mk = document.getElementById('syMk'), lab = document.getElementById('syLab');
  let on = -1;
  const go = k => { if (k === on) return; on = k; const r = R[k];
    band.setAttribute('x', X(r.a).toFixed(1)); band.setAttribute('width', (X(r.b) - X(r.a)).toFixed(1));
    let p = ''; for (let j = r.a; j <= r.b; j++) p += (j > r.a ? 'L' : 'M') + X(j).toFixed(1) + ' ' + Y(C[j]).toFixed(1); hl.setAttribute('d', p);
    mk.style.transform = `translate(${X(r.i).toFixed(1)}px,${Y(C[r.i]).toFixed(1)}px)`;
    lab.textContent = usd(C[r.i]); lab.setAttribute('x', Math.min(W - mr - 78, X(r.i) + 12).toFixed(1)); lab.setAttribute('y', Math.max(mt + 14, Y(C[r.i]) - 12).toFixed(1));
    steps.querySelectorAll('.sy-st').forEach(e => e.classList.toggle('on', +e.dataset.k === k)); };
  go(0);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) go(+e.target.dataset.k); }), {rootMargin: '-45% 0px -45% 0px'});
  steps.querySelectorAll('.sy-st').forEach(e => io.observe(e));
  // keep the chart just under the sticky header, whatever its height
  const st = document.querySelector('.sy-stick'), tb = document.querySelector('.topbar');
  const fixTop = () => { const h = tb && getComputedStyle(tb).position === 'sticky' ? tb.getBoundingClientRect().height : 0; st.style.top = (h + 12) + 'px'; };
  fixTop(); addEventListener('resize', fixTop);
}).catch(() => { steps.innerHTML = '<p class="src">The price history couldn’t load. Please refresh.</p>'; });
})();
