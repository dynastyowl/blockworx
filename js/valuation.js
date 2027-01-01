// Valuation page: scoreboard, adoption DCF, reverse DCF, store-of-value share, quantity theory, cost of production,
// network value, cost basis, options range and the cash-flow businesses, from data/valuation.json.
(function(){
const $ = id => document.getElementById(id); if (!$('vaKpis')) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const ms = s => Date.parse(s + 'T00:00:00Z'), DAY = 864e5;
const usd = v => v == null || !isFinite(v) ? '—' : v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2) + 'M' : '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const big = v => v >= 1e12 ? '$' + (v / 1e12).toFixed(v >= 1e13 ? 1 : 2) + 'T' : '$' + (v / 1e9).toFixed(0) + 'B';
const pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
const vs = (p, e) => { if (!e) return '—'; const r = p / e - 1; return `<span class="${r < 0 ? 'va-pos' : 'va-neg'}">${r >= 0 ? '+' : '−'}${Math.abs(r * 100).toFixed(0)}%</span>`; };
const HEIGHTS = [[Date.UTC(2009,0,3),0],[Date.UTC(2012,10,28),210000],[Date.UTC(2016,6,9),420000],[Date.UTC(2020,4,11),630000],[Date.UTC(2024,3,20),840000]];
const heightAt = t => { for (let i = 1; i < HEIGHTS.length; i++) if (t <= HEIGHTS[i][0]){ const [a, ha] = HEIGHTS[i-1], [b, hb] = HEIGHTS[i]; return ha + (hb - ha) * (t - a) / (b - a); } const [a, ha] = HEIGHTS[HEIGHTS.length-1]; return ha + (t - a) / DAY * 144; };
const supplyAt = h => { let s = 0, e = 0; while (h > 210000 * (e + 1) && e < 33){ s += 210000 * 50 / 2 ** e; e++; } return s + (h - 210000 * e) * 50 / 2 ** e; };
const supplyIn = yrs => supplyAt(heightAt(Date.now() + yrs * 365.25 * DAY));
const draws = [];
function chart(id, o){
  const TT = o.t.map(ms), F0 = Math.max(TT[0], ms(o.from || '2011-01-01')), L1 = TT[TT.length - 1];
  let rk = 'all'; const host = document.createElement('div'); host.className = 'rp-wrap'; $(id).before(host);
  BWRange.mount(host, {first: F0, last: L1, value: rk, onChange: (f, k) => { rk = k; draw(); }});
  const draw = () => {
    const svg = $(id), W = svg.clientWidth || 800, H = o.h || (W < 600 ? 260 : 320), pl = W < 600 ? 48 : 58, pr = 10, pt = 10, pb = 24;
    const T = TT, i0 = Math.max(0, T.findIndex(t => t >= BWRange.from(rk, F0, L1))), t0 = T[i0], t1 = T[T.length - 1];
    let lo = Infinity, hi = -Infinity; o.series.forEach(s => s.y.forEach((v, i) => { if (i < i0 || v == null || (o.log && v <= 0)) return; lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    (o.refs || []).forEach(r => { lo = Math.min(lo, r.v); hi = Math.max(hi, r.v); });
    const f = o.log ? Math.log10 : v => v, flo = o.log ? f(lo) - 0.05 : Math.min(0, lo), fhi = o.log ? f(hi) + 0.05 : hi * 1.05;
    const tk1 = o.log && fhi - flo < 0.9;
    const X = t => pl + (t - t0) / (t1 - t0) * (W - pl - pr), Y = v => pt + (1 - (f(v) - flo) / (fhi - flo)) * (H - pt - pb);
    let s = '', ticks = [];
    if (o.log){ for (let e = Math.floor(flo); e <= fhi; e++) for (const m of (fhi - flo > 2.5 ? [1] : tk1 ? [1, 1.5, 2, 3, 5, 7] : [1, 3])){ const v = m * 10 ** e; if (f(v) >= flo && f(v) <= fhi) ticks.push(v); } }
    else { const sp = fhi - flo, st = [0.5, 1, 2, 5, 10, 20, 50, 100].find(x => sp / x <= 5) || 200; for (let v = Math.ceil(flo / st) * st; v <= fhi; v += st) ticks.push(v); }
    ticks.forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${o.yf(v)}</text>`);
    if ((t1 - t0) / 864e5 < 1100) BWRange.ticks(t0, t1, W < 600).forEach(([t, l]) => s += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${l}</text>`);
    else for (let y = new Date(t0).getUTCFullYear() + 1; y <= new Date(t1).getUTCFullYear(); y += W < 600 ? 3 : 2) s += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${y}</text>`;
    (o.refs || []).forEach(r => s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="5 4"/>`);
    o.series.forEach(se => { let p = '', on = false; for (let i = i0; i < T.length; i++){ const v = se.y[i]; if (v == null || (o.log && v <= 0)){ on = false; continue; } p += (on ? 'L' : 'M') + X(T[i]).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; } s += `<path d="${p}" fill="none" stroke="${se.c}" stroke-width="${se.w || 1.8}" stroke-linejoin="round"/>`; });
    if (!o.noCredit) s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;
      svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
  };
  draws.push(draw); draw();
}
fetch('/data/valuation.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(D => {
  const n = D.now, P = n.price, S = n.supply, gold = n.goldCap.v, gm2 = n.gm2 * 1e9, us2 = n.usM2 * 1e9;
  $('vaKpis').innerHTML = [
    ['Bitcoin price', usd(P), `daily close, ${nice(n.d)}`],
    ['Market value', big(n.mcap), `${Math.round(S).toLocaleString('en-US')} coins mined`],
    ['Share of gold’s value', pct(n.goldShare.v, 1), `gold’s ${big(gold)} at ${usd(n.goldPx.v)} an ounce`],
    ['Share of global M2', pct(n.mcap / gm2, 1), `of about ${big(gm2)} in the US, euro area, Japan and UK`]
  ].map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');

  // ---- adoption DCF ----
  const AD = {years: 10, disc: 15, grow: 4, base: 'gold', sc: [['Fails', 0, 15], ['Niche', 10, 35], ['Digital gold', 50, 35], ['Global money', 200, 15]]};
  const baseVal = b => b === 'gold' ? gold : gm2;
  $('vaAdForm').outerHTML = `<div class="va-form">
    <label>Measured against <select id="adBase"><option value="gold">Gold’s value</option><option value="gm2">Global M2 money supply</option></select></label>
    <label>Years ahead <input id="adYears" type="number" min="1" max="30" value="${AD.years}"></label>
    <label>Discount rate (% a year) <input id="adDisc" type="number" min="0" max="80" step="0.5" value="${AD.disc}"></label>
    <label>That market grows (% a year) <input id="adGrow" type="number" min="-10" max="20" step="0.5" value="${AD.grow}"></label></div>
    <table class="va-scen"><thead><tr><th>Scenario</th><th>Bitcoin worth (% of that market)</th><th>Probability (%)</th><th>Price per bitcoin then</th></tr></thead><tbody id="adSc">${AD.sc.map(([nm, s, p], k) => `<tr><td>${nm}</td><td><input type="number" min="0" step="1" data-s="${k}" value="${s}"></td><td><input type="number" min="0" max="100" step="1" data-p="${k}" value="${p}"></td><td class="px" data-k="${k}">—</td></tr>`).join('')}</tbody></table>`;
  const adCalc = () => {
    const yrs = +$('adYears').value || 10, disc = (+$('adDisc').value || 0) / 100, gr = (+$('adGrow').value || 0) / 100, b = $('adBase').value;
    const mkt = baseVal(b) * (1 + gr) ** yrs, sup = supplyIn(yrs);
    let ev = 0, pt = 0; const rows = [...document.querySelectorAll('#adSc tr')];
    rows.forEach((tr, k) => { const s = +tr.querySelector('[data-s]').value / 100, p = +tr.querySelector('[data-p]').value / 100, px = mkt * s / sup; tr.querySelector('.px').textContent = usd(px); ev += px * p; pt += p; });
    const pv = ev / (1 + disc) ** yrs, irr = (ev / P) ** (1 / yrs) - 1;
    $('vaAdOut').innerHTML = `<div><span>Expected price in ${yrs} years</span><b>${usd(ev)}</b><small>probability-weighted</small></div>
      <div class="va-hi"><span>Worth today</span><b>${usd(pv)}</b><small>discounted at ${(disc * 100).toFixed(1)}% a year</small></div>
      <div><span>Today’s price vs this</span><b>${vs(P, pv)}</b><small>${P < pv ? 'cheaper than your model says' : 'dearer than your model says'}</small></div>
      <div><span>Return implied</span><b>${(irr * 100).toFixed(1)}%</b><small>a year, if your weights are right</small></div>
      ${Math.abs(pt - 1) > 0.001 ? `<p class="va-warn">Probabilities add up to ${Math.round(pt * 100)}%, not 100%.</p>` : ''}`;
    return pv;
  };
  ['adYears', 'adDisc', 'adGrow', 'adBase'].forEach(id => $(id).addEventListener('input', adCalc)); $('adSc').addEventListener('input', adCalc);
  const adPV = adCalc();

  // ---- reverse DCF ----
  $('vaRvForm').innerHTML = `<label>Return you want (% a year) <input id="rvRet" type="range" min="0" max="60" value="15"><output id="rvRetO"></output></label>
    <label>Years you hold <input id="rvYrs" type="range" min="1" max="20" value="10"><output id="rvYrsO"></output></label>
    <label>Gold and money grow (% a year) <input id="rvGrow" type="number" min="-10" max="20" step="0.5" value="4"></label>
    <label>Where bitcoin ends up (% of gold’s value) <input id="rvTgt" type="number" min="1" max="500" step="1" value="25"></label>
    <p class="src" style="margin:0;grid-column:1/-1">Default inputs: 15% a year for 10 years, gold growing 4% a year, and bitcoin reaching a quarter of gold’s value, halfway between the adoption model’s “niche” and “digital gold” cases. Change any of them.</p>`;
  const rvCalc = () => {
    const r = +$('rvRet').value / 100, y = +$('rvYrs').value, g = +$('rvGrow').value / 100; $('rvRetO').textContent = (r * 100) + '%'; $('rvYrsO').textContent = y + (y === 1 ? ' year' : ' years');
    const px = P * (1 + r) ** y, cap = px * supplyIn(y), gr = (1 + g) ** y;
    // the other direction: if bitcoin ends up at the target share of gold, the most you could pay today and still earn the return
    const tg = Math.max(0, +$('rvTgt').value || 0) / 100, endPx = gold * gr * tg / supplyIn(y), maxPay = endPx / (1 + r) ** y;
    $('vaRvOut').innerHTML = `<div class="va-hi"><span>Price needed in ${y} years</span><b>${usd(px)}</b><small>market value ${big(cap)}</small></div>
      <div class="va-hi"><span>Most you’d pay today</span><b>${usd(maxPay)}</b><small>to earn ${(r * 100).toFixed(0)}% a year if bitcoin reaches ${pct(tg, 0)} of gold (${usd(endPx)} a coin)</small></div>
      <div><span>Today’s price vs that</span><b class="${P <= maxPay ? 'va-pos' : 'va-neg'}">${P >= maxPay ? '+' : '−'}${Math.abs((P / maxPay - 1) * 100).toFixed(0)}%</b><small>${P <= maxPay ? 'below it: the target return is on track' : 'above it: you’d earn less than your target'}</small></div>
      <div><span>Share of gold</span><b>${pct(cap / (gold * gr), cap / (gold * gr) < 0.1 ? 1 : 0)}</b><small>today: ${pct(n.goldShare.v, 1)}</small></div>
      <div><span>Share of global M2</span><b>${pct(cap / (gm2 * gr), 1)}</b><small>today: ${pct(n.mcap / gm2, 1)}</small></div>
      <div><span>Share of US M2</span><b>${pct(cap / (us2 * gr), 1)}</b><small>today: ${pct(n.mcap / us2, 1)}</small></div>`;
  };
  ['rvRet', 'rvYrs', 'rvGrow', 'rvTgt'].forEach(id => $(id).addEventListener('input', rvCalc)); rvCalc();
  // default-input version for the scoreboard (15% a year, 10 years, gold +4% a year, a quarter of gold's value)
  const rvStd = gold * 1.04 ** 10 * 0.25 / supplyIn(10) / 1.15 ** 10;

  // ---- store-of-value share ----
  const shares = [['10% of gold’s value', gold * 0.1], ['25% of gold’s value', gold * 0.25], ['Half of gold’s value', gold * 0.5], ['All of gold’s value', gold], ['5% of global M2', gm2 * 0.05], ['10% of global M2', gm2 * 0.1], ['10% of US M2', us2 * 0.1]];
  $('vaShare').innerHTML = shares.map(([l, v]) => `<tr><td>${l}</td><td class="r"><b>${usd(v / S)}</b></td><td class="r">${(v / S / P).toFixed(1)}×</td></tr>`).join('');
  chart('vaGold', {t: D.t, log: true, from: '2013-01-01', yf: v => +(v * 100).toPrecision(1) + '%', series: [{y: D.goldShare, c: '#ffd23f', w: 2}]});

  // ---- quantity theory ----
  $('vaQForm').innerHTML = `<label>Velocity (times each coin moves a year) <input id="qV" type="range" min="0.5" max="10" step="0.1" value="${n.velMedian.toFixed(1)}"><output id="qVO"></output></label>`;
  const qCalc = () => { const v = +$('qV').value; $('qVO').textContent = v.toFixed(1) + '×'; const val = n.vol365 / v / S;
    $('vaQOut').innerHTML = `<div><span>On-chain volume, last year (PQ)</span><b>${big(n.vol365)}</b><small>90-day average × 365</small></div>
      <div class="va-hi"><span>Value per bitcoin</span><b>${usd(val)}</b><small>PQ ÷ V ÷ supply</small></div><div><span>Today’s price vs this</span><b>${vs(P, val)}</b><small>current velocity ${n.velocity.v.toFixed(2)}×</small></div>`; return val; };
  $('qV').addEventListener('input', qCalc); const qVal = qCalc();
  chart('vaVel', {t: D.t, from: '2014-01-01', yf: v => v + '×', refs: [{v: n.velMedian}], series: [{y: D.velocity, c: '#4da3ff', w: 1.8}]});

  // ---- cost of production ----
  const c5 = n.cost5 && n.cost5.v;
  $('vaCostV').innerHTML = `<b>Today:</b> the estimated electricity cost to mine one bitcoin at 5¢/kWh is <b>${usd(c5)}</b>, and the price is ${vs(P, c5)} against it. Historically price has rarely stayed below this line for long, though it did for months in 2020. Full model, shutdown prices and test results on the <a href="energy.html">energy page</a>.`;

  // ---- network value ----
  chart('vaNet', {t: D.t, log: true, from: '2012-01-01', yf: v => v >= 1000 ? '$' + v / 1000 + 'K' : '$' + v, series: [{y: D.metcalfe, c: '#2fbf71', w: 2}, {y: D.price, c: 'currentColor', w: 1.4}]});
  $('vaNetV').innerHTML = `<b>Today:</b> the fit puts bitcoin at about <b>${usd(n.metcalfe.v)}</b> (value growing with active addresses to the power ${n.metB.toFixed(2)}; pure Metcalfe is 2), so price is ${n.metcalfeRatio.v.toFixed(1)}× the estimate, higher than ${Math.round(n.metcalfeRatio.p * 100)}% of past readings. The catch: since 2021 most new owners hold through ETFs, exchanges and companies that don’t show up as separate addresses, so on-chain activity has stopped tracking adoption. Treat this as the least reliable model on the page.`;

  // ---- cost basis ----
  chart('vaBook', {t: D.t, log: true, from: '2012-01-01', yf: v => v >= 1000 ? '$' + v / 1000 + 'K' : '$' + v, series: [{y: D.realized, c: '#f7931a', w: 2}, {y: D.cost5, c: '#e5484d', w: 1.6}, {y: D.price, c: 'currentColor', w: 1.3}]});
  $('vaBookV').innerHTML = `<b>Today:</b> the realized price is <b>${usd(n.realized.v)}</b>, so bitcoin trades at ${n.mvrv.v.toFixed(2)}× book value, lower than ${Math.round(n.mvrv.p * 100)}% of all days since 2010. Below 1× means the average holder is at a loss; it happened near the bottoms of 2011, 2015, 2018–19 and 2022. See the <a href="charts/mvrv/">MVRV chart</a> and its <a href="indicators.html">report card</a>.`;

  // ---- options ----
  const vo = n.vol, src = vo.src === 'realized' ? `realized volatility over the last 90 days (the options feed was unavailable)` : `${vo.src} at-the-money implied volatility for the ${nice(vo.expiry)} expiry`;
  const lo = vo.lo95, hi = vo.hi95, X = v => (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) * 100;
  $('vaOpt').innerHTML = `<p style="margin:0 0 4px">Using ${src}: <b>${pct(vo.iv || vo.rv)} a year</b>.</p>
    <div class="va-range"><span class="b95" style="left:0;width:100%"></span><span class="b68" style="left:${X(vo.lo68)}%;width:${X(vo.hi68) - X(vo.lo68)}%"></span><span class="now" style="left:${X(P)}%"></span></div>
    <div class="va-rl"><span>${usd(lo)}</span><span>Two in three chance: <b>${usd(vo.lo68)} to ${usd(vo.hi68)}</b></span><span>${usd(hi)}</span></div>
    <p class="src" style="margin-top:8px">A year from now, assuming the market’s volatility holds and prices are lognormal: the dark band is a 68% range, the light band 95%. The orange line is today’s price. Options markets usually price a wide range like this; it says nothing about direction.</p>`;

  // ---- miners and treasury ----
  const mr = n.minerRev.v, mc = n.minerCost.v;
  $('vaMiners').innerHTML = `<h3 style="margin:0 0 6px;font-size:18px">Miners</h3><p style="margin:0 0 8px;line-height:1.55">A miner is a business you can DCF: revenue is hashprice, costs are power and machines. Today an average machine earns <b>${usd(mr * 1000).replace('$', '$')}</b> per PH/s a day against about <b>${usd(mc * 1000)}</b> of power at 5¢/kWh, a margin of <b>${pct(mr / mc - 1)}</b> before staff, buildings and machines.</p><p class="src" style="margin:0">See shutdown prices by machine on the <a href="energy.html#shutdown">energy page</a>.</p>`;
  const tr = n.treasury;
  $('vaTreas').innerHTML = tr ? `<h3 style="margin:0 0 6px;font-size:18px">Treasury companies and bitcoin credit</h3><p style="margin:0 0 8px;line-height:1.55">The five big treasury companies trade at <b>${tr.mnav.toFixed(2)}× mNAV</b> combined, and ${tr.below} of ${tr.n} below 1×: the market isn’t paying a premium for bitcoin wrapped in a company right now.${tr.spread != null ? ` Strategy’s STRF preferred yields <b>${tr.strf.toFixed(1)}%</b>, ${(tr.spread).toFixed(1)} points over the 10-year Treasury (${tr.t10.toFixed(2)}%), the market’s price for lending against bitcoin.` : ''}</p><p class="src" style="margin:0">Details on the <a href="treasuries.html">treasury companies page</a>.</p>` : '';
  chart('vaMin', {t: D.t, log: true, from: '2016-06-01', yf: v => '$' + (v * 1000 >= 100 ? Math.round(v * 1000) : (v * 1000).toFixed(0)), series: [{y: D.minerCost, c: '#e5484d', w: 1.6}, {y: D.minerRev, c: '#2fbf71', w: 1.8}]});

  // ---- scoreboard ----
  const K = {floor: ['Floor', 'k-floor'], fair: ['Fair value', 'k-fair'], you: ['Your inputs', 'k-you'], sig: ['Range', 'k-sig']};
  const rows = [
    ['#book', 'Cost basis (realized price)', 'floor', n.realized.v, `Average holder bought at ${usd(n.realized.v)}; price is ${n.mvrv.v.toFixed(2)}× that.`],
    ['#cost', 'Cost of production', 'floor', c5, `Electricity cost per coin at 5¢/kWh.`],
    ['#qtm', 'Quantity theory (MV = PQ)', 'fair', qVal, `At the median velocity since 2014 (${n.velMedian.toFixed(2)}×).`],
    ['#network', 'Network value', 'fair', n.metcalfe.v, `Fit to active addresses; the least reliable model here.`],
    ['#share', 'Store of value: all of gold', 'fair', gold / S, `Bitcoin is worth ${pct(n.goldShare.v, 1)} of gold today.`],
    ['#adoption', 'Adoption DCF (default inputs)', 'you', adPV, `Four scenarios over 10 years at a 15% discount rate.`],
    ['#reverse', 'Reverse DCF (default inputs)', 'you', rvStd, `Most you’d pay to earn 15% a year if bitcoin reaches a quarter of gold’s value in 10 years. From today’s price, 15% a year needs ${pct(P * 1.15 ** 10 * supplyIn(10) / (gold * 1.04 ** 10), 0)}.`],
    ['#options', 'Options-implied range', 'sig', [vo.lo68, vo.hi68], `${usd(vo.lo68)} to ${usd(vo.hi68)} in a year, two times in three.`]
  ];
  $('vaSb').innerHTML = rows.map(([a, nm, k, v, t]) => `<tr><td><a href="${a}">${nm}</a></td><td><span class="va-kind ${K[k][1]}">${K[k][0]}</span></td><td class="r"><b>${Array.isArray(v) ? `${usd(v[0])}–${usd(v[1])}` : v ? usd(v) : '—'}</b></td><td class="r">${Array.isArray(v) ? (P < v[0] ? 'Below the range' : P > v[1] ? 'Above the range' : 'Inside the range') : v ? vs(P, v) : '—'}</td><td>${t}</td></tr>`).join('');
  new ResizeObserver(() => draws.forEach(f => f())).observe(document.body);
}).catch(e => { console.error(e); $('vaKpis').innerHTML = '<p class="src">The valuation data could not load. Please try again later.</p>'; });
})();
