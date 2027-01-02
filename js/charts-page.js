{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CH = window.BW_CHARTS, SECS = window.BW_SECTIONS;
const params = new URLSearchParams(location.search), id = window.BW_CHART_ID || params.get('c');
const cur = CH.find(c => c.id === id);
// old links like charts.html?c=mayer-multiple move to the static page /charts/mayer-multiple/
if (cur && !window.BW_CHART_ID) location.replace('/charts/' + cur.id + '/' + location.hash);
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');

// section look: icon, color, one-line blurb
const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const META = {
  'Keys and Bones Originals': ['#ffb000', '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.9 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>', 'Indicators made here: the Cycle Gauge, Signal Consensus, the Cycle Rhyme Score, Miner Stress, Treasury Froth, Leverage Heat, the Paycheck Multiple and more.'],
  'Moving Averages': ['#f7931a', '<path d="M3 17c4-9 6-9 9-3s5 6 9-5"/>', 'Price against its long-run averages and the multiples that marked past tops and bottoms.'],
  'Price': ['#ffb347', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', 'Price history, drawdowns, returns by day, month, quarter and year.'],
  'Indicators': ['#5ac8fa', '<path d="M4 17a8 8 0 0 1 16 0"/><path d="M12 17l4-5"/>', 'Momentum oscillators like RSI and MACD.'],
  'Price Models': ['#b18cff', '<path d="M3 20C9 19 15 14 21 4"/><path d="M3 15C9 14 14 9 19 3" opacity=".5"/>', 'Power law fits and the bands around them.'],
  'Stock to Flow': ['#ff7eb6', '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', 'Scarcity models built from the issuance schedule.'],
  'Valuation': ['#3ddc84', '<path d="M12 3v18M5 7h14"/><path d="M5 7l-3 6h6zM19 7l-3 6h6z"/>', 'Market value against what holders actually paid: MVRV, NUPL, realized price.'],
  'Mining': ['#ffd84d', '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', 'Hashrate, difficulty, miner revenue, the cost to mine a bitcoin and the subsidy schedule.'],
  'On-chain': ['#4dd0c8', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 'Network activity: blocks, transactions, addresses, fees and supply.'],
  'Sentiment': ['#ff8a65', '<circle cx="12" cy="12" r="9"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>', 'The Fear & Greed Index and how price behaved after each reading.'],
  'Macro': ['#8fa8ff', '<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>', 'Money supply, liquidity, rates, credit and the dollar. See which of them actually move bitcoin on the Money vs Bitcoin page.'],
  'Priced in BTC': ['#e3c07a', '<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.2"/>', 'Stocks, groceries, gas and houses measured in bitcoin and sats.'],
  'Bitcoin vs Gold': ['#ffd23f', '<circle cx="9" cy="12" r="6"/><path d="M15 6h5v12h-5"/>', 'Bitcoin against the oldest store of value: price, ounces per bitcoin, market cap share and gold in sats.'],
  'Cycles & Halvings': ['#c3e88d', '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>', 'Every cycle lined up by halving, peak and low.'],
  'ETFs': ['#6fd3ff', '<path d="M4 20V10l8-6 8 6v10"/><path d="M9 20v-6h6v6"/>', 'US spot bitcoin ETFs: how much they hold, fund by fund, their flows each quarter and their trading volume, from SEC filings.'],
  'Derivatives': ['#ff9ec7', '<path d="M3 12h4l3-8 4 16 3-8h4"/>', 'Futures and options: open interest, the futures premium over spot, and the put/call ratio.'],
  'Calculators': ['#9ad0ff', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0"/>', 'Interactive tools: DCA, lump sum, CAGR, retirement and loans.']
};
const meta = s => META[s] || ['#f7931a', '<circle cx="12" cy="12" r="8"/>', ''];
const icon = s => `<i class="sic" style="--c:${meta(s)[0]}">${I(meta(s)[1])}</i>`;
const isTool = c => c.section === 'Calculators' || c.id === 'stocks-vs-btc';
const inSec = s => CH.filter(c => c.section === s);
// newest charts, shown in their own row on the library page (most recent first)
const NEW = ['epoch-growth', 'issuance-rate', 'node-count', 'rsi-monthly', 'btc-sp500-rsi', 'leveraged-etf-volume', 'leveraged-etf-decay', 'open-interest', 'futures-basis', 'put-call-ratio', 'etf-holdings', 'etf-flows', 'etf-volume', 'gbtc-premium', 'exchange-balance', 'exchange-netflow', 'addresses-with-balance'].map(i => CH.find(c => c.id === i)).filter(Boolean);
const FEAT = ['btc-price', 'ma-200w', 'mayer-multiple', 'power-law', 'mvrv-z-score', 'fear-greed', 'halving-cycles', 'dca-calculator'].map(i => CH.find(c => c.id === i)).filter(Boolean);
const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
const hay = c => norm(c.title + ' ' + c.desc + ' ' + c.section);
const matches = (c, q) => !q || q.split(/\s+/).filter(Boolean).every(w => hay(c).includes(w));
const card = (c, big) => `<a class="ccard${big ? ' hot' : ''}" href="/charts/${c.id}/" style="--c:${meta(c.section)[0]}" data-id="${c.id}">${big ? icon(c.section) : ''}<b>${esc(c.title)}${isTool(c) ? '<em class="tag">Tool</em>' : ''}</b><span>${esc(c.desc)}</span>${big ? `<small>${esc(c.section)}</small>` : ''}</a>`;

// keep sticky bits just under the pinned header
{ const tb = document.querySelector('.topbar'); const setTb = () => document.documentElement.style.setProperty('--tb', tb.offsetHeight + 'px'); setTb(); addEventListener('resize', setTb); }

// sidebar (chart pages) + mobile picker
$('side').innerHTML = `<a class="side-home" href="/charts.html"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>All charts</a>
  <label class="sfind"><span class="sr">Filter charts</span><input id="sq" type="search" placeholder="Filter charts" autocomplete="off"></label>` +
  SECS.map(s => `<details class="side-sec" style="--c:${meta(s)[0]}"${cur && cur.section === s ? ' open' : ''}><summary>${icon(s)}<span>${esc(s)}</span><em>${inSec(s).length}</em></summary>${inSec(s).map(c => `<a href="/charts/${c.id}/" data-id="${c.id}"${cur && cur.id === c.id ? ' class="on" aria-current="page"' : ''}>${esc(c.title)}</a>`).join('')}</details>`).join('');
$('sq').addEventListener('input', e => {
  const q = norm(e.target.value).trim();
  $('side').querySelectorAll('.side-sec').forEach(d => {
    let n = 0; d.querySelectorAll('a').forEach(a => { const ok = matches(CH.find(c => c.id === a.dataset.id), q); a.hidden = !ok; n += ok; });
    d.hidden = !n; if (q) d.open = true; else d.open = !!(cur && d.querySelector('a.on'));
  });
});
{ const on = $('side').querySelector('a.on'); if (on) requestAnimationFrame(() => { const sd = $('side'); if (on.offsetTop > sd.clientHeight - 60) sd.scrollTop = on.offsetTop - sd.clientHeight / 2; }); }
$('pick').innerHTML = `<option value="">All charts</option>` + SECS.map(s => `<optgroup label="${esc(s)}">${inSec(s).map(c => `<option value="${c.id}"${cur && cur.id === c.id ? ' selected' : ''}>${esc(c.title)}</option>`).join('')}</optgroup>`).join('');
$('pick').addEventListener('change', e => { location.href = e.target.value ? '/charts/' + e.target.value + '/' : '/charts.html'; });

if (!cur){
  document.title = 'Bitcoin Charts | Keys and Bones';
  document.body.classList.add('cindex');
  const tools = CH.filter(isTool).length;
  $('main').innerHTML = `<div class="ihero"><h1>Bitcoin charts</h1>
    <p class="lede">${CH.length - tools} charts and ${tools} calculators built from Bitcoin’s full price history since July 2010. Updated daily and topped up with the live price.</p>
    <div class="isearch"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
    <input id="q" type="search" placeholder="Search charts, like “200 week”, “MVRV” or “halving”" aria-label="Search charts" autocomplete="off"><kbd>/</kbd></div>
    <p class="qcount" id="qcount" aria-live="polite"></p><a class="rc-promo" href="/slideshow.html"><b>Play them as a slideshow</b><span>Star your favorites and put them on the big screen.</span></a><a class="rc-promo" href="/indicators.html"><b>New: indicator report cards</b><span>Which of these signals actually called past tops and bottoms? We graded them.</span></a></div>
    <nav class="chips" id="chips" aria-label="Chart sections">${SECS.map(s => `<a href="#${slug(s)}" data-s="${slug(s)}" style="--c:${meta(s)[0]}">${icon(s)}${esc(s)}<em>${inSec(s).length}</em></a>`).join('')}</nav>
    <div class="grp topgrp" id="start-here"><div class="ghead"><div><h2>Start here</h2><p>The charts people check most.</p></div></div><div class="cards fcards">${FEAT.map(c => card(c, true)).join('')}</div></div>` +
    (NEW.length ? `<div class="grp topgrp" id="recently-added"><div class="ghead"><div><h2>Recently added</h2><p>The newest charts in the library: epoch growth, new supply, nodes, monthly RSI, bitcoin against stocks, spot ETFs and derivatives.</p></div></div><div class="cards">${NEW.map(c => card(c)).join('')}</div></div>` : '') +
    SECS.map(s => `<div class="grp" id="${slug(s)}" data-s="${slug(s)}" style="--c:${meta(s)[0]}"><div class="ghead">${icon(s)}<div><h2>${esc(s)} <em>${inSec(s).length}</em></h2><p>${esc(meta(s)[2])}</p></div></div><div class="cards">${inSec(s).map(c => card(c)).join('')}</div></div>`).join('') +
    `<p class="nores" id="nores" hidden>No charts match that search. Try a shorter word, like “MA” or “fees”.</p>`;
  const q = $('q');
  q.addEventListener('input', () => {
    const v = norm(q.value).trim(); let total = 0;
    document.querySelectorAll('#main .grp').forEach(g => {
      let n = 0; g.querySelectorAll('.ccard').forEach(a => { const ok = matches(CH.find(c => c.id === a.dataset.id), v); a.hidden = !ok; n += ok; });
      if (g.classList.contains('topgrp')){ g.hidden = !!v; return; }
      g.hidden = !n; total += n;
    });
    document.querySelectorAll('#chips a').forEach(a => { a.hidden = v && document.getElementById(a.dataset.s).hidden; });
    $('qcount').textContent = v ? `${total} ${total === 1 ? 'match' : 'matches'}` : '';
    $('nores').hidden = !v || total > 0;
  });
  q.addEventListener('keydown', e => { if (e.key === 'Enter'){ const f = document.querySelector('#main .grp:not(.topgrp):not([hidden]) .ccard:not([hidden])'); if (f) location.href = f.href; } if (e.key === 'Escape'){ q.value = ''; q.dispatchEvent(new Event('input')); } });
  document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){ e.preventDefault(); q.focus(); } });
  // highlight the section in view
  const chips = $('chips'), links = [...chips.querySelectorAll('a')];
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting){ links.forEach(a => a.classList.toggle('on', a.dataset.s === en.target.dataset.s)); const a = links.find(l => l.dataset.s === en.target.dataset.s); if (a) chips.scrollTo({left: a.offsetLeft - chips.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth'}); } }), {rootMargin: '-45% 0px -50% 0px'});
  document.querySelectorAll('#main .grp[data-s]').forEach(g => io.observe(g));
} else {
  document.title = cur.title + ' | Keys and Bones Charts';
  const md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', cur.desc);
  const keep = [...$('main').querySelectorAll('.ckeep')];   // server-rendered extras (e.g. seasonality) survive the redraw
  const read0 = ($('main').querySelector('.cread') || {}).outerHTML || '';   // today's finding from the static page, refreshed below with the live price
  $('main').innerHTML = `<div class="chead"><div><p class="crumb"><a href="/research.html">Research</a> / <a href="/charts.html">Chart library</a> / <a href="/charts.html#${slug(cur.section)}">${esc(cur.section)}</a></p><h1>${esc(cur.title)}</h1><p class="lede">${esc(cur.desc)}</p></div>
    <div class="ctools"><div id="rng"></div><button class="tbtn fav" id="favBtn" aria-pressed="false" title="Add to your slideshow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3 7.6 14 3 9.6l6.3-.8z"/></svg><span>Favorite</span></button><button class="tbtn" id="tblBtn" aria-expanded="false" aria-controls="dtable">Table</button><button class="tbtn" id="csv">Download CSV</button><button class="tbtn" id="embBtn" aria-expanded="false" aria-controls="embBox">Embed</button></div></div>
    ${read0}
    <div class="cbox" id="cbox"><p class="loading">Loading price history…</p></div>
    <div class="cabout"><h2>How to read it</h2><p>${esc(cur.about)}</p><p class="note" id="src"></p></div>
    <div class="cmore" style="--c:${meta(cur.section)[0]}"><h2>${icon(cur.section)}More in ${esc(cur.section)}</h2><div class="cards">${inSec(cur.section).filter(c => c.id !== cur.id).map(c => card(c)).join('')}</div></div>
    <nav class="cnext" aria-label="Previous and next chart">${(() => { const O = SECS.flatMap(inSec), k = O.indexOf(cur), p = O[(k - 1 + O.length) % O.length], n = O[(k + 1) % O.length]; return `<a href="/charts/${p.id}/"><small>← Previous</small><b>${esc(p.title)}</b></a><a class="nx" href="/charts/${n.id}/"><small>Next →</small><b>${esc(n.title)}</b></a>`; })()}</nav>`;
  const xl = keep.filter(e => e.classList.contains('x-line')), mid = keep.filter(e => !xl.includes(e));
  if (mid.length) $('main').querySelector('.cabout').after(...mid);
  $('main').append(...xl);   // Follow on X stays last
  { const tr = $('main').querySelector('.ctr'); if (tr && window.IntersectionObserver && !matchMedia('(prefers-reduced-motion: reduce)').matches){ tr.classList.add('ctr-js'); const io = new IntersectionObserver(e => { if (e[0].isIntersecting){ tr.classList.add('ctr-in'); io.disconnect(); } }, {threshold: .25}); io.observe(tr); } }
  // favorites feed the slideshow (slideshow.html); kept in this browser
  { const fb = $('favBtn'), get = () => { try { return JSON.parse(localStorage.getItem('bw-fav-charts')) || []; } catch(e){ return []; } }, set = on => { fb.setAttribute('aria-pressed', on); fb.title = on ? 'In your slideshow. Tap to remove.' : 'Add to your slideshow'; };
    set(get().includes(cur.id)); fb.onclick = () => { const f = get(), on = !f.includes(cur.id), n = on ? [...f, cur.id] : f.filter(x => x !== cur.id); try { localStorage.setItem('bw-fav-charts', JSON.stringify(n)); } catch(e){} set(on);
      let m = $('favMsg'); if (!m){ m = document.createElement('p'); m.id = 'favMsg'; m.className = 'note'; m.setAttribute('role', 'status'); $('main').querySelector('.chead').after(m); } m.innerHTML = on ? `Added. <a href="/slideshow.html?set=fav">Play your ${n.length === 1 ? 'favorite' : n.length + ' favorites'} as a slideshow</a>` : 'Removed from your favorites.'; }; }
  let FX = null;
  const fxLoad = BWCcy.ready.then(() => BWCcy.code === 'USD' ? null : fetch(`/data/fx.json?d=${new Date().toISOString().slice(0, 10)}`).then(r => r.ok ? r.json() : null).catch(() => null)).then(j => { FX = j; });
  const day = new Date().toISOString().slice(0, 10);
  // on-chain charts fetch only the series they draw (a few KB each) instead of the whole on-chain file
  const getNeed = k => k === 'onchain' && Array.isArray(window.BW_OC) && window.BW_OC.length
    ? Promise.all(window.BW_OC.map(n => fetch(`/data/onchain/${n}.json?d=${day}`).then(r => r.json()).then(s => [n, s]))).then(a => ({m: Object.fromEntries(a)}))
        .catch(() => fetch(`/data/onchain.json?d=${day}`).then(r => r.json()))
    : k === 'originals' && Array.isArray(window.BW_OR) && window.BW_OR.length
    ? Promise.all(window.BW_OR.map(n => fetch(`/data/originals/${n.replace(/[^A-Za-z0-9]+/g, '_')}.json?d=${day}`).then(r => { if (!r.ok) throw r; return r.json(); }).then(s => [n, s]))).then(a => { const o = {start: a[0][1].start}; a.forEach(([n, s]) => { const [p, q] = n.split('.'); if (q) (o[p] = o[p] || {})[q] = s.v; else o[p] = s.v; }); return o; })
        .catch(() => fetch(`/data/originals.json?d=${day}`).then(r => r.json()))
    : fetch(`/data/${k}.json?d=${day}`).then(r => r.json());
  Promise.all([BWData.load(), ...(cur.needs || []).map(getNeed), fxLoad]).then(([D, ...extra]) => {
    BWData.attach(D, cur.needs || [], extra);
    const built = cur.build(D);
    if (BWCcy.code !== 'USD' && FX) toCcy(built, D, FX);
    if ((cur.needs || []).includes('onchain') && built.xType !== 'num' && built.xMin == null && !built.X) built.xMin = Date.UTC(2011, 0, 1);
    if ((cur.needs || []).includes('fng')){ const at = document.createElement('p'); at.className = 'note attrib'; at.innerHTML = 'Fear &amp; Greed data: <a href="https://alternative.me/crypto/fear-and-greed-index/" rel="noopener">alternative.me Crypto Fear &amp; Greed Index</a>'; $('cbox').after(at); }
    built.X = built.X || D.T;
    const rd = window.BWRead ? BWRead.read(cur, built) : {marks: []}, rh = window.BWRead ? BWRead.html(rd) : '', re = $('main').querySelector('.cread');
    if (re && rh){ const t = document.createElement('div'); t.innerHTML = rh; re.innerHTML = t.firstChild.innerHTML; } else if (re) re.remove(); else if (rh) $('cbox').insertAdjacentHTML('beforebegin', rh);
    built.marks = rd.marks; built.source = rd.source; built.find = rd.find;
    if (built.kpis){ const kp = document.createElement('div'); kp.className = 'kpis live-kpis'; kp.innerHTML = '<div><span>Live estimate</span><b>Loading…</b></div>'; $('cbox').before(kp); built.kpis().then(rows => { kp.innerHTML = rows.map(([l, v, c]) => `<div><span>${esc(l)}</span><b class="${c || ''}">${esc(v)}</b></div>`).join(''); }).catch(() => kp.remove()); }
    if (built.calc || built.table || built.catbars || built.empty) $('favBtn').hidden = true;
    $('src').textContent = `Data: ${cur.id === 'node-count' ? 'Luke Dashjr' : D.source}. ${cur.id === 'node-count' ? 'Updated daily.' : 'Daily closes in UTC, last point is today’s live price.'} Educational only, not financial advice.`;
    if (built.calc){ $('cbox').innerHTML = ''; $('cbox').classList.add('calcbox'); built.calc($('cbox'), D); $('rng').innerHTML = ''; $('csv').hidden = true; $('tblBtn').hidden = true; $('embBtn').hidden = true; return; }
    if (built.empty){ $('cbox').innerHTML = `<div class="cempty"><b>Not enough data yet</b><p>${esc(built.empty)}</p></div>`; $('rng').innerHTML = ''; $('csv').hidden = true; $('tblBtn').hidden = true; $('embBtn').hidden = true; return; }
    if (built.table && built.plain){ $('tblBtn').hidden = true; $('rng').innerHTML = ''; $('cbox').innerHTML = `<div class="scroll"><table class="ptbl"><thead><tr><th>Expiry</th>${built.table.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${built.table.rows.map(([k, r]) => `<tr><th>${esc(k)}</th>${r.map(v => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; $('csv').onclick = () => download(cur.id + '.csv', [['label', ...built.table.cols].join(','), ...built.table.rows.map(([k, r]) => [k, ...r].join(','))].join('\n')); return; }
    if (built.table || built.catbars){ $('tblBtn').hidden = true; $('embBtn').hidden = true; }
    if (built.table || built.catbars){ const b = document.createElement('button'); b.type = 'button'; b.className = 'tbtn'; b.textContent = 'Save image'; $('csv').before(b); b.onclick = () => BWChart.saveFrom(b, () => flatImage(built)); }
    if (built.table) return drawTable(built.table);
    if (built.catbars) return drawBars(built);
    $('cbox').innerHTML = '';
    built.image = {title: cur.title, file: cur.id, url: 'keysandbones.com/charts/' + cur.id, find: built.find, source: built.source};
    const ch = BWChart.create($('cbox'), built), low = built.below ? linkPanel(built, ch) : null, more = built.panels ? infoPanels(built.panels(), cur.id) : [];
    const last = built.X[built.X.length - 1];
    if (built.xType !== 'num' && last){
      const d = new Date(last), live = Date.now() - last < 2 * 864e5;
      const f = (cur.needs && cur.needs.length ? cur.needs[0] : 'btc-daily');
      const fr = document.createElement('p'); fr.className = 'note cfresh';
      fr.innerHTML = `<span class="dl day">Daily close${(cur.needs || []).length ? '' : ' + live price'}</span> <i class="rp-dot${Date.now() - last > 3 * 864e5 ? ' stale' : ''}" aria-hidden="true"></i>Data through ${BWChart.MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}${live ? ' · updated daily' : ''} · <a href="/data/${esc(f)}.json">Raw data (JSON)</a> · <a href="/data.html">Open data</a>`;
      $('src').after(fr);
    }
    // every dated chart gets the shared range picker: 1M, 3M, 6M, 1Y, 4Y, All, since a year, since a date
    if (built.noRange || built.xType === 'num'){ $('rng').innerHTML = ''; ch.draw(); }
    else {
      const first = Math.max(built.X[0], built.xMin != null ? built.xMin : -Infinity);
      const short = cur.id === 'btc-price' && window.BWFeed && BWCcy.code === 'USD', live = short && document.createElement('div');
      if (live){ live.className = 'cbox'; live.hidden = true; $('cbox').after(live); }
      const rp = BWRange.mount($('rng'), {first, last, value: built.defaultRange || 'all', intraday: short, onChange: (f, k) => {
        const intra = short && ['1h', '1d', '7d'].includes(k); if (live){ live.hidden = !intra; $('cbox').hidden = intra; }
        if (!intra){ ch.setRange(f, null); if (low) low.range(f); more.forEach(m => m.range(f)); return; }
        live.innerHTML = '<p class="loading">Loading live prices…</p>';
        BWFeed.intra(k).then(p => { if (rp.key !== k) return; live.innerHTML = ''; BWChart.create(live, {X: p.map(x => x[0]), series: [{name: 'Bitcoin price, Coinbase', type: 'line', color: '#f7931a', width: 2, y: p.map(x => x[1]), axis: 'right'}], right: {label: 'Price (USD)', fmt: {money: true, dec: 0}}}).draw(); })
          .catch(() => { live.innerHTML = '<p class="loading">Live prices aren’t reachable right now. Try a longer range.</p>'; });
      }});
      ch.setRange(rp.from(), null); if (low) low.range(rp.from()); more.forEach(m => m.range(built.defaultRange ? null : rp.from()));
    }
    // currency picker for charts that show money (the choice applies site-wide and redraws the page)
    if ([built.left, built.right].some(ax => ax && ax.fmt && ax.fmt.money) && !document.querySelector('.ccy-pick')){
      const sel = BWCcy.picker('ccy-pick'); sel.title = 'Show prices in';
      $('rng').after(sel); window.addEventListener('bw:ccy', () => location.reload());
    }
    // accessible data table: the month-end value of each series, newest first
    $('tblBtn').onclick = () => {
      let t = $('dtable');
      if (t){ t.remove(); $('tblBtn').setAttribute('aria-expanded', 'false'); $('tblBtn').classList.remove('active'); return; }
      const ss = built.series.filter(s => s.name && Array.isArray(s.y) && (!s.x || s.x === built.X) && s.y.length === built.X.length).slice(0, 6);
      const fm = s => s.fmt || (s.axis === 'right' ? built.right && built.right.fmt : built.left && built.left.fmt) || {};
      const num = built.xType === 'num', idx = [];
      if (num) built.X.forEach((_, i) => { if (i % Math.max(1, Math.round(built.X.length / 120)) === 0 || i === built.X.length - 1) idx.push(i); });
      else { const seen = {}; built.X.forEach((x, i) => { seen[new Date(x).toISOString().slice(0, 7)] = i; }); idx.push(...Object.values(seen)); }
      const label = i => num ? `${built.xName || 'Day'} ${BWChart.fmt(built.X[i])}` : (d => `${BWChart.MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`)(new Date(built.X[i]));
      t = document.createElement('div'); t.id = 'dtable'; t.className = 'dtable';
      t.innerHTML = `<div class="tscroll" tabindex="0"><table><caption>${esc(cur.title)}: ${num ? 'sampled values' : 'month-end values, newest first'}</caption><thead><tr><th scope="col">${num ? esc(built.xName || 'Day') : 'Date'}</th>${ss.map(s => `<th scope="col">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${idx.slice().reverse().map(i => `<tr><th scope="row">${label(i)}</th>${ss.map(s => `<td>${s.y[i] == null ? '' : BWChart.fmtFull(s.y[i], fm(s))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      $('cbox').after(t); $('tblBtn').setAttribute('aria-expanded', 'true'); $('tblBtn').classList.add('active');
    };
    if (!ss0(built).length) $('tblBtn').hidden = true;
    // embed snippet for other sites
    $('embBtn').onclick = () => {
      let b = $('embBox');
      if (b){ b.remove(); $('embBtn').setAttribute('aria-expanded', 'false'); $('embBtn').classList.remove('active'); return; }
      const src = `https://keysandbones.com/embed.html?c=${cur.id}` + (Array.isArray(window.BW_OC) && window.BW_OC.length ? `&oc=${window.BW_OC.join(',')}` : '');
      const code = `<iframe src="${src}" title="${esc(cur.title)}, by Keys and Bones" width="100%" height="440" style="border:0;border-radius:12px;max-width:900px" loading="lazy"></iframe>`;
      b = document.createElement('div'); b.id = 'embBox'; b.className = 'embbox';
      b.innerHTML = `<p><b>Put this chart on your own site.</b> Paste this where you want it. It updates daily and links back here.</p><textarea readonly rows="3" aria-label="Embed code">${esc(code)}</textarea><div><button type="button" class="tbtn" id="embCopy">Copy code</button> <a href="${esc(src)}" target="_blank" rel="noopener">Preview</a> · <a href="/embeds.html?w=chart&c=${cur.id}">Theme, size and widgets</a></div>`;
      $('cbox').after(b); $('embBtn').setAttribute('aria-expanded', 'true'); $('embBtn').classList.add('active');
      $('embCopy').onclick = () => { const t = b.querySelector('textarea'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy')).finally(() => { $('embCopy').textContent = 'Copied'; setTimeout(() => { if ($('embCopy')) $('embCopy').textContent = 'Copy code'; }, 1800); }); };
    };
    $('csv').onclick = () => {
      const ss = built.series.filter(s => s.name && (s.y || s.c) && (s.x === built.X || !s.x));
      const head = ['date', ...ss.map(s => s.name)];
      const lines = built.X.map((t, i) => [built.xType === 'num' ? t : new Date(t).toISOString().slice(0, 10), ...ss.map(s => { const v = (s.y || s.c)[i]; return v == null ? '' : +(+v).toPrecision(10); })].join(','));
      download(cur.id + '.csv', [head.join(','), ...lines].join('\n'));
    };
  }).catch(e => { $('cbox').innerHTML = `<p class="loading">Couldn’t load price data right now. Please refresh in a minute.</p>`; console.error(e); });
}
function ss0(b){ return (b.series || []).filter(s => s.name && Array.isArray(s.y) && (!s.x || s.x === b.X) && s.y.length === b.X.length); }
function download(name, text){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function cell(v){ if (v == null) return '<td></td>'; const a = Math.min(Math.abs(v) / 60, 1), bg = v >= 0 ? `rgba(61,220,132,${0.12 + a * 0.6})` : `rgba(255,92,92,${0.12 + a * 0.6})`; return `<td style="background:${bg}">${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%</td>`; }
// Show money series in the visitor's currency: every series on an axis (or with a format) marked as money is
// multiplied by that day's exchange rate. Reference lines on money axes use today's rate.
function toCcy(b, D, FX){
  if (!b.series || b.xType === 'num') return;
  const c = BWCcy.code, arr = FX.ccy[c]; if (!arr) return;
  const X = b.X || D.T, t0 = Date.parse(FX.start + 'T00:00:00Z'), last = arr[arr.length - 1];
  const R = X.map(t => { const k = Math.round((t - t0) / 864e5); return k < 0 ? null : k < arr.length ? arr[k] : last; });
  const money = ax => ax && ax.fmt && ax.fmt.money;
  const conv = y => Array.isArray(y) && y.length === X.length ? y.map((v, i) => v == null || R[i] == null ? null : v * R[i]) : y;
  let any = false;
  b.series.forEach(s => {
    const ax = s.axis === 'right' ? b.right : s.axis === 'none' ? null : b.left;
    if (!((s.fmt && s.fmt.money) || (!s.fmt && money(ax)))) return;
    any = true; ['y', 'y0', 'y1', 'o', 'h', 'l', 'c'].forEach(k => { if (s[k]) s[k] = conv(s[k]); });
  });
  if (!any) return;
  (b.refs || []).forEach(r => { if (money(r.axis === 'right' ? b.right : b.left)) r.v *= last; });
  [b.left, b.right].forEach(ax => { if (money(ax) && ax.label) ax.label = ax.label.replace(/USD|\$/g, c); });
  b.ccySym = BWCcy.sym();
}

function drawTable(t){
  const P = t.partial, isP = (y, k) => P && y === P.year && k === P.idx;
  // the unfinished period is shown but left out of the averages
  const stat = f => t.cols.map((_, k) => { const v = t.rows.filter(r => !isP(r[0], k)).map(r => r[1][k]).filter(x => x != null); return v.length ? f(v) : null; });
  const avg = stat(v => v.reduce((a, b) => a + b, 0) / v.length), med = stat(v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; });
  $('cbox').innerHTML = `<div class="scroll"><table class="heat"><thead><tr><th>Year</th>${t.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${t.rows.map(([y, r]) => `<tr><th>${y}</th>${r.map((v, k) => isP(y, k) && v != null ? cell(v).replace('<td', `<td data-part title="So far, through ${P.through}"`).replace('</td>', '*</td>') : cell(v)).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>Average</th>${avg.map(cell).join('')}</tr><tr><th>Median</th>${med.map(cell).join('')}</tr></tfoot></table></div>${P ? `<p class="heat-note">* ${t.cols[P.idx]} ${P.year} is still in progress: the figure is so far, through ${new Date(P.through + 'T00:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'})}, and isn’t counted in the average or median.</p>` : ''}`;
  $('rng').innerHTML = '';
  $('csv').onclick = () => download(cur.id + '.csv', ['year,' + t.cols.join(','), ...t.rows.map(([y, r]) => [y, ...r.map(v => v == null ? '' : v.toFixed(2))].join(','))].join('\n'));
}
// the same image frame for heat tables and bar lists, which are HTML on the page
function flatImage(b){
  const o = {title: b.find || cur.title, file: cur.id, url: 'keysandbones.com/charts/' + cur.id, sub: b.find ? cur.title + ' · ' + cur.desc : cur.desc, source: b.source};
  if (b.table){
    const t = b.table, rows = t.rows, rh = Math.min(30, Math.max(22, 560 / rows.length));
    return BWChart.frame({...o, h: (rows.length + 1) * rh + 6, paint(g, w){ const c0 = 58, cw = (w - c0) / t.cols.length; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 12px Inter, sans-serif'; g.fillStyle = '#a3a3ad'; t.cols.forEach((c, i) => g.fillText(c, c0 + cw * (i + .5), rh / 2));
      rows.forEach(([y, r], k) => { const yy = (k + 1) * rh; g.fillStyle = '#c9c9d1'; g.font = '600 12px Inter, sans-serif'; g.fillText(y, c0 / 2, yy + rh / 2); r.forEach((v, i) => { if (v == null) return; const a = Math.min(Math.abs(v) / 60, 1); g.fillStyle = v >= 0 ? `rgba(61,220,132,${.12 + a * .6})` : `rgba(255,92,92,${.12 + a * .6})`; g.fillRect(c0 + cw * i + 1, yy + 1, cw - 2, rh - 2); g.fillStyle = '#fff'; g.font = '500 12px Inter, sans-serif'; g.fillText((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%', c0 + cw * (i + .5), yy + rh / 2 + .5); }); }); }});
  }
  const els = [...document.querySelectorAll('#cbox .cbar')].map(e => ({l: e.querySelector('span').textContent, v: e.querySelector('b').textContent, w: parseFloat(e.querySelector('i').style.width), up: e.querySelector('i').classList.contains('up'), mid: e.querySelector('.trk').classList.contains('mid')})), rh = Math.min(38, Math.max(20, 520 / els.length));
  return BWChart.frame({...o, h: els.length * rh + 6, paint(g, w){ const a = 150, z = w - 120, W = z - a; g.textBaseline = 'middle'; els.forEach((e, k) => { const y = k * rh, m = y + rh / 2; g.font = '500 13px Inter, sans-serif'; g.fillStyle = '#c9c9d1'; g.textAlign = 'left'; g.fillText(e.l, 8, m); g.fillStyle = '#1c1c22'; g.fillRect(a, m - rh * .28, W, rh * .56); const bw = W * e.w / 100, x = e.mid ? (e.up ? a + W / 2 : a + W / 2 - bw) : a; g.fillStyle = e.up ? '#3ddc84' : '#ff5c5c'; if (!e.mid) g.fillStyle = '#f7931a'; g.fillRect(x, m - rh * .28, Math.max(2, bw), rh * .56); g.fillStyle = '#fff'; g.font = '600 13px Inter, sans-serif'; g.fillText(e.v, z + 14, m); }); }});
}
function drawBars(b){
  const mag = v => b.log ? Math.log10(Math.max(v, 1)) : b.growth ? Math.abs(Math.log10(Math.max(1 + v / 100, 1e-3))) : Math.abs(v);   // growth: bar length by multiple, so -50% and +100% are equal
  const vals = b.catbars.map(r => r[1]), mx = Math.max(...vals.map(mag)) || 1;
  const fv = v => b.unit === '$' ? '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) : b.unit === 'BTC' ? (v >= 0 ? '+' : '−') + Math.round(Math.abs(v)).toLocaleString('en-US') + ' BTC' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(b.dec || 1) + '%';
  $('cbox').innerHTML = `<div class="cbars">${b.catbars.map(([k, v]) => { const w = mag(v) / mx * 100; return `<div class="cbar"><span>${esc(k)}</span><div class="trk${b.unit === '%' || b.unit === 'BTC' ? ' mid' : ''}"><i class="${v >= 0 ? 'up' : 'dn'}" style="width:${b.unit === '%' || b.unit === 'BTC' ? w / 2 : w}%"></i></div><b class="${b.unit === '%' ? (v >= 0 ? 'pos' : 'neg') : ''}">${fv(v)}</b></div>`; }).join('')}</div>`;
  $('rng').innerHTML = '';
  $('csv').onclick = () => download(cur.id + '.csv', ['label,value', ...b.catbars.map(([k, v]) => `${k},${v.toFixed(4)}`)].join('\n'));
}
}

// The "do they move together?" panel under a chart (built.below in js/chart-defs.js). Its dates follow the chart above, zoom included.
function linkPanel(built, top){
  const B = built.below, box = document.createElement('section'), pc = v => Math.round(v * 100) + '%', num = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2); box.className = 'lk';
  box.innerHTML = `<div class="lk-h"><div><h2>Do the dollar and bitcoin move together?</h2><p>Above zero, they rise and fall together. Below zero, they move in opposite directions.</p></div><div class="lk-w" role="group" aria-label="Months of history in each reading">${B.windows.map(w => `<button type="button" class="tbtn" data-k="${w.k}">${w.name}</button>`).join('')}</div></div><p class="lk-f"></p><div class="lk-k"></div><div class="cbox lk-c"></div><p class="note lk-n"></p>`;
  document.getElementById('cbox').after(box);
  const q = s => box.querySelector(s); let ch = null, from = -Infinity, busy = false;
  const mirror = to => (a, b) => { if (busy || !to()) return; busy = true; a == null ? to().setRange(from, null) : to().zoomTo(a, b, true); busy = false; };
  function show(k){
    const w = B.windows.find(x => x.k === k), {y, T, spec} = B.build(w); box.querySelectorAll('.lk-w button').forEach(b => { b.classList.toggle('active', b.dataset.k === k); b.setAttribute('aria-pressed', b.dataset.k === k); });
    let i = y.length - 1; while (i > 0 && y[i] == null) i--; const v = y[i], cut = Date.UTC(2020, 0, 1), d = new Date(T[i]);
    const share = (a, b) => { let n = 0, m = 0; T.forEach((t, j) => { if (y[j] == null || t < a || t >= b) return; n++; if (y[j] < 0) m++; }); return n ? m / n : 0; };
    q('.lk-f').textContent = v <= -w.chance ? `Over the last ${w.name.replace('1 year', 'year')}, bitcoin has tended to fall when the dollar rises.` : v >= w.chance ? `Over the last ${w.name.replace('1 year', 'year')}, bitcoin and the dollar have tended to move together.` : `Over the last ${w.name.replace('1 year', 'year')}, there’s no clear link between the two.`;
    q('.lk-k').innerHTML = [[num(v), `Now, on a scale from −1 to +1`], [pc(v * v), 'Of bitcoin’s weekly swings can be tied to the dollar'], [pc(share(cut, Infinity)), 'Of days since 2020 were below zero'], [pc(share(0, cut)), 'Of days before 2020 were below zero']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
    q('.lk-n').textContent = `Correlation of weekly moves (5 trading days) in DXY and bitcoin over the last ${w.n} trading days, through ${BWChart.MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}. The gray band is where 95% of readings land when the two histories are shuffled so they have nothing to do with each other. Shorter windows react faster but need a stronger reading to mean anything.`;
    const S = top.state, z = S.zoomed ? [S.from, S.to] : null; spec.onZoom = mirror(() => top); spec.image = {title: 'Do the dollar and bitcoin move together?', file: 'dxy-bitcoin-correlation', url: 'keysandbones.com/charts/dxy'};
    ch = BWChart.create(q('.lk-c'), spec); ch.setRange(from, null); if (z){ busy = true; ch.zoomTo(z[0], z[1], true); busy = false; }
  }
  built.onZoom = mirror(() => ch); q('.lk-w').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.k); };
  show(B.value);
  return {range(f){ from = f == null ? -Infinity : f; ch.setRange(from, null); }};
}

// Extra panels under a chart (built.panels in js/chart-defs.js): a finding, key numbers, an optional second chart and a results table.
function infoPanels(list, id){
  let at = document.getElementById('cbox'); const out = [];
  list.forEach(p => {
    const box = document.createElement('section'); box.className = 'lk'; box.id = p.id; at.after(box); at = box;
    box.innerHTML = `<div class="lk-h"><div><h2>${p.h}</h2><p>${p.sub}</p></div>${p.views ? `<div class="lk-w" role="group" aria-label="Dates">${p.views.map((v, i) => `<button type="button" class="tbtn" data-i="${i}">${v[0]}</button>`).join('')}</div>` : ''}</div>${p.find ? `<p class="lk-f">${p.find}</p>` : ''}${p.kpis ? `<div class="lk-k">${p.kpis.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>` : ''}${p.spec ? '<div class="cbox lk-c"></div>' : ''}${p.table ? `<div class="tscroll"><table class="lk-t"><thead><tr>${p.table.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map(r => `<tr>${r.join('')}</tr>`).join('')}</tbody></table></div>` : ''}${p.note ? `<p class="note lk-n">${p.note}</p>` : ''}`;
    if (!p.spec) return;
    p.spec.image = {title: p.h, file: `${id}-${p.id}`, url: 'keysandbones.com/charts/' + id};
    const ch = BWChart.create(box.querySelector('.lk-c'), p.spec); ch.setRange(p.spec.xMin != null ? p.spec.xMin : -Infinity, null);
    if (p.views){
      const show = i => { const v = p.views[i], X = p.spec.X; box.querySelectorAll('.lk-w button').forEach((b, k) => { b.classList.toggle('active', k === i); b.setAttribute('aria-pressed', k === i); }); ch.setRange(Math.max(X[0], v[1]), v[2] >= X[X.length - 1] ? null : v[2]); };
      box.querySelector('.lk-w').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); }; show(0);
    } else out.push({range: f => ch.setRange(f == null ? (p.spec.xMin != null ? p.spec.xMin : -Infinity) : f, null)});
  });
  if (location.hash.length > 1){ const t = document.getElementById(location.hash.slice(1)); if (t && t.classList.contains('lk')) setTimeout(() => t.scrollIntoView(), 60); }
  return out;
}
