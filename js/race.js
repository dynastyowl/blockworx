// Weekly buy race. Data: data/dca-race.json (scripts/build_features.py), weekly closes of all four.
BWF.load('dca-race').then(J => {
  const {$, usd, pct, date, ms, DAY, still, ease, seen, toggle, run} = BWF, K = [['btc', 'Bitcoin', '#f7931a'], ['gold', 'Gold', '#ffd23f'], ['sp', 'S&P 500', '#c9c9d1'], ['nq', 'Nasdaq', '#4da3ff']], N = J.s.btc.length, d0 = ms(J.start), at = i => d0 + i * J.step * DAY;
  const YR = [1, 2, 3, 4, 5, 8].filter(y => Math.round(y * 52.18) < N - 8), KEY = 'bw-race'; YR.push(0); let y = 5, tok = 0, ch = null;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s){ if (YR.includes(s[0])) y = s[0]; if (s[1] > 0) $('rcA').value = s[1]; } } catch(e){}
  const first = y => y ? N - 1 - Math.round(y * 52.18) : 0, lab = y => y ? (y === 1 ? '1 year ago' : y + ' years ago') : 'In ' + J.start.slice(0, 4);
  // units bought through week i, valued at week i
  const path = (k, a, amt) => { let u = 0; return J.s[k].slice(a).map((p, i) => { u += amt / p; return [i, u * p]; }); };
  $('rcY').innerHTML = YR.map(v => `<button data-k="${v}" aria-pressed="${v === y}">${lab(v)}</button>`).join(''); $('rcF').textContent = date(J.start); $('rcZ').textContent = date(J.end);
  $('rcL').innerHTML = K.map(([k, n, c]) => `<li data-k="${k}" style="--c:${c}"><span>${n}</span><i><u></u></i><b></b><em></em></li>`).join('');
  function go(anim){
    const amt = Math.max(1, +$('rcA').value || 100), a = first(y), P = K.map(([k, n, c]) => ({k, n, c, p: path(k, a, amt)})), M = N - 1 - a, me = ++tok, li = [...$('rcL').children], put = i => amt * (i + 1);
    try { localStorage.setItem(KEY, JSON.stringify([y, amt])); } catch(e){}
    const top = Math.max(...P.flatMap(q => q.p.map(v => v[1]))) * 1.06, st = 10 ** Math.floor(Math.log10(top)), sp = top / st > 5 ? 2 * st : top / st > 2 ? st : st / 2, yt = [], short = v => v >= 1e6 ? '$' + +(v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + +(v / 1e3).toFixed(1) + 'K' : '$' + +v.toFixed(1); for (let v = 0; v <= top; v += sp) yt.push([v, short(v)]);
    const xt = sm => { const o = []; const s = new Date(at(a)), e = new Date(at(N - 1)), long = M > 120; for (let q = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 1)); q < e; q.setUTCMonth(q.getUTCMonth() + 1)){ const m = q.getUTCMonth(); if (long ? m === 0 : m % 3 === 0) o.push([(q - at(a)) / DAY / J.step, long ? q.getUTCFullYear() : `${BWF.MON[m]} ’${String(q.getUTCFullYear()).slice(2)}`]); } return sm && o.length > 5 ? o.filter((_, i) => i % 2) : o; };
    const frame = q => { if (me !== tok) return; const i = Math.max(1, Math.round(q * M)), now = P.map(z => z.p[i][1]), mx = Math.max(...now, put(i)), rank = P.map((_, k) => k).sort((b, c) => now[c] - now[b]);
      $('rcD').textContent = date(at(a + i)); $('rcI').textContent = `${usd(put(i))} put in`;
      P.forEach((z, k) => { const g = (now[k] / put(i) - 1) * 100, e = li[k]; e.style.setProperty('--w', (now[k] / mx * 100).toFixed(1) + '%'); e.style.setProperty('--y', rank.indexOf(k)); e.style.setProperty('--m', (put(i) / mx * 100).toFixed(1) + '%'); e.classList.toggle('win', rank[0] === k); e.children[2].textContent = usd(now[k]); e.children[3].textContent = Math.round(g) === 0 ? '0%' : pct(g); });
      const spec = {x: [0, M], y: [0, top], yt, xt, left: 56, pad: 14, snap: Math.round, lines: [{p: [[0, amt], [i, put(i)]], c: '#6e6e78', w: 1.8, dash: true}, ...P.slice().reverse().map(z => ({p: z.p.slice(0, i + 1), c: z.c, w: z.k === 'btc' ? 3.6 : 2.2}))],
        tip: x => x > i ? null : `<b>${date(at(a + x))}</b>` + P.map(z => `${z.n}: ${usd(z.p[x][1])}`).join('<br>') + `<br>Put in: ${usd(put(x))}`};
      if (ch) ch.set(spec); else ch = BWF.chart($('rcC'), spec); };
    if (anim && !still) run(5200, p => frame(p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p))); else frame(1);
  }
  toggle($('rcY'), k => { y = +k; go(true); }); $('rcP').onclick = () => go(true); let t; $('rcA').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => go(false), 120); });
  const ROW = YR.map(v => [lab(v), K.map(([k]) => { const p = path(k, first(v), 100); return (p[p.length - 1][1] / (100 * p.length) - 1) * 100; })]), won = ROW.filter(([, r]) => r[0] >= Math.max(...r)).length;
  $('rcT').innerHTML = `<thead><tr><th>Started</th>${K.map(k => `<th>${k[1]}</th>`).join('')}</tr></thead><tbody>${ROW.map(([n, r]) => `<tr><th>${n}</th>${r.map(v => `<td${v >= Math.max(...r) ? ' class="w1"' : ''}>${Math.round(v) === 0 ? '0%' : pct(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('rcH').textContent = won === ROW.length ? 'Bitcoin wins from every starting line today' : won === 0 ? 'Bitcoin trails from every starting line today' : `Today, bitcoin wins from ${won} of ${ROW.length} starting lines`;
  frame0(); function frame0(){ if (still) return go(false); go(false); seen($('rcL'), () => go(true), .5); }
}).catch(BWF.fail('rcD', 'The race'));
