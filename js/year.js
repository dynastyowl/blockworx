// 2026 in Bitcoin. Data: data/year-2026.json (scripts/build_features.py).
BWF.load('year-2026').then(A => {
  const {$, date, usd, pct, ctx, seen, run, ease, still, DAY, ms} = BWF, T0 = ms(A.start), N = A.c.length, at = i => date(T0 + i * DAY, false), hidden = matchMedia('(max-width:860px)').matches;
  const root = document.querySelector('.gu'); if (!still){ root.classList.add('gu-js'); root.querySelectorAll('[data-in]').forEach(x => BWF.seen(x, () => x.classList.add('gu-in'), .3)); }
  function ridges(box, rows, months){
    const ol = box.querySelector('ol'), cv = box.querySelector('canvas'); let hx = null, p = 0;
    ol.innerHTML = rows.map(r => `<li title="${r.t}"><a href="${/^http/.test(r.h) ? r.h : '/' + r.h}"${/^http/.test(r.h) ? ' rel="noopener"' : ''}>${r.n}</a><span><b>${r.v}</b>${at(r.p)}</span></li>`).join('');
    months.innerHTML = BWF.MON.map(m => `<span>${hidden ? m[0] : m}</span>`).join('');
    const draw = () => { const [g, w, h] = ctx(cv), rh = (h - 58) / rows.length, amp = rh * 2.05, x = i => i / 364 * w;
      g.strokeStyle = '#ffffff10'; for (let m = 1; m < 12; m++){ const q = Math.round(m / 12 * w) + .5; g.beginPath(); g.moveTo(q, 40); g.lineTo(q, h); g.stroke(); }
      rows.forEach((r, k) => { const base = 58 + (k + 1) * rh, e = ease((p * (rows.length + 6) - k) / 6), y = v => base - 1 - v / 99 * amp * e, P = []; r.s.forEach((v, i) => { if (v != null) P.push([x(i), y(v)]); }); if (!P.length) return;
        const path = () => { g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); }, close = () => { g.lineTo(P[P.length - 1][0], base); g.lineTo(P[0][0], base); g.closePath(); };
        path(); close(); g.fillStyle = '#0e0e10'; g.fill(); const G = g.createLinearGradient(0, base, 0, base - amp); G.addColorStop(0, 'rgba(247,147,26,.03)'); G.addColorStop(.4, 'rgba(184,95,10,.5)'); G.addColorStop(.78, 'rgba(247,147,26,.95)'); G.addColorStop(1, '#ffe0b0'); g.fillStyle = G; g.fill();
        path(); g.strokeStyle = '#ffbe6b'; g.lineWidth = 1.4; g.stroke();
        if (hx != null && r.s[hx] != null){ g.fillStyle = '#fff'; g.beginPath(); g.arc(x(hx), y(r.s[hx]), 3, 0, 7); g.fill(); } });
      if (hx != null){ g.fillStyle = '#ffffffcc'; g.fillRect(x(hx) - .5, 30, 1, h - 30); } };
    BWF.drag(cv, q => { hx = Math.max(0, Math.min(N - 1, Math.round(q / cv.clientWidth * 364))); draw(); $('yrO').innerHTML = `${at(hx)}: <b>${usd(A.c[hx])}</b>, ${pct(A.m[hx], 1)} on the day`; }, () => { hx = null; draw(); $('yrO').textContent = 'Drag across to see any day'; });
    BWF.resize(cv, draw); draw(); seen(cv, () => run(2600, q => { p = q; draw(); }), .1);
  }
  ridges($('yrR'), A.rows, $('yrM'));
  if (A.looked && A.looked.length > 3){ $('yrLk').hidden = false; $('yrW').hidden = false; ridges($('yrL'), A.looked, $('yrLm')); }
  const last = A.c[N - 1], yr = (last / A.open - 1) * 100, k = $('yrK').children, full = N >= 365;
  $('yrH').textContent = `Bitcoin ${full ? 'ended' : 'is ending'} 2026 ${yr < 0 ? 'down' : 'up'} ${Math.abs(Math.round(yr))}%`; $('yrS').textContent = `It started the year at ${usd(A.open)} and ${full ? 'finished' : 'closed ' + at(N - 1)} at ${usd(last)}.`;
  [['Highest close', usd(A.c[A.hi]), at(A.hi)], ['Lowest close', usd(A.c[A.lo]), at(A.lo)], ['Best day', pct(A.m[A.up], 1), at(A.up)], ['Worst day', pct(A.m[A.dn], 1), at(A.dn)]].forEach((r, i) => k[i].innerHTML = `<span>${r[0]}</span><b>${r[1]}</b><small>${r[2]}</small>`);
  const M = A.months, mx = Math.max(...M.map(Math.abs)), hi = Math.max(0, ...M), lo = Math.max(0, ...M.map(v => -v)), H = 260, up = M.filter(v => v > 0).length, best = M.indexOf(Math.max(...M)), worst = M.indexOf(Math.min(...M)), full12 = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  $('yrMt').textContent = `${up} months up, ${M.length - up} down`; $('yrMs').textContent = `${full12[best]} was the best at ${pct(M[best])}. ${full12[worst]} was the worst at ${pct(M[worst])}.`;
  $('yrMo').style.setProperty('--u', H * hi / (hi + lo) + 30 + 'px'); $('yrMo').style.setProperty('--d', H * lo / (hi + lo) + 30 + 'px');
  $('yrMo').innerHTML = M.map((v, i) => { const h = Math.abs(v) / (hi + lo) * H, b = `<b>${pct(v)}</b>`, q = `<i style="--v:${h}px;--n:${i}"></i>`; return `<div><p>${v >= 0 ? b + q : ''}</p><p>${v < 0 ? q + b : ''}</p>${hidden ? BWF.MON[i][0] : BWF.MON[i]}</div>`; }).join('');
  let h = '', i = 0; for (let m = 0; m < 12; m++){ h += `<span>${BWF.MON[m]}</span>`; const n = new Date(Date.UTC(2026, m + 1, 0)).getUTCDate(); for (let d = 0; d < 31; d++){ if (d >= n || i >= N){ h += '<span></span>'; if (d < n) i++; continue; } const v = A.m[i], a = Math.min(100, 14 + Math.abs(v) / 7 * 86).toFixed(0); h += `<button data-i="${i}" aria-label="${at(i)}, ${pct(v, 1)}" style="--q:color-mix(in srgb,${v >= 0 ? 'var(--or)' : 'var(--c1)'} ${a}%,var(--card))"></button>`; i++; } }
  $('yrD').innerHTML = h; const show = e => { const b = e.target.closest('button'); if (!b) return; const q = +b.dataset.i; $('yrD0').innerHTML = `<b style="color:var(--ink)">${at(q)}</b>: ${usd(A.c[q])}, ${pct(A.m[q], 1)} on the day`; }; $('yrD').addEventListener('pointerover', show); $('yrD').addEventListener('click', show); $('yrD').addEventListener('focusin', show);
  $('yrA').textContent = date(A.end);
}).catch(BWF.fail('yrO', 'The year’s data'));
