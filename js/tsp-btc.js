// TSP vs. bitcoin: the same monthly contributions in a TSP fund vs. in bitcoin, with the BRS match. Mounts into #tspApp.
(function(){
const root = document.getElementById('tspApp'); if (!root) return;
const $ = s => root.querySelector(s);
const usd = v => (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
const pct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toLocaleString('en-US', {maximumFractionDigits: 0}) + '%';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mlabel = k => MON[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
const FUNDS = {C: ['C Fund', 'large U.S. stocks (S&P 500)'], S: ['S Fund', 'small and mid-size U.S. stocks'], I: ['I Fund', 'international stocks'], F: ['F Fund', 'bonds'], G: ['G Fund', 'government securities']};
const KEY = 'bw-tspbtc';
let S = {pay: 4000, rate: 5, brs: 'brs', fund: 'C', start: '2015-01', mix: 50, raise: 3};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
let T = null, B = null, months = [];

root.innerHTML = `
<form class="calc2" onsubmit="return false">
  <label><span>Monthly basic pay</span><div class="money"><b>$</b><input data-k="pay" type="number" min="0" step="50" inputmode="decimal" value="${S.pay}"></div><small>Use the <a href="service-members.html#pay">pay calculator</a> for yours.</small></label>
  <label><span>Your contribution</span><div class="money suf"><input data-k="rate" type="number" min="0" max="100" step="1" inputmode="decimal" value="${S.rate}"><b>%</b></div><small>Share of basic pay you save each month.</small></label>
  <label><span>Retirement system</span><select data-k="brs"><option value="brs"${S.brs === 'brs' ? ' selected' : ''}>Blended Retirement System (gets a match)</option><option value="legacy"${S.brs === 'legacy' ? ' selected' : ''}>Legacy High-3 (no match)</option></select></label>
  <label><span>TSP fund</span><select data-k="fund">${Object.entries(FUNDS).map(([k, v]) => `<option value="${k}"${S.fund === k ? ' selected' : ''}>${v[0]}: ${v[1]}</option>`).join('')}</select></label>
  <label><span>Start investing</span><input data-k="start" type="month" min="2011-01" value="${S.start}"></label>
  <label><span>Yearly pay raise</span><div class="money suf"><input data-k="raise" type="number" min="0" max="15" step="0.5" inputmode="decimal" value="${S.raise}"><b>%</b></div></label>
</form>
<div class="mixbox"><div class="mixh"><span>Your mix: share of <b>your</b> contribution sent to bitcoin instead of the TSP</span><b id="mixL"></b></div><input type="range" data-k="mix" min="0" max="100" step="5" value="${S.mix}" aria-label="Share of your contribution to bitcoin"><p class="src" id="mixNote"></p></div>
<div class="res3" id="res"></div>
<figure class="chartbox"><figcaption>Account value over time <small>log scale</small></figcaption><div id="chart"></div><div class="leg" id="leg"></div></figure>
<p class="src" id="note"></p>`;

Promise.all(['data/tsp.json', 'data/btc-daily.json'].map(u => fetch(u + '?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()))).then(([t, b]) => {
  T = t.m;
  const t0 = Date.parse(b.start + 'T00:00:00Z'), acc = {};
  b.c.forEach((v, i) => { const k = new Date(t0 + i * 864e5).toISOString().slice(0, 7); (acc[k] = acc[k] || [0, 0])[0] += v; acc[k][1]++; });
  B = {}; Object.keys(acc).forEach(k => B[k] = acc[k][0] / acc[k][1]);
  B.__last = b.c[b.c.length - 1];
  calc();
}).catch(() => { $('#res').innerHTML = '<p>Price data is unavailable right now.</p>'; });

function match(r){ // BRS: automatic 1% + dollar-for-dollar on 3% + 50 cents on the next 2%
  if (S.brs !== 'brs') return 0;
  return 0.01 + Math.min(r, 0.03) + Math.max(0, Math.min(r, 0.05) - 0.03) * 0.5;
}
function run(mix){
  const fi = ['G', 'F', 'C', 'S', 'I'].indexOf(S.fund), r = Math.max(0, +S.rate || 0) / 100;
  const tspRate = r * (1 - mix), btcRate = r * mix, gov = match(tspRate);
  let shares = 0, btc = 0, you = 0, govIn = 0, pay = +S.pay || 0;
  const path = [];
  months.forEach((k, i) => {
    if (i && k.endsWith('-01')) pay *= 1 + (+S.raise || 0) / 100;
    const px = T[k][fi], bp = B[k];
    shares += pay * (tspRate + gov) / px; btc += pay * btcRate / bp;
    you += pay * r; govIn += pay * gov;
    const lastBtc = i === months.length - 1 ? B.__last : bp;
    path.push([k, shares * px + btc * lastBtc, shares * px, btc * lastBtc]);
  });
  const end = path[path.length - 1];
  let peak = 0, dd = 0; path.forEach(p => { peak = Math.max(peak, p[1]); if (peak) dd = Math.min(dd, p[1] / peak - 1); });
  return {total: end[1], tsp: end[2], btc: end[3], you, gov: govIn, dd, path, tspRate, gov100: gov};
}
function calc(){
  if (!T || !B) return;
  const last = Object.keys(T).filter(k => B[k]).sort().pop();
  months = Object.keys(T).filter(k => k >= S.start && k <= last && B[k]).sort();
  if (months.length < 2){ $('#res').innerHTML = '<p>Pick a start date at least two months ago.</p>'; return; }
  const mix = (+S.mix || 0) / 100;
  const A = run(0), Z = run(1), M = run(mix);
  $('#mixL').textContent = `${Math.round(mix * 100)}% bitcoin · ${100 - Math.round(mix * 100)}% TSP`;
  const lostMatch = A.gov - M.gov;
  $('#mixNote').textContent = S.brs === 'brs' ? (lostMatch > 1 ? `At this mix you'd give up about ${usd(lostMatch)} of matching money, because the match only goes into the TSP.` : 'At this mix you still collect the full TSP match.') : 'Legacy High-3 members get no TSP match, so nothing is given up by sending contributions elsewhere.';
  const card = (cls, title, r, sub) => `<div class="${cls}"><span>${title}</span><b>${usd(r.total)}</b><small>${sub}</small><div class="kv"><span>You put in</span><b>${usd(r.you)}</b><span>Government match</span><b>${usd(r.gov)}</b><span>Growth</span><b class="${r.total - r.you - r.gov >= 0 ? 'pos' : 'neg'}">${pct(r.total / (r.you + r.gov) - 1)}</b><span>Worst drop</span><b class="neg">${pct(r.dd)}</b></div></div>`;
  $('#res').innerHTML = card('a', `All in the ${FUNDS[S.fund][0]}`, A, 'Your contribution plus the match, all in the TSP') +
    card('m', 'Your mix', M, `${usd(M.tsp)} in the TSP + ${usd(M.btc)} in bitcoin`) +
    card('z', 'All your money to bitcoin', Z, `${usd(Z.btc)} in bitcoin + ${usd(Z.tsp)} from the automatic 1%`);
  draw([[A, '#8fa8ff', `All in the ${FUNDS[S.fund][0]}`], [M, '#f7931a', 'Your mix'], [Z, '#ff7eb6', 'All to bitcoin']]);
  $('#note').innerHTML = `${mlabel(months[0])} to ${mlabel(months[months.length - 1])}. Contributions are invested monthly: TSP at that month's share price, bitcoin at that month's average price. Ignores taxes, trading fees and the difference between traditional and Roth. The TSP can't hold bitcoin, so the bitcoin side assumes a separate account such as an IRA or brokerage.`;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
}
function draw(series){
  const el = $('#chart'), W = Math.max(300, el.clientWidth || 700), H = 300, pl = 62, pr = 12, pt = 12, pb = 26;
  const all = series.flatMap(([r]) => r.path.map(p => p[1])).filter(v => v > 0);
  let lo = Math.log10(Math.min(...all)), hi = Math.log10(Math.max(...all)); const pad = (hi - lo) * 0.06 || 0.1; lo -= pad; hi += pad;
  const n = months.length, X = i => pl + i / (n - 1) * (W - pl - pr), Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
  const ticks = []; for (let e = Math.floor(lo); e <= Math.ceil(hi); e++) [1, 2, 5].forEach(m => { const v = m * 10 ** e; if (Math.log10(v) >= lo && Math.log10(v) <= hi) ticks.push(v); });
  const fmt = v => v >= 1e6 ? '$' + v / 1e6 + 'M' : v >= 1e3 ? '$' + v / 1e3 + 'K' : '$' + v;
  const yrs = months.map((k, i) => [k, i]).filter(([k]) => k.endsWith('-01')).filter((_, j, a) => a.length < 9 || j % 2 === 0);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${fmt(v)}</text>`).join('')}
    ${yrs.map(([k, i]) => `<text x="${X(i)}" y="${H - 7}" text-anchor="middle" class="ax">${k.slice(0, 4)}</text>`).join('')}
    ${series.map(([r, c]) => `<polyline fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round" points="${r.path.map((p, i) => p[1] > 0 ? `${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}` : '').join(' ')}"/>`).join('')}${`<text class="bw-credit" x="${pl + 8}" y="${pt + 18}">Charts by <tspan>Keys and Bones</tspan></text>`}</svg>`;
  $('#leg').innerHTML = series.map(([, c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
}
root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.value; calc(); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(calc, 150); });
})();
