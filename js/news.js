// Bitcoin news page. Stories come from data/news.json (scripts/update_news.py, hourly). The price line and the
// "since" figures come from Coinbase in the browser; without it the page still shows the price at the time.
{
  const $ = i => document.getElementById(i), HR = 3600;
  const TP = {markets: ['Markets', '#f7931a', '#1f1206', 'light-dark(#a35400,#ffad4d)'], companies: ['Companies', '#a98bff', '#171029', 'light-dark(#6440cf,#b9a1ff)'], mining: ['Mining', '#ffd23f', '#1e1905', 'light-dark(#7d6000,#ffd95c)'], protocol: ['Protocol', '#5fa8ff', '#0a1628', 'light-dark(#1763bd,#7cb8ff)'], security: ['Security', '#ff6b6b', '#260d0f', 'light-dark(#c03030,#ff8a8a)'], policy: ['Policy', '#3ddc84', '#08201a', 'light-dark(#0f7a3f,#5fe39b)'], culture: ['Culture', '#ff8fd0', '#260f1e', 'light-dark(#ad2f7c,#ff9fd7)']};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const usd = v => '$' + Math.round(v).toLocaleString('en-US');
  let S = [], H = [], P = null, stamp = '', cur = null, topic = 'all', shown = 20;  // H: [close time, price] per hour
  const now = () => Date.now() / 1000;

  // ---- text pieces ----
  const since = s => { if (!P || !s.p) return ''; const c = P / s.p - 1; return Math.abs(c) < .0005 ? '<i>no change</i>' : `<i class="${c >= 0 ? 'u' : 'd'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c * 100).toFixed(1)}%</i>`; };
  const pxIn = s => !s.p ? '' : `<b>${usd(s.p)}</b> ${s.day ? 'that day' : 'at the time'}${P ? ', <span>' + since(s) + ' since</span>' : ''}`;
  const pxRow = s => !s.p ? '' : P ? `${since(s)} <span>since</span> <b>${usd(s.p)}</b>` : `<b>${usd(s.p)}</b> <span>at the time</span>`;
  const px = s => `<p class="nw-px" data-px="${s.i}">${pxIn(s)}</p>`;
  const ago = s => { const m = Math.max(0, (now() - s.t) / 60), d = Math.round(m / 1440); return m < 60 ? Math.max(1, Math.round(m)) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : d + (d === 1 ? ' day ago' : ' days ago'); };
  const me = s => `<p class="nw-me">${s.o.map(x => esc(x[0])).join(' and ')} · ${ago(s)}</p>`;
  const tp = s => `<span class="nw-tp" style="--tl:${TP[s.k][3]}">${TP[s.k][0]}</span>`;
  const h3 = s => `<h3><a href="${esc(s.o[0][1])}" target="_blank" rel="noopener">${esc(s.h)}</a></h3>`;
  const lk = s => s.l ? `<a class="nw-lk" href="/${esc(s.l[0])}">${esc(s.l[1])}</a>` : '';

  // ---- artwork: every picture is drawn from blocks, chosen by topic and varied by story ----
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function before(s){  // twelve real prices leading up to the story
    const v = []; for (let i = 11; i >= 0; i--){ const t = s.t - i * 7200, q = H.length && H[0][0] <= t ? H.filter(x => x[0] <= t).pop() : null; if (q) v.push(q[1]); }
    if (v.length > 7) return v;
    const w = S.filter(x => x.p && x.t <= s.t).slice(0, 12).reverse().map(x => x.p); while (w.length < 12) w.unshift(w[0] || 1); return w;
  }
  function art(s){
    const [, ac, bg] = TP[s.k], OR = '#f7931a';
    let r = 7; for (const c of s.o[0][1]) r = (r * 31 + c.charCodeAt(0)) % 2147483647; const seed = r;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
    const U = s.k === 'policy' ? 22 : s.k === 'mining' ? 23 : 26, cx = 160, cy = {security: 92, policy: 104, mining: 98}[s.k] || 78;
    const p = (x, y, z) => [(cx + (x - y) * .866 * U).toFixed(1), (cy + (x + y) * .5 * U - z * U).toFixed(1)].join();
    const f = (c, ...q) => `<polygon points="${q.join(' ')}" fill="${c}"/>`;
    const box = (x, y, z, w, d, h, c) => f(mix(c, '#ffffff', .2), p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h)) + f(mix(c, '#000000', .16), p(x, y + d, z + h), p(x + w, y + d, z + h), p(x + w, y + d, z), p(x, y + d, z)) + f(mix(c, '#000000', .42), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x + w, y + d, z), p(x + w, y, z));
    const dim = mix(ac, bg, .62), mid = mix(ac, bg, .32), lift = x => `<g class="lift">${x}</g>`;
    let g = '', o = '';
    for (let i = -9; i <= 9; i++) g += `M${p(i, -9, 0)}L${p(i, 9, 0)}M${p(-9, i, 0)}L${p(9, i, 0)}`;
    g = `<path d="${g}" stroke="${mix(bg, ac, .14)}" fill="none"/>`;
    if (s.k === 'markets'){
      const v = before(s), n = v.length, a = Math.min(...v), b = Math.max(...v);
      v.forEach((q, i) => { const B = box(-4.4 + (i + 12 - n) * .76, .2, 0, .6, 1.1, .35 + 2.5 * (q - a) / (b - a || 1), i === n - 1 ? OR : mix(dim, ac, i / 24)); o += i === n - 1 ? lift(B) : B; });
    } else if (s.k === 'mining'){
      for (let y = -2; y < 2; y++) for (let x = -3; x < 3; x++){ const on = rnd() > .55, h = on ? .87 : .75, q = p(x * 1.15 + .45, y * 1.2 + .42, h).split(','); o += box(x * 1.15, y * 1.2, 0, .9, .85, h, on ? mid : dim) + `<ellipse cx="${q[0]}" cy="${q[1]}" rx="8" ry="4.6" fill="none" stroke="${on ? bg : mix(dim, bg, .5)}" stroke-width="2"/>`; }
      o += lift(box(-.6, -.6, 2, 1.2, 1.2, 1.2, OR));
    } else if (s.k === 'protocol'){
      const n = 5, fk = rnd() > .4;
      for (let i = 0; i < n; i++){ const x = -3.6 + i * 1.65; if (i) o += box(x - .75, .32, .38, .8, .26, .26, mid); const B = box(x, 0, 0, .95, .95, .95, i === n - 1 ? OR : i % 2 ? mid : dim); o += i === n - 1 ? lift(B) : B; if (fk && i === 2) o += box(x + .35, .95, .38, .26, .8, .26, mid) + box(x, 1.75, 0, .95, .95, .95, mix(dim, bg, .3)); }
      if (!fk) for (let i = 0; i < 4; i++) o += box(-2.6 + i * 1.65, 2, 0, .5, .5, .5, mix(dim, bg, .35));
    } else if (s.k === 'security'){
      const a = p(-.55, .7, 1.5).split(','), b = p(.95, .7, 1.5).split(',');
      for (let i = 0; i < 9; i++) o += box(-4 + i, -2.2, 0, .7, .7, .5 + rnd() * 1.1, dim);
      o += lift(`<path d="M${a} v-22 C${a[0]} ${a[1] - 62} ${b[0]} ${b[1] - 62} ${b[0]} ${b[1] - 22} V${b[1]}" fill="none" stroke="${mix(ac, '#ffffff', .25)}" stroke-width="11"/>`) + box(-1.2, 0, 0, 2.8, 1.3, 1.7, seed % 2 ? OR : ac);
      const q = p(.2, 1.3, .95).split(','); o += `<circle cx="${q[0]}" cy="${q[1]}" r="6" fill="${bg}"/><path d="M${q} v15" stroke="${bg}" stroke-width="5"/>`;
    } else if (s.k === 'companies'){
      for (let y = -2; y < 1; y++) for (let x = -3; x < 3; x++){ const h = .7 + rnd() * (y < 0 ? 2.3 : 1); o += box(x * 1.15, y * 1.15, 0, .9, .9, h, rnd() > .7 ? mid : dim); for (let k = .35; k < h - .2; k += .42) if (rnd() > .35) o += f(mix(ac, '#ffffff', .45), p(x * 1.15 + .2, y * 1.15 + .9, k + .16), p(x * 1.15 + .62, y * 1.15 + .9, k + .16), p(x * 1.15 + .62, y * 1.15 + .9, k), p(x * 1.15 + .2, y * 1.15 + .9, k)); }
      const n = 2 + seed % 3; for (let i = 0; i < n; i++){ const B = box(-.2, 1.9, i * .62, 1.1, 1.1, .55, OR); o += i === n - 1 ? lift(B) : B; }
    } else if (s.k === 'policy'){
      o += box(-2.6, -1.6, 0, 5.2, 3.2, .3, dim) + box(-2.2, -1.25, .3, 4.4, 2.5, .25, mid); for (let i = 0; i < 5; i++) o += box(-1.95 + i * .92, -1, .55, .34, .34, 1.6, dim);
      o += box(-.45, -.35, .55, .9, .9, .9, OR); for (let i = 0; i < 5; i++) o += box(-1.95 + i * .92, .75, .55, .34, .34, 1.6, ac); o += lift(box(-2.3, -1.3, 2.15, 4.6, 2.6, .35, mid) + box(-1.6, -.9, 2.5, 3.2, 1.8, .3, ac));
    } else {
      const w = 9 + seed % 2; for (let i = 0; i < 16; i++){ const x = -3.5 + (i % 4) * 2, y = -2.4 + Math.floor(i / 4) * 1.4; o += i === w ? lift(box(x - .3, y, 0, 1.3, 1.1, 1.9, OR)) : box(x, y, 0, .7, .28, .5 + rnd() * .9, rnd() > .6 ? mid : dim); }
    }
    return `<svg class="nw-art" viewBox="20 0 280 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-80" y="-80" width="480" height="340" fill="${bg}"/>${g}${o}</svg>`;
  }

  // ---- front page: more outlets, weightier topics and newer stories go higher; price-move headlines go lower ----
  const W = {protocol: 3, policy: 3, mining: 3, companies: 3, security: 3, culture: 1.5, markets: 1};
  function front(){
    const rank = (list, half) => list.map(s => [s, (W[s.k] + 2.5 * (s.o.length - 1)) * Math.pow(.5, (now() - s.t) / HR / half)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const pool = S.filter(s => !s.day), used = new Set(), take = s => { if (s) used.add(s); return s; };
    const lead = take(rank(pool, 14)[0]); if (!lead) return;
    const tops = rank(pool.filter(s => !used.has(s)), 60).slice(0, 4).map(take), four = [];
    const rest = pool.filter(s => !used.has(s)); // newest first, no topic twice until every topic is used
    for (const s of rest) if (four.length < 4 && !four.some(x => x.k === s.k) && now() - s.t < 4 * 86400) four.push(s);
    for (const s of rest) if (four.length < 4 && !four.includes(s)) four.push(s);
    $('nwLead').innerHTML = `<article class="nw-lead nw-st">${art(lead)}${tp(lead)}${h3(lead)}${me(lead)}${px(lead)}</article>`;
    $('nwFour').innerHTML = four.map(s => `<article class="nw-st">${art(s)}${tp(s)}${h3(s)}${me(s)}${px(s)}</article>`).join('');
    $('nwTops').innerHTML = tops.map((s, i) => `<article class="nw-st"><span class="nw-n">${i + 1}</span><div>${tp(s)}${h3(s)}${me(s)}${px(s)}</div></article>`).join('');
    $('nwTopW').hidden = false;
    if (!cur) cur = tops.find(s => now() - s.t < 6.8 * 86400) || lead;
  }

  // ---- price chart with stories pinned ----
  const line = () => { const t0 = now() - 7 * 86400, a = H.filter(x => x[0] >= t0); return a.length > 24 ? a : S.filter(s => s.p && s.t >= t0).map(s => [s.t, s.p]).reverse(); };
  function draw(){
    const v = $('nwCh'), L = line(); if (L.length < 3 || !cur){ $('on-the-chart').hidden = true; return; }
    $('on-the-chart').hidden = false;
    const w = v.clientWidth, q = v.clientHeight; if (!w) return;
    const l = 4, rr = 62, t = 24, b = 30, ps = L.map(x => x[1]), pad = (Math.max(...ps) - Math.min(...ps)) * .09 + 40, lo = Math.min(...ps) - pad, hi = Math.max(...ps) + pad;
    const t0 = L[0][0], t1 = Math.max(L[L.length - 1][0], S[0].t), X = z => l + (z - t0) / (t1 - t0) * (w - l - rr), Y = z => t + (hi - z) / (hi - lo) * (q - t - b);
    const step = [250, 500, 1000, 2000, 5000, 10000, 20000].find(z => (hi - lo) / z <= 6) || 50000;
    let o = ''; for (let z = Math.ceil(lo / step) * step; z < hi; z += step) o += `<path d="M${l} ${Y(z)}H${w - rr}" stroke="#232329"/><text x="${w - rr + 8}" y="${Y(z) + 4}">$${+(z / 1000).toFixed(2)}K</text>`;
    const f = new Intl.DateTimeFormat('en-US', {weekday: 'short'}), d = new Date(t0 * 1000); d.setHours(24, 0, 0, 0);
    for (; d / 1000 < t1; d.setDate(d.getDate() + 1)){ const x = X(d / 1000); o += `<path d="M${x} ${t}V${q - b}" stroke="#1b1b20"/>`; if (x < w - rr - 28) o += `<text x="${x + 5}" y="${q - 9}">${f.format(d)}</text>`; }
    const pt = L.map(z => `${X(z[0]).toFixed(1)} ${Y(z[1]).toFixed(1)}`).join('L');
    o += `<path d="M${pt}V${q - b}H${l}Z" fill="#f7931a" opacity=".13"/><path d="M${pt}" fill="none" stroke="#f7931a" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (cur.t >= t0) o += `<path d="M${X(cur.t)} ${t}V${q - b}" stroke="#fff" stroke-dasharray="3 4" opacity=".7"/>`;
    v.setAttribute('viewBox', `0 0 ${w} ${q}`); v.innerHTML = `<g font-family="Inter,sans-serif" font-size="13" fill="#a3a3ad">${o}</g>`;
    const put = [];
    S.filter(s => s.p && !s.day && s.t >= t0).reverse().forEach(s => {
      const x = X(s.t); let y = Y(s.p), n = 0; while (put.some(z => Math.hypot(z[0] - x, z[1] - y) < 19) && n < 12){ n++; y = Y(s.p) + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 20; }
      put.push([x, y]); let e = $('nwP' + s.i);
      if (!e){ e = document.createElement('button'); e.id = 'nwP' + s.i; e.type = 'button'; e.style.setProperty('--c', TP[s.k][1]); e.setAttribute('aria-label', s.h); e.innerHTML = '<i></i>'; e.onclick = () => pick(s); e.onmouseenter = () => { if (matchMedia('(hover:hover)').matches) pick(s); }; $('nwPl').append(e); }
      e.style.left = x + 'px'; e.style.top = Math.min(q - b - 6, Math.max(12, y)) + 'px'; e.classList.toggle('on', s === cur);
    });
  }
  function pick(s){ cur = s; $('nwSel').innerHTML = `${art(s)}<div>${tp(s)}${h3(s)}${me(s)}${px(s)}${lk(s)}</div>`; draw(); }

  // ---- full list ----
  const day = s => { const d = z => new Date(z * 1000).toDateString(), n = now(); return s.day && n - s.t > 6 * 86400 || n - s.t > 13 * 86400 ? 'Earlier' : d(s.t) === d(n) ? 'Today' : d(s.t) === d(n - 86400) ? 'Yesterday' : new Date(s.t * 1000).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'}); };
  function list(){
    const src = $('nwSrc').value, a = S.filter(s => (topic === 'all' || s.k === topic) && (!src || s.o.some(x => x[0] === src)));
    let d = '', h = ''; a.slice(0, shown).forEach(s => { const n = day(s); if (n !== d) h += `<p class="nw-day">${d = n}</p>`; h += `<article class="nw-row nw-st">${art(s)}<div>${tp(s)}${h3(s)}${me(s)}${lk(s)}</div><p class="nw-px" data-px="${s.i}" data-row>${pxRow(s)}</p></article>`; });
    if (a.length > shown) h += `<button type="button" class="nw-more" id="nwMore">Show more stories</button>`;
    $('nwList').innerHTML = h || '<p class="nw-day">No stories match. Try another topic or outlet.</p>';
    if ($('nwMore')) $('nwMore').onclick = () => { const n = shown; shown += 20; list(); const e = $('nwList').querySelectorAll('.nw-row h3 a')[n]; if (e) e.focus({preventScroll: true}); };
  }
  function filters(){
    const ks = Object.keys(TP).filter(k => S.some(s => s.k === k)); if (topic !== 'all' && !ks.includes(topic)) topic = 'all';
    $('nwSeg').innerHTML = ['all', ...ks].map(k => `<button type="button" data-k="${k}" aria-pressed="${k === topic}" class="${k === topic ? 'on' : ''}">${k === 'all' ? 'All' : TP[k][0]}</button>`).join('');
    const e = $('nwSrc'), v = e.value; e.innerHTML = '<option value="">All outlets</option>' + [...new Set(S.flatMap(s => s.o.map(x => x[0])))].sort().map(x => `<option>${esc(x)}</option>`).join(''); e.value = v; if (e.selectedIndex < 0) e.selectedIndex = 0; e.hidden = false;
  }
  $('nwSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; topic = b.dataset.k; shown = 20; for (const x of $('nwSeg').children){ x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } list(); };
  $('nwSrc').onchange = () => { shown = 20; list(); };

  // ---- data ----
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  function all(){ front(); if (cur) pick(cur); filters(); list(); }
  async function stories(){
    const j = await get('/data/news.json?t=' + Math.floor(Date.now() / 3e5)); if (j.updated === stamp) return; stamp = j.updated;
    const keep = cur && cur.o[0][1]; document.querySelectorAll('.nw-pl button').forEach(b => b.remove());
    S = j.stories.filter(s => TP[s.k] && s.o && s.o[0] && /^https:\/\//.test(s.o[0][1])).map((s, i) => ({...s, i, t: Date.parse(s.d) / 1000, day: s.o[0][0] === 'Bitcoin Optech'}));
    cur = S.find(s => s.o[0][1] === keep) || null; all();
  }
  function prices(){ document.querySelectorAll('[data-px]').forEach(e => { const s = S[e.dataset.px]; if (s) e.innerHTML = 'row' in e.dataset ? pxRow(s) : pxIn(s); }); }
  async function candles(){
    const z = x => new Date(x).toISOString(), c = await get(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${z(Date.now() - 290 * 36e5)}&end=${z(Date.now())}`);
    H = c.map(x => [Math.min(x[0] + HR, now()), x[4]]).sort((a, b) => a[0] - b[0]); if (H.length && !(window.BWLive && BWLive.price)) P = H[H.length - 1][1];
  }
  stories().catch(() => {}).then(candles).then(() => { if (S.length) all(); }).catch(() => {});
  let last = 0; window.addEventListener('bw:price', e => { P = +e.detail || P; if (Date.now() - last > 20000 && S.length){ last = Date.now(); prices(); } });
  setInterval(() => { if (!document.hidden) stories().catch(() => {}).then(candles).then(draw).catch(() => {}); }, 6e5);
  new ResizeObserver(() => { if (S.length) draw(); }).observe($('nwPl'));

  get('/data/weekly/latest.json').then(j => get(`/data/weekly/${j.week}.json`)).then(j => {
    if (!j.title || !j.week) return; const D = x => new Date(x + 'T12:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'}), f = k => ((j.facts || []).find(x => x.k === k) || {}).t || '';
    const li = [`${j.change >= 0 ? 'Up' : 'Down'} ${Math.abs(j.change).toFixed(1)}% to ${usd(j.price)}`, (f('ath').match(/[\d.]+% below the all-time high/) || [''])[0], (f('sats').match(/^One dollar buys [\d,]+ sats/) || [''])[0]].filter(Boolean);
    $('nwWk').innerHTML = `<small>This week in bitcoin, ${D(j.start)} to ${D(j.week)}</small><h2>${esc(j.title)}</h2><ul>${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul><a href="/weekly/">Read the issue</a>`; $('nwWk').hidden = false;
  }).catch(() => {});
}
