// What each chart says today: a one-line finding, the current value, its change and a few key moments to label.
// Used by the chart pages, embeds and saved images in the browser, and by scripts/build_chart_pages.js in Node.
// Every line is worked out from the chart's own numbers, so it stays true as they change. Keep it that way:
// never type a value or a "highest since" by hand here.
window.BWRead = (() => {
  const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const E = () => window.BWChart, ok = v => v != null && isFinite(v), isPx = n => /^(btc )?price$/i.test(n || '');
  const P0 = v => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : Math.abs(v) >= 10 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(1);
  const my = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }, yr = t => new Date(t).getUTCFullYear();
  const num = n => Math.round(n).toLocaleString('en-US');

  function ctx(id, b, macro){
    const X = b.X, S = (b.series || []).filter(s => s.name && (s.y || s.c));
    const find = n => S.find(s => s.name === n) || S.find(s => s.name.startsWith(n));
    const xs = s => s.x || X, ys = s => s.y || s.c;
    const li = s => { const y = ys(s); let i = y.length - 1; while (i >= 0 && !ok(y[i])) i--; return i; };
    const f = s => s.fmt || (b[s.axis || 'left'] || {}).fmt || {};
    const x = {id, b, X, S, find,
      v: n => { const s = typeof n === 'string' ? find(n) : n; if (!s) return NaN; const i = li(s); return i < 0 ? NaN : ys(s)[i]; },
      t: (n, v) => { const s = typeof n === 'string' ? find(n) : n; return E().brief(v === undefined ? x.v(s) : v, f(s)); },
      ago: (n, d) => { const s = typeof n === 'string' ? find(n) : n, i = li(s), T = xs(s), to = T[i] - d * DAY; let k = i; while (k > 0 && T[k] > to) k--; while (k < i && !ok(ys(s)[k])) k++; return T[k] > to + 20 * DAY ? NaN : ys(s)[k]; },
      share: (n, fn) => { const y = ys(find(n)).filter(ok); return Math.round(y.filter(fn).length / y.length * 100); },
      ext: (n, a, c, max) => { const s = typeof n === 'string' ? find(n) : n, T = xs(s), y = ys(s); a = Date.parse(a); c = Date.parse(c); let k = -1; for (let i = 0; i < y.length; i++) if (ok(y[i]) && T[i] >= a && T[i] < c && (k < 0 || (max ? y[i] > y[k] : y[i] < y[k]))) k = i; return k < 0 ? null : {x: T[k], y: y[k], axis: s.axis || 'left', s}; },
      // "at its highest since Mar 2022", or how it has moved over the past year
      trend(n, noun, are){
        const s = find(n), y = ys(s), T = xs(s), i = li(s), v = y[i]; let h = i - 1, l = i - 1;
        while (h >= 0 && !(ok(y[h]) && y[h] > v)) h--; while (l >= 0 && !(ok(y[l]) && y[l] < v)) l--;
        const age = k => (T[i] - (k < 0 ? T[y.findIndex(ok)] : T[k])) / DAY, H = age(h), L = age(l), its = are ? 'their' : 'its', is = are ? 'are' : 'is';
        if (Math.max(H, L) >= 120 && H !== L){ const hi = H > L, k = hi ? h : l; return k < 0 ? `${noun} ${is} at the ${hi ? 'highest' : 'lowest'} level on this chart` : `${noun} ${is} at ${its} ${hi ? 'highest' : 'lowest'} since ${my(T[k])}`; }
        const c = change(s, 365, v); return !c || c.flat ? `${noun} ${are ? 'have' : 'has'} barely moved in a year` : `${noun} ${is} ${c.up ? 'up' : 'down'} ${c.text} over the past year`; }};
    // change over d days: percent for amounts, points for percentages and 0–100 readings
    function change(s, d, v){ const a = x.ago(s, d); if (!ok(a) || !ok(v)) return null; const F = f(s), ax = b[s.axis || 'left'] || {};
      const pts = b.pts || F.pct || /%/.test(F.suffix || '') || (ax.max === 100 && ax.min === 0) || a <= 0 || v <= 0, dv = v - a;
      if (!pts){ const p = (v / a - 1) * 100; return {up: p >= 0, flat: Math.abs(p) < .05, text: P0(Math.abs(p)) + '%'}; }
      const u = F.pct || /%/.test(F.suffix || '') ? ' pts' : '', q = Math.abs(dv); return {up: dv >= 0, flat: q < .005, text: (q >= 10 ? num(q) : q >= 1 ? q.toFixed(1) : q.toFixed(2)) + u}; }
    x.change = change; return x;
  }

  const off = (a, m) => { const p = (a / m - 1) * 100; return Math.abs(p) < .5 ? 'right at' : `${P0(Math.abs(p))}% ${p > 0 ? 'above' : 'below'}`; };
  const vs = (line, what, px = 'BTC price') => x => `Bitcoin trades ${off(x.v(px), x.v(line))} ${what}`;
  const T = (n, noun, are) => x => x.trend(n, noun, are);
  const rsi = n => x => { const v = x.v(n); return v > 70 ? 'RSI is overbought, above 70' : v < 30 ? 'RSI is oversold, below 30' : `RSI is ${v >= 50 ? 'on the strong side of' : 'on the weak side of'} neutral at ${Math.round(v)}`; };
  const best = (rows, i) => rows.slice().sort((a, b) => b[i] - a[i])[0];
  const lastRow = x => { const s = x.S[x.S.length - 1], y = s.y; let i = y.length - 1; while (i >= 0 && !ok(y[i])) i--; return {s, i, d: (s.x || x.X)[i], v: y[i]}; };
  // the same day in every earlier cycle, for charts that line cycles up
  const rank = (x, r) => x.S.slice(0, -1).map(s => { const T = s.x || x.X; let i = T.findIndex(t => t >= r.d); return i < 0 ? null : s.y[i]; }).filter(ok);
  const rhyme = x => { let b = null; x.S.forEach(s => { const m = s.name.match(/^(\d{4}).*rhyme (\d+)/); if (m && (!b || +m[2] > b[1])) b = [m[1], +m[2]]; }); return b; };
  const tableBest = (b, noun) => { const p = b.table.partial, r = b.table.cols.map((c, k) => { const v = b.table.rows.filter(q => !(p && q[0] === p.year && k === p.idx)).map(q => q[1][k]).filter(ok); return [c, v.filter(q => q > 0).length / v.length, v.filter(q => q > 0).length, v.length]; }), t = best(r, 1); return `${FULL[t[0]] || t[0]} has been bitcoin’s most reliable ${noun}: up in ${t[2]} of ${t[3]} years`; };
  const FULL = {Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December'};
  const catBest = b => { const r = best(b.catbars, 1); return [r[0].replace(/\s*[(·].*/, ''), (r[1] >= 0 ? '+' : '−') + P0(Math.abs(r[1])) + '%']; };

  const H = {
    'cycle-gauge': x => { const v = x.v('Cycle Gauge'), n = v < 15 ? ['very cold', q => q < 15] : v < 35 ? ['cold', q => q < 35] : v < 65 ? null : v < 85 ? ['warm', q => q >= 65] : ['hot', q => q >= 85]; return n ? `Bitcoin’s cycle is ${n[0]}: ${x.share('Cycle Gauge', n[1])}% of days have read ${v < 15 ? 'below 15' : v < 35 ? 'below 35' : v < 85 ? '65 or higher' : '85 or higher'}` : 'Bitcoin’s cycle is neutral, neither cheap nor stretched'; },
    'cycle-gauge-parts': x => { const p = x.S.filter(s => s.name !== 'Cycle Gauge').map(s => [s.name, x.v(s)]).sort((a, b) => a[1] - b[1]), a = p[0], z = p[p.length - 1]; return `${a[0]} is the coldest part at ${Math.round(a[1])}, ${z[0].toLowerCase()} the warmest at ${Math.round(z[1])}`; },
    'paycheck-multiple': x => `One bitcoin costs ${P0(x.v('Months of pay'))} months of E-4 pay`,
    'work-hours': x => { const v = x.v('Work-hours'); return `One bitcoin takes ${num(v)} hours of work, about ${P0(v / 40)} full-time weeks`; },
    'optimism-gap': x => `The typical open price target is ${P0(x.v('Optimism Gap'))}× today’s price`,
    'signal-consensus': x => { const a = x.v('Bottom signals firing'), z = x.v('Top signals firing'); return a > z ? `Bottom signals lead: ${Math.round(a)}% of their weight is firing, against ${Math.round(z)}% for tops` : z > a ? `Top signals lead: ${Math.round(z)}% of their weight is firing, against ${Math.round(a)}% for bottoms` : 'Neither top nor bottom signals lead right now'; },
    'cycle-rhyme': x => { const r = rhyme(x); return r && `This drop looks most like the one after ${r[0]}’s top, with a rhyme score of ${r[1]}`; },
    'cycle-rhyme-halving': x => { const r = rhyme(x); return r && `This cycle moves most like the one after the ${r[0]} halving, with a rhyme score of ${r[1]}`; },
    'miner-stress': x => { const v = x.v('Miner Stress'); return v >= 80 ? `Miners are under heavy stress: ${Math.round(v)} out of 100` : v >= 50 ? 'Miners are under more stress than usual' : 'Miners are under less stress than usual'; },
    'treasury-froth': x => { const v = x.v('Strategy'); return Math.abs(v - 1) < .05 ? 'Strategy trades close to the value of its bitcoin' : v > 1 ? `Strategy trades ${P0((v - 1) * 100)}% above the value of its bitcoin` : `Strategy trades ${P0((1 - v) * 100)}% below the value of its bitcoin`; },
    'leverage-heat': x => { const v = x.v('Leverage Heat'); return v >= 85 ? 'Long bets are crowded' : v <= 15 ? 'Short bets are crowded' : v < 50 ? 'Leverage is cooler than usual' : 'Leverage is warmer than usual'; },
    'mayer-multiple': x => { const v = x.v('Mayer Multiple'); return v > 2.4 ? 'Bitcoin is overheated: more than 2.4× its 200-day average' : `Bitcoin trades ${off(v, 1)} its 200-day average`; },
    'mayer-bands': vs('1× 200D MA', 'its 200-day average'),
    'bubble-risk': x => { const v = x.v('Stretch'), hi = x.v('Froth line'), lo = x.v('Washout line'); return v > hi ? 'Price is in the froth zone, stretched far above its 20-week average' : v < lo ? `Price is washed out: ${P0(-v)}% below its 20-week average` : `Price is ${off(1 + v / 100, 1)} its 20-week average, a normal stretch`; },
    'pi-cycle-top': x => { const a = x.v('111D MA'), z = x.v('350D MA × 2'); return a >= z ? 'The Pi Cycle Top averages have crossed' : `No top signal: the 111-day average is ${P0((1 - a / z) * 100)}% below its trigger`; },
    'pi-cycle-bottom': x => { const a = x.v('150D EMA'), z = x.v('471D MA × 0.745'); return a <= z ? 'The Pi Cycle Bottom averages have crossed' : `No bottom signal: the 150-day average is ${P0((a / z - 1) * 100)}% above its trigger`; },
    'golden-ratio-multiplier': vs('350D MA', 'its 350-day average'),
    'ma-50-200': x => { const a = x.v('50D MA'), z = x.v('200D MA'); return `The 50-day average is ${off(a, z)} the 200-day, ${a < z ? 'a downtrend' : 'an uptrend'}`; },
    'ma-50w': vs('50W MA', 'its 50-week average'), 'ma-200w': vs('200W MA', 'its 200-week average'), 'ma-300w': vs('300W MA', 'its 300-week average'),
    'ma-1458-heatmap': vs('1458D MA', 'its four-year average'),
    'sma-1458-multiple': x => `Bitcoin trades ${off(x.v('1458D multiple'), 1)} its four-year average`,
    'ninety-day-multiple': x => { const v = x.v('90D multiple'); return `Bitcoin is ${off(v, 1).replace('right at', 'level with')} its price 90 days ago`; },
    'bollinger-bands': x => { const p = x.v('BTC price'), u = x.v('Upper'), l = x.v('Lower'); return p > u ? 'Price has pushed above its upper band' : p < l ? 'Price has dropped below its lower band' : `Price sits ${P0((p - l) / (u - l) * 100)}% of the way up its band`; },
    'ichimoku': x => { const p = x.v('BTC price'), a = x.v('Span A'), z = x.v('Span B'); return p > Math.max(a, z) ? 'Price is above the cloud, a bullish reading' : p < Math.min(a, z) ? 'Price is below the cloud, a bearish reading' : 'Price is inside the cloud, with no clear trend'; },
    'btc-price': x => { const s = x.find('BTC price'), v = x.v(s), m = Math.max(...s.y.filter(ok)); return v >= m ? 'Bitcoin is at a record high' : `Bitcoin is ${P0((1 - v / m) * 100)}% below its record high`; },
    'halving-cycles': x => H['btc-price'](x),
    'sats-per-dollar': x => `One dollar buys ${num(x.v('Sats per $1'))} sats, against ${num(x.ago('Sats per $1', 365))} a year ago`,
    'all-time-high': x => `The record high is ${x.t('All-time high')}, ${P0((x.v('All-time high') / x.v('BTC price') - 1) * 100)}% above today`,
    'drawdown': x => { const v = -x.v('Drawdown'); return v < .5 ? 'Bitcoin is at a record high' : `Bitcoin is ${P0(v)}% below its record high`; },
    'days-since-high': x => { const v = x.v('Days since ATH'); return v < 1 ? 'Bitcoin set a record high today' : `It has been ${num(v)} days since bitcoin’s last record high`; },
    'days-higher': x => `Bitcoin has closed higher than today on ${num(x.v('Days higher'))} days`,
    'profitable-days': x => `Bitcoin bought on ${P0(x.v('Profitable days'))}% of all past days is in profit today`,
    'never-look-back': x => { const s = x.find('BTC price'), y = s.y; let i = y.length - 1, lo = Infinity; for (; i > 0; i--){ if (y.length - i > 90 && ok(y[i]) && y[i] < lo) break; if (ok(y[i])) lo = Math.min(lo, y[i]); } return `Bitcoin has not closed below ${x.t(s, y[i])} since ${my(x.X[i])}`; },
    'four-year-multiple': x => { const v = x.v('4Y multiple'); return `Bitcoin is worth ${v.toFixed(1)}× its price four years ago`; },
    'yoy-change': x => { const v = x.v('YoY change'); return `Bitcoin is ${v < 0 ? 'down' : 'up'} ${P0(Math.abs(v))}% from a year ago`; },
    'daily-returns': x => { const y = x.find('Daily change').y.filter(ok).slice(-30); return `${y.filter(v => v > 0).length} of the last 30 days closed higher`; },
    'sharpe-ratio': x => { const v = x.v('Sharpe ratio'); return v < 0 ? 'The past year has not paid holders for the risk' : v >= 1 ? 'The past year paid holders well for the risk' : 'The past year paid holders a little for the risk'; },
    'yearly-candles': x => { const s = (x.b.series || [])[0], i = s.c.length - 1, p = (s.c[i] / s.o[i] - 1) * 100; return `${yr((s.x || x.X)[i])} is ${p < 0 ? 'down' : 'up'} ${P0(Math.abs(p))}%`; },
    'rsi-daily': rsi('RSI 14'), 'rsi-weekly': x => rsi('Weekly RSI')(x).replace('RSI', 'Weekly RSI'),
    'rsi-monthly': x => { const v = x.v('Monthly RSI'), y = x.find('Monthly RSI').y.filter(ok), lo = y.every(q => q >= v - 1e-9), hi = y.every(q => q <= v + 1e-9); return lo ? 'Monthly RSI is at its lowest reading on record' : hi ? 'Monthly RSI is at its highest reading on record' : rsi('Monthly RSI')(x).replace('RSI', 'Monthly RSI'); },
    'btc-sp500-rsi': x => { const v = x.v('Monthly RSI'); return v < 40 ? 'Bitcoin is as weak against stocks as it gets, with RSI below 40' : v > 70 ? 'Bitcoin is running far ahead of stocks' : v >= 50 ? 'Bitcoin has been beating stocks' : 'Stocks have been beating bitcoin'; },
    'macd': x => x.v('MACD') > x.v('Signal') ? 'Momentum is improving: MACD is above its signal line' : 'Momentum is fading: MACD is below its signal line',
    'power-law-oscillator': x => { const v = x.v('Oscillator'); return v < 0 ? 'Bitcoin is below its power-law floor' : v > 1 ? 'Bitcoin is above its power-law ceiling' : `Bitcoin is ${Math.round(v * 100)}% of the way from its power-law floor to its ceiling`; },
    'power-law': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('Fair value') * 100)}% of its power-law fair value`,
    'power-law-rainbow': x => `Bitcoin is in band ${x.t('Band position')} on the power-law rainbow`,
    'power-law-4y-ma': vs('1458D MA', 'its four-year average'),
    'price-after-halving': x => { const r = lastRow(x), o = rank(x, r), t = `${num(r.d)} days after the ${r.s.name.slice(0, 4)} halving, bitcoin is at ${r.v.toFixed(2)}× its halving price`; return o.length && o.every(v => v > r.v) ? t + `, the weakest of ${o.length + 1} cycles at this point` : o.length && o.every(v => v < r.v) ? t + `, the strongest of ${o.length + 1} cycles at this point` : t; },
    'compare-bull-markets': x => { const r = lastRow(x); return `${num(r.d)} days after its ${r.s.name.slice(0, 4)} low, bitcoin is at ${r.v.toFixed(1)}× that price`; },
    'bear-markets': x => { const r = lastRow(x); return `${num(r.d)} days after its ${r.s.name.slice(0, 4)} peak, bitcoin is down ${P0(-r.v)}%`; },
    'stock-to-flow': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('S2F model') * 100)}% of its stock-to-flow price`,
    's2f-10-vs-463': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('S2F model (463D)') * 100)}% of its stock-to-flow price`,
    's2f-ratio': x => { const v = x.v('S2F ratio (463D)'); return `Bitcoin’s stock-to-flow is ${P0(v)}, ${(v / 62).toFixed(1)}× gold’s`; },
    's2f-multiple': x => `Bitcoin trades at ${P0(x.v('S2F multiple') * 100)}% of its stock-to-flow price`,
    's2f-bands': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('1× model') * 100)}% of its stock-to-flow price`,
    's2f-rainbow': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('S2F model') * 100)}% of its stock-to-flow price`,
    's2f-power-law-average': x => `Bitcoin trades at ${P0(x.v('BTC price') / x.v('Average') * 100)}% of the two models’ average`,
    'mvrv': x => { const v = x.v('MVRV'); return v > 3.7 ? 'MVRV is above 3.7, where past tops formed' : v < 1 ? `Price is ${v > .98 ? 'just ' : ''}below what the average holder paid` : `The average holder is up ${P0((v - 1) * 100)}%`; },
    'mvrv-z-score': x => { const v = x.v('MVRV Z-score'); return v < 0 ? 'MVRV Z-Score is below 0, where past bottoms formed' : v > 7 ? 'MVRV Z-Score is above 7, where past tops formed' : `MVRV Z-Score sits between its bottom zone (0) and its top zone (7)`; },
    'nupl': x => { const v = x.v('NUPL'); return v < 0 ? `The average holder is sitting on a ${v > -.05 ? 'small ' : ''}loss` : v > .75 ? 'Holders’ paper profits are in the euphoria zone' : `Holders’ paper profits are ${P0(v * 100)}% of bitcoin’s value`; },
    'realized-price': vs('Realized price', 'what the average holder paid'), 'mvrv-bands': vs('1× realized', 'what the average holder paid'),
    'market-vs-realized-cap': x => `Bitcoin’s market value is ${off(x.v('Market cap'), x.v('Realized cap'))} what holders paid for it`,
    'thermocap-multiple': x => `Bitcoin is worth ${P0(x.v('Thermocap multiple'))}× everything ever paid to miners`,
    'price-models-combo': vs('200W MA', 'its 200-week average'),
    'hashrate': T('30D average', 'Hashrate'), 'difficulty': T('Difficulty', 'Mining difficulty'),
    'difficulty-adjustments': x => { const v = x.v('Adjustment'); return `The last adjustment made mining ${P0(Math.abs(v))}% ${v < 0 ? 'easier' : 'harder'}`; },
    'hash-ribbons': x => x.v('30D hashrate') < x.v('60D hashrate') ? 'Miners are switching off: 30-day hashrate is below the 60-day' : 'Miners are expanding: 30-day hashrate is above the 60-day',
    'puell-multiple': x => { const v = x.v('Puell Multiple'); return v > 4 ? 'Miner income is above 4× normal, where past tops formed' : v < .5 ? 'Miner income is under half of normal, where past bottoms formed' : `Miner income is ${off(v, 1)} its one-year average`; },
    'miner-revenue': T('30D average', 'Miner revenue'), 'fee-share': x => `Fees make up ${P0(x.v('30D average'))}% of what miners earn`, 'hash-price': T('7D average', 'Hash price'),
    'block-subsidy': x => `Each block pays miners ${+x.v('Block subsidy').toFixed(4)} new bitcoin`,
    'issuance-rate': x => { const v = x.v('Issuance rate'); return `New coins add ${v.toFixed(2)}% to bitcoin’s supply a year, ${v < 1.6 ? `against about 1.6% for gold` : 'faster than gold'}`; },
    'epoch-growth': x => { const v = x.v('Epoch growth'); return `Bitcoin is worth ${v.toFixed(2)}× what it was 210,000 blocks ago`; },
    'node-count': x => `By one estimate, about ${num(Math.round(x.v('All nodes') / 1000) * 1000)} computers are checking bitcoin’s rules`,
    'supply-schedule': x => { const r = (x.b.refs || []).find(q => /Today/.test(q.label || '')); return r && `${(r.v / 21e6 * 100).toFixed(1)}% of all bitcoin has already been mined`; },
    'cost-to-mine': x => `Bitcoin trades ${off(x.v('BTC price'), x.v('Cost at 5¢/kWh'))} its cost to mine at 5¢ power`,
    'production-cost-multiple': x => `Bitcoin trades ${off(x.v('Production Cost Multiple'), 1)} its cost to mine`,
    'shutdown-prices': x => { const p = x.v('BTC price'), m = x.S.filter(s => /shutdown/.test(s.name)), d = m.filter(s => x.v(s) > p); return `${d.length} of ${m.length} mining machines lose money at today’s price`; },
    'network-power': T('Power draw', 'Bitcoin’s power use'), 'energy-per-bitcoin': T('kWh per bitcoin', 'The energy to mine one bitcoin'),
    'blocks-per-day': x => { const v = x.v('14D average'); return `Blocks are arriving ${v < 144 ? 'slower' : 'faster'} than target: ${Math.round(v)} a day against 144`; },
    'block-time': x => { const v = x.v('Block time'); return `Blocks are taking ${v.toFixed(1)} minutes, ${v > 10 ? 'slower' : 'faster'} than the 10-minute target`; },
    'transactions': T('30D average', 'Daily transactions', 1), 'active-addresses': T('Active addresses', 'Active addresses', 1), 'fees-per-day': T('30D average', 'Daily fees', 1), 'fees-per-block': T('14D average', 'Fees per block', 1),
    'transaction-volume': T('30D average', 'On-chain volume'), 'nvt': T('NVT', 'NVT'), 'utxo-count': T('UTXO count', 'The number of coins on the ledger'),
    'circulating-supply': x => `${(x.v('Supply') / 21e6 * 100).toFixed(1)}% of all bitcoin has already been mined`,
    'fear-greed': x => { const v = x.v('Fear & Greed'); return v < 25 ? `The market is in extreme fear: only ${x.share('Fear & Greed', q => q <= v)}% of days read this low` : v < 45 ? 'The market is fearful' : v <= 55 ? 'The market is neutral, neither fearful nor greedy' : v <= 75 ? 'The market is greedy' : `The market is in extreme greed: only ${x.share('Fear & Greed', q => q >= v)}% of days read this high`; },
    'fear-greed-100d': x => { const v = x.v('100D average'); return `The last 100 days have leaned ${v < 50 ? 'fearful' : 'greedy'}, averaging ${Math.round(v)}`; },
    'btc-vs-gold': x => `One bitcoin buys ${P0(x.v('Bitcoin') / x.v('Gold'))} ounces of gold`, 'btc-in-gold': T('Ounces per BTC', 'Bitcoin priced in gold'),
    'btc-vs-gold-mcap': x => `Bitcoin is worth ${P0(x.v('BTC as % of gold'))}% of all the gold ever mined`,
    'gold-in-sats': x => `An ounce of gold costs ${E().fmt(x.v('Sats per ounce'))} sats`,
    'funding-rate': x => { const v = x.v('Funding'); return v < 0 ? 'Shorts are paying longs, a sign of bearish bets' : v > .01 ? 'Longs are paying more than normal to hold their bets' : 'Longs are paying less than normal to hold their bets'; },
    'cpi-inflation': x => { const v = x.v('CPI'); return `US prices are rising ${v.toFixed(1)}% a year, ${v > 2 ? 'above' : 'at or below'} the Fed’s 2% target`; },
    'recession-risk': x => { const v = x.v('Recession risk'); return `US recession risk reads ${Math.round(v)} out of 100`; },
    'm2-money-supply': x => { const v = x.v('M2 change, 1 year'); return `The US money supply ${v < 0 ? 'shrank' : 'grew'} ${Math.abs(v).toFixed(1)}% in the past year`; },
    'm1-money-supply': T('M1', 'M1'), 'global-m2': T('Global M2', 'Global money supply'), 'net-liquidity': T('Net liquidity', 'Fed net liquidity'), 'fed-balance-sheet': T('Fed assets', 'The Fed’s balance sheet'),
    'dollar-devaluation': x => `A dollar kept in cash since 2010 now buys ${Math.round(x.v('$1 held as dollars') * 100)}¢ worth`,
    'treasury-yields': x => { const d = x.v('10-year') - x.v('2-year'); return d < 0 ? 'The yield curve is inverted: 2-year yields are above 10-year' : `The yield curve is normal: 10-year yields are ${d.toFixed(2)} points above 2-year`; },
    'fed-funds-rate': T('Fed funds rate', 'The Fed’s rate'), 'mortgage-rate': T('30-year mortgage rate', 'The 30-year mortgage rate'),
    'vix': x => { const v = x.v('VIX'); return v < 20 ? 'Stock market fear is low, with the VIX under 20' : v > 30 ? 'Stock market fear is high, with the VIX above 30' : 'Stock market fear is raised, with the VIX above 20'; },
    'dollar-index': T('Broad dollar index', 'The dollar'), 'dxy': T('DXY', 'The dollar index'),
    'btc-vs-gdp': x => `Bitcoin’s value equals ${x.v('BTC market cap').toFixed(1)}% of US GDP`,
    'btc-equity-correlation': x => { const v = x.v('vs NASDAQ'); return v > .5 ? 'Bitcoin is moving closely with stocks' : v > .2 ? 'Bitcoin is moving loosely with stocks' : v > -.2 ? 'Bitcoin is moving on its own, apart from stocks' : 'Bitcoin is moving against stocks'; },
    'stablecoin-supply': T('Stablecoin supply', 'Stablecoin supply'), 'real-yield': T('10-year real yield', 'The 10-year real yield'),
    'financial-conditions': x => `US credit is ${x.v('Financial conditions') < 0 ? 'looser' : 'tighter'} than average`,
    'btc-share-of-m2': x => `Bitcoin equals ${x.v('% of US M2').toFixed(1)}% of the US money supply and ${x.v('% of global M2').toFixed(1)}% of the world’s`,
    'sp500-in-btc': T('S&P 500 in BTC', 'The S&P 500 priced in bitcoin'), 'nasdaq-in-btc': T('NASDAQ in BTC', 'The NASDAQ priced in bitcoin'),
    'eggs-in-btc': x => `A dozen eggs cost ${num(x.v('Dozen eggs in sats'))} sats`, 'gas-in-btc': x => `A gallon of gas costs ${num(x.v('Gallon of gas in sats'))} sats`, 'beef-in-btc': x => `A pound of beef costs ${num(x.v('Pound of beef in sats'))} sats`,
    'house-in-btc': x => `The median US home costs ${P0(x.v('Median home in BTC'))} bitcoin`,
    'etf-holdings': x => `US spot ETFs hold ${x.v('% of supply').toFixed(1)}% of all bitcoin`,
    'etf-volume': T('30D average', 'ETF trading volume'), 'gbtc-premium': x => { const v = x.v('GBTC premium'); return Math.abs(v) < .5 ? 'GBTC trades at the value of its bitcoin' : `GBTC last traded ${P0(Math.abs(v))}% ${v < 0 ? 'below' : 'above'} the value of its bitcoin`; },
    'leveraged-etf-volume': x => { const v = x.v('Long share'); return v >= 50 ? `Long funds lead leveraged ETF trading with ${Math.round(v)}% of volume` : `Short funds lead leveraged ETF trading with ${Math.round(100 - v)}% of volume`; },
    'leveraged-etf-decay': x => `$1 in the 2x long fund BITX at launch is now worth ${x.t('BITX')}`,
    'exchange-balance': T('On exchanges', 'Bitcoin held on exchanges'), 'exchange-netflow': x => { const v = x.v('30D net flow'), q = x.v('Balance change');
      // the two normally match within a few coins; when the source reshuffles wallets they don't, so say that instead of quoting one
      if (ok(q) && Math.abs(v - q) > Math.max(20000, Math.abs(q) * .25)) return `Exchange data is unsettled: flows show ${num(Math.abs(v))} bitcoin ${v < 0 ? 'leaving' : 'arriving'}, balances show ${num(Math.abs(q))} ${q < 0 ? 'leaving' : 'arriving'}`;
      return `${num(Math.abs(v))} bitcoin ${v < 0 ? 'left' : 'moved onto'} exchanges in the past 30 days`; },
    'addresses-with-balance': T('Addresses with a balance', 'Addresses holding bitcoin', 1),
    'open-interest': T('OKX', 'Open interest on OKX'),
    'futures-basis': x => { const v = x.v('90-day basis'); return v > 15 ? 'Futures are running hot, more than 15% a year above spot' : v < 0 ? 'Futures trade below spot, a sign of bearish bets' : `Futures trade ${v.toFixed(1)}% a year above spot, ${v < 5 ? 'below' : 'above'} the normal 5%`; },
    'put-call-ratio': x => { const v = x.v('Open interest ratio'); return v < 1 ? 'Options traders hold more calls than puts' : 'Options traders hold more puts than calls'; }
  };
  const FLAT = {
    'monthly-returns': b => tableBest(b, 'month'), 'quarterly-returns': b => tableBest(b, 'quarter'),
    'weekday-returns': b => `${catBest(b)[0]} has been bitcoin’s best day of the week, on average`,
    'yearly-roi': b => { const [k, v] = b.catbars[0]; return `${k.replace(/ \(.*/, '')} is ${v < 0 ? 'down' : 'up'} ${P0(Math.abs(v))}% so far`; },
    'price-on-this-date': b => { const [a, z] = b.catbars; return `Bitcoin is ${off(a[1], z[1]).replace('right at', 'level with')} its price on this date in ${z[0]}`; },
    'fear-greed-returns': b => { const r = catBest(b); return `${r[0]} has been followed by bitcoin’s best returns, on average`; },
    'etf-flows': b => { const [k, v] = b.catbars[0]; return `US spot ETFs ${v < 0 ? 'lost' : 'added'} ${num(Math.abs(v))} bitcoin in ${k}`; }
  };
  // the series behind the big number, where it isn't simply the first one that isn't price
  const MAIN = {'node-count': 'All nodes', 'cycle-gauge': 'Cycle Gauge', 'all-time-high': 'All-time high', 'hashrate': '30D average', 'miner-revenue': '30D average', 'fee-share': '30D average', 'hash-price': '7D average', 'hash-ribbons': '30D hashrate', 'transactions': '30D average', 'fees-per-day': '30D average', 'fees-per-block': '14D average', 'blocks-per-day': '14D average', 'transaction-volume': '30D average', 'etf-volume': '30D average', 'macd': 'MACD', 'bollinger-bands': 'BTC price', 'ichimoku': 'BTC price', 'mayer-bands': 'BTC price', 'power-law': 'BTC price', 'power-law-rainbow': 'BTC price', 'price-models-combo': 'BTC price', 'stock-to-flow': 'BTC price', 's2f-rainbow': 'BTC price', 's2f-bands': 'BTC price', 's2f-10-vs-463': 'BTC price', 's2f-power-law-average': 'BTC price', 'power-law-4y-ma': 'BTC price', 'mvrv-bands': 'BTC price', 'golden-ratio-multiplier': 'BTC price', 'ma-50-200': 'BTC price', 'ma-50w': 'BTC price', 'ma-300w': 'BTC price', 'pi-cycle-top': 'BTC price', 'pi-cycle-bottom': 'BTC price', 'shutdown-prices': 'BTC price'};

  // callouts for the charts people check most
  const LOW = ['2022-01-01', '2023-07-01'], HIGH = ['2024-04-20', '2026-07-01'];
  const px = x => [['high', HIGH, 1], ['low', LOW, 0]].map(([w, r, m]) => { const e = x.ext('BTC price', r[0], r[1], m); return e && {...e, up: !!m, t: `${yr(e.x)} ${w}: ${x.t(e.s, e.y)}`}; });
  const ind = (n, only) => x => [['high', HIGH, 1], ['low', LOW, 0]].filter(q => !only || q[0] === only).map(([w, r, m]) => { const e = x.ext(n, r[0], r[1], m); return e && {...e, up: !!m, t: `${yr(e.x)} ${w}: ${x.t(e.s, e.y)}`}; });
  const MARK = {'btc-price': px, 'halving-cycles': px, 'all-time-high': px, 'ma-200w': px, 'realized-price': px, 'power-law': px,
    'cycle-gauge': ind('Cycle Gauge'), 'mvrv-z-score': ind('MVRV Z-score'), 'mvrv': ind('MVRV'), 'nupl': ind('NUPL'), 'mayer-multiple': ind('Mayer Multiple'), 'puell-multiple': ind('Puell Multiple'), 'fear-greed': ind('Fear & Greed'), 'rsi-weekly': ind('Weekly RSI'), 'rsi-monthly': ind('Monthly RSI', 'low'), 'drawdown': ind('Drawdown', 'low'),
    'm2-money-supply': x => { const e = x.ext('M2 change, 1 year', '2020-01-01', '2022-01-01', 1), s = x.find('M2'), i = e && x.X.indexOf(e.x); return e && [{x: e.x, y: s.y[i], axis: 'left', t: `${my(e.x)}: up ${Math.round(e.y)}% in a year`}]; },
    'hashrate': x => { const e = x.ext('30D average', '2021-05-15', '2021-10-01', 0); return e && [{...e, t: '2021: China bans mining'}]; },
    'cpi-inflation': x => { const e = x.ext('CPI', '2021-01-01', '2023-07-01', 1); return e && [{...e, t: `${yr(e.x)} peak: ${e.y.toFixed(1)}%`}]; },
    'vix': x => { const e = x.ext('VIX', '2020-01-01', '2021-01-01', 1); return e && [{...e, t: `${my(e.x)} crash: ${Math.round(e.y)}`}]; }};

  const SRC = {onchain: 'Coin Metrics, Blockchain.com', fng: 'alternative.me', macro: 'FRED', gold: 'COMEX gold via Yahoo Finance', derivs: 'Kraken, OKX, Deribit, Hyperliquid', liquidity: 'FRED and central banks', energy: 'Keys and Bones model', etfs: 'SEC filings, Yahoo Finance', originals: 'Keys and Bones', consensus: 'Keys and Bones', froth: 'SEC filings, Keys and Bones', risk: 'Keys and Bones, FRED'};
  const NOPX = ['cycle-gauge-parts', 'optimism-gap', 'network-power', 'difficulty-adjustments', 'blocks-per-day', 'block-time', 'transactions', 'utxo-count', 'circulating-supply', 'fees-per-block', 'etf-holdings', 'etf-flows'];
  const NOCH = ['daily-returns', 'difficulty-adjustments', 'exchange-netflow', 'yoy-change', 'block-subsidy', 'days-since-high', 'leveraged-etf-decay'];   // readings that are changes themselves
  function source(c, b){
    if (c.id === 'supply-schedule') return 'Bitcoin’s issuance rules';
    if (/^leveraged-etf/.test(c.id)) return 'Yahoo Finance';
    if (c.id === 'node-count') return 'Luke Dashjr';
    const px = !NOPX.includes(c.id);
    let n = (c.needs || []).slice(); if (n.includes('liquidity')) n = n.filter(k => k !== 'macro');
    return [...new Set([...n.map(k => c.id === 'stablecoin-supply' && k === 'liquidity' ? 'DefiLlama' : SRC[k]).filter(Boolean), ...(px ? ['Bitstamp, Coinbase, Coin Metrics'] : [])].join(', ').split(', '))].join(', ');
  }

  function read(c, b){
    const out = {find: '', name: '', value: '', change: null, marks: [], source: source(c, b)};
    if (!b || b.calc || b.empty) return out;
    E().setSym(b.ccySym);
    try {
      if (b.table || b.catbars){ out.find = (FLAT[c.id] ? FLAT[c.id](b) : '') || ''; return out; }
      const macro = (c.needs || []).some(k => k === 'macro' || k === 'liquidity'), x = ctx(c.id, ['btc-equity-correlation', 'power-law-oscillator', 'nupl', 'macd', 'sharpe-ratio'].includes(c.id) ? Object.assign({}, b, {pts: true}) : b, macro);
      try { const t = H[c.id] && H[c.id](x); if (t && !/NaN|undefined|Infinity|–/.test(t)) out.find = t; } catch(e){ console.warn('no headline for', c.id, e.message); }
      const s = MAIN[c.id] ? x.find(MAIN[c.id]) : b.xType === 'num' ? x.S[x.S.length - 1] : x.S.find(q => !isPx(q.name) && !q.noLegend && !/\bv1\b/.test(q.name) && q.type !== 'band') || x.S[0];
      if (s && c.id !== 'supply-schedule' && c.id !== 'yearly-candles'){
        out.name = s.name.replace(/\s*[·(].*$/, ''); out.value = x.t(s);
        if (b.xType !== 'num' && !NOCH.includes(c.id)){ const d = macro ? 365 : 30, q = x.change(s, d, x.v(s)); if (q && !q.flat) out.change = {...q, money: isPx(s.name), over: macro ? 'in a year' : 'in 30 days'}; }
      }
      if (MARK[c.id]) out.marks = (MARK[c.id](x) || []).filter(Boolean);
    } catch(e){ console.warn('no reading for', c.id, e.message); }
    return out;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const html = r => !r.find && !r.value ? '' : `<div class="cread">${r.value ? `<div class="cread-v"><span>${esc(r.name)}</span><b>${esc(r.value)}</b>${r.change ? `<em class="${r.change.money ? r.change.up ? 'up' : 'dn' : ''}">${r.change.up ? '▲' : '▼'} ${esc(r.change.text)} <small>${r.change.over}</small></em>` : ''}</div>` : ''}${r.find ? `<p>${esc(r.find)}</p>` : ''}</div>`;
  return {read, html, source, ids: () => Object.keys(H).concat(Object.keys(FLAT))};
})();
