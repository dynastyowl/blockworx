// "Can you beat just holding?" HODL simulator. Mounts into #hodlSim. Uses data/btc-daily.json.
(function(){
const root = document.getElementById('hodlSim');
if (!root) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd = v => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', {maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0});
const pctS = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toLocaleString('en-US', {maximumFractionDigits: Math.abs(x) < 10 ? 1 : 0}) + '%';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const KEY = 'bw-hodl-v3';
const STEPS = {week: [7, 'week'], month: [30, 'month'], quarter: [91, 'quarter']};
let cfg = {amount: 10000, step: 'month', years: 4, start: 'random', fee: 0.5, hide: true, begin: 'btc'};
let rec = {played: 0, wins: 0, best: null};
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(cfg, s.cfg || {}); Object.assign(rec, s.rec || {}); } catch(e){}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({cfg, rec})); } catch(e){} };

let P = null, T0 = 0, g = null, FIRST = 0;
const dateOf = i => new Date(T0 + i * 864e5);
const dLabel = i => { const d = dateOf(i); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); };

root.innerHTML = `
<form class="hs-setup" onsubmit="return false" aria-label="Game settings">
  <label><span>Starting amount</span><div class="hs-money"><b>$</b><input id="hsAmt" type="number" min="10" max="100000000" step="100" inputmode="decimal" value="${esc(cfg.amount)}"></div></label>
  <label><span>Each turn</span><select id="hsStep">${Object.keys(STEPS).map(k => `<option value="${k}"${cfg.step === k ? ' selected' : ''}>One ${STEPS[k][1]}</option>`).join('')}</select></label>
  <label><span>Game length</span><select id="hsYears">${[1, 2, 4, 8].map(y => `<option value="${y}"${+cfg.years === y ? ' selected' : ''}>${y} year${y > 1 ? 's' : ''}</option>`).join('')}</select></label>
  <label><span>Start</span><select id="hsStart"><option value="random"${cfg.start === 'random' ? ' selected' : ''}>Random</option>${[2012, 2013, 2015, 2017, 2019, 2021, 2023].map(y => `<option value="${y}"${String(cfg.start) === String(y) ? ' selected' : ''}>January ${y}</option>`).join('')}</select></label>
  <label><span>Trading fee</span><select id="hsFee">${[0, 0.1, 0.5, 1].map(f => `<option value="${f}"${+cfg.fee === f ? ' selected' : ''}>${f}% per trade</option>`).join('')}</select></label>
  <label><span>You start</span><select id="hsBegin"><option value="btc"${cfg.begin === 'btc' ? ' selected' : ''}>In bitcoin</option><option value="cash"${cfg.begin === 'cash' ? ' selected' : ''}>In cash</option></select></label>
  <label class="hs-chk"><input id="hsHide" type="checkbox"${cfg.hide ? ' checked' : ''}><span>Hide dates and prices <small>(so you can’t look up what happened; price starts at 100)</small></span></label>
  <button type="button" class="pri" id="hsNew">Start new game</button>
</form>
<div class="hs-main">
  <div class="hs-charts">
    <figure class="hs-fig"><figcaption><span id="hsPriceCap">Bitcoin price</span><small id="hsScale"></small></figcaption><div class="hs-ch" id="hsPrice"></div><div class="hs-leg"><span><i class="buy"></i>Your buys</span><span><i class="sell"></i>Your sells</span></div></figure>
    <figure class="hs-fig"><figcaption><span>You vs. the holder</span><small>portfolio value</small></figcaption><div class="hs-ch" id="hsVs"></div><div class="hs-leg"><span><i class="you"></i>You</span><span><i class="hodl"></i>The holder (never trades)</span></div></figure>
  </div>
  <aside class="hs-panel">
    <div class="hs-round"><span id="hsRoundTxt"></span><div class="hs-prog"><i id="hsProg"></i></div></div>
    <div class="hs-stats" id="hsStats"></div>
    <div class="hs-alloc"><div class="hs-alloc-h"><span>Your mix</span><span id="hsAllocTxt"></span></div><div class="hs-alloc-bar"><i id="hsAllocBar"></i></div></div>
    <div class="hs-acts" id="hsActs">
      <div class="hs-grp"><span>Buy bitcoin with your cash</span><button type="button" data-a="buy" data-f=".25">25%</button><button type="button" data-a="buy" data-f=".5">50%</button><button type="button" class="buy" data-a="buy" data-f="1">All</button></div>
      <div class="hs-grp"><span>Sell bitcoin to cash</span><button type="button" data-a="sell" data-f=".25">25%</button><button type="button" data-a="sell" data-f=".5">50%</button><button type="button" class="sell" data-a="sell" data-f="1">All</button></div>
      <div class="hs-grp hs-go"><button type="button" class="pri" data-a="hold">Change nothing, next <span id="hsStepName">month</span> →</button><button type="button" data-a="skip">Change nothing to the end</button></div>
      <p class="hs-keys">Keys: <kbd>B</kbd> buy with all cash, <kbd>S</kbd> sell all bitcoin, <kbd>→</kbd> next turn</p>
    </div>
    <p class="hs-msg" id="hsMsg" aria-live="polite"></p>
  </aside>
</div>
<div class="hs-end" id="hsEnd" hidden></div>
<p class="hs-rec" id="hsRec"></p>`;
const $ = s => root.querySelector(s);

const whenNear = (el, fn) => { if (!('IntersectionObserver' in window)) return fn(); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); fn(); } }, {rootMargin: '800px'}); io.observe(el); };
const load = () => fetch('data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : null).catch(() => null).then(j => {
  if (!j || !j.c || !j.c.length){ $('#hsMsg').textContent = 'Price history is unavailable right now. Try again later.'; return; }
  P = j.c; T0 = Date.parse(j.start + 'T00:00:00Z');
  FIRST = Math.max(0, Math.round((Date.UTC(2012, 0, 1) - T0) / 864e5));
  newGame();
});
whenNear(root, load);

function readCfg(){
  cfg.amount = Math.min(1e8, Math.max(10, +$('#hsAmt').value || 10000)); $('#hsAmt').value = cfg.amount;
  cfg.step = $('#hsStep').value; cfg.years = +$('#hsYears').value; cfg.start = $('#hsStart').value; cfg.fee = +$('#hsFee').value; cfg.hide = $('#hsHide').checked; cfg.begin = $('#hsBegin').value;
  save();
}
function newGame(fixed){
  if (!P) return;
  const sd = STEPS[cfg.step][0], L = Math.round(cfg.years * 365.25 / sd) * sd, last = P.length - 1;
  let s0, note = '';
  if (fixed != null) s0 = fixed;
  else if (cfg.start === 'random'){ s0 = FIRST + Math.floor(Math.random() * Math.max(1, last - L - FIRST)); }
  else { s0 = Math.round((Date.UTC(+cfg.start, 0, 1) - T0) / 864e5); if (s0 + L > last){ s0 = Math.max(FIRST, last - L); note = ' Not enough history after that date, so the game starts earlier.'; } }
  const fee = cfg.fee / 100, p0 = P[s0];
  const hodlBtc = cfg.amount * (1 - fee) / p0, inBtc = cfg.begin !== 'cash';
  g = {s0, L, sd, pre: Math.min(cfg.step === 'week' ? 182 : 365, s0), t: 0, cash: inBtc ? 0 : cfg.amount, btc: inBtc ? hodlBtc : 0, fees: inBtc ? cfg.amount * fee : 0, trades: [], hist: [[0, inBtc ? hodlBtc * p0 : cfg.amount, hodlBtc * p0]], hodlBtc, done: false};
  $('#hsEnd').hidden = true; $('#hsActs').hidden = false;
  $('#hsStepName').textContent = STEPS[cfg.step][1];
  const unit = STEPS[cfg.step][1];
  msg((cfg.begin !== 'cash'
    ? `${cfg.hide ? 'The date is hidden. ' : 'Starting ' + dLabel(s0) + '. '}You and the holder both put ${usd(cfg.amount)} into bitcoin today. The holder will never trade. Each ${unit}, sell to cash if you think the price will fall, buy back if you think it will rise, or change nothing. If you never trade, you tie.`
    : `${cfg.hide ? 'The date is hidden. ' : 'Starting ' + dLabel(s0) + '. '}The holder put ${usd(cfg.amount)} into bitcoin today and will never trade. You start with ${usd(cfg.amount)} in cash: buy when you think the time is right. Cash earns nothing while you wait.`) + note);
  draw();
}
const priceNow = () => P[g.s0 + g.t];
// shown on the result screen only when the player never sold
const BURY = `<div class="sl sl-bury"><p class="sl-t">Bury me with my keys.</p><svg viewBox="0 0 230 230" aria-hidden="true"><path d="M0 150h230v80H0z" fill="#26262d"/><g class="sl-k"><g transform="translate(25 164) scale(.41)" color="#ffb95c"><path d="M88 14a62 62 0 1 0 59 81h150v36h40V95h30v52h40V95h33V53H147A62 62 0 0 0 88 14zm0 36a26 26 0 1 1 0 52 26 26 0 0 1 0-52z" fill="currentColor" fill-rule="evenodd"/></g></g><path d="M0 150h230" stroke="#6b6b75" stroke-width="3"/><g class="sl-b" style="--d:1.15s"><path d="M82 92l32.9 19.0-32.9 19.0-32.9-19.0z" fill="#ffc06b"/><path d="M49.1 111.0l32.9 19.0v38l-32.9-19.0z" fill="#f7931a"/><path d="M114.9 111.0l-32.9 19.0v38l32.9-19.0z" fill="#c56a08"/></g><g class="sl-b" style="--d:1.3s"><path d="M148 92l32.9 19.0-32.9 19.0-32.9-19.0z" fill="#ffc06b"/><path d="M115.1 111.0l32.9 19.0v38l-32.9-19.0z" fill="#f7931a"/><path d="M180.9 111.0l-32.9 19.0v38l32.9-19.0z" fill="#c56a08"/></g><g class="sl-b" style="--d:1.5s"><path d="M115 73l32.9 19.0-32.9 19.0-32.9-19.0z" fill="#ffc06b"/><path d="M82.1 92.0l32.9 19.0v38l-32.9-19.0z" fill="#f7931a"/><path d="M147.9 92.0l-32.9 19.0v38l32.9-19.0z" fill="#c56a08"/></g></svg></div>`;
const value = () => g.cash + g.btc * priceNow();
const hodlVal = () => g.hodlBtc * priceNow();
const shown = p => cfg.hide ? (p / P[g.s0] * 100) : p;
const fmtP = p => cfg.hide ? (shown(p) >= 1000 ? Math.round(shown(p)).toLocaleString('en-US') : shown(p).toFixed(1)) : usd(p);
function msg(h){ $('#hsMsg').innerHTML = h; }

function act(a, f){
  if (!g || g.done) return;
  const p = priceNow(), fee = cfg.fee / 100;
  if (a === 'buy' && g.cash > 0.01){ const spend = g.cash * f; g.cash -= spend; g.btc += spend * (1 - fee) / p; g.fees += spend * fee; g.trades.push({t: g.t, a, p, usd: spend}); }
  else if (a === 'sell' && g.btc > 1e-10){ const q = g.btc * f, gross = q * p; g.btc -= q; g.cash += gross * (1 - fee); g.fees += gross * fee; g.trades.push({t: g.t, a, p, usd: gross}); }
  else if (a === 'buy' || a === 'sell'){ msg(a === 'buy' ? 'No cash left to buy with.' : 'You don’t hold any bitcoin to sell.'); return; }
  advance(a === 'skip' ? Infinity : 1);
}
function advance(n){
  const prev = priceNow();
  for (let k = 0; k < n && g.t < g.L; k++){ g.t = Math.min(g.L, g.t + g.sd); g.hist.push([g.t, value(), hodlVal()]); }
  const ch = priceNow() / prev - 1;
  if (g.t >= g.L) return finish();
  msg(`${n > 1 ? 'Skipped ahead.' : `Price ${ch >= 0 ? 'rose' : 'fell'} ${pctS(ch).replace(/^[+−]/, '')} over the last ${STEPS[cfg.step][1]}.`} ${Math.abs(value() / hodlVal() - 1) < 0.0005 ? 'You and the holder are tied.' : value() > hodlVal() ? 'You’re ahead of the holder.' : 'The holder is ahead.'}`);
  draw();
}
// "Share my result": draws a 1200x630 image card and shares or downloads it.
function shareCard(r){
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const F = (w, z) => `${w} ${z}px Inter, "Helvetica Neue", Arial, sans-serif`;
  x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, W, H);
  const gr = x.createRadialGradient(W, 0, 0, W, 0, 700); gr.addColorStop(0, 'rgba(247,147,26,.28)'); gr.addColorStop(1, 'rgba(247,147,26,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.fillStyle = '#f7931a'; x.font = F(900, 34); x.fillText('Keys and Bones', 60, 78);
  x.fillStyle = '#9a9aa3'; x.font = F(500, 24); x.fillText('Can you beat just holding?', 270, 76);
  x.fillStyle = r.win ? '#1f9d55' : r.tie ? '#6b6b75' : '#d64545'; const badge = r.win ? 'I BEAT HOLDING' : r.tie ? 'TIED THE HOLDER' : 'HOLDING WON'; x.font = F(800, 22);
  const bw = x.measureText(badge).width + 36; x.beginPath(); x.roundRect(60, 112, bw, 44, 22); x.fill(); x.fillStyle = '#fff'; x.fillText(badge, 78, 142);
  x.fillStyle = '#fff'; x.font = F(800, 46); x.fillText(`${r.from} to ${r.to}`, 60, 222);
  const box = (bx, label, v, sub, hi) => { x.fillStyle = hi ? 'rgba(247,147,26,.14)' : 'rgba(255,255,255,.06)'; x.beginPath(); x.roundRect(bx, 262, 330, 150, 18); x.fill(); if (hi){ x.strokeStyle = '#f7931a'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = '#9a9aa3'; x.font = F(700, 20); x.fillText(label, bx + 24, 300); x.fillStyle = '#fff'; x.font = F(800, 50); x.fillText(usd(v), bx + 24, 362); x.fillStyle = '#9a9aa3'; x.font = F(500, 20); x.fillText(sub, bx + 24, 394); };
  box(60, 'ME', r.you, `${pctS(r.you / r.a - 1)} · ${r.trades} trade${r.trades === 1 ? '' : 's'}`, r.win);
  box(410, 'JUST HOLDING', r.hold, `${pctS(r.hold / r.a - 1)} · 0 trades`, !r.win);
  // mini chart of both paths
  const hs = r.hist, vals = hs.flatMap(h => [h[1], h[2]]).filter(v => v > 0), lo = Math.log(Math.min(...vals)), hi = Math.log(Math.max(...vals)) || lo + 1;
  const cx = 780, cy = 262, cw = 360, ch = 150, tx = t => cx + t / (hs[hs.length - 1][0] || 1) * cw, ty = v => cy + ch - (Math.log(Math.max(v, 1e-9)) - lo) / ((hi - lo) || 1) * ch;
  [[2, '#8fa8ff'], [1, '#f7931a']].forEach(([i, col]) => { x.strokeStyle = col; x.lineWidth = 4; x.lineJoin = 'round'; x.beginPath(); hs.forEach((h, j) => j ? x.lineTo(tx(h[0]), ty(h[i])) : x.moveTo(tx(h[0]), ty(h[i]))); x.stroke(); });
  x.font = F(600, 18); x.fillStyle = '#f7931a'; x.fillText('● Me', cx, 440); x.fillStyle = '#8fa8ff'; x.fillText('● Holder', cx + 80, 440);
  x.fillStyle = '#fff'; x.font = F(700, 28); const d = r.you - r.hold; x.fillText(`${d >= 0 ? 'Ahead by' : 'Behind by'} ${usd(Math.abs(d))}, starting with ${usd(r.a)}`, 60, 500);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(60, 540, W - 120, 2);
  x.fillStyle = '#9a9aa3'; x.font = F(500, 22); x.fillText('Real bitcoin price history. Think you can beat it?', 60, 588);
  x.fillStyle = '#f7931a'; x.font = F(800, 24); x.textAlign = 'right'; x.fillText('keysandbones.com/hodl', W - 60, 588);
  c.toBlob(async b => {
    const file = new File([b], 'keys-and-bones-hodl-result.png', {type: 'image/png'}), text = `${r.win ? 'I beat' : 'I lost to'} just holding bitcoin from ${r.from} to ${r.to}. Try it: https://keysandbones.com/hodl`;
    try { if (navigator.canShare && navigator.canShare({files: [file]})) return await navigator.share({files: [file], text}); } catch(e){ if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    msg('Saved your result card as an image. Post it anywhere.');
  }, 'image/png');
}
function finish(){
  g.done = true;
  const you = value(), hold = hodlVal(), a = cfg.amount, yrs = g.L / 365.25;
  const cagr = v => Math.pow(v / a, 1 / yrs) - 1, tie = Math.abs(you / hold - 1) < 0.0005, win = !tie && you > hold;
  rec.played++; if (win) rec.wins++;
  const edge = you / hold - 1; if (rec.best == null || edge > rec.best) rec.best = edge; save();
  const end = P[g.s0 + g.L];
  // reference only: the same money spread evenly over every turn (dollar-cost averaging)
  const nT = Math.round(g.L / g.sd); let dcaBtc = 0; for (let k = 0; k < nT; k++) dcaBtc += cfg.amount / nT * (1 - cfg.fee / 100) / P[g.s0 + k * g.sd];
  const dca = dcaBtc * end;
  const rated = g.trades.map(tr => ({...tr, r: tr.a === 'buy' ? end / tr.p - 1 : tr.p / end - 1}));
  rated.sort((x, y) => y.r - x.r);
  const tlabel = tr => `${tr.a === 'buy' ? 'Buying' : 'Selling'} ${usd(tr.usd)} on ${dLabel(g.s0 + tr.t)}`;
  const best = rated[0], worst = rated[rated.length - 1];
  const after = tr => { const ch = end / tr.p - 1; return `Bitcoin finished ${pctS(ch).slice(1)} ${ch >= 0 ? 'above' : 'below'} that price.`; };
  $('#hsActs').hidden = true;
  $('#hsEnd').hidden = false;
  $('#hsEnd').innerHTML = (g.btc > 1e-10 && !g.trades.some(tr => tr.a === 'sell') ? BURY : '') + `
    <div class="hs-end-h"><span class="hs-badge ${win ? 'win' : tie ? 'tie' : 'lose'}">${win ? 'You beat the holder' : tie ? 'A tie: you never traded' : 'The holder wins'}</span><h3>${esc(dLabel(g.s0))} to ${esc(dLabel(g.s0 + g.L))}</h3>
    <p>Bitcoin went from ${usd(P[g.s0])} to ${usd(end)} (${pctS(end / P[g.s0] - 1)}) over ${cfg.years} year${cfg.years > 1 ? 's' : ''}.</p></div>
    <div class="hs-end-grid">
      <div class="${win ? 'lead' : ''}"><span>You</span><b>${usd(you)}</b><small>${pctS(you / a - 1)} total · ${pctS(cagr(you))} a year</small></div>
      <div class="${win ? '' : 'lead'}"><span>The holder: bought on day one, never traded</span><b>${usd(hold)}</b><small>${pctS(hold / a - 1)} total · ${pctS(cagr(hold))} a year</small></div>
      <div><span>Difference</span><b class="${win ? 'pos' : 'neg'}">${usd(you - hold)}</b><small>${g.trades.length} trades · ${usd(g.fees)} in fees</small></div>
    </div>
    <p class="hs-dca"><b>For reference:</b> spreading the same ${usd(a)} evenly over every ${STEPS[cfg.step][1]} instead (dollar-cost averaging) would have ended at <b>${usd(dca)}</b>, ${dca >= hold ? 'more' : 'less'} than putting it all in on day one. That isn’t part of the game; it shows what a steady, no-timing plan would have done over the same stretch.</p>
    ${g.trades.length > 1 ? `<div class="hs-moves"><p><b>Best move:</b> ${esc(tlabel(best))}. ${esc(after(best))}</p><p><b>Costliest move:</b> ${esc(tlabel(worst))}. ${esc(after(worst))}</p></div>` : ''}
    <div class="hs-end-act"><button type="button" class="pri" id="hsAgain">Play again</button><button type="button" id="hsSame">Replay this period</button><button type="button" id="hsShare">Share my result</button></div>`;
  if (window.BWSlogans) BWSlogans.mount($('#hsEnd'));
  $('#hsAgain').onclick = () => newGame();
  $('#hsShare').onclick = () => shareCard({you, hold, a, win, tie, from: dLabel(g.s0), to: dLabel(g.s0 + g.L), trades: g.trades.length, hist: g.hist.slice()});
  $('#hsSame').onclick = () => { newGame(g.s0); msg('Same period, second try.' + (cfg.hide ? ' The dates are hidden again.' : '')); };
  msg(win ? 'Nicely done: your timing beat sitting still. Most people who trade end up behind the holder.' : tie ? 'You matched the holder by not trading. Try selling before a drop or buying back after one.' : 'The holder wins this one, as they usually do: every sale risks missing a rally, and fees add up.');
  draw();
}

// ---------- charts ----------
function svgChart(el, series, opt){
  const W = Math.max(280, el.clientWidth || 600), H = opt.h || 260, pl = 58, pr = 12, pt = 12, pb = 26;
  const all = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v > 0);
  const pre = opt.pre || [];
  pre.forEach(p => { if (p[1] > 0) all.push(p[1]); });
  if (!all.length){ el.innerHTML = ''; return; }
  let lo = Math.min(...all), hi = Math.max(...all);
  const log = opt.log && hi / lo > 3;
  const f = log ? Math.log10 : (v => v);
  let a = f(lo), b = f(hi); const pad = (b - a) * 0.08 || Math.abs(b) * 0.05 || 1; a -= pad; b += pad;
  const x0 = opt.x0 || 0, X = t => pl + (t - x0) / (opt.L - x0) * (W - pl - pr), Y = v => pt + (1 - (f(v) - a) / (b - a)) * (H - pt - pb);
  // y ticks
  let ticks = [];
  if (log){ for (let e = Math.floor(a); e <= Math.ceil(b); e++) [1, 2, 5].forEach(m => { const v = m * Math.pow(10, e); if (f(v) >= a && f(v) <= b) ticks.push(v); }); if (ticks.length > 7) ticks = ticks.filter(v => /^1/.test(String(v))); }
  else { const span = b - a, st = Math.pow(10, Math.floor(Math.log10(span / 4))), m = [1, 2, 5, 10].find(k => span / (k * st) <= 5) * st; for (let v = Math.ceil(a / m) * m; v <= b; v += m) ticks.push(v); }
  // x ticks
  const xt = [];
  if (opt.dates){ let y0 = dateOf(g.s0).getUTCFullYear() + 1; const step = cfg.years >= 8 ? 2 : 1; for (let y = dateOf(g.s0 + x0).getUTCFullYear() + 1; ; y += step){ const t = Math.round((Date.UTC(y, 0, 1) - T0) / 864e5) - g.s0; if (t > opt.L) break; if (t > x0 + 20) xt.push([t, String(y)]); } }
  else { const n = cfg.years >= 4 ? 4 : cfg.years * 2; for (let k = 1; k < n; k++){ const t = Math.round(opt.L * k / n); xt.push([t, cfg.years >= 2 ? 'Year ' + (t / 365.25).toFixed(cfg.years >= 4 ? 0 : 1).replace(/\.0$/, '') : 'Month ' + Math.round(t / 30.4)]); } }
  const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    ${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${esc(opt.yfmt(v))}</text>`).join('')}
    ${xt.map(([t, l]) => `<text x="${X(t)}" y="${H - 7}" text-anchor="middle" class="ax">${esc(l)}</text>`).join('')}
    ${g.t < opt.L ? `<rect x="${X(g.t)}" y="${pt}" width="${Math.max(0, X(opt.L) - X(g.t))}" height="${H - pt - pb}" class="fog"/><text x="${(X(g.t) + X(opt.L)) / 2}" y="${pt + (H - pt - pb) / 2}" text-anchor="middle" class="fogt">${g.t === 0 ? 'The future' : ''}</text>` : ''}
    ${pre.length ? `<rect x="${X(x0)}" y="${pt}" width="${X(0) - X(x0)}" height="${H - pt - pb}" class="prebg"/><path d="${path(pre)}" fill="none" class="preln"/><line x1="${X(0)}" x2="${X(0)}" y1="${pt}" y2="${H - pb}" class="startln"/>${X(0) - pl > 110 ? `<text x="${X(0) - 6}" y="${pt + 14}" text-anchor="end" class="ax">Before you start</text>` : ''}<text x="${X(0) + 6}" y="${pt + 14}" class="ax strong">Start</text>` : ''}
    ${series.map(s => (s.area ? `<path d="${path(s.pts)}L${X(s.pts[s.pts.length - 1][0])},${H - pb}L${X(s.pts[0][0])},${H - pb}Z" fill="${s.color}" opacity=".12"/>` : '') + `<path d="${path(s.pts)}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2}" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`).join('')}
    ${(opt.marks || []).map(m => { const x = X(m.t), y = Y(m.p); return m.a === 'buy' ? `<path d="M${x},${y + 4}l-6,10h12z" class="mk buy"/>` : `<path d="M${x},${y - 4}l-6,-10h12z" class="mk sell"/>`; }).join('')}
    ${series[0].pts.length ? (() => { const p = series[0].pts[series[0].pts.length - 1]; return `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="${series[0].color}" stroke="var(--card)" stroke-width="2"/>`; })() : ''}
  ${`<text class="bw-credit" x="${pre.length ? X(0) + 8 : pl + 8}" y="${(() => { let cy = pt + (pre.length ? 34 : 18); const q = series[0].pts, d = q.length ? Y(q[q.length - 1][1]) : null; if (d != null && Math.abs(d - cy) < 18 && X(q[q.length - 1][0]) < (pre.length ? X(0) : pl) + 150) cy = d + 24 > H - pb - 8 ? d - 20 : d + 24; return cy; })()}">Charts by <tspan>Keys and Bones</tspan></text>`}</svg>`;
  return log;
}
function draw(){
  if (!g) return;
  const dates = !cfg.hide || g.done;
  // price (daily, revealed so far)
  const pts = []; for (let t = 0; t <= g.t; t++) pts.push([t, shown(P[g.s0 + t])]);
  const preP = []; for (let t = -g.pre; t <= 0; t++) preP.push([t, shown(P[g.s0 + t])]);
  const log = svgChart($('#hsPrice'), [{pts, color: '#f7931a', w: 1.8, area: true}], {L: g.L, x0: -g.pre, pre: preP, log: true, dates, yfmt: v => cfg.hide && !g.done ? (v >= 1000 ? Math.round(v).toLocaleString('en-US') : +v.toPrecision(3) + '') : '$' + (v >= 1e3 ? (v / 1e3).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'K' : +v.toPrecision(3)), marks: g.trades.map(tr => ({...tr, p: shown(tr.p)}))});
  // reveal real prices at the end
  if (g.done && cfg.hide){ const pts2 = []; for (let t = 0; t <= g.t; t++) pts2.push([t, P[g.s0 + t]]); const saveHide = cfg.hide; cfg.hide = false; const preR = []; for (let t = -g.pre; t <= 0; t++) preR.push([t, P[g.s0 + t]]);
    svgChart($('#hsPrice'), [{pts: pts2, color: '#f7931a', w: 1.8, area: true}], {L: g.L, x0: -g.pre, pre: preR, log: true, dates: true, yfmt: v => '$' + (v >= 1e3 ? (v / 1e3).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'K' : +v.toPrecision(3)), marks: g.trades}); cfg.hide = saveHide; }
  $('#hsPriceCap').textContent = cfg.hide && !g.done ? 'Bitcoin price (start = 100)' : 'Bitcoin price (USD)';
  $('#hsScale').textContent = log ? 'log scale' : '';
  svgChart($('#hsVs'), [{pts: g.hist.map(h => [h[0], h[1]]), color: '#3ddc84', w: 2.4}, {pts: g.hist.map(h => [h[0], h[2]]), color: '#8fa8ff', w: 2, dash: true}], {L: g.L, log: true, dates, h: 200, yfmt: v => '$' + (v >= 1e6 ? (v / 1e6).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'M' : v >= 1e3 ? (v / 1e3).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'K' : Math.round(v))});
  // panel
  const turns = g.L / g.sd, turn = g.t / g.sd;
  $('#hsRoundTxt').innerHTML = g.done ? '<b>Game over</b>' : `<b>Turn ${turn + 1}</b> of ${turns}${dates ? ' · ' + esc(dLabel(g.s0 + g.t)) : ''}`;
  $('#hsProg').style.width = (turn / turns * 100) + '%';
  const v = value(), h = hodlVal(), gap = v / h - 1;
  $('#hsStats').innerHTML = `
    <div><span>Price${cfg.hide && !g.done ? ' (start = 100)' : ''}</span><b>${esc(g.done ? usd(priceNow()) : fmtP(priceNow()))}</b></div>
    <div><span>Cash</span><b>${usd(g.cash)}</b></div>
    <div><span>Bitcoin</span><b>${g.btc.toLocaleString('en-US', {maximumFractionDigits: g.btc >= 10 ? 2 : 4})} BTC</b></div>
    <div class="big"><span>Your portfolio</span><b>${usd(v)}</b><small class="${v >= cfg.amount ? 'pos' : 'neg'}">${pctS(v / cfg.amount - 1)}</small></div>
    <div class="big"><span>The holder</span><b>${usd(h)}</b><small class="${h >= cfg.amount ? 'pos' : 'neg'}">${pctS(h / cfg.amount - 1)}</small></div>
    ${Math.abs(gap) < 0.0005 ? `<div class="gap"><span>You and the holder are tied</span><b>${usd(0)}</b></div>` : `<div class="gap ${gap >= 0 ? 'pos' : 'neg'}"><span>${gap >= 0 ? 'You’re ahead by' : 'You’re behind by'}</span><b>${usd(Math.abs(v - h))}</b></div>`}`;
  const inBtc = v > 0 ? g.btc * priceNow() / v : 0;
  $('#hsAllocBar').style.width = (inBtc * 100) + '%';
  $('#hsAllocTxt').textContent = `${Math.round(inBtc * 100)}% bitcoin · ${Math.round((1 - inBtc) * 100)}% cash`;
  root.querySelectorAll('[data-a="buy"]').forEach(b => b.disabled = g.done || g.cash < 0.01);
  root.querySelectorAll('[data-a="sell"]').forEach(b => b.disabled = g.done || g.btc < 1e-10);
  $('#hsRec').textContent = rec.played ? `Your record in this browser: ${rec.wins} win${rec.wins === 1 ? '' : 's'} against holding in ${rec.played} game${rec.played === 1 ? '' : 's'}${rec.best != null ? ` · best result ${pctS(rec.best)} versus the holder` : ''}.` : '';
}

// ---------- events ----------
root.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b){ act(b.dataset.a, +b.dataset.f || 1); return; }
  if (e.target.id === 'hsNew'){ readCfg(); newGame(); }
});
root.addEventListener('change', e => { if (e.target.closest('.hs-setup') && e.target.id !== 'hsAmt'){ readCfg(); newGame(); msg('Settings changed, so a new game started. ' + $('#hsMsg').innerHTML); } });
$('#hsAmt').addEventListener('keydown', e => { if (e.key === 'Enter'){ readCfg(); newGame(); } });
$('#hsAmt').addEventListener('change', () => { readCfg(); if (g && g.t === 0 && !g.trades.length) newGame(); else msg('New starting amount saved. Press “Start new game” to use it.'); });
document.addEventListener('keydown', e => {
  if (!g || g.done || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const r = root.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  if (e.key === 'b' || e.key === 'B'){ act('buy', 1); }
  else if (e.key === 's' || e.key === 'S'){ act('sell', 1); }
  else if (e.key === 'ArrowRight' || e.key === 'h' || e.key === 'H'){ e.preventDefault(); act('hold'); }
});
let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(draw, 80); }).observe(root);
})();
