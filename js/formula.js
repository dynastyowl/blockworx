// Chart builder, formula mode: type a formula over Keys and Bones series (price / sma(price, 200)) and chart it against price.
// Series load only when a formula uses them. Formulas save in this browser and share by link (#f=...).
(() => {
  const $ = id => document.getElementById(id); if (!$('fml')) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const KEY = 'bw-formulas', today = new Date().toISOString().slice(0, 10);
  const startHash = location.hash;
  // name: [description, files needed, getter]
  const VARS = {
    price: ['BTC price, USD', [], D => D.c],
    gauge: ['Cycle Gauge, 0–100', ['originals'], D => D.o('gauge')],
    mvrv: ['MVRV ratio (market value ÷ realized value)', ['onchain'], D => D.m('CapMVRVCur', true)],
    mcap: ['Market cap, USD', ['onchain'], D => D.m('CapMrktCurUSD', true)],
    supply: ['Coins in circulation', ['onchain'], D => D.m('SplyCur', true)],
    realized: ['Realized price, USD', ['onchain'], D => { const m = D.m('CapMrktCurUSD', true), v = D.m('CapMVRVCur', true), s = D.m('SplyCur', true); return m.map((x, i) => x != null && v[i] && s[i] ? x / v[i] / s[i] : null); }],
    hashrate: ['Hashrate (TH/s)', ['onchain'], D => D.m('HashRate', true)],
    addresses: ['Active addresses per day', ['onchain'], D => D.m('AdrActCnt', true)],
    fees: ['Fees per day, BTC', ['onchain'], D => D.m('FeeTotNtv', true)],
    gold: ['Gold, USD per ounce', ['gold'], D => D.au()],
    m2: ['US M2, $ billions', ['macro'], D => D.x('M2SL')],
    cpi: ['US consumer price index', ['macro'], D => D.x('CPIAUCSL')],
    fedfunds: ['Fed funds rate, %', ['macro'], D => D.x('DFF')],
    us10y: ['10-year Treasury yield, %', ['macro'], D => D.x('DGS10')],
    us2y: ['2-year Treasury yield, %', ['macro'], D => D.x('DGS2')],
    dxy: ['US dollar index', ['macro'], D => D.x('DXY')],
    sp500: ['S&P 500 (from 2016)', ['macro'], D => D.x('SP500')],
    nasdaq: ['Nasdaq Composite', ['macro'], D => D.x('NASDAQCOM')],
    vix: ['VIX', ['macro'], D => D.x('VIXCLS')],
    realyield: ['10-year real yield (TIPS), %', ['liquidity'], D => D.lq('DFII10')],
    nfci: ['Chicago Fed financial conditions', ['liquidity'], D => D.lq('NFCI')],
    recession: ['Keys and Bones recession risk, 0–100', ['risk'], D => D.rk('rec')],
    bubble: ['Price vs 20-week average, %', ['risk'], D => D.rk('bub')],
  };
  const sma = (x, n) => { const o = new Array(x.length).fill(null); let s = 0, c = 0; for (let i = 0; i < x.length; i++){ const v = x[i]; if (v == null){ s = 0; c = 0; continue; } s += v; c++; if (c > n){ s -= x[i - n]; c = n; } if (c === n) o[i] = s / n; } return o; };
  const roll = (x, n, f) => { const o = new Array(x.length).fill(null); for (let i = n - 1; i < x.length; i++){ let ok = true; const w = new Array(n); for (let j = 0; j < n; j++){ const v = x[i - n + 1 + j]; if (v == null){ ok = false; break; } w[j] = v; } if (ok) o[i] = f(w); } return o; };
  const mean = w => w.reduce((a, b) => a + b, 0) / w.length, sd = w => { const m = mean(w); return Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / w.length); };
  const FNS = {
    sma: ['sma(x, days)', 'Simple moving average', (x, n) => sma(x, n)],
    ema: ['ema(x, days)', 'Exponential moving average', (x, n) => { const k = 2 / (n + 1), o = new Array(x.length).fill(null); let e = null, c = 0; x.forEach((v, i) => { if (v == null) return; e = e == null ? v : v * k + e * (1 - k); if (++c >= n) o[i] = e; }); return o; }],
    std: ['std(x, days)', 'Rolling standard deviation', (x, n) => roll(x, n, sd)],
    zscore: ['zscore(x, days)', 'Standard deviations from its rolling average', (x, n) => roll(x, n, w => { const s = sd(w); return s ? (w[w.length - 1] - mean(w)) / s : 0; })],
    change: ['change(x, days)', 'Percent change over that many days', (x, n) => x.map((v, i) => i >= n && v != null && x[i - n] ? (v / x[i - n] - 1) * 100 : null)],
    lag: ['lag(x, days)', 'The value that many days earlier', (x, n) => x.map((_, i) => i >= n ? x[i - n] : null)],
    high: ['high(x, days)', 'Highest value in the window', (x, n) => roll(x, n, w => Math.max(...w))],
    low: ['low(x, days)', 'Lowest value in the window', (x, n) => roll(x, n, w => Math.min(...w))],
    rank: ['rank(x, days)', 'Where today ranks in the window, 0–100', (x, n) => roll(x, n, w => { const v = w[w.length - 1]; let b = 0; for (const y of w) if (y < v) b++; return b / (w.length - 1 || 1) * 100; })],
    ath: ['ath(x)', 'Running all-time high', x => { let m = -Infinity; return x.map(v => v == null ? null : (m = Math.max(m, v))); }],
    log: ['log(x)', 'Base-10 logarithm', Math.log10], ln: ['ln(x)', 'Natural logarithm', Math.log], sqrt: ['sqrt(x)', 'Square root', Math.sqrt], abs: ['abs(x)', 'Absolute value', Math.abs],
  };
  const UNARY = new Set(['log', 'ln', 'sqrt', 'abs', 'ath']);
  const PRESETS = [['Mayer Multiple', 'price / sma(price, 200)'], ['200-week heat', 'price / sma(price, 1400)'], ['Price vs realized price', 'price / realized'], ['MVRV z-score, 4 years', 'zscore(mvrv, 1460)'],
    ['Bitcoin in ounces of gold', 'price / gold'], ['Bitcoin as % of US M2', 'mcap / (m2 * 1e9) * 100'], ['Hash ribbon', 'sma(hashrate, 30) / sma(hashrate, 60)'], ['Drawdown from the high', '(price / ath(price) - 1) * 100'],
    ['Gauge vs a year ago', 'gauge - lag(gauge, 365)'], ['Price rank, 4 years', 'rank(price / sma(price, 140), 1460)']];

  function tokenize(src){
    const tk = [], re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([a-z_][a-z0-9_]*)|(\S))/gi; let m;
    while ((m = re.exec(src)) && m[0].trim()) tk.push(m[1] != null ? {n: +m[1]} : m[2] ? {id: m[2].toLowerCase()} : {op: m[3]});
    return tk;
  }
  function evaluate(tk, V, N){
    let p = 0; const take = o => { if (tk[p] && tk[p].op === o){ p++; return true; } return false; };
    const need = o => { if (!take(o)) throw new Error(`Expected “${o}”`); };
    const map2 = (a, b, f) => { if (!Array.isArray(a) && !Array.isArray(b)) return f(a, b); const o = new Array(N); for (let i = 0; i < N; i++){ const x = Array.isArray(a) ? a[i] : a, y = Array.isArray(b) ? b[i] : b; let r = x == null || y == null ? null : f(x, y); if (r != null && !isFinite(r)) r = null; o[i] = r; } return o; };
    const expr = () => { let v = term(); for (;;){ if (take('+')) v = map2(v, term(), (a, b) => a + b); else if (take('-')) v = map2(v, term(), (a, b) => a - b); else return v; } };
    const term = () => { let v = unary(); for (;;){ if (take('*')) v = map2(v, unary(), (a, b) => a * b); else if (take('/')) v = map2(v, unary(), (a, b) => b === 0 ? null : a / b); else return v; } };
    const unary = () => take('-') ? map2(0, unary(), (a, b) => a - b) : power();
    const power = () => { const v = prim(); return take('^') ? map2(v, unary(), (a, b) => a ** b) : v; };
    function prim(){
      const t = tk[p]; if (!t) throw new Error('The formula ends too early');
      if (t.n != null){ p++; return t.n; }
      if (take('(')){ const v = expr(); need(')'); return v; }
      if (t.id){ p++;
        if (take('(')){
          const f = FNS[t.id]; if (!f) throw new Error(`There’s no function called “${t.id}”`);
          const args = [expr()]; while (take(',')) args.push(expr()); need(')');
          if (!Array.isArray(args[0])) throw new Error(`${t.id}() needs a series first, like ${f[0]}`);
          if (UNARY.has(t.id)) return t.id === 'ath' ? f[2](args[0]) : map2(args[0], 0, a => f[2](a));
          const n = args[1]; if (typeof n !== 'number' || n < 1 || n > 5000) throw new Error(`${t.id}() needs a number of days between 1 and 5000, like ${f[0]}`);
          return f[2](args[0], Math.round(n));
        }
        if (V[t.id]) return V[t.id];
        throw new Error(`There’s no series called “${t.id}”`);
      }
      throw new Error(`Unexpected “${t.op}”`);
    }
    const v = expr(); if (p < tk.length) throw new Error(`Unexpected “${tk[p].op || tk[p].id || tk[p].n}”`);
    if (!Array.isArray(v)) throw new Error('A formula needs at least one series, like price');
    return v;
  }

  const files = {}, load = k => files[k] !== undefined ? Promise.resolve(files[k]) : fetch(`/data/${k}.json?d=${today}`).then(r => r.ok ? r.json() : null).catch(() => null).then(j => (files[k] = j));
  let D0 = null, chart = null, rp = null, timer;
  const cache = {};
  async function vars(names){
    const needs = [...new Set(names.flatMap(n => VARS[n][1]))], ex = await Promise.all(needs.map(load));
    const D = Object.assign({}, D0); delete D.J; BWData.attach(D, needs, ex);
    const out = {}; names.forEach(n => { if (!cache[n]) { try { cache[n] = VARS[n][2](D); } catch(e){ cache[n] = null; } } if (cache[n]) out[n] = cache[n]; });
    return out;
  }
  const f = v => BWChart.fmt(v, {});
  const nice = i => { const d = new Date(D0.T[i]); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  const encode = () => 'f=' + encodeURIComponent([$('fmlF').value, $('fmlLog').checked ? 1 : 0, $('fmlPx').checked ? 1 : 0, $('fmlRef').value].join('~'));
  const decode = h => { const m = /f=([^&]+)/.exec(h || ''); if (!m) return null; const [fx, lg, px, ref] = decodeURIComponent(m[1]).split('~'); return {fx, lg: lg === '1', px: px !== '0', ref: ref || ''}; };

  async function run(){
    const src = $('fmlF').value.trim(); if (!src) return;
    let tk, y;
    try {
      tk = tokenize(src);
      const names = [...new Set(tk.filter((t, i) => t.id && !(tk[i + 1] && tk[i + 1].op === '(')).map(t => t.id))];
      const bad = names.find(n => !VARS[n]); if (bad) throw new Error(`There’s no series called “${bad}”. See the list below.`);
      const V = await vars(names);
      y = evaluate(tk, V, D0.n);
    } catch(e){ $('fmlErr').textContent = e.message; $('fmlErr').hidden = false; return; }
    const N = D0.n; let li = -1; for (let i = N - 1; i >= 0; i--) if (y[i] != null){ li = i; break; }
    if (li < 0){ $('fmlErr').textContent = 'That formula gives no values. Check the window lengths.'; $('fmlErr').hidden = false; return; }
    $('fmlErr').hidden = true;
    const vals = y.filter(v => v != null), sorted = vals.slice().sort((a, b) => a - b), v = y[li];
    let lo = 0; while (lo < sorted.length && sorted[lo] < v) lo++;
    const rank = Math.round(lo / sorted.length * 100);
    let hi = -1, mn = -1; y.forEach((x, i) => { if (x == null) return; if (hi < 0 || x > y[hi]) hi = i; if (mn < 0 || x < y[mn]) mn = i; });
    $('fmlK').innerHTML = [['Latest', f(v), nice(li)], ['Rank in its history', `${rank + ((rank % 100 >= 11 && rank % 100 <= 13) ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'}[rank % 10] || 'th'))} percentile`, `Higher than ${rank}% of ${vals.length.toLocaleString('en-US')} days`], ['Highest', f(y[hi]), nice(hi)], ['Lowest', f(y[mn]), nice(mn)]]
      .map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    const ref = $('fmlRef').value === '' ? null : +$('fmlRef').value, showPx = $('fmlPx').checked, lg = $('fmlLog').checked && vals.every(x => x > 0);
    const series = [{type: 'line', name: src.length > 48 ? src.slice(0, 46) + '…' : src, y, color: '#f7931a', width: 1.8, fmt: {}}];
    if (showPx) series.push({type: 'line', axis: 'right', name: 'BTC price', y: D0.c, color: '#ffffff88', width: 1, fmt: {money: true}});
    const first = D0.T[y.findIndex(x => x != null)];
    chart = BWChart.create($('fmlChart'), {X: D0.T, xMin: first, left: {log: lg, label: 'Your formula', fmt: {}}, right: showPx ? {log: true, label: 'Price (USD)', fmt: {money: true}} : undefined, series, refs: ref != null && isFinite(ref) ? [{v: ref, label: String(ref), color: '#ffad4d'}] : []});
    const keep = rp ? rp.key : 'all';
    rp = BWRange.mount($('fmlRng'), {first, last: D0.T[N - 1], value: keep, onChange: fr => chart.setRange(fr, null)});
    chart.setRange(rp.from(), null);
  }
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch(e){ return []; } };
  const store = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch(e){} };
  const renderSaved = () => { const v = saved(); $('fmlSaved').innerHTML = v.length ? '<span class="note">Saved:</span>' + v.map((x, k) => `<span class="bld-chip"><button type="button" data-load="${k}">${esc(x.name)}</button><button type="button" data-del="${k}" aria-label="Delete ${esc(x.name)}">✕</button></span>`).join('') : ''; };
  const apply = o => { $('fmlF').value = o.fx; $('fmlLog').checked = !!o.lg; $('fmlPx').checked = o.px !== false; $('fmlRef').value = o.ref || ''; run(); };

  $('fmlPresets').innerHTML = PRESETS.map(([n, fx]) => `<button type="button" class="fml-chip" data-fx="${esc(fx)}">${esc(n)}</button>`).join('');
  $('fmlVars').innerHTML = Object.entries(VARS).map(([k, v]) => `<tr><td><code>${k}</code></td><td>${esc(v[0])}</td></tr>`).join('');
  $('fmlFns').innerHTML = Object.values(FNS).map(x => `<tr><td><code>${esc(x[0])}</code></td><td>${esc(x[1])}</td></tr>`).join('') + '<tr><td><code>+ − * / ^ ( )</code></td><td>Arithmetic. Numbers like 1e9 work too.</td></tr>';
  $('fmlPresets').addEventListener('click', e => { const b = e.target.closest('[data-fx]'); if (b) apply({fx: b.dataset.fx, px: true}); });
  $('fmlF').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 350); });
  $('fmlF').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); clearTimeout(timer); run(); } });
  ['fmlLog', 'fmlPx', 'fmlRef'].forEach(id => $(id).addEventListener('input', run));
  $('fmlSave').onclick = () => { const name = $('fmlName').value.trim() || $('fmlF').value.trim().slice(0, 40); if (!name) return; store([...saved().filter(x => x.name !== name), {name, h: encode()}]); $('fmlName').value = ''; renderSaved(); };
  $('fmlSaved').addEventListener('click', e => { const v = saved(); const l = e.target.dataset.load, d = e.target.dataset.del;
    if (l != null){ const o = decode(v[+l].h); if (o) apply(o); } if (d != null){ v.splice(+d, 1); store(v); renderSaved(); } });
  $('fmlShare').onclick = () => { const url = location.href.split('#')[0] + '#' + encode(); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { $('fmlShare').textContent = 'Link copied'; setTimeout(() => $('fmlShare').textContent = 'Copy link', 1600); }).catch(() => prompt('Copy this link', url)); };

  BWData.load().then(D => {
    D0 = D; renderSaved();
    const o = decode(startHash);
    if (o){ apply(o); setTimeout(() => $('fml').scrollIntoView(), 50); } else run();
  }).catch(() => { $('fmlErr').textContent = 'The price history is unavailable right now.'; $('fmlErr').hidden = false; });
})();
