// Career stack projector: basic pay over a military career (2026 tables, 2027 raise, then your raise
// assumption), the TSP with the BRS match, a monthly bitcoin stack under several growth assumptions,
// continuation pay and the retirement pension. Mounts into #careerApp. Needs js/pay-data.js.
(function(){
const root = document.getElementById('careerApp'); if (!root || !window.BW_PAY) return;
const P = window.BW_PAY, $ = s => root.querySelector(s);
const usd = v => (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
const big = v => Math.abs(v) >= 1e6 ? '$' + (v / 1e6).toLocaleString('en-US', {maximumFractionDigits: 2}) + 'M' : usd(v);
const PATHS = {
  enlisted: {label: 'Enlisted', grades: ['E-1', 'E-2', 'E-3', 'E-4', 'E-5', 'E-6', 'E-7', 'E-8', 'E-9'], when: [0, 0.5, 1, 2, 4.5, 9, 14, 18, 21]},
  warrant: {label: 'Warrant officer', grades: ['W-1', 'W-2', 'W-3', 'W-4', 'W-5'], when: [0, 2, 8, 14, 20]},
  officer: {label: 'Commissioned officer', grades: ['O-1', 'O-2', 'O-3', 'O-4', 'O-5', 'O-6'], when: [0, 2, 4, 10, 16, 22]}
};
const KEY = 'bw-career';
let S = {path: 'officer', grade: 'O-2', yos: 2, serve: 20, raise: 3, tsp: 5, brs: 'brs', tspRet: 6, stack: 5, growth: 15, cp: 'no', when: null};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
if (!S.when || S.when.length !== PATHS[S.path].when.length) S.when = PATHS[S.path].when.slice();
let BTC = null, CGR = '';

function ui(){
  const pa = PATHS[S.path];
  root.innerHTML = `
  <form class="calc2" onsubmit="return false">
    <label><span>Career path</span><select data-k="path">${Object.entries(PATHS).map(([k, v]) => `<option value="${k}"${k === S.path ? ' selected' : ''}>${v.label}</option>`).join('')}</select></label>
    <label><span>Current pay grade</span><select data-k="grade">${pa.grades.map(g => `<option${g === S.grade ? ' selected' : ''}>${g}</option>`).join('')}</select></label>
    <label><span>Years of service now</span><input type="number" data-k="yos" min="0" max="39" step="0.5" value="${S.yos}"></label>
    <label><span>Years you plan to serve in total</span><input type="number" data-k="serve" min="1" max="40" step="1" value="${S.serve}"><small>20 or more earns the retirement pension.</small></label>
    <label><span>Retirement system</span><select data-k="brs"><option value="brs"${S.brs === 'brs' ? ' selected' : ''}>Blended (BRS): match + 2.0% pension</option><option value="legacy"${S.brs === 'legacy' ? ' selected' : ''}>Legacy High-3: 2.5% pension, no match</option></select></label>
    <label><span>Your TSP contribution</span><div class="money suf"><input type="number" data-k="tsp" min="0" max="60" step="1" value="${S.tsp}"><b>% of base</b></div><small>5% collects the full BRS match.</small></label>
    <label><span>TSP return assumption</span><div class="money suf"><input type="number" data-k="tspRet" min="-5" max="15" step="0.5" value="${S.tspRet}"><b>%/yr</b></div><small>The C Fund averaged about 10%/yr since 1988; 6% is a cautious long-run guess.</small></label>
    <label><span>Pay raise after 2027</span><div class="money suf"><input type="number" data-k="raise" min="0" max="10" step="0.5" value="${S.raise}"><b>%/yr</b></div><small>2027 uses the planned raise, not yet confirmed by DFAS.</small></label>
  </form>
  <div class="mixbox"><div class="mixh"><span>Stack <b id="stkPct">${S.stack}%</b> of basic pay in bitcoin every month</span><b id="stkAmt"></b></div><input type="range" data-k="stack" min="0" max="30" step="1" value="${S.stack}" aria-label="Percent of basic pay to bitcoin">
    <div class="mixh" style="margin-top:12px"><span>Assume bitcoin grows <b id="grPct">${S.growth}%</b> a year</span><b class="src">past 4-year average: <span id="cgr">${CGR || '…'}</span></b></div><input type="range" data-k="growth" min="-20" max="50" step="1" value="${S.growth}" aria-label="Bitcoin growth assumption">
    <label class="ck"><input type="checkbox" data-k="cp"${S.cp === 'yes' ? ' checked' : ''}> Put BRS continuation pay into bitcoin too</label></div>
  <details class="cr-tl"><summary>Promotion timeline (edit the years)</summary><p class="src">Typical years of service when each grade is reached. Real timing varies by branch, career field and selection boards.</p><div class="cr-grid">${pa.grades.map((g, i) => `<label><span>${g}</span><input type="number" data-w="${i}" min="0" max="40" step="0.5" value="${S.when[i]}"></label>`).join('')}</div></details>
  <div class="res3" id="res"></div>
  <figure class="chartbox"><figcaption>What you'd have each year of service <small>nominal dollars</small></figcaption><div id="chart"></div><div class="leg" id="leg"></div></figure>
  <div id="scen"></div>
  <p class="src" id="note"></p>`;
  calc();
}
function gradeAt(yos){
  const pa = PATHS[S.path]; let g = pa.grades[0];
  pa.grades.forEach((x, i) => { if (yos >= +S.when[i]) g = x; });
  const cur = pa.grades.indexOf(S.grade); if (pa.grades.indexOf(g) < cur) g = S.grade;  // never below where you are now
  return g;
}
function basic(g, yos, yr){
  const row = P.basic[g]; let i = 0; P.cols.forEach((c, k) => { if (yos >= c) i = k; });
  let v = row[i] || row.find(x => x > 0); if (g === 'E-1' && yos < 0.34) v = P.e1Under4mo;
  if (yr >= 2027) v = P.plan2027(g, v);
  if (yr > 2027) v *= Math.pow(1 + (+S.raise || 0) / 100, yr - 2027);
  return v;
}
function run(growth){
  const y0 = +S.yos || 0, end = Math.max(y0 + 1 / 12, Math.min(40, +S.serve || 20)), months = Math.round((end - y0) * 12);
  const r = (+S.tsp || 0) / 100, brs = S.brs === 'brs';
  const match = brs ? 0.01 + Math.min(r, 0.03) + Math.max(0, Math.min(r, 0.05) - 0.03) * 0.5 : 0;
  const tm = Math.pow(1 + (+S.tspRet || 0) / 100, 1 / 12), gm = Math.pow(1 + growth / 100, 1 / 12);
  let tsp = 0, you = 0, gov = 0, sats = 0, cash = 0, pay = 0, px = BTC, cpPaid = 0, last36 = [], cpDone = y0 >= 12;
  const path = [], start = new Date(); start.setUTCDate(1);
  for (let m = 0; m < months; m++){
    const yos = y0 + m / 12, yr = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1 + m, 1)).getUTCFullYear();
    const g = gradeAt(yos), b = basic(g, yos, yr);
    pay += b; last36.push(b); if (last36.length > 36) last36.shift();
    tsp = tsp * tm + b * (r + match); you += b * r; gov += b * match;
    px *= gm; const put = b * (+S.stack || 0) / 100; sats += put / px * 1e8; cash += put;
    if (brs && !cpDone && yos >= 12){ cpDone = true; cpPaid = 2.5 * b; if (S.cp === 'yes'){ sats += cpPaid / px * 1e8; cash += cpPaid; } }
    if ((m + 1) % 12 === 0 || m === months - 1) path.push([yos + 1 / 12, tsp, sats / 1e8 * px, g]);
  }
  const yrs = end, hi3 = last36.reduce((a, b) => a + b, 0) / Math.max(1, last36.length);
  const pension = yrs >= 20 ? (brs ? 0.02 : 0.025) * Math.floor(yrs) * hi3 * 12 : 0;
  return {tsp, you, gov, sats, cash, btcVal: sats / 1e8 * px, px, pay, pension, path, end, cpPaid, finalGrade: path.length ? path[path.length - 1][3] : S.grade, hi3};
}
function calc(){
  if (!BTC){ $('#res').innerHTML = '<p class="src">Loading the bitcoin price…</p>'; return; }
  const R = run(+S.growth), F = run(0);
  $('#stkAmt').textContent = `≈ ${usd(R.pay * (+S.stack || 0) / 100 / Math.max(1, (R.end - S.yos) * 12))}/mo on average`;
  $('#res').innerHTML = `
  <div class="a"><span>TSP at separation</span><b>${big(R.tsp)}</b><small>${usd(R.you)} from you${R.gov ? ` + ${usd(R.gov)} matched` : ''}, growing ${S.tspRet}%/yr</small></div>
  <div class="m"><span>Bitcoin stack</span><b>${big(R.btcVal)}</b><small>${(R.sats / 1e8).toLocaleString('en-US', {maximumFractionDigits: 3})} BTC from ${usd(R.cash)} stacked, at ${S.growth}%/yr growth</small><div class="kv"><span>If the price never moves</span><b>${big(F.btcVal)}</b><span>Price at the end</span><b>${big(R.px)}</b></div></div>
  <div class="z"><span>${R.pension ? 'Retirement pension' : 'Pension'}</span><b>${R.pension ? usd(R.pension) + '/yr' : 'None'}</b><small>${R.pension ? `${S.brs === 'brs' ? '2.0' : '2.5'}% × ${Math.floor(R.end)} years × high-3 of ${usd(R.hi3)}/mo. In future dollars; paid for life with yearly cost-of-living raises.` : `Retiring needs 20 years; you'd serve ${+(+R.end).toFixed(1)}.`}</small>${R.cpPaid ? `<div class="kv"><span>Continuation pay at 12 years</span><b>${usd(R.cpPaid)}</b></div>` : ''}</div>`;
  draw(R, F);
  const sc = [-10, 0, 10, 20, 30].map(gr => [gr, run(gr)]);
  $('#scen').innerHTML = `<table class="tbl"><caption class="src" style="text-align:left;padding:0 0 6px">The same stack under different bitcoin growth rates, at separation (${R.finalGrade}, ${Math.floor(R.end)} years):</caption><thead><tr><th>Bitcoin grows</th><th>BTC price at the end</th><th>Stack value</th><th>vs. your TSP</th></tr></thead><tbody>${sc.map(([gr, x]) => `<tr${gr === +S.growth ? ' class="on-row"' : ''}><td>${gr}%/yr</td><td>${big(x.px)}</td><td><b>${big(x.btcVal)}</b></td><td class="${x.btcVal >= R.tsp ? 'pos' : 'neg'}">${x.btcVal >= R.tsp ? '+' : '−'}${big(Math.abs(x.btcVal - R.tsp))}</td></tr>`).join('')}</tbody></table>`;
  $('#note').innerHTML = `A projection, not a prediction. Uses the 2026 basic pay tables, the planned 2027 raise (7% for E-1 to E-5, 6% for E-6 to O-3, 5% for O-4 and above; not yet confirmed by DFAS), then ${S.raise}%/yr. Excludes BAH, BAS, special pays, bonuses, taxes and inflation. Grades follow the promotion timeline above. Bitcoin starts at ${big(BTC)}, the latest daily close. Bitcoin is volatile: the growth slider is an assumption, not a forecast, and real paths swing far above and below a smooth line.`;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
}
function draw(R, F){
  const el = $('#chart'), W = Math.max(300, el.clientWidth || 800), H = W < 600 ? 260 : 320, pl = 62, pr = 14, pt = 12, pb = 28;
  const L = [[R.path.map(p => [p[0], p[1]]), '#8fa8ff', 'TSP', ''], [R.path.map(p => [p[0], p[2]]), '#f7931a', `Bitcoin at ${S.growth}%/yr`, ''], [F.path.map(p => [p[0], p[2]]), '#f7931a', 'Bitcoin, flat price', '5 5']];
  const all = L.flatMap(l => l[0].map(p => p[1])), mx = Math.max(10, ...all) * 1.08, x0 = +S.yos || 0, x1 = R.end;
  const X = v => pl + (v - x0) / Math.max(0.1, x1 - x0) * (W - pl - pr), Y = v => pt + (1 - v / mx) * (H - pt - pb);
  const step = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8].find(s => mx / s <= 5) || 1e8, ticks = []; for (let v = 0; v <= mx; v += step) ticks.push(v);
  const fmt = v => v >= 1e6 ? '$' + v / 1e6 + 'M' : v >= 1e3 ? '$' + v / 1e3 + 'K' : '$' + v;
  const xt = []; for (let y = Math.ceil(x0); y <= x1; y += x1 - x0 > 16 ? 4 : 2) xt.push(y);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${fmt(v)}</text>`).join('')}
    ${xt.map(y => `<text x="${X(y)}" y="${H - 8}" text-anchor="middle" class="ax">${y}y</text>`).join('')}
    ${L.map(([pts, c, , d]) => `<polyline fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="${d}" stroke-linejoin="round" points="${[[x0, 0], ...pts].map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>`).join('')}${`<text class="bw-credit" x="${pl + 8}" y="${pt + 18}">Charts by <tspan>Keys and Bones</tspan></text>`}</svg>`;
  $('#leg').innerHTML = L.map(([, c, l, d]) => `<span><i style="background:${d ? 'repeating-linear-gradient(90deg,' + c + ' 0 4px,transparent 4px 7px)' : c}"></i>${l}</span>`).join('');
}
root.addEventListener('input', e => {
  const k = e.target.dataset.k, w = e.target.dataset.w;
  if (w != null){ S.when[+w] = e.target.value; calc(); return; }
  if (!k) return;
  S[k] = e.target.type === 'checkbox' ? (e.target.checked ? 'yes' : 'no') : e.target.value;
  if (k === 'path'){ S.when = PATHS[S.path].when.slice(); S.grade = PATHS[S.path].grades[0]; ui(); return; }
  if (k === 'stack' || k === 'growth') $(k === 'stack' ? '#stkPct' : '#grPct').textContent = S[k] + '%';
  calc();
});
fetch('/data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(b => {
  BTC = (window.BWLive && window.BWLive.price) || b.c[b.c.length - 1];
  const n = b.c.length, c4 = b.c[n - 1 - 1461]; if (c4){ CGR = Math.round((Math.pow(b.c[n - 1] / c4, 1 / 4) - 1) * 100) + '%/yr'; $('#cgr').textContent = CGR; }
  calc();
}).catch(() => { $('#res').innerHTML = '<p>Price data is unavailable right now.</p>'; });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(calc, 150); });
ui();
})();
