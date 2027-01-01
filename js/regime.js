// Regime map page: today's regime, the master chart, regime outcomes, trap detector, funding, and the in-browser strategy and DCA testers.
(function(){
const $ = id => document.getElementById(id); if (!$('rgToday')) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const pc = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: 0}) + '%';
const DAY = 864e5;
const RC = ['#3d8bff', '#22b8aa', '#1fae5b', '#e5484d', '#e08a00', '#8b5cf6'];
const RDESC = ['The Cycle Gauge is 25 or lower: bitcoin is cold against its own history.', 'Below the 200-day average, but the 20-week average has turned up.', 'Above the 200-day average and the 20-week average is rising.', 'Above the 200-day average with the Cycle Gauge at 75 or higher.', 'Still above the 200-day average, but the 20-week average is rolling over.', 'Below the 200-day average and the 20-week average is falling.'];
const RMEAN = ['Historically a patient buyer’s zone: choppy for months, usually higher a year later.', 'Early repair after a bear market. Mixed results: many recoveries failed.', 'The best stretch to simply hold.', 'Hot, but often still rising. Selling here has usually been early.', 'The uptrend is tiring. Results have been mixed.', 'The trend is down. Rallies often fail here (see bull traps).'];
let R, T = [], range = 'all';
const draws = [];
fetch('/data/regime.json').then(r => r.json()).then(d => {
  R = d; const t0 = Date.parse(d.start + 'T00:00:00Z'); T = d.c.map((_, i) => t0 + i * DAY);
  today(); legend(); master(); outcomes(); trapsUI(); fundingUI(); testerUI(); dcaUI();
  new ResizeObserver(() => draws.forEach(f => f())).observe(document.body);
}).catch(e => { console.error(e); $('rgToday').innerHTML = '<p>The regime map is unavailable right now.</p>'; });
const isoOf = i => new Date(T[i]).toISOString().slice(0, 10);

// ---------- today ----------
function today(){
  const L = R.c.length - 1, k = R.r[L]; let s = L; while (s > 0 && R.r[s - 1] === k) s--;
  const st = R.regStats[k], above20 = R.c[L] >= R.m140[L];
  const next = R.TS[`${above20 ? 'breakdown' : 'breakout'}-${R.c[L] >= R.m200[L] ? 'up' : 'down'}`];
  const f = R.f && R.f[L];
  $('rgToday').innerHTML = `
  <div class="rg-now" style="--rc:${RC[k]}"><span>Today’s regime</span><b>${R.names[k]}</b><small>since ${nice(isoOf(s))} · as of the ${nice(isoOf(L))} close</small><p>${RDESC[k]} ${RMEAN[k]}</p></div>
  <div class="rg-facts">
    <div><span>After past ${R.names[k]} days</span><b>${pc(st.r365)}</b><small>median over the next year; higher a year later ${st.up365}% of the time</small></div>
    <div><span>Next 20-week break</span><b>${next.rate}% traps</b><small>${above20 ? 'Breakdowns' : 'Breakouts'} in ${R.c[L] >= R.m200[L] ? 'an uptrend' : 'a downtrend'} reversed within 21 days ${next.traps} of ${next.n} times</small></div>
    <div><span>Funding (7-day average)</span><b>${f == null ? '—' : (f >= 0 ? '+' : '') + f.toFixed(4) + '%'}</b><small>${f == null ? 'no data' : f > 0.02 ? 'longs are paying up: leverage is crowded long' : f < 0 ? 'shorts are paying: crowded short' : 'calm: little leverage either way'}</small></div>
  </div>`;
}
function legend(){
  $('rgLeg').innerHTML = R.names.map((n, k) => `<span><i style="background:${RC[k]}"></i>${n}</span>`).join('') + '<span><i class="ln"></i>Price</span><span><i class="ln dash"></i>200-day avg</span>';
  $('rgRules').innerHTML = R.names.map((n, k) => `<div style="--rc:${RC[k]}"><b><i></i>${n}</b><p>${RDESC[k]}</p></div>`).join('');
}
// ---------- master chart ----------
function master(){
  BWRange.mount($('rgRng'), {first: T[0], last: T[T.length - 1], value: range, onChange: (f, k) => { range = k; drawMaster(); }});
  draws.push(drawMaster); drawMaster();
}
function drawMaster(){
  const svg = $('rgSvg'), W = svg.clientWidth || 900, small = W < 600, H = small ? 470 : 600, pl = small ? 44 : 58, pr = 10, pt = 10, pb = 22, gap = 22;
  const gH = small ? 70 : 90, fH = small ? 54 : 70, pH = H - pt - pb - gH - fH - 2 * gap;
  svg.setAttribute('height', H);
  const tEnd = T[T.length - 1], tS = BWRange.from(range, T[0], tEnd), spanD = (tEnd - tS) / DAY;
  const step = spanD <= 800 ? 1 : spanD <= 1600 ? 2 : 3, idx = []; for (let i = 0; i < T.length; i++) if (T[i] >= tS && (i % step === 0 || i === T.length - 1)) idx.push(i);
  const vals = idx.flatMap(i => [R.c[i], R.m200[i]]).filter(v => v > 0), lo = Math.log10(Math.min(...vals)) - .03, hi = Math.log10(Math.max(...vals)) + .03;
  const X = t => pl + (t - tS) / (tEnd - tS) * (W - pl - pr), Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * pH;
  const gy = pt + pH + gap, GY = g => gy + (1 - g / 100) * gH, fy = gy + gH + gap;
  const fv = R.f ? idx.map(i => R.f[i]).filter(v => v != null) : [], fm = fv.length ? Math.max(0.02, ...fv.map(Math.abs)) : 0.05, FY = v => fy + fH / 2 - v / fm * (fH / 2);
  let s = '';
  // regime shading across all panels
  let a = 0; while (a < idx.length){ let b = a; while (b + 1 < idx.length && R.r[idx[b + 1]] === R.r[idx[a]]) b++; const k = R.r[idx[a]];
    if (k != null){ const x0 = X(T[idx[a]]), x1 = X(T[idx[Math.min(b + 1, idx.length - 1)]]), w = Math.max(1, x1 - x0); s += `<rect x="${x0}" y="${pt}" width="${w}" height="${pH}" fill="${RC[k]}" opacity=".22"/><rect x="${x0}" y="${gy}" width="${w}" height="${gH}" fill="${RC[k]}" opacity=".13"/>`; }
    a = b + 1; }
  for (let e = Math.ceil(lo); e <= hi; e++) [1, 3].forEach(m => { const v = m * 10 ** e; if (Math.log10(v) > lo && Math.log10(v) < hi) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1e3 ? '$' + v / 1e3 + 'K' : '$' + v}</text>`; });
  const y0 = new Date(tS).getUTCFullYear(), y1 = new Date(tEnd).getUTCFullYear();
  if (spanD < 1100) BWRange.ticks(tS, tEnd, small).forEach(([t, l]) => s += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${l}</text>`);
  else { const st = small ? (y1 - y0 > 6 ? 3 : 1) : (y1 - y0 > 9 ? 2 : 1); for (let y = y0 + 1; y <= y1; y += st) s += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
  const path = (arr, f) => { let d = '', pen = false; idx.forEach(i => { const v = arr[i]; if (v == null){ pen = false; return; } d += (pen ? 'L' : 'M') + X(T[i]).toFixed(1) + ' ' + f(v).toFixed(1); pen = true; }); return d; };
  s += `<path d="${path(R.m200, Y)}" class="rg-ma"/><path d="${path(R.c, Y)}" class="rg-px"/>`;
  [0, 25, 75, 100].forEach(g => { s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${GY(g)}" y2="${GY(g)}"/><text x="${pl - 6}" y="${GY(g) + 4}" text-anchor="end">${g}</text>`; });
  s += `<text x="${pl + 4}" y="${gy - 7}" class="rg-pt">Cycle Gauge</text><path d="${path(R.g, GY)}" fill="none" stroke="#f7931a" stroke-width="1.5"/>`;
  s += `<text x="${pl + 4}" y="${fy - 7}" class="rg-pt">Funding, 7-day average${fv.length ? '' : ': from 2020'}</text><line class="gl" x1="${pl}" x2="${W - pr}" y1="${FY(0)}" y2="${FY(0)}"/>`;
  if (fv.length){ const bw = Math.max(1, (W - pl - pr) / idx.length); idx.forEach(i => { const v = R.f[i]; if (v == null) return; s += `<rect x="${X(T[i]) - bw / 2}" y="${Math.min(FY(v), FY(0))}" width="${bw}" height="${Math.max(.5, Math.abs(FY(v) - FY(0)))}" fill="${v >= 0 ? '#1fae5b' : '#e5484d'}" opacity=".8"/>`; }); s += `<text x="${pl - 6}" y="${FY(fm) + 8}" text-anchor="end">+${fm.toFixed(3)}%</text><text x="${pl - 6}" y="${FY(-fm)}" text-anchor="end">−${fm.toFixed(3)}%</text>`; }
  s += `<line id="rgCur" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="currentColor" stroke-opacity=".5" style="display:none"/>`;
  s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
  const tip = $('rgTip'), cur = $('rgCur');
  svg.onpointermove = e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width; if (x < pl || x > W - pr){ tip.hidden = true; cur.style.display = 'none'; return; }
    const t = tS + (x - pl) / (W - pl - pr) * (tEnd - tS), i = Math.max(0, Math.min(T.length - 1, Math.round((t - T[0]) / DAY))), k = R.r[i];
    cur.setAttribute('x1', X(T[i])); cur.setAttribute('x2', X(T[i])); cur.style.display = '';
    tip.innerHTML = `<b>${nice(isoOf(i))}</b>${usd(R.c[i])}<br><span style="color:${k == null ? '#888' : RC[k]};font-weight:700">${k == null ? '—' : R.names[k]}</span> · gauge ${R.g[i] ?? '—'}${R.f && R.f[i] != null ? `<br>funding ${R.f[i].toFixed(4)}%` : ''}`;
    tip.hidden = false; tip.style.left = Math.min(b.width - 190, e.clientX - b.left + 14) + 'px'; tip.style.top = '24px'; };
  svg.onpointerleave = () => { tip.hidden = true; cur.style.display = 'none'; };
}
// ---------- outcomes ----------
function outcomes(){
  $('rgOut').innerHTML = R.regStats.map((r, k) => `<tr><td><b style="color:${RC[k]}">${r.name}</b></td><td class="r">${r.share}%</td><td class="r ${r.r90 >= 0 ? 'pos' : 'neg'}">${pc(r.r90)}</td><td class="r ${r.r365 >= 0 ? 'pos' : 'neg'}">${pc(r.r365)}</td><td class="r">${r.up365}%</td></tr>`).join('');
}
// ---------- traps ----------
function trapsUI(){
  const c = (key, title, txt) => { const t = R.TS[key]; return `<div class="rg-card"><span>${title}</span><b>${t.rate}% traps</b><p>${t.traps} of ${t.n} ${txt}</p></div>`; };
  $('rgTrapCards').innerHTML = c('breakout-down', 'Breakouts in a downtrend', 'reversed within 21 days. Bull traps are the norm in bear markets.') + c('breakdown-up', 'Breakdowns in an uptrend', 'reversed within 21 days. A coin flip.') + c('breakdown-down', 'Breakdowns in a downtrend', 'reversed within 21 days.') + c('breakout-up', 'Breakouts in an uptrend', 'reversed within 21 days. Usually real.');
  const rows = R.traps.slice().reverse(), render = n => { $('rgTrapT').innerHTML = rows.slice(0, n).map(t => `<tr><td>${nice(t.date)}</td><td>${t.kind === 'breakdown' ? 'Broke below' : 'Broke above'}</td><td>${t.trend === 'up' ? 'Uptrend' : 'Downtrend'}</td><td>${t.trap == null ? '<span class="mut">Too early</span>' : t.trap ? `<b class="rg-trap">Trap</b> <span class="mut">${t.days}d</span>` : 'Held'}</td><td class="r">${usd(t.price)}</td><td class="r ${t.r90 >= 0 ? 'pos' : 'neg'}">${t.r90 == null ? '—' : pc(t.r90)}</td></tr>`).join(''); $('rgTrapMore').hidden = n >= rows.length; };
  render(12); $('rgTrapMore').onclick = () => render(rows.length);
}
// ---------- funding ----------
function fundingUI(){
  const ft = R.fundTest; if (!ft){ $('rgFund').innerHTML = '<p>Funding data is not available right now.</p>'; return; }
  const row = (lab, a, b) => `<tr><td>${lab}</td><td class="r">${a.rate == null ? '—' : a.rate + '%'} <span class="mut">(${a.n})</span></td><td class="r">${b.rate == null ? '—' : b.rate + '%'} <span class="mut">(${b.n})</span></td></tr>`;
  const oi = R.oi && R.oi.v.length ? R.oi.v[R.oi.v.length - 1] : null;
  $('rgFund').innerHTML = `<div class="scroll"><table class="tbl"><thead><tr><th>Share that became traps</th><th class="r">Funding above normal</th><th class="r">Funding below normal</th></tr></thead><tbody>${row('Breakouts above the 20-week', ft.breakoutHigh, ft.breakoutLow)}${row('Breakdowns below the 20-week', ft.breakdownHigh, ft.breakdownLow)}</tbody></table></div>
  <p class="src">${ft.events} breaks since ${nice(ft.since)}, split at the median funding rate (${ft.median}% per 8 hours). Numbers in brackets are how many breaks.${oi ? ` Open interest across the venues we can reach today: about $${(oi / 1e9).toFixed(2)}B; daily history started ${nice(R.oi.d[0])}.` : ''}</p>`;
}
// ---------- strategy tester ----------
const PRESETS = [
  ['Buy and hold', {type: 'hold'}],
  ['Trend filter', {type: 'trend', ma: 'm200', below: 0, freq: 'daily'}],
  ['Trend filter, weekly', {type: 'trend', ma: 'm200', below: 0, freq: 'weekly', confirm: 2}],
  ['Regime, long only', {type: 'regime', map: [1, 1, 1, 0, 0, 0], freq: 'daily'}],
  ['Regime, weekly', {type: 'regime', map: [1, 1, 1, 0, 0, 0], freq: 'weekly', confirm: 2}],
  ['Regime, long and short', {type: 'regime', map: [1, 1, 1, 0, -1, -1], freq: 'weekly', confirm: 2}],
  ['Gauge under 75', {type: 'gauge', gmax: 75, freq: 'daily'}]
];
let ST = {type: 'trend', ma: 'm200', below: 0, freq: 'weekly', confirm: 2, map: [1, 1, 1, 0, 0, 0], gmax: 75, from: 2012, fee: 0.25};
function testerUI(){
  $('rgPresets').innerHTML = PRESETS.map(([n], i) => `<button type="button" data-p="${i}">${n}</button>`).join('');
  $('rgPresets').onclick = e => { const b = e.target.closest('button'); if (!b) return; ST = {...ST, map: [1, 1, 1, 0, 0, 0], confirm: 1, freq: 'daily', ...JSON.parse(JSON.stringify(PRESETS[+b.dataset.p][1]))}; form(); run(); };
  const yrs = []; for (let y = new Date(T[0]).getUTCFullYear() + 1; y <= 2024; y++) yrs.push(y);
  $('rgForm').innerHTML = `
    <label><span>Signal</span><select data-k="type"><option value="hold">Buy and hold</option><option value="trend">Trend line</option><option value="regime">Regime map</option><option value="gauge">Cycle Gauge</option></select></label>
    <label class="rg-o rg-trend"><span>Trend line</span><select data-k="ma"><option value="m50">50-day average</option><option value="m100">100-day average</option><option value="m140">20-week average</option><option value="m200">200-day average</option></select></label>
    <label class="rg-o rg-trend"><span>When price is below it</span><select data-k="below"><option value="0">Sell to cash</option><option value="-1">Go short</option></select></label>
    <label class="rg-o rg-gauge"><span>Hold while gauge is under</span><input type="number" data-k="gmax" min="30" max="100" step="5"></label>
    <label class="rg-o rg-sig"><span>Decide</span><select data-k="freq"><option value="daily">Every day</option><option value="weekly">Weekly (Sunday close)</option></select></label>
    <label class="rg-o rg-sig rg-wk"><span>Weeks in a row to confirm</span><select data-k="confirm"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
    <label><span>Start</span><select data-k="from">${yrs.map(y => `<option value="${y}">January ${y}</option>`).join('')}</select></label>
    <label><span>Cost per trade</span><div class="money suf"><input type="number" data-k="fee" min="0" max="2" step="0.05"><b>%</b></div></label>
    <div class="rg-o rg-regime rg-map">${R.names.map((n, k) => `<label><span style="color:${RC[k]}">${n}</span><select data-m="${k}"><option value="1">Long</option><option value="0">Cash</option><option value="-1">Short</option></select></label>`).join('')}</div>`;
  $('rgForm').addEventListener('input', e => { const k = e.target.dataset.k, m = e.target.dataset.m;
    if (m != null) ST.map[+m] = +e.target.value; else if (k) ST[k] = ['ma', 'type', 'freq'].includes(k) ? e.target.value : +e.target.value;
    form(true); run(); });
  form(); run(); draws.push(run);
}
function form(keepFocus){
  const f = $('rgForm');
  f.querySelectorAll('[data-k]').forEach(el => { if (keepFocus && el === document.activeElement) return; el.value = String(ST[el.dataset.k]); });
  f.querySelectorAll('[data-m]').forEach(el => el.value = String(ST.map[+el.dataset.m]));
  f.querySelectorAll('.rg-o').forEach(el => { const t = ST.type; el.hidden = !(el.classList.contains('rg-' + t) || (el.classList.contains('rg-sig') && t !== 'hold')) || (el.classList.contains('rg-wk') && ST.freq !== 'weekly'); });
}
function signal(){
  const n = T.length, raw = new Array(n).fill(0);
  for (let i = 0; i < n; i++){
    if (ST.type === 'hold') raw[i] = 1;
    else if (ST.type === 'trend'){ const m = R[ST.ma][i]; raw[i] = m == null ? 0 : R.c[i] >= m ? 1 : ST.below; }
    else if (ST.type === 'regime') raw[i] = R.r[i] == null ? 0 : ST.map[R.r[i]];
    else raw[i] = R.g[i] != null && R.g[i] < ST.gmax ? 1 : 0;
  }
  if (ST.type === 'hold' || ST.freq !== 'weekly') return raw;
  const out = new Array(n).fill(0); let pos = 0, cand = null, cnt = 0;
  for (let i = 0; i < n; i++){ if (new Date(T[i]).getUTCDay() === 0){ const p = raw[i]; if (p === pos){ cand = null; cnt = 0; } else if (p === cand){ if (++cnt >= ST.confirm){ pos = p; cand = null; cnt = 0; } } else { cand = p; cnt = 1; if (cnt >= ST.confirm){ pos = p; cand = null; cnt = 0; } } } out[i] = pos; }
  return out;
}
function backtest(pos, a, b){
  let eq = 1, p = 0, trades = 0, inMkt = 0, pk = 1, dd = 0; const curve = [];
  for (let i = a; i <= b; i++){
    if (i > a) eq *= 1 + p * (R.c[i] / R.c[i - 1] - 1);
    const q = pos[i]; if (q !== p){ eq *= 1 - ST.fee / 100 * Math.abs(q - p); trades++; p = q; }
    if (eq < 0) eq = 0; if (p !== 0) inMkt++; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); curve.push(eq);
  }
  const yrs = (T[b] - T[a]) / (365.25 * DAY);
  return {curve, mult: eq, cagr: (Math.pow(Math.max(eq, 1e-9), 1 / yrs) - 1) * 100, dd: dd * 100, trades, inMkt: inMkt / (b - a + 1) * 100};
}
function run(){
  if (!R) return;
  const a = Math.max(0, T.findIndex(t => t >= Date.UTC(ST.from, 0, 1))), b = T.length - 1, split = T.findIndex(t => t >= Date.UTC(2019, 0, 1));
  const pos = signal(), hold = new Array(T.length).fill(1), A = backtest(pos, a, b), H = backtest(hold, a, b);
  const parts = ST.from < 2019 ? [[a, split - 1, ST.from === 2018 ? '2018' : `${ST.from}–2018`], [split, b, '2019–today']] : [[a, b, `${ST.from}–today`]];
  const fx = v => v >= 100 ? '$' + Math.round(v).toLocaleString('en-US') : '$' + v.toFixed(2);
  const row = (lab, x, y) => `<tr><td>${lab}</td><td class="r"><b>${x}</b></td><td class="r">${y}</td></tr>`;
  const tie = Math.abs(A.mult / H.mult - 1) < 0.005;
  $('rgRes').innerHTML = `<div class="rg-win ${tie ? 'tie' : A.mult > H.mult ? 'up' : 'down'}"><b>${tie ? 'Matched' : A.mult > H.mult ? 'Beat' : 'Trailed'} buy and hold</b><span>$1 became ${fx(A.mult)} vs ${fx(H.mult)} since January ${ST.from}</span></div>
  <div class="scroll"><table class="tbl"><thead><tr><th></th><th class="r">Your rule</th><th class="r">Buy and hold</th></tr></thead><tbody>
  ${row('$1 became', fx(A.mult), fx(H.mult))}${row('Per year', A.cagr.toFixed(1) + '%', H.cagr.toFixed(1) + '%')}${row('Worst drop', A.dd.toFixed(0) + '%', H.dd.toFixed(0) + '%')}${row('Trades', A.trades, 1)}${row('Time in the market', A.inMkt.toFixed(0) + '%', '100%')}
  ${parts.map(([x, y, lab]) => { const p = backtest(pos, x, y), h = backtest(hold, x, y); return row(`${lab}: per year / worst drop`, `${p.cagr.toFixed(0)}% / ${p.dd.toFixed(0)}%`, `${h.cagr.toFixed(0)}% / ${h.dd.toFixed(0)}%`); }).join('')}
  </tbody></table></div><p class="src">Trades happen at the daily close, with a ${ST.fee}% cost each time the position changes (a flip from long to short counts twice). Shorts assume no funding costs or liquidation, which flatters them. Taxes are not included; every sell is a taxable event.</p>`;
  drawEq(A.curve, H.curve, a);
}
function drawEq(c1, c2, a){
  const svg = $('rgEq'), W = svg.clientWidth || 800, H = W < 600 ? 260 : 320, pl = 56, pr = 10, pt = 10, pb = 24, n = c1.length;
  const all = c1.concat(c2).filter(v => v > 0), lo = Math.log10(Math.max(1e-3, Math.min(...all, .5))), hi = Math.log10(Math.max(...all, 2));
  const X = k => pl + k / (n - 1) * (W - pl - pr), Y = v => pt + (1 - (Math.log10(Math.max(v, 1e-3)) - lo) / (hi - lo)) * (H - pt - pb);
  let s = ''; for (let e = Math.ceil(lo); e <= hi; e++) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(10 ** e)}" y2="${Y(10 ** e)}"/><text x="${pl - 6}" y="${Y(10 ** e) + 4}" text-anchor="end">$${(10 ** e).toLocaleString('en-US')}</text>`;
  const y0 = new Date(T[a]).getUTCFullYear(), y1 = new Date(T[T.length - 1]).getUTCFullYear(), st = W < 600 ? 3 : 2;
  for (let y = y0 + 1; y <= y1; y += st){ const k = Math.round((Date.UTC(y, 0, 1) - T[a]) / DAY); if (k > 0 && k < n) s += `<text x="${X(k)}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
  const p = c => c.map((v, k) => k % 3 && k !== n - 1 ? '' : (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  s += `<path d="${p(c2)}" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="2"/><path d="${p(c1)}" fill="none" stroke="#f7931a" stroke-width="2.2"/>`;
  s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

  svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
}
// ---------- DCA tester ----------
// Gauge zones match the words used across the site: very cold under 15, cold 15–35, neutral 35–65, warm 65–85, hot 85 and up.
const ZONES = [[0, 15, 'Very cold (under 15)'], [15, 35, 'Cold (15–35)'], [35, 65, 'Neutral (35–65)'], [65, 85, 'Warm (65–85)'], [85, 101, 'Hot (85 and up)']];
const DPRE = {steady: [3, 2, 1, 0.5, 0], aggressive: [5, 2, 1, 0, 0], gentle: [2, 1.5, 1, 1, 0.5]};
const zoneOf = g => g == null ? 2 : ZONES.findIndex(z => g >= z[0] && g < z[1]);
let DC = {amt: 100, from: 2014, rule: 'gauge', freq: 'w', m: DPRE.steady.slice()};
try { const s = JSON.parse(localStorage.getItem('bw-dca')); if (s && Array.isArray(s.m) && s.m.length === 5) DC = Object.assign(DC, s); } catch(e){}
let dChart;
function dcaUI(){
  const yrs = []; for (let y = new Date(T[0]).getUTCFullYear() + 1; y <= 2025; y++) yrs.push(y);
  $('rgDcaForm').innerHTML = `<label><span>Base buy</span><div class="money"><b>$</b><input type="number" data-d="amt" min="5" step="5" value="${DC.amt}"></div></label>
    <label><span>How often</span><select data-d="freq"><option value="w"${DC.freq === 'w' ? ' selected' : ''}>Every week</option><option value="m"${DC.freq === 'm' ? ' selected' : ''}>Every month</option></select></label>
    <label><span>Starting</span><select data-d="from">${yrs.map(y => `<option value="${y}"${y === DC.from ? ' selected' : ''}>January ${y}</option>`).join('')}</select></label>
    <label><span>Compare plain DCA with</span><select data-d="rule"><option value="gauge"${DC.rule === 'gauge' ? ' selected' : ''}>Cycle Gauge weights (yours)</option><option value="regime"${DC.rule === 'regime' ? ' selected' : ''}>Regime weights</option></select></label>`;
  $('rgDcaForm').addEventListener('input', e => { const k = e.target.dataset.d; if (!k) return; DC[k] = k === 'rule' || k === 'freq' ? e.target.value : +e.target.value; multUI(); dca(); });
  $('rgDcaMult').addEventListener('input', e => { const k = e.target.dataset.z; if (k == null) return; DC.m[+k] = Math.max(0, +e.target.value || 0); dca(); });
  $('rgDcaMult').addEventListener('click', e => { const b = e.target.closest('[data-pre]'); if (!b) return; DC.m = DPRE[b.dataset.pre].slice(); multUI(); dca(); });
  multUI(); dca();
}
function multUI(){
  if (DC.rule !== 'gauge'){ $('rgDcaMult').innerHTML = '<p class="src">Regime weights: 2× in Accumulation and Recovery, 1× in Bull and Bear, nothing in Euphoria and Distribution.</p>'; return; }
  $('rgDcaMult').innerHTML = `<p class="rg-mh">Multiply the base buy when the Cycle Gauge is…</p><div class="rg-mz">${ZONES.map((z, k) => `<label><span>${z[2]}</span><div class="money suf"><input type="number" data-z="${k}" min="0" step="0.25" value="${DC.m[k]}" aria-label="Multiplier when ${z[2]}"><b>×</b></div></label>`).join('')}</div>
    <div class="rg-mp"><span class="src">Presets:</span>${Object.keys(DPRE).map(k => `<button type="button" data-pre="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>`;
}
function dca(){
  try { localStorage.setItem('bw-dca', JSON.stringify(DC)); } catch(e){}
  const a = T.findIndex(t => t >= Date.UTC(DC.from, 0, 1)), L = T.length - 1, mon = DC.freq === 'm';
  const buyDays = []; for (let i = a; i <= L; i++){ if (mon ? new Date(T[i]).getUTCDate() === 1 : (i - a) % 7 === 0) buyDays.push(i); }
  const gm = g => DC.m[zoneOf(g)], rm = k => k == null ? 1 : [2, 2, 1, 0, 0, 1][k];
  const sim = mult => { let cash = 0, btc = 0, put = 0, j = 0; const held = new Array(T.length).fill(null), zone = ZONES.map(() => ({n: 0, sp: 0, btc: 0}));
    for (let i = a; i <= L; i++){ if (buyDays[j] === i){ j++; cash += DC.amt; put += DC.amt; const sp = Math.min(cash, DC.amt * mult(i)); const got = sp * 0.995 / R.c[i]; btc += got; cash -= sp;
        const z = zone[zoneOf(R.g[i])]; z.n++; z.sp += sp; z.btc += got; } held[i] = btc; }
    return {put, btc, cash, val: btc * R.c[L] + cash, avg: btc ? (put - cash) / btc : 0, held, zone}; };
  const P = sim(() => 1), Q = sim(DC.rule === 'gauge' ? i => gm(R.g[i]) : i => rm(R.r[i]));
  const per = mon ? 'month' : 'week', lab = DC.rule === 'gauge' ? 'Gauge-weighted' : 'Regime-weighted';
  const rule = DC.rule === 'gauge' ? ZONES.map((z, k) => `${DC.m[k]}× ${z[2].split(' (')[0].toLowerCase()}`).join(', ') : '2× in Accumulation and Recovery, 1× in Bull and Bear, nothing in Euphoria and Distribution';
  const more = (Q.btc / P.btc - 1) * 100;
  const card = (n, r, x, best) => `<div class="rg-card${best ? ' best' : ''}"><span>${n}</span><b>${usd(x.val)}</b><p>${x.btc.toFixed(x.btc < 1 ? 4 : 2)} BTC at an average ${usd(x.avg)}${x.cash > 1 ? ` + ${usd(x.cash)} unspent` : ''}</p><small>${r}</small></div>`;
  $('rgDcaRes').innerHTML = card('Plain DCA', `${usd(DC.amt)} every ${per}`, P, P.val >= Q.val) + card(lab, rule, Q, Q.val > P.val) +
    `<div class="rg-card"><span>Difference in bitcoin</span><b class="${more >= 0 ? 'up' : 'dn'}">${more >= 0 ? '+' : '−'}${Math.abs(more).toFixed(1)}%</b><p>${lab} ended with ${Math.abs(Q.btc - P.btc).toFixed(4)} BTC ${more >= 0 ? 'more' : 'less'}.</p></div>` +
    `<p class="src" style="grid-column:1/-1">${usd(P.put)} set aside in total for each. Money a rule doesn’t spend waits as cash and is spent later. 0.5% buying cost.</p>`;
  const L2 = R.c.length - 1, gNow = R.g[L2], kNow = zoneOf(gNow);
  $('rgDcaNow').innerHTML = DC.rule === 'gauge' ? `<b>This ${per}:</b> the Cycle Gauge is ${Math.round(gNow)}, ${ZONES[kNow][2].split(' (')[0].toLowerCase()}. Your plan buys <b>${usd(DC.amt * DC.m[kNow])}</b> (${DC.m[kNow]}× your base).` : '';
  $('rgDcaTbl').innerHTML = DC.rule === 'gauge' ? ZONES.map((z, k) => { const x = Q.zone[k]; return `<tr><td>${z[2]}</td><td class="r">${DC.m[k]}×</td><td class="r">${x.n}</td><td class="r">${usd(x.sp)}</td><td class="r">${x.btc ? usd(x.sp * 0.995 / x.btc) : '—'}</td></tr>`; }).join('') : '<tr><td colspan="5" class="src">Zone breakdown shows for Cycle Gauge weights.</td></tr>';
  const spec = {X: T, height: [320, 260], xMin: T[a], left: {label: 'Bitcoin held (BTC)', fmt: {dec: 3}}, right: {log: true, label: 'Price', fmt: {money: true}},
    series: [{type: 'line', name: lab, y: Q.held, color: '#f7931a', width: 2.2, fmt: {dec: 4}}, {type: 'line', name: 'Plain DCA', y: P.held, color: '#4da3ff', width: 2, fmt: {dec: 4}}, {type: 'line', axis: 'right', name: 'BTC price', y: R.c, color: '#8a8a94', width: 1, fmt: {money: true}}]};
  if (window.BWChart){ const first = !dChart; dChart = BWChart.create($('rgDcaChart'), spec); if (first) new ResizeObserver(() => dChart.draw()).observe($('rgDcaChart')); }
}
})();
