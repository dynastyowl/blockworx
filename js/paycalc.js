// Keys and Bones military pay calculator. Mounts into #paycalc. Needs js/pay-data.js; uses BWLive for sats.
(function(){
const root = document.getElementById('paycalc');
if (!root || !window.BW_PAY) return;
const P = window.BW_PAY;
const $ = s => root.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd = (n, d = 0) => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const KEY = 'bw-paycalc-v1';
const DEF = {branch: 'Army', status: 'ad', grade: 'E-5', rank: 'Sergeant', yos: 6, zip: '', housing: 'off', deps: 0, kids: 0,
  filing: 'auto', state: 'TX', outside: false, rate: '', czte: false, tsp: 5, tspType: 'trad', special: 0, cola: '', year: '2026'};
let S = {...DEF};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };

const opt = (v, t, sel) => `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
const stateOpts = Object.keys(P.stateNames).sort((a, b) => P.stateNames[a].localeCompare(P.stateNames[b])).map(k => opt(k, P.stateNames[k], S.state)).join('');
const field = (label, html, hint, cls = '') => `<label class="pc-f ${cls}"><span>${label}</span>${html}${hint ? `<small>${hint}</small>` : ''}</label>`;

root.innerHTML = `
<div class="pc-grid">
 <form class="pc-in" autocomplete="off" onsubmit="return false">
  <fieldset><legend><i>1</i>Service</legend>
   <div class="pc-row">
    ${field('Branch', `<select data-k="branch">${Object.keys(P.ranks).map(b => opt(b, b, S.branch)).join('')}</select>`)}
    ${field('Status', `<select data-k="status">${opt('ad', 'Active duty', S.status)}${opt('ag', 'Guard / Reserve on active orders', S.status)}${opt('dr', 'Guard / Reserve drilling', S.status)}</select>`)}
   </div>
   <div class="pc-row">
    ${field('Pay grade', `<select data-k="grade">${P.grades.map(g => opt(g, /^O-\dE$/.test(g) ? g + ' (prior enlisted)' : g, S.grade)).join('')}</select>`)}
    ${field('Rank', `<select data-k="rank" id="pcRank"></select>`)}
   </div>
   <div class="pc-row">
    ${field('Years of service', `<div class="pc-step"><button type="button" data-step="-1" aria-label="One year less">−</button><input data-k="yos" type="number" min="0" max="40" step="1" inputmode="numeric" value="${esc(S.yos)}"><button type="button" data-step="1" aria-label="One year more">+</button></div>`, 'Cumulative years for pay (your pay date).')}
    ${field('Pay year', `<select data-k="year">${opt('2026', '2026 rates', S.year)}${opt('2027', '2027, planned raise', S.year)}</select>`, '', 'pc-year')}
   </div>
  </fieldset>
  <fieldset><legend><i>2</i>Duty station and family</legend>
   <div class="pc-row">
    ${field('Duty station ZIP', `<input data-k="zip" inputmode="numeric" maxlength="5" placeholder="e.g. 45433" value="${esc(S.zip)}">`, '<span id="pcArea">BAH is set by the ZIP of your permanent duty station.</span>')}
    ${field('Housing', `<select data-k="housing">${opt('off', 'Off base (receive BAH)', S.housing)}${opt('on', 'On base / government housing', S.housing)}</select>`)}
   </div>
   <div class="pc-row">
    ${field('Dependents', `<input data-k="deps" type="number" min="0" max="12" inputmode="numeric" value="${esc(S.deps)}">`, 'Spouse and children. Any dependent means the with-dependents BAH rate.')}
    ${field('Children under 17', `<input data-k="kids" type="number" min="0" max="12" inputmode="numeric" value="${esc(S.kids)}">`, 'For the child tax credit.')}
   </div>
  </fieldset>
  <fieldset><legend><i>3</i>Taxes</legend>
   <div class="pc-row">
    ${field('Filing status', `<select data-k="filing">${opt('auto', 'Automatic', S.filing)}${opt('single', 'Single', S.filing)}${opt('mfj', 'Married filing jointly', S.filing)}${opt('hoh', 'Head of household', S.filing)}</select>`, '<span id="pcFiling"></span>')}
    ${field('State of legal residence', `<select data-k="state">${stateOpts}</select>`, '<span id="pcStateNote"></span>')}
   </div>
   <label class="pc-chk"><input type="checkbox" data-k="outside"${S.outside ? ' checked' : ''}><span>I'm stationed outside my home state</span></label>
   <label class="pc-chk"><input type="checkbox" data-k="czte"${S.czte ? ' checked' : ''}><span>Deployed to a combat zone (tax-free pay plus $225 imminent danger pay)</span></label>
  </fieldset>
  <details class="pc-more"${(+S.special || S.cola !== '' || S.rate !== '' || +S.tsp !== 5) ? ' open' : ''}><summary>TSP, special pay and overrides</summary>
   <div class="pc-row">
    ${field('TSP contribution (% of basic pay)', `<input data-k="tsp" type="number" min="0" max="100" step="1" inputmode="decimal" value="${esc(S.tsp)}">`, '5% captures the full Blended Retirement System match.')}
    ${field('TSP type', `<select data-k="tspType">${opt('trad', 'Traditional (pre-tax)', S.tspType)}${opt('roth', 'Roth (after-tax)', S.tspType)}</select>`)}
   </div>
   <div class="pc-row">
    ${field('Special and incentive pay ($/month)', `<input data-k="special" type="number" min="0" step="25" inputmode="decimal" value="${esc(S.special)}">`, 'Flight, dive, jump, hazardous duty, bonuses spread monthly. Taxable.')}
    ${field('COLA ($/month)', `<input data-k="cola" type="number" min="0" step="1" inputmode="decimal" placeholder="Automatic" value="${esc(S.cola)}">`, '<span id="pcColaNote">Leave blank to estimate.</span>')}
   </div>
   <div class="pc-row">
    ${field('State tax rate on military pay (%)', `<input data-k="rate" type="number" min="0" max="15" step="0.05" inputmode="decimal" placeholder="Automatic" value="${esc(S.rate)}">`, 'Leave blank to use our estimate for your state.')}
   </div>
  </details>
 </form>

 <div class="pc-out" aria-live="polite">
  <div class="pc-hero">
   <span class="pc-cap">Estimated monthly take-home</span>
   <b class="pc-big" id="pcNet">…</b>
   <div class="pc-sub" id="pcSub"></div>
   <div class="pc-stack" id="pcStack" aria-hidden="true"></div>
   <div class="pc-legend" id="pcLegend"></div>
  </div>
  <table class="pc-tab" id="pcTab"></table>
  <div class="pc-sats">
   <div class="pc-sats-h"><span>Stack sats from every paycheck</span><b id="pcPctL">10%</b></div>
   <input type="range" id="pcPct" min="0" max="50" step="1" value="10" aria-label="Percent of take-home to put in bitcoin">
   <div class="pc-kpis" id="pcSats"></div>
  </div>
  <p class="pc-note" id="pcNote"></p>
 </div>
</div>`;

// ---------- rank / grade sync ----------
function fillRanks(){
  const list = P.ranks[S.branch];
  if (!list.some(r => r[0] === S.grade)) S.grade = list.find(r => r[0] === 'E-5') ? 'E-5' : list[0][0];
  if (!list.some(r => r[0] === S.grade && r[1] === S.rank)) S.rank = list.find(r => r[0] === S.grade)[1];
  $('#pcRank').innerHTML = list.map(([g, n]) => `<option value="${esc(n)}"${n === S.rank && g === S.grade ? ' selected' : ''}>${esc(g)} · ${esc(n)}</option>`).join('');
  const gs = $('[data-k="grade"]');
  [...gs.options].forEach(o => { o.disabled = !list.some(r => r[0] === o.value); });
  gs.value = S.grade;
}

// ---------- data ----------
const BAH = {};
function loadBah(y){
  if (!BAH[y]) BAH[y] = fetch(`data/bah-${y}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  return BAH[y];
}
function mhaFor(d, zip){
  if (!d || !/^\d{5}$/.test(zip)) return null;
  const s = d.zip[zip.slice(0, 3)]; if (!s) return null;
  const m = s.match(new RegExp('(?:^|,)' + zip.slice(3) + '([A-Z]{2}\\d{3})'));
  return m ? m[1] : null;
}
const niceName = n => n.replace(/\b(Afb|Nas|Mcb|Mcas|Nb|Jb|Ang|Nsa|Ab|Usmc|Usn|Usaf|Jrb|Sfb|Nws|Ngb|Dc)\b/g, s => s.toUpperCase()).replace(/, ([A-Za-z]{2})$/, (_, s) => ', ' + s.toUpperCase());

function basicPay(g, yos, year){
  const row = P.basic[g];
  let i = 0; P.cols.forEach((c, k) => { if (yos >= c) i = k; });
  let v = row[i], note = '';
  if (!v){ const k = row.findIndex(x => x > 0); v = row[k]; note = `${g} pay tables start at over ${P.cols[k]} years, so the first listed rate is used.`; }
  if (g === 'E-1' && yos < 0.34){ v = P.e1Under4mo; note = 'E-1 with under 4 months of service.'; }
  if (year === '2027') v = P.plan2027(g, v);
  return [v, note];
}
function fedTax(taxable, filing, TAX){
  const br = TAX.brackets[filing]; let t = 0, lo = 0, marg = br[0][1];
  for (const [hi, r] of br){ if (taxable > lo){ t += (Math.min(taxable, hi) - lo) * r; marg = r; } lo = hi; }
  return [t, marg];
}

// ---------- compute ----------
let last = null;
async function calc(){
  const g = S.grade, enl = g[0] === 'E', off = g[0] === 'O', yos = Math.max(0, +S.yos || 0);
  const Y = S.year === '2027' ? P.y2027 : P, TAX = Y.tax;
  const year = S.year, drill = S.status === 'dr';
  const [basic, bnote] = basicPay(g, yos, year);
  const d = /^\d{5}$/.test(S.zip.trim()) ? await loadBah(year) : null, mha = mhaFor(d, S.zip.trim());
  const area = mha && d.mha[mha];
  const withDeps = (+S.deps || 0) > 0;
  let bah = 0, areaTxt = 'BAH is set by the ZIP of your permanent duty station.';
  if (S.zip && /^\d{5}$/.test(S.zip) && !mha) areaTxt = 'That ZIP is not in DoD’s BAH list. Check it, or use the nearest ZIP on base.';
  if (area){ bah = area[withDeps ? 1 : 2][P.bahIdx[g]]; areaTxt = `${esc(niceName(area[0]))} (${mha}). ${year} BAH ${withDeps ? 'with' : 'without'} dependents: <b>${usd(bah)}</b>`; }
  $('#pcArea').innerHTML = areaTxt;
  if (S.housing === 'on' || drill) bah = 0;
  let bas = drill ? 0 : (enl ? Y.bas.enlisted : Y.bas.officer);

  // COLA
  const ak = mha && /^(AK|HI)/.test(mha), idx = mha && Y.conusCola[mha];
  let cola = 0, colaTaxable = false, colaNote = 'Leave blank to estimate.';
  if (S.cola !== '' && !isNaN(+S.cola)){ cola = +S.cola; colaTaxable = !ak; colaNote = 'Using your amount.'; }
  else if (idx && !drill){
    const rmc = basic + bas, pt = 1.47 * Math.pow(rmc, 0.39) * (withDeps ? 1 : 0.8);
    cola = Math.round(pt * idx); colaTaxable = true;
    colaNote = `${area ? esc(niceName(area[0])) : 'This area'} has a ${idx}% CONUS COLA index (DTMO ${year} list). Amount is an estimate; check DTMO’s COLA calculator.`;
  } else if (ak) colaNote = 'Alaska and Hawaii pay overseas COLA (tax-free). Enter your amount from DTMO’s OCONUS COLA calculator.';
  $('#pcColaNote').innerHTML = colaNote;

  const special = Math.max(0, +S.special || 0);
  const idp = S.czte && !drill ? 225 : 0;
  // drilling reservists: 4 drill periods a month (each 1/30 of monthly basic) + 14 days annual training
  const basicMo = drill ? basic / 30 * 4 + basic / 30 * 14 / 12 : basic;
  const tspPct = Math.min(100, Math.max(0, +S.tsp || 0)) / 100;
  const tsp = basicMo * tspPct;
  const govTsp = (S.status === 'dr' ? 0 : 1) * basicMo * (0.01 + Math.min(tspPct, 0.03) + Math.max(0, Math.min(tspPct, 0.05) - 0.03) * 0.5);

  // taxes (annual)
  const filing = S.filing !== 'auto' ? S.filing : ((+S.deps || 0) > 0 ? ((+S.kids || 0) >= (+S.deps || 0) ? 'hoh' : 'mfj') : 'single');
  $('#pcFiling').textContent = S.filing === 'auto' ? `Using ${({single: 'single', mfj: 'married filing jointly', hoh: 'head of household'})[filing]}.` : '';
  let taxablePay = basicMo + special + (colaTaxable ? cola : 0);
  let excluded = 0;
  if (S.czte && !drill){ const cap = off ? TAX.cztOfficerCap : Infinity; excluded = Math.min(taxablePay, cap); }
  const fedWages = Math.max(0, (taxablePay - excluded) * 12 - (S.tspType === 'trad' ? Math.min(tsp, Math.max(0, taxablePay - excluded)) * 12 : 0));
  const [preCredit, marg] = fedTax(Math.max(0, fedWages - TAX.std[filing]), filing, TAX);
  const fed = Math.max(0, preCredit - TAX.ctc * (+S.kids || 0)) / 12;
  const ficaBase = taxablePay * 12;
  const ss = Math.min(ficaBase, TAX.ssBase) * TAX.ssRate / 12, med = ficaBase * TAX.medRate / 12;
  const st = P.states[S.state] || [0];
  let rate = typeof st[0] === 'number' ? st[0] : 0, stNote = '';
  if (st[0] === 'none') stNote = 'No state tax on wages.';
  else if (st[0] === 'exempt') stNote = 'Exempts active-duty pay for residents.';
  else if (st[1] === 'outside' && S.outside){ rate = 0; stNote = 'Exempt while you’re stationed outside the state.'; }
  else stNote = `Estimated ${rate}% on military pay${st[1] === 'outside' ? ' (exempt if stationed outside the state)' : ''}.`;
  if (S.rate !== '' && !isNaN(+S.rate)){ rate = +S.rate; stNote = `Using your rate of ${rate}%.`; }
  $('#pcStateNote').textContent = stNote;
  const state = fedWages / 12 * rate / 100;

  const gross = basicMo + bah + bas + cola + special + idp;
  const deductions = fed + ss + med + state + tsp;
  const net = gross - deductions;
  const taxFree = bah + bas + (colaTaxable ? 0 : cola) + idp + excluded;
  const fica = ficaBase < TAX.ssBase ? 0.0765 : 0.0145;
  const civ = (gross - taxFree) * 12 + taxFree * 12 / (1 - Math.min(0.6, marg + rate / 100 + fica));

  last = {net, gross};
  window.BWPayCalc = {net, gross, basic: basicMo};
  window.dispatchEvent(new CustomEvent('bw:pay', {detail: last}));

  // ---------- render ----------
  $('#pcNet').textContent = usd(net);
  $('#pcSub').innerHTML = `<span>${usd(net * 12)} a year after taxes</span><span>${usd(gross)} gross a month</span>`;
  const parts = [['Basic pay', basicMo, 'var(--or)'], ['BAH', bah, '#3ddc84'], ['BAS', bas, '#5ac8fa'], ['COLA', cola, '#b18cff'], ['Special pay', special + idp, '#ffd84d']].filter(p => p[1] > 0);
  $('#pcStack').innerHTML = parts.map(([n, v, c]) => `<i style="flex:${v};background:${c}" title="${n}: ${usd(v)}"></i>`).join('');
  $('#pcLegend').innerHTML = parts.map(([n, v, c]) => `<span><i style="background:${c}"></i>${n} <b>${Math.round(v / gross * 100)}%</b></span>`).join('');
  const tag = t => `<em class="pc-tag ${t === 'Tax-free' ? 'free' : ''}">${t}</em>`;
  const row = (n, v, t, cls = '') => `<tr class="${cls}"><th>${n}${t ? tag(t) : ''}</th><td>${usd(v, 2)}</td></tr>`;
  $('#pcTab').innerHTML = `<tbody>
    ${row(drill ? 'Drill and annual training pay (monthly average)' : `Basic pay · ${g}, ${yos} yrs`, basicMo, excluded ? 'Tax-free' : 'Taxable')}
    ${S.housing === 'on' && !drill ? `<tr><th>BAH<small>Government housing: none paid</small></th><td>$0.00</td></tr>` : (!area && !drill ? `<tr class="pc-ask"><th>BAH<small>Enter your duty station ZIP to add housing allowance</small></th><td>—</td></tr>` : row('BAH', bah, 'Tax-free'))}
    ${row('BAS', bas, 'Tax-free')}
    ${cola ? row(ak ? 'Overseas COLA' : 'CONUS COLA', cola, colaTaxable ? 'Taxable' : 'Tax-free') : ''}
    ${special ? row('Special and incentive pay', special, excluded ? 'Tax-free' : 'Taxable') : ''}
    ${idp ? row('Imminent danger pay', idp, 'Tax-free') : ''}
    ${row('Gross pay', gross, '', 'sum')}
    ${row('Federal income tax', -fed)}
    ${row('Social Security', -ss)}
    ${row('Medicare', -med)}
    ${row(`State tax · ${P.stateNames[S.state]}`, -state)}
    ${tsp ? row(`TSP ${S.tspType === 'roth' ? 'Roth' : 'traditional'} (${Math.round(tspPct * 100)}%)`, -tsp) : ''}
    ${row('Take-home', net, '', 'total')}
  </tbody>
  <tfoot>
    <tr><th>Government TSP contributions (BRS)<small>Automatic 1% plus matching, on top of your pay</small></th><td>+${usd(govTsp, 2)}</td></tr>
    <tr><th>Civilian salary equivalent<small>What a civilian would need to earn for the same take-home, counting tax-free allowances</small></th><td>${usd(civ)}/yr</td></tr>
  </tfoot>`;
  const notes = [];
  if (bnote) notes.push(bnote);
  if (year === '2027') notes.push(`Planned, not confirmed by DFAS. Basic pay uses the President’s plan for January 1, 2027: 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above. The official table wasn’t out when we checked on January 1, and the legal default is 3.6%. Top officer rates are held at the 2026 caps. BAH, BAS, COLA and federal tax use published 2027 figures.`);
  else notes.push('These are 2026 rates. DFAS hadn’t posted the 2027 pay table when we checked on January 1. Pick 2027 under Pay year to see the planned raise.');
  if (drill) notes.push('Drilling estimate: 4 drill periods a month plus 14 days of annual training, averaged monthly. BAH and BAS for training days are not included.');
  if (S.czte) notes.push(off ? 'Officers’ combat zone exclusion is capped at the top enlisted pay rate plus $225 a month.' : 'Enlisted and warrant pay earned in a combat zone is fully tax-free.');
  notes.push('Estimate only. Taxes are annual estimates spread across 12 months; your actual withholding depends on your W-4. Not tax or financial advice. Sources: DFAS 2026 pay tables, DTMO ' + year + ' BAH, IRS ' + year + ' tax brackets.');
  $('#pcNote').innerHTML = notes.map(esc).join('<br>');
  drawSats();
}

function drawSats(){
  if (!last) return;
  const pct = +$('#pcPct').value / 100, q = window.BW && window.BW.quarters, px = (window.BWLive && window.BWLive.price) || (q && q[q.length - 1]);
  $('#pcPctL').textContent = Math.round(pct * 100) + '%';
  const mo = last.net * pct;
  if (!px){ $('#pcSats').innerHTML = `<div><span>Per month</span><b>${usd(mo)}</b></div><div><span>Live price</span><b>Loading…</b></div>`; return; }
  const sats = mo / px * 1e8;
  $('#pcSats').innerHTML = `<div><span>Per month</span><b>${usd(mo)}</b><small>${Math.round(sats).toLocaleString('en-US')} sats</small></div>
    <div><span>Per year</span><b>${(sats * 12 / 1e8).toFixed(4)} BTC</b><small>at today’s price</small></div>
    <div><span>Whole take-home</span><b>${Math.round(last.net / px * 1e8).toLocaleString('en-US')}</b><small>sats a month</small></div>`;
}

// ---------- events ----------
let t;
root.addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  S[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (k === 'zip'){ e.target.value = S.zip = e.target.value.replace(/\D/g, '').slice(0, 5); }
  if (k === 'branch' || k === 'grade') fillRanks();
  if (k === 'rank'){ const r = P.ranks[S.branch].find(r => r[1] === S.rank); if (r){ S.grade = r[0]; $('[data-k="grade"]').value = r[0]; } }
  if (k === 'deps' && +S.kids > +S.deps){ S.kids = S.deps; $('[data-k="kids"]').value = S.kids; }
  save(); clearTimeout(t); t = setTimeout(calc, 60);
});
root.addEventListener('click', e => {
  const b = e.target.closest('[data-step]'); if (!b) return;
  const i = $('[data-k="yos"]'); i.value = Math.min(40, Math.max(0, (+i.value || 0) + +b.dataset.step));
  i.dispatchEvent(new Event('input', {bubbles: true}));
});
$('#pcPct').addEventListener('input', drawSats);
window.addEventListener('bw:price', drawSats);
fillRanks(); calc();
})();
